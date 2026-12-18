import { openActionDialog, closeActionDialog, openManagerEscalation, openRateLimit, renderTimeline, pushEvent, setActionStatus, setChip, linkedLog, recorded, formatIncidentTime, timezoneLabel } from "./investigation-controls.js";

function networkIntel(incident) {
  const data = incident.network || {};
  const observed = linkedLog(incident) || {};
  const live = observed.network || {};
  const source = recorded(data.sourceIp) ? data.sourceIp : live.sourceIp || incident.ip || "Not recorded";
  const dest = recorded(data.destIp) ? data.destIp : live.destIp || observed.destinationIp || "Not recorded";
  const protocol = recorded(data.protocol) ? data.protocol : live.protocol || observed.protocol || "Not recorded";
  const structured = Array.isArray(live.logs) && live.logs.some(row => row && typeof row === "object");
  const stored = Array.isArray(data.logs) && data.logs.some(row => row && typeof row === "object") ? data.logs : [];
  return {
    source, sourceFlag: data.sourceFlag || "Incident source", dest, destLabel: data.destLabel || live.destLabel || incident.asset || "Not recorded", protocol,
    port: String(data.port || live.port || observed.destinationPort || "Not recorded"), portNote: data.portNote || "", attackType: incident.attackType || data.attackType || incident.category || "Network attack", attackNote: data.attackNote || "",
    volume: recorded(data.volume) ? data.volume : live.volume || "Not recorded", volumeNote: data.volumeNote || live.chartUnit || "",
    chartLabels: (Array.isArray(data.chartLabels) ? data.chartLabels : live.chartLabels || []),
    chartTimes: (Array.isArray(data.chartTimes) ? data.chartTimes : live.chartTimes || []),
    incoming: (Array.isArray(data.incoming) ? data.incoming : live.incoming || []),
    chartUnit: live.chartUnit || data.chartUnit || "",
    logs: stored.length ? stored : structured ? live.logs : []
  };
}

let chartObserver;
function renderTrafficChart(intel) {
  const host=document.getElementById("net-chart");
  chartObserver?.disconnect();
  if (!host) return;
  const {incoming}=intel;
  const local=Array.isArray(intel.chartTimes)&&intel.chartTimes.length===incoming.length&&incoming.length>0;
  const zone=local?timezoneLabel():"UTC";
  const labels=local ? intel.chartTimes.map(t=>window.SOCStore.displayTime(t,{hour:"2-digit",minute:"2-digit"})) : intel.chartLabels;
  const n=incoming.length;
  if (!n || labels.length!==n || !incoming.every(v=>Number.isFinite(v)&&v>=0)){
    host.textContent="No traffic series is available for this event.";
    return;
  }
  const max=Math.max(1,...incoming);
  const base=10**Math.floor(Math.log10(max/4));
  const step=Math.max(1,base*[1,2,5,10].find(v=>v*base>=max/4));
  const ticks=Math.max(1,Math.ceil(max/step)), top=step*ticks;
  const number=new Intl.NumberFormat("en",{notation:"compact",maximumFractionDigits:1});
  const draw=()=>{
    const w=Math.max(260,host.clientWidth),h=216,edge=w<420?38:52,bottom=h-32;
    const x=i=>n===1?w/2:edge+i*(w-2*edge)/(n-1);
    const y=v=>bottom-(bottom-24)*v/top;
    const path=values=>values.map((v,i)=>(i?"L":"M")+x(i).toFixed(2)+" "+y(v).toFixed(2)).join(" ");
    const line=(x1,y1,x2,y2,color,dash="")=>'<line x1="'+x1+'" y1="'+y1+'" x2="'+x2+'" y2="'+y2+'" stroke="'+color+'" stroke-dasharray="'+dash+'"/>';
    const text=(px,py,label,anchor="middle")=>'<text x="'+px+'" y="'+py+'" text-anchor="'+anchor+'" fill="currentColor" font-size="11">'+window.esc(String(label))+'</text>';
    const parts=['<svg role="img" aria-label="Hourly observed events in '+window.esc(zone)+'" viewBox="0 0 '+w+' '+h+'"><defs><linearGradient id="trafficFill" x2="0%" y2="100%"><stop stop-color="#38bdf8" stop-opacity=".26"/><stop offset="1" stop-color="#38bdf8" stop-opacity=".02"/></linearGradient></defs>'];
    for(let i=0;i<=ticks;i++){
      const py=y(step*i);
      parts.push(line(edge,py,w-edge,py,"#819bc440"),text(edge-9,py+4,number.format(step*i),"end"));
    }
    const divisions=w<385?2:w<590?4:6;
    const positions=new Set(Array.from({length:divisions+1},(_,i)=>Math.round(i*(n-1)/divisions)));
    for(const i of positions)parts.push(line(x(i),24,x(i),bottom,"#819bc41f"),text(x(i),h-10,labels[i]));
    if(n===25)parts.push(line(w/2,20,w/2,bottom,"#ac92fa","4 4"),text(w/2,13,"Detection hour"));
    if(n>1)parts.push('<path fill="url(#trafficFill)" d="'+path(incoming)+' L'+x(n-1)+' '+bottom+' L'+x(0)+' '+bottom+' Z"/>');
    if(incoming.some(v=>v>0))parts.push('<path fill="none" stroke="#38bdf8" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" d="'+path(incoming)+'"/>');
    incoming.forEach((v,i)=>{
      if(v>0)parts.push('<circle cx="'+x(i)+'" cy="'+y(v)+'" r="3.2" fill="#38bdf8" stroke="#102035"/>');
    });
    const span=(w-2*edge)/Math.max(1,n-1);
    labels.forEach((label,i)=>parts.push('<rect fill="transparent" x="'+(x(i)-span/2)+'" y="20" width="'+span+'" height="'+(bottom-16)+'"><title>'+window.esc(label)+ ' '+window.esc(zone)+' · '+incoming[i]+' observed</title></rect>'));
    host.innerHTML=parts.join("")+"</svg>";
  };
  draw();
  chartObserver=new ResizeObserver(draw);
  chartObserver.observe(host);
}

function ensureNetworkWorkspace() {
  if (document.getElementById("networkWorkspace")) return;
  const content = document.querySelector(".content");
  if (!content) return;

  content.insertAdjacentHTML("beforeend", `
    <section id="networkWorkspace" class="net-workspace is-hidden">
      <header class="phish-hero">
        <div>
          <div class="phish-kicker" id="net-kicker">Incidents</div>
          <h1 class="phish-title">
            <span class="phish-icon net-icon" aria-hidden="true">⬡</span>
            NETWORK ATTACK INVESTIGATION
            <span id="net-severity"></span>
          </h1>
          <div class="phish-meta">
            <span>Incident ID: <b id="net-id"></b></span>
            <span>Reported: <b id="net-reported"></b></span>
            <span>Status: <span id="net-status"></span></span>
          </div>
        </div>
        <div class="phish-template">Network Attack</div>
      </header>

      <div class="net-intel">
        <article class="phish-card net-card">
          <div class="phish-label">🌐 Source IP</div>
          <strong class="net-value" id="net-source"></strong>
          <div class="phish-sub" id="net-source-flag"></div>
        </article>
        <article class="phish-card net-card">
          <div class="phish-label">🖥 Destination IP</div>
          <strong class="net-value" id="net-dest"></strong>
          <div class="phish-sub" id="net-dest-label"></div>
        </article>
        <article class="phish-card net-card">
          <div class="phish-label">🔗 Port / Protocol</div>
          <strong class="net-value" id="net-protocol"></strong>
          <div class="phish-sub" id="net-port-note"></div>
        </article>
        <article class="phish-card net-card">
          <div class="phish-label">⚠ Attack Type</div>
          <strong class="net-value" id="net-attack"></strong>
          <div class="phish-sub" id="net-attack-note"></div>
        </article>
        <article class="phish-card net-card">
          <div class="phish-label">📈 Traffic Volume</div>
          <strong class="net-value" id="net-volume"></strong>
          <div class="phish-sub" id="net-volume-note"></div>
        </article>
      </div>

      <div class="net-grid">
        <aside class="phish-panel net-actions">
          <h2>Actions</h2>
          <p class="helper">IP blocking and rate limiting enforce persistent rules in the isolated lab firewall.</p>
          <div class="action-stack">
            <button type="button" class="primary" data-net-action="pcap"><span class="sym">⌕</span> Analyze Traffic (PCAP)</button>
            <button type="button" data-net-action="block"><span class="sym">🚫</span> Block source IP</button>
            <button type="button" data-net-action="ratelimit"><span class="sym">▥</span> Rate Limit</button>
            <button type="button" data-net-action="reputation"><span class="sym">🛡</span> Check Reputation</button>
            <button type="button" class="danger" data-net-action="escalate"><span class="sym">⇧</span> Escalate to Manager</button>
          </div>

        </aside>

        <section class="phish-panel net-logs-panel">
          <div class="auth-tabs" id="netTabs" role="tablist" aria-label="Network investigation">
            <button type="button" class="active" data-net-tab="traffic">Traffic Overview</button>
            <button type="button" data-net-tab="logs">Firewall Logs</button>
            <button type="button" data-net-tab="timeline">Timeline of actions</button>
          </div>
          <div class="phish-tab-panel active action-scroll-panel" data-net-panel="traffic">
          <p class="helper" id="net-chart-context"></p>
          <div class="net-legend">
            <span><i class="net-swatch in"></i> Observed events</span>
          </div>
          <div class="net-chart-wrap" id="net-chart"></div>
          </div>
          <div class="phish-tab-panel action-scroll-panel" data-net-panel="logs">
          <p class="helper" id="networkBlockContext">Recorded observations are preserved. New blocks and rate limits are enforced in the lab firewall; historical SIEM observations are unchanged.</p>
          <div class="net-logs-wrap">
            <table class="net-logs">
              <thead>
                <tr>
                  <th id="net-time-heading">Time</th>
                  <th>Source IP</th>
                  <th>Destination IP</th>
                  <th>Port</th>
                  <th>Protocol</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody id="net-logs"></tbody>
            </table>
          </div>
          </div>
          <div class="phish-tab-panel action-scroll-panel" data-net-panel="timeline">
            <ul class="phish-timeline-list" id="net-timeline"></ul>
          </div>
        </section>
      </div>
    </section>

    <div class="users-modal" id="netPcapModal" hidden>
      <div class="users-card pcap-card">
        <div class="modal-header">
          <h3>PCAP traffic analysis</h3>
          <button type="button" class="close-button" id="netPcapClose" aria-label="Close">&times;</button>
        </div>
        <p class="helper" id="net-pcap-summary"></p>
        <pre class="pcap-pre" id="net-pcap-body"></pre>
      </div>
    </div>
  `);
}

function renderNetworkWorkspace(incident) {
  ensureNetworkWorkspace();
  renderTimeline("net-timeline", incident);
  const intel = networkIntel(incident);
  const playbook = incident.networkPlaybook || {};
  const esc = window.esc;

  window.setText("net-kicker", "Incidents  ›  " + incident.id);
  window.setText("net-id", incident.id);
  window.setText("net-reported", window.SOCStore.displayTime(incident.created));
  window.setHtml("net-severity", window.severityBadge(incident.severity));
  window.setHtml("net-status", window.statusBadge(incident.status));
  window.setText("net-source", intel.source);
  window.setText("net-dest", intel.dest);
  window.setText("net-dest-label", intel.destLabel);
  window.setText("net-protocol", intel.protocol + "  /  Port " + intel.port);
  window.setText("net-port-note", intel.portNote);
  window.setText("net-attack", intel.attackType);
  window.setText("net-attack-note", intel.attackNote);
  window.setText("net-volume", intel.volume);
  window.setText("net-volume-note", intel.volumeNote);
  window.setText("net-time-heading", "Time (" + timezoneLabel(incident, "network") + ")");
  const trend = incident.network || {};
  window.setText("net-chart-context", trend.chartWindowStart && trend.chartWindowEnd
    ? formatIncidentTime(trend.chartWindowStart, incident, "network") + " — " + formatIncidentTime(trend.chartWindowEnd, incident, "network") + " (" + timezoneLabel(incident, "network") + ")" + (intel.chartUnit ? " · " + intel.chartUnit : "")
    : intel.chartUnit || trend.chartUnit || "");

  const reputation = incident.network?.reputation;
  const sourceChip = reputation
    ? '<span class="chip ' + (/malicious|suspicious/i.test(reputation) ? 'chip-danger' : 'chip-ok') + '">' + esc(reputation) + ' reputation</span>'
    : playbook.reputationChecked
    ? '<span class="chip chip-warn">Reputation lookup opened</span>'
    : '<span class="chip chip-danger">' + esc(intel.sourceFlag) + "</span>";
  setChip("net-source-flag", sourceChip);

  renderTrafficChart(intel);

  const logs = document.getElementById("net-logs");
  if (logs) {
    logs.innerHTML = !intel.logs.length ? '<tr><td colspan="6">No matching network observations were recorded.</td></tr>' : intel.logs.map(row => {
      // Show the response state without rewriting the original firewall observation.
      const action = row.action || "Observed";
      const tone = /block/i.test(action) ? "blocked" : "allowed";
      return "<tr>" +
        "<td>" + esc(formatIncidentTime(row.time, incident, "network")) + "</td>" +
        "<td>" + esc(row.source || row.sourceIp || "Not recorded") + "</td>" +
        "<td>" + esc(row.dest || row.destinationIp || "Not recorded") + "</td>" +
        "<td>" + esc(row.port || "Not recorded") + "</td>" +
        "<td>" + esc(row.protocol || "Not recorded") + "</td>" +
        '<td><span class="net-badge ' + tone + '" title="Original firewall observation: ' + esc(row.action || "Not recorded") + '">' + esc(action) + "</span></td>" +
        "</tr>";
    }).join("");
  }

  document.getElementById("net-pcap-summary").textContent = "Available traffic observations for this incident. A packet capture is shown only when one has been attached.";
  document.getElementById("net-pcap-body").textContent = incident.network?.pcapText || incident.network?.rawCapture || (intel.logs.length ? intel.logs.map(row => [row.time, row.source || row.sourceIp, "→", row.dest || row.destinationIp, row.port, row.protocol, row.action].filter(Boolean).join("  ")).join("\n") : "No packet capture or traffic observation has been attached.");

  document.querySelectorAll("[data-net-action]").forEach(button => {
    const done = {
      pcap: playbook.pcapAnalyzed,
      block: playbook.ipBlockRequested || playbook.ipBlocked,
      ratelimit: playbook.rateLimitExecution?.verified,
      reputation: playbook.reputationChecked,
      escalate: incident.status === "Escalated to Manager"
    }[button.dataset.netAction];
    if (button.dataset.netAction === "block") {
      const result = playbook.blockExecution;
      setActionStatus(button, Boolean(result || done),
        result?.verified === true ? "Rule verified" : result ? "Not verified" : "Request recorded");
    } else if (button.dataset.netAction === "ratelimit") {
      const result = playbook.rateLimitExecution;
      setActionStatus(button, result?.verified === true, result?.rate + " packets/sec · enforced");
      if (result && result.verified !== true) button.dataset.actionStatus = "Not verified";
    } else {
      setActionStatus(button, done, "Recorded");
    }
  });
}

function bindNetworkWorkspace() {
  const root = document.getElementById("networkWorkspace");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  document.getElementById("netPcapClose").onclick = () => closeActionDialog("netPcapModal");
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-net-action]");
    if (!button) return;
    const incident = window.currentIncident();
    if (!window.canInvestigate(incident)) { window.notify("Only the assigned analyst can update this active incident."); return; }
    const intel = networkIntel(incident);
    const action = button.dataset.netAction;
    if (action === "escalate") { openManagerEscalation(); return; }
    if (action === "pcap") {
      incident.networkPlaybook ||= {};
      incident.networkPlaybook.pcapAnalyzed = true;
      pushEvent(incident, "Traffic analysis review recorded");
      if (!await window.SOC_APP.save()) return;
      window.fillInvestigation();
      openActionDialog("netPcapModal");
      return;
    }
    incident.networkPlaybook ||= {};
    if (action === "block") {
      if (button.disabled) return;
      if (intel.source === "Not recorded") { window.notify("A source IP is required before blocking."); return; }
      button.disabled = true;
      try {
        const updated = await window.SOCStore.executeNetworkBlock(incident.id);
        window.refreshSharedData();
        window.fillInvestigation();
        const result = updated?.networkPlaybook?.blockExecution || window.currentIncident()?.networkPlaybook?.blockExecution;
        window.notify(result?.verified === true
          ? "IP block rule executed and verified in the simulation firewall"
          : "Firewall rule execution could not be verified");
      } catch (error) {
        window.notify(error.message || "Firewall execution failed");
      } finally {
        button.disabled = false;
      }
      return;
    }
    if (action === "reputation") {
      window.open("https://www.virustotal.com/gui/home/url", "_blank", "noopener,noreferrer");
      incident.networkPlaybook.reputationChecked = true;
      pushEvent(incident, "Opened VirusTotal reputation lookup for " + intel.source);
    }
    if (action === "ratelimit") {
      openRateLimit(incident, intel.source);
      return;
    }
    if (!await window.SOC_APP.save()) return;
    window.fillInvestigation();
  });
}


export { ensureNetworkWorkspace, bindNetworkWorkspace, renderNetworkWorkspace };
