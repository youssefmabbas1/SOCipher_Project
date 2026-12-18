import { openActionDialog, closeActionDialog, openManagerEscalation, renderTimeline, pushEvent, setActionStatus } from "./investigation-controls.js";
import { renderAccess } from "../pages/access-view.js";

const endpointActions = {
  revoke: "Revoke active sessions",
  reset: "Reset password",
  mfa: "Secure account with MFA",
  block: "Block account",
};

function ensureAuthWorkspace() {
  if (document.getElementById("authWorkspace")) return;
  const content = document.querySelector(".content");
  if (!content) return;

  content.insertAdjacentHTML("beforeend", `
    <section id="authWorkspace" class="auth-workspace is-hidden">
      <header class="phish-hero">
        <div>
          <div class="phish-kicker" id="auth-kicker">Incidents</div>
          <h1 class="phish-title">
            <span class="phish-icon auth-icon" aria-hidden="true">👤</span>
            UNAUTHORIZED ACCESS INVESTIGATION
            <span id="auth-severity"></span>
          </h1>
          <div class="phish-meta">
            <span>Incident ID: <b id="auth-id"></b></span>
            <span>Reported: <b id="auth-reported"></b></span>
            <span>Status: <span id="auth-status"></span></span>
          </div>
        </div>
        <div class="phish-template">Unauthorized Access</div>
      </header>

      <div class="auth-intel" id="auth-intel"></div>

      <div class="auth-grid">
        <section class="phish-panel auth-main">
          <div class="auth-tabs" id="authTabs">
            <button type="button" class="active" data-auth-tab="signins">Sign-in Activity</button>
            <button type="button" data-auth-tab="account">Account Details</button>
            <button type="button" data-auth-tab="notes">Findings</button>
            <button type="button" data-auth-tab="timeline">Timeline of actions</button>
          </div>

          <div class="auth-tab-panel active" data-auth-panel="signins">
            <p class="helper" id="auth-activity-summary"></p>
            <dl id="auth-selected" class="auth-selected"></dl>
            <button type="button" class="btn secondary" id="authViewEvents" aria-haspopup="dialog" aria-controls="authSigninsModal">View activity log</button>
          </div>

          <div class="auth-tab-panel" data-auth-panel="account">
            <dl class="auth-kv" id="auth-fields"></dl>
          </div>

          <div class="auth-tab-panel" data-auth-panel="notes">
            <div class="phish-findings">
              <label for="authFindings">Investigation findings</label>
              <textarea class="field" id="authFindings" placeholder="Record access analysis, account impact and response recommendations."></textarea>
              <button class="btn" type="button" data-auth-action="save">Save Findings</button>
            </div>
          </div>

          <div class="auth-tab-panel" data-auth-panel="timeline">
            <ul class="phish-timeline-list" id="auth-timeline"></ul>
          </div>
        </section>

        <aside class="phish-panel auth-actions">
          <h2>Actions</h2>
          <p class="helper" id="auth-lab-status" role="status">Prepare a functional test account before taking action.</p>
          <div class="action-stack">
            <button type="button" class="primary" data-auth-action="prepare"><span class="sym">👤</span> Prepare Lab Account</button>
            <button type="button" class="primary" data-auth-action="review"><span class="sym">⌕</span> Review Activity</button>
            <button type="button" data-auth-action="revoke"><span class="sym">✕</span> Revoke active sessions</button>
            <button type="button" data-auth-action="reset"><span class="sym">🔑</span> Reset Password</button>
            <button type="button" data-auth-action="mfa"><span class="sym">🛡</span> Secure Account with MFA</button>
            <button type="button" data-auth-action="block"><span class="sym">🚫</span> Block Account</button>
            <button type="button" class="danger" data-auth-action="escalate"><span class="sym">⇧</span> Escalate to Manager</button>
          </div>
        </aside>
      </div>
    </section>

    <div class="users-modal" id="authSigninsModal" role="dialog" aria-modal="true" aria-labelledby="authLogTitle" hidden>
      <div class="users-card pcap-card">
        <div class="modal-header">
          <h3 id="authLogTitle">Access activity</h3>
          <button type="button" class="close-button" id="authSigninsClose" aria-label="Close">&times;</button>
        </div>
        <div class="net-logs-wrap">
          <table class="auth-logs">
            <thead>
                  <tr><th>Time</th><th>Account</th><th>Source IP</th><th>Result</th><th>Activity</th></tr>
                </thead>
            <tbody id="auth-signins-all"></tbody>
          </table>
        </div>
      </div>
    </div>
  `);
}

function renderAuthWorkspace(incident) {
  ensureAuthWorkspace();
  const playbook = incident.authPlaybook || {};
  const esc = window.esc;

  window.setText("auth-kicker", "Incidents  ›  " + incident.id);
  window.setText("auth-id", incident.id);
  window.setText("auth-reported", window.SOCStore.displayTime(incident.created));
  window.setHtml("auth-severity", window.severityBadge(incident.severity));
  window.setHtml("auth-status", window.statusBadge(incident.status));
  renderAccess(incident, value => window.SOCStore.displayTime(value) || "Not recorded");

  const findings = document.getElementById("authFindings");
  if (findings) findings.value = incident.notes || playbook.findings || "";

  renderTimeline("auth-timeline", incident);
  const prepared = incident.simulationPreparation;
  const ready = prepared?.labVersion === 2 && prepared?.verified === true;
  const lastResult = Object.values(incident.simulationExecutions || {}).filter(item=>item.labVersion===2).sort((a,b)=>String(b.executedAt).localeCompare(String(a.executedAt)))[0];
  window.setText("auth-lab-status", lastResult?.message || (ready
    ? "Lab identity ready · " + prepared.target + " · endpoint-02"
    : prepared?.message || "Prepare a local test account before executing account responses."));
  document.querySelectorAll("[data-auth-action]").forEach(button => {
    const done = {
      review: playbook.signinsReviewed,
      revoke: playbook.revokeRequested || playbook.sessionsRevoked,
      reset: Boolean(incident.accountResetRequests?.length),
      escalate: incident.status === "Escalated to Manager",
      save: Boolean(playbook.findings)
    }[button.dataset.authAction];
    const operation = endpointActions[button.dataset.authAction];
    if (button.dataset.authAction === "prepare") {
      setActionStatus(button, ready, "Account ready");
    } else if (operation) {
      const result = incident.simulationExecutions?.[operation];
      setActionStatus(button, Boolean(result || done),
        result?.labVersion === 2 ? (result.verified === true ? "Verified · enforced" : "Not verified") : "Previously requested");
    } else setActionStatus(button, done);
  });
}

function bindAuthWorkspace() {
  const root = document.getElementById("authWorkspace");
  if (!root || root.dataset.bound) return;
  root.dataset.bound = "1";
  document.getElementById("authViewEvents").onclick = () => openActionDialog("authSigninsModal");
  document.getElementById("authSigninsModal").addEventListener("keydown", event => {
    if (event.key === "Escape") closeActionDialog("authSigninsModal");
  });
  document.getElementById("authSigninsClose").onclick = () => closeActionDialog("authSigninsModal");
  root.addEventListener("click", async event => {
    const button = event.target.closest("[data-auth-action]");
    if (!button) return;
    let incident = window.currentIncident();
    if (!window.canInvestigate(incident)) { window.notify("Only the assigned analyst can update this active incident."); return; }
    const intel = incident.unauthorized || {};
    const action = button.dataset.authAction;
    const account = [intel.account, incident.user, incident.authPlaybook?.verifiedAccount].find(value =>
      typeof value === "string" && /^[\p{L}\p{N}_.@+\\-]{1,128}$/u.test(value.trim()) && !/^(unknown|none|null|-|n\/a|not recorded)$/i.test(value.trim()));
    if (action === "escalate") { openManagerEscalation(); return; }
    if (action === "prepare" || endpointActions[action]) {
      const preparing = action === "prepare";
      const prep = incident.simulationPreparation;
      if (!preparing && (prep?.labVersion !== 2 || prep.verified !== true)) { window.notify("Prepare Lab Account first."); return; }
      const operation = preparing ? "Prepare lab account" : endpointActions[action];
      const result = incident.simulationExecutions?.[operation];
      if (!preparing && result?.labVersion === 2 && result.verified === true && (!account || result.target === account.trim())) {
        window.notify(operation + " is already verified for this incident.");
        return;
      }
      const form = document.getElementById("incidentPasswordForm");
      form.dataset.simulationAction = operation;
      form.dataset.ticket = incident.id;
      document.getElementById("incidentPasswordTitle").textContent = operation;
      document.getElementById("confirmIncidentPasswordReset").textContent = preparing ? "Prepare lab account" : "Execute in lab";
      document.getElementById("incidentPasswordHelp").textContent = preparing
        ? "Create or verify an isolated lab identity and functional login session. No real account is accessed."
        : "Execute and verify this response against the prepared lab identity only.";
      document.getElementById("incidentPasswordAccount").textContent = account || "Not recorded";
      document.getElementById("verifiedAccountField").hidden = Boolean(account);
      const verified = document.getElementById("verifiedAccount");
      verified.value = "";
      verified.required = !account;
      document.getElementById("incidentPasswordReason").value = "";
      document.getElementById("incidentPasswordFeedback").textContent = "";
      openActionDialog("incidentPasswordModal");
      return;
    }
    incident.authPlaybook ||= {};
    if (action === "review") {
      if (["Assigned", "Escalated", "New"].includes(incident.status)) {
        try {
          await window.SOCStore.startInvestigation(incident.id);
          window.refreshSharedData();
          incident = window.currentIncident();
        } catch (error) { window.notify(error.message || "Unable to start investigation"); return; }
      }
      incident.authPlaybook ||= {};
      incident.authPlaybook.signinsReviewed = true;
      pushEvent(incident, "Access activity reviewed for " + (intel.account || intel.host || incident.id));
      document.querySelector("[data-auth-tab=signins]").click();
    }
    if (action === "save") {
      const findings = document.getElementById("authFindings").value.trim();
      if (!findings) { window.notify("Enter investigation findings before saving."); return; }
      incident.notes = findings;
      incident.authPlaybook.findings = findings;
      pushEvent(incident, "Unauthorized-access investigation findings saved");
    }
    if (!await window.SOC_APP.save()) return;
    window.fillInvestigation({ savedSection: action === "save" ? "access" : undefined });
    if (action === "review") openActionDialog("authSigninsModal");
    window.notify(action === "review" ? "Sign-in review recorded" : action === "save" ? "Investigation findings saved" : "Analyst action recorded");
  });
}


export { ensureAuthWorkspace, bindAuthWorkspace, renderAuthWorkspace };
