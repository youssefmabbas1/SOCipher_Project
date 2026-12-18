function ensureActionDialogs() {
  if (document.getElementById("managerEscalationModal")) return;
  document.body.insertAdjacentHTML("beforeend", `
    <div class="users-modal" id="managerEscalationModal" hidden role="dialog" aria-modal="true" aria-labelledby="managerEscalationTitle">
      <form class="users-card action-dialog" id="managerEscalationForm">
        <div class="modal-header"><h3 id="managerEscalationTitle">Escalate to SOC Manager</h3><button type="button" class="close-button" data-close-dialog="managerEscalationModal" aria-label="Close">&times;</button></div>
        <label for="managerEscalationReason">Reason for management review</label>
        <textarea class="field" id="managerEscalationReason" required maxlength="4000"></textarea>
        <p class="helper action-feedback" id="managerEscalationFeedback" role="status"></p>
        <div class="right"><button type="button" class="btn secondary" data-close-dialog="managerEscalationModal">Cancel</button><button type="submit" class="btn danger" id="confirmManagerEscalation">Escalate to Manager</button></div>
      </form>
    </div>
    <div class="users-modal" id="emailHeadersModal" hidden role="dialog" aria-modal="true" aria-labelledby="emailHeadersTitle">
      <div class="users-card action-dialog header-dialog"><div class="modal-header"><h3 id="emailHeadersTitle">Email headers</h3><button type="button" class="close-button" data-close-dialog="emailHeadersModal" aria-label="Close">&times;</button></div><p class="helper" id="emailHeadersSource"></p><pre class="pcap-pre" id="emailHeadersContent"></pre></div>
    </div>
    <div class="users-modal" id="incidentPasswordModal" hidden role="dialog" aria-modal="true" aria-labelledby="incidentPasswordTitle">
      <form class="users-card action-dialog" id="incidentPasswordForm">
        <div class="modal-header"><h3 id="incidentPasswordTitle">Employee password reset</h3><button type="button" class="close-button" data-close-dialog="incidentPasswordModal" aria-label="Close">&times;</button></div>
        <p>Affected account: <strong id="incidentPasswordAccount"></strong></p>
        <label id="verifiedAccountField" hidden>Analyst-verified account
          <input id="verifiedAccount" class="field" maxlength="128" autocomplete="off">
        </label>
        <p class="helper" id="incidentPasswordHelp">This action affects only the functional test identity on endpoint-02.</p>
        <label for="incidentPasswordReason">Reason for simulation action</label><textarea class="field" id="incidentPasswordReason" required maxlength="2000"></textarea>
        <p class="helper action-feedback" id="incidentPasswordFeedback" role="status"></p>
        <div class="right"><button type="button" class="btn secondary" data-close-dialog="incidentPasswordModal">Cancel</button><button type="submit" class="btn" id="confirmIncidentPasswordReset">Execute in simulation</button></div>
      </form>
    </div>
    <div class="users-modal" id="networkRateLimitModal" hidden role="dialog" aria-modal="true" aria-labelledby="networkRateLimitTitle" aria-describedby="networkRateLimitHelp">
      <form class="users-card action-dialog" id="networkRateLimitForm" novalidate>
        <div class="modal-header"><h3 id="networkRateLimitTitle">Rate Limit</h3><button type="button" class="close-button" data-close-dialog="networkRateLimitModal" aria-label="Close">&times;</button></div>
        <p>Affected source IP: <strong id="networkRateLimitSource"></strong></p>
        <label for="networkRateLimitValue">Maximum packets per second</label>
        <input class="field" id="networkRateLimitValue" type="number" min="1" max="1000" step="1" inputmode="numeric" required aria-describedby="networkRateLimitHelp networkRateLimitFeedback">
        <p class="helper" id="networkRateLimitHelp">Enter a whole number between 1 and 1,000. Excess packets are dropped by the lab firewall. A blocked IP remains blocked.</p>
        <p class="helper action-feedback" id="networkRateLimitFeedback" role="status" aria-live="polite"></p>
        <div class="right"><button type="button" class="btn secondary" data-close-dialog="networkRateLimitModal">Cancel</button><button type="submit" class="btn" id="confirmNetworkRateLimit">Apply Rate Limit</button></div>
      </form>
    </div>`);
  document.addEventListener("click", event => {
    const close = event.target.closest("[data-close-dialog]");
    if (close) closeActionDialog(close.dataset.closeDialog);
    if (event.target.classList.contains("users-modal")) closeActionDialog(event.target.id);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape") document.querySelectorAll(".users-modal:not([hidden])").forEach(modal => closeActionDialog(modal.id));
    if (event.key === "Tab") {
      const modal = document.getElementById("networkRateLimitModal");
      if (!modal || modal.hidden) return;
      const focusable = [...modal.querySelectorAll("button:not(:disabled), input:not(:disabled)")];
      const first = focusable[0], last = focusable.at(-1);
      if (event.shiftKey && (document.activeElement === first || !modal.contains(document.activeElement))) {
        event.preventDefault(); last?.focus();
      } else if (!event.shiftKey && (document.activeElement === last || !modal.contains(document.activeElement))) {
        event.preventDefault(); first?.focus();
      }
    }
  });
  document.getElementById("networkRateLimitForm").addEventListener("submit", async event => {
    event.preventDefault();
    const form = event.currentTarget;
    const modal = document.getElementById("networkRateLimitModal");
    const input = document.getElementById("networkRateLimitValue");
    const feedback = document.getElementById("networkRateLimitFeedback");
    const submit = document.getElementById("confirmNetworkRateLimit");
    if (submit.disabled) return;
    const incident = window.currentIncident();
    feedback.textContent = "";
    input.removeAttribute("aria-invalid");
    if (!window.canInvestigate(incident) || form.dataset.ticket !== incident?.id) {
      feedback.textContent = "Reopen the assigned active incident to continue.";
      return;
    }
    const rate = input.valueAsNumber;
    if (!input.validity.valid || !Number.isInteger(rate) || rate < 1 || rate > 1000) {
      input.setAttribute("aria-invalid", "true");
      feedback.textContent = "Enter a whole number from 1 to 1,000.";
      input.focus();
      return;
    }
    submit.disabled = true;
    input.disabled = true;
    modal.dataset.pending = "true";
    form.setAttribute("aria-busy","true");
    submit.textContent = "Applying…";
    let success = false;
    try {
      const updated = await window.SOCStore.executeNetworkRateLimit(incident.id, rate);
      const result = updated?.networkPlaybook?.rateLimitExecution;
      if (updated?.id !== incident.id || result?.verified !== true || result.rate !== rate) {
        feedback.textContent = "Rate Limit could not be verified. Check the firewall and retry.";
      } else {
        success = true;
      }
      window.refreshSharedData();
      window.fillInvestigation();
    } catch (error) {
      feedback.textContent = error.message || "Firewall execution failed.";
    } finally {
      delete modal.dataset.pending;
      form.removeAttribute("aria-busy");
      submit.disabled = false;
      input.disabled = false;
      submit.textContent = "Apply Rate Limit";
    }
    if (success) {
      closeActionDialog("networkRateLimitModal");
      window.notify("Rate Limit enforced and saved: " + rate + " packets/sec");
    }
  });
  document.getElementById("managerEscalationForm").addEventListener("submit", async event => {
    event.preventDefault();
    const incident = window.currentIncident();
    const feedback = document.getElementById("managerEscalationFeedback");
    const reason = document.getElementById("managerEscalationReason").value.trim();
    if (!window.canInvestigate(incident)) { feedback.textContent = "Only the assigned analyst can escalate this active incident."; return; }
    if (!reason) { feedback.textContent = "Enter a reason for the escalation."; return; }
    const submit = document.getElementById("confirmManagerEscalation");
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      const notes = document.getElementById("editNotes")?.value.trim();
      if (notes && notes !== (incident.notes || "")) await window.SOCStore.patchIncident(incident.id, { notes });
      const saved = await window.SOCStore.escalateToManager(incident.id, reason);
      if (saved?.id !== incident.id || saved.status !== "Escalated to Manager") {
        throw new Error("Escalation could not be confirmed. Refresh the incident to check its status.");
      }
      window.go("escalated");
    } catch (error) {
      submit.disabled = false;
      feedback.textContent = error.message || "The escalation was not saved.";
    }
  });
  document.getElementById("incidentPasswordForm").addEventListener("submit", async event => {
    event.preventDefault();
    const incident = window.currentIncident();
    const feedback = document.getElementById("incidentPasswordFeedback");
    const reason = document.getElementById("incidentPasswordReason").value.trim();
    const submit = document.getElementById("confirmIncidentPasswordReset");
    if (submit.disabled) return;
    submit.disabled = true;
    try {
      if (!reason) throw new Error("Enter a reason for the action.");
      const form = event.currentTarget;
      if (!window.canInvestigate(incident) || form.dataset.ticket !== incident?.id) throw new Error("Reopen the assigned active incident to continue.");
      const verified = document.getElementById("verifiedAccount").value.trim();
      const operation = form.dataset.simulationAction;
      if (!operation) throw new Error("Choose an account simulation action.");
      const preparing = operation === "Prepare lab account";
      const updated = preparing
        ? await window.SOCStore.prepareEndpointSimulation(incident.id, {reason,verifiedAccount:verified})
        : await window.SOCStore.executeEndpointAction(incident.id, operation, {reason,verifiedAccount:verified});
      const result = preparing ? updated?.simulationPreparation : updated?.simulationExecutions?.[operation];
      window.refreshSharedData();
      closeActionDialog("incidentPasswordModal");
      window.fillInvestigation();
      window.notify(result?.message || operation + " not verified; inspect endpoint state before retrying.");
    } catch (error) { feedback.textContent = error.message; }
    finally { submit.disabled = false; }
  });
}

let actionDialogTrigger;

function openActionDialog(id) {
  actionDialogTrigger = document.activeElement;
  const dialog = document.getElementById(id);
  dialog.hidden = false;
  dialog.querySelector("textarea, .close-button, button")?.focus();
}
function closeActionDialog(id) {
  const dialog = document.getElementById(id);
  if (!dialog || dialog.hidden || dialog.dataset.pending === "true") return;
  dialog.hidden = true;
  actionDialogTrigger?.focus();
}
function openRateLimit(incident, source) {
  if (!window.canInvestigate(incident)) { window.notify("Only the assigned analyst can update this active incident."); return; }
  if (!recorded(source)) { window.notify("A source IP is required before setting a rate limit."); return; }
  ensureActionDialogs();
  const form = document.getElementById("networkRateLimitForm");
  const input = document.getElementById("networkRateLimitValue");
  form.dataset.ticket = incident.id;
  document.getElementById("networkRateLimitSource").textContent = source;
  const previous = incident.networkPlaybook?.rateLimitExecution?.rate;
  input.value = Number.isInteger(previous) && previous >= 1 && previous <= 1000 ? String(previous) : "10";
  input.removeAttribute("aria-invalid");
  document.getElementById("networkRateLimitFeedback").textContent = "";
  openActionDialog("networkRateLimitModal");
  input.focus();
  input.select();
}
function openManagerEscalation() {
  const incident = window.currentIncident();
  if (!window.canInvestigate(incident)) { window.notify("Only the assigned analyst can escalate this active incident."); return; }
  ensureActionDialogs();
  document.getElementById("managerEscalationReason").value = document.getElementById("editNotes")?.value || incident.managerEscalationReason || incident.notes || "";
  document.getElementById("managerEscalationFeedback").textContent = "";
  openActionDialog("managerEscalationModal");
}


function renderTimeline(targetId, incident) {
  const list = document.getElementById(targetId);
  if (!list) return;
  const rows = (incident.events || []).map(event => Array.isArray(event) ? event : [event.at || event.time || "", [event.actor, event.action || event.text].filter(Boolean).join(" — ")]);
  list.innerHTML = rows.length ? rows.map(([time, text]) => '<li><span class="phish-time">' + window.esc(window.SOCStore.displayTime(time)) + '</span><span class="phish-dot ' + timelineTone(text) + '"></span><span>' + window.esc(text) + '</span></li>').join("") : '<li class="helper">No activity recorded.</li>';
}

function linkedLog(incident) {
  const ids = new Set([incident.logId, incident.sourceLogId].filter(Boolean).map(String));
  return (window.SOCStore?.getLogs?.() || []).find(log => ids.has(String(log.id))) || null;
}

function recorded(value) {
  return value && !/^(unknown|not recorded)$/i.test(String(value).trim());
}

function stamp() {
  return new Date().toISOString();
}

function timezoneLabel() {
  return window.SOCStore.getSettings().timezone || "Africa/Cairo";
}

function formatIncidentTime(value, incident, category, twelveHour = false) {
  if (!value) return "Not recorded";
  return window.SOCStore.displayTime(value, {
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
    ...(twelveHour ? {hourCycle:"h12"} : {})
  });
}

function pushEvent(incident, action) {
  incident.events = incident.events || [];
  const text = window.SOC_APP.profile.name + " — " + action;
  incident.events.push([stamp(), text]);
  if (/requested|request recorded|block recorded/i.test(action)) (incident.actionsTaken ||= []).push(text);
}

function timelineTone(text) {
  const value = String(text).toLowerCase();
  if (value.includes("malicious") || value.includes("fail") || value.includes("phish")) return "bad";
  if (value.includes("quarantine") || value.includes("block") || value.includes("saved") || value.includes("created") || value.includes("revok") || value.includes("reset") || value.includes("notif") || value.includes("escalat") || value.includes("reviewed")) return "ok";
  if (value.includes("ongoing") || value.includes("started")) return "pending";
  return "";
}

function setChip(target, html) {
  const element = document.getElementById(target);
  if (element) element.innerHTML = html;
}

function setActionStatus(button, recorded, label = "Recorded") {
  button.classList.toggle("is-done", Boolean(recorded));
  if (recorded) button.dataset.actionStatus = label;
  else delete button.dataset.actionStatus;
}

function setupEvidenceTabs(type) {
  const strip = document.getElementById(type+"Tabs");
  if (!strip || strip.dataset.bound) return;
  strip.dataset.bound="1";
  strip.setAttribute("role","tablist");
  const tabs=Array.from(strip.querySelectorAll("button"));
  const panels=tabs.map(tab=>{
    const name=tab.getAttribute("data-"+type+"-tab");
    const panel=strip.parentElement.querySelector('[data-'+type+'-panel="'+name+'"]');
    tab.id=type+"-tab-"+name;
    panel.id=type+"-panel-"+name;
    tab.setAttribute("role","tab");
    tab.setAttribute("aria-controls",panel.id);
    panel.setAttribute("role","tabpanel");
    panel.setAttribute("aria-labelledby",tab.id);
    panel.classList.add("action-scroll-panel");
    panel.tabIndex=0;
    return panel;
  });
  function activate(current) {
    tabs.forEach((tab,i)=>{
      const active=i===current;
      tab.classList.toggle("active",active);
      tab.setAttribute("aria-selected",String(active));
      tab.tabIndex=active?0:-1;
      panels[i].classList.toggle("active",active);
      panels[i].hidden=!active;
    });
  }
  tabs.forEach((tab,i)=>{
    tab.onclick=()=>activate(i);
    tab.onkeydown=event=>{
      const index={ArrowLeft:(i+tabs.length-1)%tabs.length,ArrowRight:(i+1)%tabs.length,Home:0,End:tabs.length-1}[event.key];
      if(index===undefined)return;
      event.preventDefault(); activate(index); tabs[index].focus();
    };
  });
  activate(0);
}


export { ensureActionDialogs, openActionDialog, closeActionDialog, openManagerEscalation, openRateLimit, renderTimeline, linkedLog, recorded, stamp, timezoneLabel, formatIncidentTime, pushEvent, setChip, setActionStatus, setupEvidenceTabs };
