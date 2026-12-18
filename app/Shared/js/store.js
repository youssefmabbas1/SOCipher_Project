// The active page renders a snapshot fetched from the PHP session.
(function () {
  'use strict';
  if (window.SOCStore) return;

  const clone = (value) => (value == null ? value : JSON.parse(JSON.stringify(value)));

  // Observer: transient UI subscribers, no local persistence.
  class StoreObserver {
    constructor(revision) {
      this.revision = revision;
      this.listeners = new Set();
    }
    subscribe(callback) {
      this.listeners.add(callback);
      return () => this.listeners.delete(callback);
    }
    notify(type, external = false) {
      queueMicrotask(() => this.listeners.forEach(callback => {
        try {
          callback({type, external, revision: this.revision()});
        } catch (error) {
          console.error('View update failed', error);
        }
      }));
    }
  }

  // The PHP session and SQL database remain the source of truth.
  class FrontendStore {
    constructor(scriptUrl) {
      this.root = new URL('/', scriptUrl);
      this.loginUrl = new URL('Views/Auth/login.php', this.root).href;
      this.snapshot = undefined;
      this.userId = undefined;
      this.queue = Promise.resolve();
      this.observer = new StoreObserver(() => this.getRevision());
      this.ready = this.initialize();
    }
    roleKey(role) {
      const value = String(typeof role === 'object' ? role?.role : role || '').toLowerCase();
      return /manager/.test(value)
        ? 'manager'
        : /soc\s*(1|l1)|tier\s*1|level\s*1/.test(value)
          ? 'soc1'
          : /soc\s*(2|l2)|tier\s*2|level\s*2/.test(value)
            ? 'soc2'
            : '';
    }

    homeFor(value) {
      const role = ['soc1', 'soc2', 'manager'].includes(value) ? value : this.roleKey(value);
      const files = {
        soc1: 'Views/SOC1/dashboard.php',
        soc2: 'Views/SOC2/dashboard.php',
        manager: 'Views/Manager/dashboard.php',
      };
      return files[role] ? new URL(files[role], this.root).href : this.loginUrl;
    }

    readDb() {
      if (!this.snapshot) throw new Error('Waiting for the database connection.');
      return this.snapshot;
    }

    getRevision() {
      const db = this.readDb();
      return String(db.revision) + ':' + String(db.updatedAt || '');
    }

    emit(type, external = false) {
      this.observer.notify(type, external);
    }

    async api(path, options = {}) {
      const url = new URL(path, this.root);
      if (path === '/api/bootstrap' && document.body?.dataset.page === 'investigation') {
        url.searchParams.set('investigation', new URLSearchParams(location.search).get('incident') || '*');
      }
      const response = await fetch(url, {
        cache: 'no-store',
        credentials: 'same-origin',
        headers: {
          Accept: 'application/json',
          ...(options.body ? { 'Content-Type': 'application/json' } : {}),
          ...(options.headers || {}),
        },
        ...options,
      });
      let payload = null;
      const type = response.headers.get('content-type') || '';
      if (type.includes('application/json')) {
        try {
          payload = await response.json();
        } catch {
          payload = null;
        }
      }
      if (!response.ok) {
        const error = new Error(payload?.error || `Request failed (${response.status})`);
        error.status = response.status;
        throw error;
      }
      if (!payload) throw new Error('The PHP API did not return JSON. Check XAMPP and app/Config/Database.php.');
      return payload;
    }

    async pullBootstrap() {
      const data = await this.api('/api/bootstrap');
      if (data.currentUserId !== this.userId) {
        window.location.replace(this.loginUrl);
        throw new Error('The signed-in account changed. Reloading.');
      }
      this.snapshot = data;
    }

    async initialize() {
      if (window.location.protocol === 'file:') {
        throw new Error('Start the Node server and open the address shown in its window.');
      }
      const onLoginPage = /\/login\.php$/i.test(window.location.pathname);
      try {
        const me = await this.api('/api/auth/me');
        if (me?.authenticated) {
          this.userId = me.user.id;
          await this.pullBootstrap();
          this.startDashboardRefresh();
          return;
        }
      } catch (error) {
        if (error.status !== 401) throw error;
      }
      this.snapshot = this.userId = null;
      if (!onLoginPage) window.location.replace(this.loginUrl);
    }

    mutate(name, ...args) {
      const operation = this.queue.then(async () => {
        await this.ready;
        // Send edited fields only. Raw SIEM data and chart series stay on the server.
        if (name === 'saveIncident') {
          const [candidate, previous] = args;
          const baseline = {id:previous.id,status:previous.status,assignedUserId:previous.assignedUserId};
          const changes = {id:candidate.id};
          for (const [key,value] of Object.entries(candidate)) {
            if (['network','phishing','unauthorized','updatedAt'].includes(key)) continue;
            if (JSON.stringify(value) !== JSON.stringify(previous[key])) {
              changes[key] = value;
              baseline[key] = previous[key];
            }
          }
          args = [changes,baseline];
        }
        const {result} = await this.api('/api/sync', {method:'POST', body:JSON.stringify({name,args,userId:this.userId})});
        await this.pullBootstrap();
        if (['saveIncident','startInvestigation','patchIncident','resolveIncident','escalateToManager'].includes(name) && result?.id) {
          this.emit(name);
          return this.getCase(result.id);
        }
        this.emit(name);
        return result;
      });
      this.queue = operation.catch(() => {});
      return operation;
    }

    async login(email, password) {
      const result = await this.api('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ email, password }),
      });
      this.userId = result.user.id;
      await this.pullBootstrap();
      this.emit('session');
      return this.getProfile();
    }

    async register(fields) {
      await this.api('/api/auth/register', {
        method: 'POST',
        body: JSON.stringify({
          name: fields.name,
          email: fields.email,
          password: fields.password,
          role: fields.role,
        }),
      });
      return { pending: true };
    }

    async logout() {
      await this.api('/api/auth/logout', {method:'POST', body:'{}'});
      this.snapshot = this.userId = null;
      window.location.assign(this.loginUrl);
    }

    getProfile() {
      return clone(this.snapshot?.users.find(u => u.id === this.userId) || null);
    }

    requireRole(required) {
      const user = this.getProfile();
      if (!user || this.roleKey(user.role) !== required) {
        window.location.replace(user ? this.homeFor(user) : this.loginUrl);
        return null;
      }
      return user;
    }


    eventPage(filters) { return this.api('/api/event-log?'+new URLSearchParams(filters)); }
    getAssets() { return clone(this.readDb().assets); }
    getUsers() { return clone(this.readDb().users); }
    getManagerEscalationCount() { return this.readDb().managerEscalationCount; }
    getCases() { return clone(this.readDb().cases).sort((a,b) =>
      (Date.parse(b.created)||0)-(Date.parse(a.created)||0) || String(b.id).localeCompare(String(a.id),undefined,{numeric:true})); }
    getCase(id) { return clone(this.readDb().cases.find(x => x.id === id)); }
    getLogs() { return clone(this.readDb().logs); }
    getAlerts() { return clone(this.readDb().alerts); }
    alertSeries(days) {
      if (![7,30,90].includes(days)) throw new RangeError('Choose 7, 30 or 90 days.');
      const entries=Object.entries(this.readDb().alertDailyCounts || {}).sort(([a],[b])=>a.localeCompare(b)).slice(-days);
      const label=date=>new Date(date+'T00:00:00Z').toLocaleDateString('en-GB',{timeZone:'UTC',day:'2-digit',month:'short'});
      const bins=entries.map(([date,count])=>({date,label:label(date),count:Number(count)}));
      return {bins,caption:'Daily arrivals · Last '+days+' calendar days'};
    }
    getAIActivityReport() { return this.api('/ai/api/activity-report'); }
    getNotifications() { return clone(this.readDb().notifications); }
    getSlaSettings() { return clone(this.readDb().slaHours); }
    getSettings() { return ({ app_name: this.readDb().appName, timezone: this.readDb().timezone }); }
    canEditIncident(item, user = this.getProfile()) {
      if (!item || !user) return false;
      const role = this.roleKey(user);
      return role === 'manager' || (String(item.assignedUserId) === String(user.id)
        && !['Resolved','Closed'].includes(item.status) && (role !== 'soc1' || !item.escalationTarget));
    }
    // Keep inventory and collector addresses distinct from the source of the event.
    displaySource(record) {
      return [record.sourceIp, record.ip, record.unauthorized?.sourceIp, record.network?.sourceIp, record.phishing?.sourceIp]
        .find(ip => ip && !/^(not recorded|unknown|absent from log|-|n\/a)$/i.test(ip)) || '';
    }
    address(record) {
      const source = this.displaySource(record);
      if (source) return { label: 'Source IP', value: source };
      if (record.agentIp) return { label: 'Agent IP', value: record.agentIp };
      const hostKey = name => String(name || '').toLowerCase().replaceAll('_', '-');
      const key = hostKey(record.unauthorized?.host || record.hostname || record.host || record.asset);
      const asset = record.unauthorized?.assetIp || (key && this.readDb().assets.find(a => hostKey(a.hostname) === key)?.ip);
      return asset ? { label: 'Asset IP', value: asset } : { label: 'Source IP', value: 'Not recorded' };
    }
    displayTime(value, options = {}) {
      if (value == null || value === '') return '';
      const normalized = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}/.test(value)
        && !/(?:Z|[+-]\d{2}:\d{2})$/.test(value) ? value.replace(' ', 'T') + 'Z' : value;
      const date = new Date(normalized);
      if (!Number.isFinite(+date)) return value;
      return date.toLocaleString('en-GB', { timeZone: this.readDb().timezone || 'Africa/Cairo', ...options, hour12:true }).replace(/\b(am|pm)\b/gi, part=>part.toUpperCase());
    }
    displayDate(value) {
      if (!value) return '';
      const date = new Date(value);
      if (!Number.isFinite(+date)) return '';
      const parts = new Intl.DateTimeFormat('en-GB',{timeZone:this.readDb().timezone || 'Africa/Cairo',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(date);
      const fields = Object.fromEntries(parts.map(part => [part.type,part.value]));
      return fields.year + '-' + fields.month + '-' + fields.day;
    }
    csvCell(value) {
      const text=String(value ?? '');
      const safe=/^[\s]*[=+\-@]/.test(text) ? "'" + text : text;
      return '"' + safe.replaceAll('"','""') + '"';
    }
    startDashboardRefresh() {
      const params=new URLSearchParams(window.location.search);
      const dashboard=/\/(dashboard|performance)\.php$/i.test(window.location.pathname);
      const list=/\/(security-alerts|(?:my-|assigned-|escalated-|resolved-)?incidents)\.php$/i.test(window.location.pathname);
      if ((!dashboard&&!list) || params.has('agent') || params.has('incident')) return;
      let refreshing=false, pending=false, connected=false, stream=null, lastSuccess=Date.now();
      let day=this.displayDate(new Date());
      const drain=async()=>{
        if(refreshing||!pending||document.hidden||document.querySelector('dialog[open],.modal-overlay:not([hidden])') ||
          (list&&document.querySelector('input:focus,textarea:focus,select:focus')))return;
        refreshing=true;
        pending=false;
        try {
          await this.refresh();
          lastSuccess=Date.now();
          day=this.displayDate(new Date());
        } catch(error) {
          if(error.status===401||error.status===403){stream?.close();window.location.replace(this.loginUrl);return;}
          pending=true;
          return; // Retry via the fallback rather than a tight loop.
        } finally {refreshing=false;}
        if(pending)void drain();
      };
      const invalidate=()=>{pending=true;void drain();};
      const connect=()=>{
        if(stream || document.hidden || typeof window.EventSource!=='function')return;
        stream=new window.EventSource(new URL('/api/dashboard-events',this.root));
        stream.onopen=()=>{connected=true;};
        stream.addEventListener('change',invalidate);
        stream.onerror=()=>{connected=false;invalidate();};
      };
      const disconnect=()=>{stream?.close();stream=null;connected=false;};
      connect();
      window.addEventListener('focus',invalidate);
      document.addEventListener('visibilitychange',()=>{
        if(document.hidden)disconnect();
        else {connect();invalidate();}
      });
      window.addEventListener('pagehide',disconnect);
      window.addEventListener('pageshow',()=>{connect();invalidate();});
      // Retry if the stream drops or a modal deferred rendering. Reconcile
      // occasional direct database changes and Cairo midnight rollover as well.
      window.setInterval(()=>{
        if(document.hidden)return;
        if(!connected || Date.now()-lastSuccess>=30000 || this.displayDate(new Date())!==day)pending=true;
        void drain();
      },1000);
    }

    async refresh() {
      await this.ready;
      const operation=this.queue.then(async()=>{
        const before=this.snapshot;
        await this.pullBootstrap();
        const changed=['managerEscalationCount','cases','alerts','logs','assets','users','timezone','alertDailyCounts','slaHours','appName'].some(k=>JSON.stringify(before?.[k])!==JSON.stringify(this.snapshot[k]));
        if(changed)this.emit('refresh',true);
        else if(JSON.stringify(before?.notifications)!==JSON.stringify(this.snapshot.notifications))window.SOCShell?.refresh();
        return this.getProfile();
      });
      this.queue=operation.catch(()=>{});
      return operation;
    }
    subscribe(callback) {
      return this.observer.subscribe(callback);
    }
  }

  const store = new FrontendStore(document.currentScript.src);
  const names = [
    'updateProfile', 'changePassword', 'approveUser', 'updateAnalystAccount',
    'deleteAnalystAccount', 'resetPassword', 'updateSettings', 'updateSlaSettings', 'saveIncident', 'patchIncident',
    'createIncident', 'createAndEscalate', 'escalateIncident', 'assignIncident',
    'closeUnassignedIncident', 'startInvestigation', 'resolveIncident', 'escalateToManager',
    'notify', 'markNotificationRead', 'patchLog', 'patchAlert',
    'finishIncident', 'escalateAlert', 'executeNetworkBlock', 'executeNetworkRateLimit', 'prepareEndpointSimulation', 'executeEndpointAction',
  ];
  const mutations = Object.fromEntries(names.map((name) => [name, (...args) => store.mutate(name, ...args)]));

  // Keep the original public contract and bound methods for every existing page.
  const publicMethods = [
    'roleKey','homeFor','login','register','logout','getProfile','requireRole',
    'eventPage','getAssets','getUsers','getManagerEscalationCount','getCases',
    'getCase','getLogs','getAlerts','alertSeries','getAIActivityReport','getNotifications','getSlaSettings',
    'getSettings','canEditIncident','displaySource','address','displayTime','displayDate','csvCell',
    'getRevision','refresh','subscribe'
  ];
  window.SOCStore = Object.freeze({
    ready: store.ready,
    loginUrl: store.loginUrl,
    ...Object.fromEntries(publicMethods.map(name => [name, store[name].bind(store)])),
    ...mutations
  });
})();
