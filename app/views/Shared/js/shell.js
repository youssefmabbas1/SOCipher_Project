// Shared role navigation. Application records and identities remain in SOCStore.
(function () {
  'use strict';
  if (window.SOCShell) return;
  const root = new URL('/', document.currentScript.src);
  const url = file => new URL(file, root).href;
  const esc = value => String(value ?? '').replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
  // Defense in depth for UI templates. Stored log text stays as text, never code.
  // This runs on an inert fragment before inserting the generated markup.
  function safeHtml(markup) {
    const template = document.createElement('template');
    template.innerHTML = String(markup ?? '');
    const unsafe = new Set(['SCRIPT','IFRAME','OBJECT','EMBED','BASE','META','LINK','FOREIGNOBJECT']);
    const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_ELEMENT);
    const remove = [];
    while (walker.nextNode()) {
      const element = walker.currentNode;
      if (unsafe.has(element.tagName)) { remove.push(element); continue; }
      for (const attr of [...element.attributes]) {
        const name = attr.name.toLowerCase();
        const value = attr.value.trim();
        if (/^on[a-z]/.test(name) || ['srcdoc','srcset'].includes(name) ||
            (name === 'style' && /url\s*\(|expression\s*\(|@import/i.test(value)) ||
            (['href','src','action','formaction','xlink:href'].includes(name) &&
              (/^(?:javascript|vbscript)\s*:/i.test(value) ||
               (/^data\s*:/i.test(value) && !(name==='src' && /^data:image\/(?:png|jpeg|gif|webp);base64,/i.test(value)))))) {
          element.removeAttribute(attr.name);
        }
      }
    }
    remove.forEach(node => node.remove());
    return template.innerHTML;
  }

  const initials = name => String(name || 'SC').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  const paths = {
    soc1: {
      dashboard: 'Views/SOC1/dashboard.php', assigned: 'Views/SOC1/my-incidents.php', escalated: 'Views/SOC1/escalated-incidents.php', resolved: 'Views/SOC1/resolved-incidents.php',
      alerts: 'Views/SOC1/security-alerts.php', logs: 'Views/SOC1/log-explorer.php', assets: 'Views/SOC1/assets.php', profile: 'Views/SOC1/profile.php'
    },
    soc2: {
      dashboard: 'Views/SOC2/dashboard.php', assigned: 'Views/SOC2/assigned-incidents.php', escalated: 'Views/SOC2/escalated-incidents.php', resolved: 'Views/SOC2/resolved-incidents.php',
      logs: 'Views/SOC2/log-explorer.php', assets: 'Views/SOC2/assets.php', reports: 'Views/SOC2/reports.php', profile: 'Views/SOC2/profile.php', notifications: 'Views/SOC2/notifications.php',
      investigation: 'Views/SOC2/investigation.php', details: 'Views/SOC2/incident-details.php'
    },
    manager: {
      logs:'Views/Manager/log-explorer.php',assets:'Views/Manager/assets.php',
      dashboard: 'Views/Manager/dashboard.php', incidents: 'Views/Manager/incidents.php', escalated: 'Views/Manager/escalated-incidents.php', assignments: 'Views/Manager/assignments.php',
      team: 'Views/Manager/team.php', performance: 'Views/Manager/performance.php', profile: 'Views/Manager/profile.php', details: 'Views/Manager/incident-details.php'
    }
  };
  const labels = {
    agent: 'AI Agent',
    dashboard: 'Dashboard', assigned: 'Assigned Incidents', escalated: 'Escalated Incidents', resolved: 'Resolved Incidents', logs: 'Log Explorer', assets: 'Assets', reports: 'Reports & Analytics', profile: 'My Profile',
    alerts: 'Security Alerts', incidents: 'All Incidents', assignments: 'Assignments', team: 'Team', performance: 'Performance & Reports', notifications: 'Notifications', investigation: 'Investigation', details: 'Incident Details', 'alert-details': 'Alert Details'
  };
  const aliases = { 'my-incidents': 'assigned', 'escalated-incidents': 'escalated', 'resolved-incidents': 'resolved', 'log-explorer': 'logs', 'assets-users': 'assets', 'my-profile': 'profile' };
  const svg = {
    agent: '<rect x="5" y="5" width="14" height="14" rx="3"/><path d="M9 2v3m6-3v3M9 19v3m6-3v3M2 9h3m-3 6h3m14-6h3m-3 6h3M9 12h6m-3-3v6"/>',
    home: '<path d="m3 11 9-8 9 8M5 10v11h5v-7h4v7h5V10"/>',
    dashboard: '<rect x="3" y="12" width="4" height="9" rx="1"/><rect x="10" y="3" width="4" height="18" rx="1"/><rect x="17" y="8" width="4" height="13" rx="1"/>',
    assigned: '<path d="M8 3H5v18h14V7l-4-4H8Z"/><path d="M14 3v5h5M8 12h8M8 16h8"/>',
    escalated: '<path d="M9 5h12M9 12h12M9 19h12"/><circle cx="3.5" cy="5" r="1"/><circle cx="3.5" cy="12" r="1"/><circle cx="3.5" cy="19" r="1"/>',
    resolved: '<path d="m4 12 5 6L20 4"/>',
    logs: '<path d="M9 5h12M9 12h12M9 19h12"/><rect x="2" y="3.5" width="3" height="3" rx=".5"/><rect x="2" y="10.5" width="3" height="3" rx=".5"/><rect x="2" y="17.5" width="3" height="3" rx=".5"/>',
    assets: '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
    reports: '<path d="M4 21V11M10 21V3M16 21V8M22 21V15"/>',
    profile: '<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a8 8 0 0 1 16 0v2H4Z"/>',
    search: '<circle cx="10.5" cy="10.5" r="7.5"/><path d="m16 16 5 5"/>',
    bell: '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9M10 21h4M12 2V1"/>',
    chevron: '<path d="m6 9 6 6 6-6"/>',
    arrow: '<path d="M3 12h18m-6-6 6 6-6 6"/>',
    download: '<path d="M12 3v12m-5-5 5 5 5-5M3 16v5h18v-5"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6M17 2v6M3 11h18"/>',
    alerts: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3v.1"/>',
    alert: '<path d="m12 3 10 18H2L12 3Z"/><path d="M12 9v5m0 3v.1"/>',
    chart: '<path d="M12 3v9h9A9 9 0 1 1 12 3Z"/><path d="M15 2v7h7a9 9 0 0 0-7-7Z"/>',
    assignments: '<rect x="4" y="4" width="16" height="18" rx="2"/><path d="M9 2h6v5H9zM8 12h8M8 17h6"/>',
    team: '<circle cx="9" cy="7" r="3"/><path d="M2 21v-2a7 7 0 0 1 14 0v2M17 4a3 3 0 0 1 0 6M22 21v-2a7 7 0 0 0-4-6"/>',
    menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
    logout: '<path d="M9 3H3v18h6M10 12h12m-5-5 5 5-5 5"/>',
    close: '<path d="m5 5 14 14M19 5 5 19"/>'
  };
  function icon(name) {
    return '<svg class="vx-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (svg[name] || svg.assigned) + '</svg>';
  }
  let state = null;
  let unsubscribe = null;
  let documentBound = false;
  let searchSelection = -1;
  // The body starts in the shared theme before any role-specific scripts load.
  // Reveal the page only after its renderer has supplied the current records.
  const finishLoading = () => {
    if (document.body.dataset.socReady === '1' || document.querySelector('.startup-error:not(.vx-loading-error)')) {
      document.body.classList.remove('vx-page-loading');
      if (document.body.dataset.socReady === '1') document.querySelector('.vx-loading-error')?.remove();
      return true;
    }
    return false;
  };
  const readyObserver = new MutationObserver(() => {
    if (finishLoading()) readyObserver.disconnect();
  });
  readyObserver.observe(document.body, {
    attributes: true, attributeFilter: ['data-soc-ready'], childList: true, subtree: true
  });
  finishLoading();
  window.setTimeout(() => {
    if (!document.body.classList.contains('vx-page-loading')) { readyObserver.disconnect(); return; }
    document.body.classList.remove('vx-page-loading');
    if (!document.querySelector('.startup-error')) {
      const message = document.createElement('p');
      message.className = 'startup-error vx-loading-error';
      message.setAttribute('role', 'alert');
      message.textContent = 'This page is taking longer than expected to load. Refresh the page to try again.';
      (document.querySelector('.content, .page-content') || document.body).prepend(message);
    }
  }, 12000);
  const route = key => key === 'agent' ? url(paths[state.role].dashboard + '?agent=1') : url(paths[state.role][key] || paths[state.role].dashboard);
  function pageLabel() {
    if (new URLSearchParams(location.search).has('agent')) return labels.agent;
    if (state.role==='soc1' && state.page==='assigned') return 'Open Incidents';
    if (state.label) return state.label;
    if (state.role === 'soc1' && state.page === 'assets') return 'Assets';
    const pathname = decodeURIComponent(window.location.pathname).toLowerCase();
    const detail = pathname.endsWith('/alert-details.php') ? 'Alert Details'
      : pathname.endsWith('/incident-details.php') ? 'Incident Details'
        : pathname.endsWith('/investigation.php') ? 'Investigation' : '';
    return detail || labels[state.page] || 'Dashboard';
  }
  function incidentRoute(incident) {
    if (state.role === 'manager') return route('details') + '?incident=' + encodeURIComponent(incident.id);
    if (state.role === 'soc2') return route(incident.status !== 'Escalated to Manager' && window.SOCStore.canEditIncident(incident) ? 'investigation' : 'details') + '?incident=' + encodeURIComponent(incident.id);
    const terminal = /^(Resolved|Closed)$/.test(incident.status);
    if (incident.aiCreated && !terminal && !incident.escalationTarget && !incident.escalatedAt) {
      return route('dashboard') + '?agent=1&case=' + encodeURIComponent(incident.id);
    }
    return route(terminal ? 'resolved' : incident.escalationTarget || incident.escalatedAt ? 'escalated' : 'assigned') + '?incident=' + encodeURIComponent(incident.id);
  }
  function notificationRoute(item) {
    if (state.role === 'manager' && ['team', 'assignments'].includes(item.dest)) return route(item.dest);
    if (item.incidentId) {
      const incident = window.SOCStore.getCase(item.incidentId);
      if (incident) return incidentRoute(incident);
    }
    if (item.dest === 'profile') return route('profile');
    return route(state.role === 'soc2' ? 'notifications' : 'dashboard');
  }
  function navHtml() {
    const keys = state.role === 'soc2'
      ? ['dashboard', 'escalated', 'resolved', null, 'logs', 'assets', 'reports', 'profile']
      : state.role === 'soc1'
        ? ['dashboard', 'assigned', 'escalated', 'resolved', null, 'alerts', 'logs', 'assets', 'profile']
        : ['dashboard', 'incidents', 'escalated', null, 'assignments', 'team', 'performance', 'logs', 'assets', 'profile'];
    if (document.querySelector('[data-socipher-agent]')) keys.splice(1,0,'agent');
    const active = new URLSearchParams(location.search).has('agent') ? 'agent' : state.role === 'manager' && state.page === 'incidents' && new URLSearchParams(window.location.search).get('source') === 'manager' ? 'escalated' : state.page === 'investigation' || state.page === 'details' ? (state.role === 'soc2' ? 'assigned' : 'incidents') : state.page === 'alert-details' ? 'alerts' : state.page;
    return '<p class="vx-nav-label">OPERATIONS</p>' + keys.map(key => key === null ? '<div class="vx-nav-divider" aria-hidden="true"></div>' :
      '<a class="vx-nav-link' + (state.role === 'manager' && key === 'escalated' ? ' vx-manager-escalated' : '') + (key === active ? ' is-active' : '') + '" href="' + esc(route(key)) + '"' + (key === active ? ' aria-current="page"' : '') + '>' + icon(state.role === 'manager' && key === 'escalated' ? 'alert' : key) + '<span>' + esc(state.role==='soc1' && key==='assigned' ? 'Open Incidents' : labels[key]) + '</span>' + (key === active ? '<i class="vx-nav-dot" aria-hidden="true"></i>' : '') + '</a>').join('');
  }
  function closeMenus(except) {
    for (const [menuId, toggleId] of [['vxNotifications', 'vxNotificationToggle'], ['vxProfileDropdown', 'vxProfileToggle'], ['vxSearchResults', 'vxGlobalSearch']]) {
      if (menuId === except) continue;
      const menu = document.getElementById(menuId);
      if (menu) menu.hidden = true;
      document.getElementById(toggleId)?.setAttribute('aria-expanded', 'false');
    }
    if (except !== 'vxSearchResults') searchSelection = -1;
  }
  function toggleMenu(id, button) {
    const menu = document.getElementById(id);
    if (!menu) return;
    const open = menu.hidden;
    closeMenus(id);
    menu.hidden = !open;
    button.setAttribute('aria-expanded', String(open));
  }
  function shortTime(value) {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) return String(value || '');
    const minutes = Math.max(0, Math.floor((Date.now() - date.getTime()) / 60000));
    return minutes < 1 ? 'Just now' : minutes < 60 ? minutes + ' min ago' : minutes < 1440 ? Math.floor(minutes / 60) + ' hr ago' : date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: document.documentElement.dataset.timezone });
  }
  function refreshNotifications() {
    const items = window.SOCStore.getNotifications();
    const unread = items.filter(item => !item.read).length;
    const badge = document.getElementById('vxUnreadCount');
    if (badge) { badge.hidden = unread === 0; badge.textContent = unread > 9 ? '9+' : String(unread); }
    document.getElementById('vxNotificationToggle')?.setAttribute('aria-label', unread ? 'Notifications, ' + unread + ' unread' : 'Notifications');
    const list = document.getElementById('vxNotificationList');
    if (list) list.innerHTML = items.slice(0, 12).map(item => '<a class="vx-notification-item' + (item.read ? '' : ' is-unread') + '" href="' + esc(notificationRoute(item)) + '" data-vx-notification="' + esc(item.id) + '"><span class="vx-notification-dot" aria-hidden="true"></span><span><strong>' + esc(item.title) + '</strong><span>' + esc(item.body) + '</span><small>' + esc(shortTime(item.time)) + '</small></span></a>').join('') || '<p class="vx-dropdown-empty">You have no notifications.</p>';
    const readAll = document.getElementById('vxReadAllNotifications');
    if (readAll) readAll.disabled = unread === 0;
  }
  function searchRows(query) {
    const needle = query.trim().toLowerCase();
    if (!needle) return [];
    const store = window.SOCStore;
    const users = store.getUsers();
    const cases = store.getCases().filter(item => state.role !== 'soc2' || String(item.assignedUserId) === String(store.getProfile().id));
    const matches = value => String(value || '').toLowerCase().includes(needle);
    return [
      ...cases.filter(item => matches([item.id, item.title, item.asset].join(' '))).map(item => ({ title: item.title, detail: item.id + ' · ' + item.status, href: incidentRoute(item), icon: 'assigned' })),
      ...store.getAssets().filter(item => matches([item.name, item.hostname, item.ip].join(' '))).map(item => ({ title: item.name || item.hostname, detail: 'Asset · ' + (item.ip || 'Observed host'), href: route('assets') + '?search=' + encodeURIComponent(item.name || item.hostname || ''), icon: 'assets' }))
    ];
  }
  function renderSearch() {
    const input = document.getElementById('vxGlobalSearch');
    const list = document.getElementById('vxSearchResults');
    if (!input || !list) return;
    const rows = searchRows(input.value);
    searchSelection = -1;
    input.removeAttribute('aria-activedescendant');
    list.innerHTML = '<div class="vx-dropdown-heading">' + 'Incidents &amp; assets' + '</div>' + (rows.map((item, index) => '<a id="vxSearchResult' + index + '" class="vx-search-item" href="' + esc(item.href) + '"><span class="vx-search-item-icon">' + icon(item.icon) + '</span><span><strong>' + esc(item.title) + '</strong><small>' + esc(item.detail) + '</small></span>' + icon('arrow') + '</a>').join('') || '<p class="vx-dropdown-empty">' + (input.value.trim() ? 'No matching records.' : 'Search by ID or name.') + '</p>');
    closeMenus('vxSearchResults');
    list.hidden = false;
    input.setAttribute('aria-expanded', 'true');
  }
  function bindHeader(header, sidebar) {
    const notificationToggle = document.getElementById('vxNotificationToggle');
    notificationToggle.addEventListener('click', () => { refreshNotifications(); toggleMenu('vxNotifications', notificationToggle); });
    const profileToggle = document.getElementById('vxProfileToggle');
    profileToggle.addEventListener('click', () => toggleMenu('vxProfileDropdown', profileToggle));
    const logout = document.getElementById(state.role === 'manager' ? 'managerLogout' : 'logoutBtn');
    logout.dataset.bound = '1';
    logout.addEventListener('click', () => { void window.SOCStore.logout().catch(() => {}); });
    const notifyError = error => {
      const message = document.createElement('p'); message.className = 'toast error'; message.setAttribute('role', 'alert');
      message.textContent = error.message; document.body.append(message); setTimeout(() => message.remove(), 5000);
    };
    document.getElementById('vxReadAllNotifications').addEventListener('click', async event => {
      const button = event.currentTarget; button.disabled = true;
      try {
        for (const item of window.SOCStore.getNotifications().filter(item => !item.read)) await window.SOCStore.markNotificationRead(item.id);
        refreshNotifications();
      } catch (error) { notifyError(error); }
      finally { refreshNotifications(); }
    });
    document.getElementById('vxNotificationList').addEventListener('click', async event => {
      const link = event.target.closest('[data-vx-notification]');
      if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      try {
        const id = link.dataset.vxNotification;
        const item = window.SOCStore.getNotifications().find(n => String(n.id) === id);
        await window.SOCStore.markNotificationRead(id);
        if (item?.incidentId && !window.SOCStore.getCase(item.incidentId)) {
          notifyError(new Error('This incident is no longer accessible.'));
          return;
        }
        window.location.assign(item ? notificationRoute(item) : link.href);
      }
      catch (error) { notifyError(error); }
    });
    const input = document.getElementById('vxGlobalSearch');
    input.addEventListener('input', renderSearch);
    input.addEventListener('focus', renderSearch);
    input.addEventListener('keydown', event => {
      const list = document.getElementById('vxSearchResults');
      const rows = [...list.querySelectorAll('.vx-search-item')];
      if (event.key === 'Escape') { closeMenus(); return; }
      if (event.key === 'Enter') {
        const selected = rows[searchSelection < 0 ? 0 : searchSelection];
        if (selected) { event.preventDefault(); window.location.assign(selected.href); }
      }
      if (['ArrowDown', 'ArrowUp'].includes(event.key) && rows.length) {
        event.preventDefault(); list.hidden = false;
        searchSelection = (searchSelection + (event.key === 'ArrowDown' ? 1 : -1) + rows.length) % rows.length;
        rows.forEach((item, index) => item.classList.toggle('is-selected', index === searchSelection));
        input.setAttribute('aria-activedescendant', rows[searchSelection].id);
        rows[searchSelection].scrollIntoView({ block: 'nearest' });
      }
    });
    const menuButton = header.querySelector('.vx-menu-toggle');
    menuButton.addEventListener('click', () => {
      const open = document.body.classList.toggle('vx-sidebar-open');
      menuButton.setAttribute('aria-expanded', String(open));
    });
    sidebar.addEventListener('click', event => { if (event.target.closest('a')) document.body.classList.remove('vx-sidebar-open'); });
    if (!documentBound) {
      documentBound = true;
      document.addEventListener('click', event => {
        if (!event.target.closest('.vx-notify, .vx-profile-menu, .vx-search')) closeMenus();
      });
      document.addEventListener('keydown', event => {
        if (event.key === 'Escape') { closeMenus(); document.body.classList.remove('vx-sidebar-open'); }
      });
    }
  }
  function refresh() {
    if (!state) return;
    const profile = window.SOCStore.getProfile();
    if (!profile) return;
    document.querySelectorAll('[data-vx-profile-name]').forEach(node => { node.textContent = profile.name; });
    document.querySelectorAll('[data-vx-profile-role]').forEach(node => { node.textContent = profile.role; });
    document.querySelectorAll('[data-vx-profile-email]').forEach(node => { node.textContent = profile.email; });
    document.querySelectorAll('[data-vx-avatar]').forEach(node => { node.textContent = initials(profile.name); });
    const toggle = document.getElementById('vxProfileToggle');
    if (toggle) {
      toggle.setAttribute('aria-label', 'Account menu for ' + profile.name);
      // L1's existing profile form updates its avatar text directly.
      if (!toggle.querySelector('[data-vx-avatar]')) toggle.textContent = initials(profile.name);
    }
    refreshNotifications();
    const search = document.getElementById('vxSearchResults');
    if (search && !search.hidden) renderSearch();
  }
  function mount({ role, page, label } = {}) {
    role = role || window.SOCStore.roleKey(window.SOCStore.getProfile()?.role);
    if (!paths[role] || !window.SOCStore.getProfile()) return;
    page = aliases[page] || page || 'dashboard';
    if (state && document.querySelector('.vx-sidebar')) {
      state = { role, page, label };
      document.querySelector('.vx-nav').innerHTML = navHtml();
      document.querySelector('.vx-current-page').textContent = pageLabel();
      refresh();
      document.body.classList.add('vx-shell-ready');
      return;
    }
    state = { role, page, label };
    document.body.classList.add('vx-app');
    document.body.dataset.vxRole = role;
    document.querySelector('.main, .main-area').classList.add('vx-main');
    const sidebar = document.getElementById('vxSidebar');
    const header = document.querySelector('.vx-topbar');
    sidebar.querySelector('.vx-nav').innerHTML = navHtml();
    header.querySelector('.vx-current-page').textContent = pageLabel();
    header.querySelectorAll('[data-icon]').forEach(el => { el.outerHTML = icon(el.dataset.icon); });
    document.querySelector('.vx-sidebar-overlay').addEventListener('click', () => document.body.classList.remove('vx-sidebar-open'));
    bindHeader(header, sidebar);
    refresh();
    document.body.classList.add('vx-shell-ready');
    if (unsubscribe) unsubscribe();
    unsubscribe = window.SOCStore.subscribe(refresh);
  }
  window.SOCShell = Object.freeze({ mount, refresh, icon, safeHtml });
})();
