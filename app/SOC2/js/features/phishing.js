import { openActionDialog, closeActionDialog, openManagerEscalation, renderTimeline, pushEvent, setActionStatus, setChip, linkedLog, recorded } from "./investigation-controls.js";

function actualEmailHeaders(incident) {
  const phishing = incident.phishing || {};
  const candidates = [phishing.rawHeaders, phishing.headers, phishing.emailHeaders, phishing.sourceEmailHeaders, incident.rawHeaders, incident.emailHeaders];
  for (const value of candidates) {
    if (typeof value === "string" && value.trim()) return { text: value, source: "Stored email headers" };
    if (value && typeof value === "object" && !Array.isArray(value)) return { text: Object.entries(value).map(([key, val]) => key + ": " + String(val)).join("\n"), source: "Stored email headers" };
    if (Array.isArray(value) && value.length) return { text: value.map(row => typeof row === "string" ? row : [row.name || row.key, row.value].filter(Boolean).join(": ")).join("\n"), source: "Stored email headers" };
  }
  for (const file of incident.evidence || []) {
    if (!file || typeof file !== "object" || !(/\.eml$/i.test(file.name || file.fileName || "") || file.mimeType === "message/rfc822")) continue;
    try {
      const data = String(file.dataUrl || file.content || "");
      let raw;
      if (data.startsWith("data:")) {
        const comma = data.indexOf(",");
        raw = /;base64/i.test(data.slice(0, comma)) ? new TextDecoder().decode(Uint8Array.from(atob(data.slice(comma + 1)), char => char.charCodeAt(0))) : decodeURIComponent(data.slice(comma + 1));
      } else raw = data;
      const headers = raw.split(/\r?\n\r?\n/)[0];
      if (/^(?:[\w-]+):\s*.+/m.test(headers)) return { text: headers, source: "Attached email: " + (file.name || file.fileName || "Email") };
    } catch { /* Leave malformed attachments for the evidence viewer. */ }
  }
  const logs = window.SOCStore?.getLogs?.() || [];
  const linked = logs.find(log => String(log.id) === String(incident.logId || incident.sourceLogId || ""));
  const rawLog = linked?.rawMessage || linked?.content || linked?.message;
  const header = linked?.emailHeaders || linked?.rawHeaders || (typeof rawLog === "string" && /^(Received|Return-Path|From|Message-ID):/mi.test(rawLog) && /^(Subject|To|Date):/mi.test(rawLog) ? rawLog.split(/\r?\n\r?\n/)[0] : "");
  if (typeof header === "string" && header.trim()) return { text: header, source: "Linked email log headers" };
  return { text: "No email header has been attached to this incident. Upload the original .eml file or add the raw email headers to the incident evidence.", source: "Email headers unavailable" };
}

function accountEmail(incident) {
  return incident.affectedUserEmail || incident.userEmail || incident.user || "Not recorded";
}

function headerAuth(headers, key) {
  const unfolded = String(headers || "").replace(/\r?\n[ \t]+/g, " ");
  const direct = [...unfolded.matchAll(/^Authentication-Results:\s*(.*)$/gim)].pop();
  const arc = [...unfolded.matchAll(/^ARC-Authentication-Results:\s*(.*)$/gim)].pop();
  const source = (direct || arc || ["", unfolded])[1];
  const match = source.match(new RegExp("(?:^|[;\\s])" + key + "=([a-z]+)", "i"));
  const labels = { pass: "Pass", fail: "Fail", softfail: "Softfail", none: "None", neutral: "Neutral", temperror: "TempError", permerror: "PermError", bestguesspass: "Pass" };
  return match ? labels[match[1].toLowerCase()] || match[1] : "";
}

function phishingIntel(incident) {
  const data = incident.phishing || {};
  const live = linkedLog(incident)?.phishing || {};
  const headers = live.rawHeaders || data.rawHeaders || "";
  const to = data.to || live.to || accountEmail(incident);
  return {
    sender: data.sender || live.sender || "Not recorded", trusted: data.trusted,
    spf: recorded(data.spf) ? data.spf : headerAuth(headers, "spf") || live.spf || "Not recorded",
    dkim: recorded(data.dkim) ? data.dkim : headerAuth(headers, "dkim") || live.dkim || "Not recorded",
    dmarc: recorded(data.dmarc) ? data.dmarc : headerAuth(headers, "dmarc") || live.dmarc || "Not recorded",
    url: data.url || "", to,
    affectedUsersRecorded: Array.isArray(data.affectedUsers) || to !== "Not recorded",
    affectedUsers: Array.isArray(data.affectedUsers) ? data.affectedUsers : (to !== "Not recorded" ? [to] : []),
    subject: data.subject || "Not recorded",
    body: data.body || "No email body has been attached to this incident."
  };
}

function authClass(value) {
  const text = String(value).toLowerCase();
  if (text.includes("softfail") || (text.includes("fail") && !text.includes("pass"))) return "fail";
  if (text.includes("pass") || text.includes("ok")) return "pass";
  if (text.includes("none") || text.includes("not") || text.includes("missing") || text.includes("unknown")) return "missing";
  return "fail";
}

function ensurePhishingWorkspace() {
  if (document.getElementById("phishingWorkspace")) return;
  const content = document.querySelector(".content");
  if (!content) return;

  content.insertAdjacentHTML("beforeend", `
    <section id="phishingWorkspace" class="phish-workspace is-hidden">
      <header class="phish-hero">
        <div>
          <div class="phish-kicker" id="phish-kicker">Incidents</div>
          <h1 class="phish-title">
            <span class="phish-icon" aria-hidden="true">✉</span>
            PHISHING INVESTIGATION
            <span id="phish-severity"></span>
          </h1>
          <div class="phish-meta">
            <span>Incident ID: <b id="phish-id"></b></span>
            <span>Reported: <b id="phish-reported"></b></span>
            <span>Status: <span id="phish-status"></span></span>
          </div>
        </div>
        <div class="phish-template">Phishing Attack</div>
      </header>

      <div class="phish-grid">
        <div class="phish-intel">
          <article class="phish-card">
            <div class="phish-label">✉ Email Sender</div>
            <strong id="phish-sender"></strong>
            <div class="phish-sub" id="phish-sender-flag"></div>
          </article>
          <article class="phish-card"><div class="phish-label">🛡 SPF</div><strong id="phish-spf"></strong></article>
          <article class="phish-card"><div class="phish-label">🛡 DKIM</div><strong id="phish-dkim"></strong></article>
          <article class="phish-card"><div class="phish-label">🛡 DMARC</div><strong id="phish-dmarc"></strong></article>
          <article class="phish-card">
            <div class="phish-label">👥 Affected Users</div>
            <strong id="phish-affected-count"></strong>
            <div class="phish-sub">
              <button class="phish-link" type="button" id="phishViewUsers">View users</button>
            </div>
          </article>
        </div>
        <section class="phish-panel phish-email">
          <div class="auth-tabs" id="phishTabs" role="tablist" aria-label="Email investigation">
            <button type="button" class="active" data-phish-tab="email" role="tab" aria-selected="true">Email Preview</button>
            <button type="button" data-phish-tab="timeline" role="tab" aria-selected="false">Timeline of actions</button>
          </div>
          <div class="phish-tab-panel active action-scroll-panel" data-phish-panel="email" role="tabpanel">
            <div class="email-headers"><div>From: <b id="phish-from"></b></div><div>To: <b id="phish-to"></b></div><div>Subject: <b id="phish-subject-copy"></b></div></div>
            <div class="email-body" id="phish-body"></div>
          </div>
          <div class="phish-tab-panel action-scroll-panel" data-phish-panel="timeline" role="tabpanel"><ul class="phish-timeline-list" id="phish-timeline"></ul></div>
        </section>

        <aside class="phish-panel phish-actions">
          <h2>Actions</h2>
          <p class="helper" id="phish-lab-status" role="status">Prepare the local mailbox resource before taking action.</p>
          <div class="action-stack">
            <button type="button" class="primary" data-phish-action="prepare"><span class="sym">✉</span> Prepare Lab Email</button>
            <button type="button" class="primary" data-phish-action="headers"><span class="sym">⌕</span> Analyze Email Headers</button>
            <button type="button" data-phish-action="url"><span class="sym">🔗</span> Check URL (Threat Intel)</button>
            <button type="button" data-phish-action="quarantine"><span class="sym">🛡</span> Quarantine Email</button>
            <button type="button" data-phish-action="block"><span class="sym">🚫</span> Block sender domain</button>
            <button type="button" class="danger" data-phish-action="escalate"><span class="sym">⇧</span> Escalate to Manager</button>
          </div>

        </aside>
      </div>
    </section>

    <div class="users-modal" id="phishUsersModal" hidden>
      <div class="users-card">
        <div class="modal-header">
          <h3>Affected users</h3>
          <button type="button" class="close-button" id="phishUsersClose" aria-label="Close">&times;</button>
        </div>
        <ul id="phishUsersList"></ul>
      </div>
    </div>
  `);
}

function renderPhishingWorkspace(incident) {
  const intel = phishingIntel(incident);
  const playbook = incident.phishingPlaybook || {};
  window.setText("phish-kicker", "Incidents  ›  " + incident.id);
  window.setText("phish-id", incident.id);
  window.setText("phish-reported", window.SOCStore.displayTime(incident.created));
  window.setHtml("phish-severity", window.severityBadge(incident.severity));
  window.setHtml("phish-status", window.statusBadge(incident.status));
  window.setText("phish-sender", intel.sender);
  window.setText("phish-subject-copy", intel.subject);
  window.setText("phish-from", intel.sender);
  window.setText("phish-to", intel.to);
  window.setText("phish-affected-count", intel.affectedUsersRecorded ? intel.affectedUsers.length + (intel.affectedUsers.length === 1 ? " user" : " users") : "Not recorded");
  setChip("phish-sender-flag", intel.trusted === true ? '<span class="chip chip-ok">Trusted domain</span>' : intel.trusted === false ? '<span class="chip chip-danger">Not from trusted domain</span>' : '<span class="chip chip-warn">Domain trust not recorded</span>');
  for (const field of ["spf", "dkim", "dmarc"]) {
    const element = document.getElementById("phish-" + field);
    element.textContent = intel[field];
    element.className = authClass(intel[field]);
  }
  document.getElementById("phish-body").textContent = intel.body;
  renderTimeline("phish-timeline", incident);
  document.getElementById("phishUsersList").innerHTML = intel.affectedUsers.length ? intel.affectedUsers.map(user => "<li>" + window.esc(typeof user === "string" ? user : user.email || user.name || "Not recorded") + "</li>").join("") : '<li>No affected account recorded.</li>';
  const prepared = incident.simulationPreparation;
  const ready = prepared?.labVersion === 2 && prepared?.verified === true;
  const lastResult = Object.values(incident.simulationExecutions || {}).filter(item => item.labVersion === 2).sort((a,b) => String(b.executedAt).localeCompare(String(a.executedAt)))[0];
  window.setText("phish-lab-status", lastResult?.message || (ready
    ? "Lab mailbox prepared · endpoint-01. " + (prepared.senderKnown ? "Actual SMTP delivery and file verified." : "Sender unidentified; quarantine only.")
    : prepared?.message || "Prepare a harmless lab email before executing quarantine or sender blocking."));
  const simulated = {quarantine:"Quarantine email",block:"Block sender domain"};
  document.querySelectorAll("[data-phish-action]").forEach(button => {
    const key = button.dataset.phishAction;
    if (key === "prepare") {
      setActionStatus(button, ready, "Mailbox ready");
    } else if (simulated[key]) {
      const result = incident.simulationExecutions?.[simulated[key]];
      const legacy = key === "quarantine" ? playbook.quarantineRequested || playbook.quarantined : playbook.domainRequested || playbook.senderBlocked;
      setActionStatus(button, Boolean(result || legacy),
        result?.labVersion === 2 ? (result.verified === true ? (key === "block" ? "Verified · SMTP 550" : "Verified · file moved") : "Not verified") : "Previously requested");
    } else {
      setActionStatus(button, {headers:playbook.headersAnalyzed,url:playbook.urlChecked,escalate:incident.status === "Escalated to Manager"}[key]);
    }
  });
}

function bindPhishingWorkspace() {
  const root = document.getElementById("phishingWorkspace");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  document.getElementById("phishViewUsers").onclick = () => openActionDialog("phishUsersModal");
  document.getElementById("phishUsersClose").onclick = () => closeActionDialog("phishUsersModal");
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-phish-action]");
    if (!button) return;
    const incident = window.currentIncident();
    if (!window.canInvestigate(incident)) { window.notify("Only the assigned analyst can update this active incident."); return; }
    const action = button.dataset.phishAction;
    if (action === "escalate") { openManagerEscalation(); return; }
    if (action === "prepare") {
      if (button.disabled) return;
      button.disabled = true;
      try {
        const updated = await window.SOCStore.prepareEndpointSimulation(incident.id, {});
        const result = updated?.simulationPreparation;
        window.refreshSharedData();
        window.fillInvestigation();
        window.notify(result?.message || "Lab preparation could not be verified");
      } catch (error) { window.notify(error.message || "Lab preparation failed"); }
      finally { button.disabled = !window.canInvestigate(window.currentIncident()); }
      return;
    }
    if (action === "headers") {
      const headers = actualEmailHeaders(incident);
      incident.phishingPlaybook ||= {};
      incident.phishingPlaybook.headersAnalyzed = true;
      pushEvent(incident, "Email header review recorded");
      if (!await window.SOC_APP.save()) return;
      window.fillInvestigation();
      document.getElementById("emailHeadersContent").textContent = headers.text;
      document.getElementById("emailHeadersSource").textContent = headers.source;
      openActionDialog("emailHeadersModal");
      return;
    }
    incident.phishingPlaybook ||= {};
    if (action === "url") {
      window.open("https://www.virustotal.com/gui/home/url", "_blank", "noopener,noreferrer");
      incident.phishingPlaybook.urlChecked = true;
      pushEvent(incident, "Opened VirusTotal URL lookup");
    }
    if (action === "quarantine" || action === "block") {
      const operation = action === "quarantine" ? "Quarantine email" : "Block sender domain";
      const prep = incident.simulationPreparation;
      if (prep?.labVersion !== 2 || prep.verified !== true) { window.notify("Prepare Lab Email first."); return; }
      if (action === "block" && !prep.senderKnown) { window.notify("No recorded sender domain; quarantine only."); return; }
      if (button.disabled) return;
      button.disabled = true;
      try {
        const updated = await window.SOCStore.executeEndpointAction(incident.id, operation, {});
        const result = updated?.simulationExecutions?.[operation];
        window.refreshSharedData();
        window.fillInvestigation();
        window.notify(result?.message || operation + " not verified; inspect the endpoint state before retrying.");
      } catch (error) {
        window.notify(error.message || "Simulation action failed");
      } finally { button.disabled = !window.canInvestigate(window.currentIncident()); }
      return;
    }
    if (!await window.SOC_APP.save()) return;
    window.fillInvestigation();
    if (action !== "url") window.notify("Analyst action recorded");
  });
}


export { ensurePhishingWorkspace, bindPhishingWorkspace, renderPhishingWorkspace };
