import { startManagerPage } from "../shared/layout.js";
import "../../../Shared/js/evidence-view.js";
import {
  addManagerDecision,
  addManagerNote,
  assignIncident,
  getIncident,
  getProfile,
  SOC2_ANALYSTS,
  MANAGER_STATUS_OPTIONS,
  updateStatus,
  workflowSnapshot
} from "../shared/store.js";
import { esc, notify, setHtml, setText, severityBadge, statusBadge, formatStamp, withPending } from "../shared/ui.js";

let displayedWorkflow = null;

function selectedId() {
  return new URLSearchParams(window.location.search).get("incident");
}

function fillHistory(incident) {
  const notes = (incident.managerNotes || []).map(note => `
    <div class="note">
      <strong>${esc(note.author)}</strong> · <span class="muted">${esc(formatStamp(note.at))}</span>
      <div>${esc(note.text)}</div>
    </div>
  `);
  const decisions = (incident.managerDecisions || []).map(item => `
    <div class="note decision-card">
      <strong>${esc(item.decision)}</strong> · <span class="muted">${esc(formatStamp(item.at))} · ${esc(item.author)}</span>
      <div>${esc(item.rationale)}</div>
    </div>
  `);
  setHtml("manager-history", [...decisions, ...notes].join("") || "<p class='helper'>No manager notes or decisions yet.</p>");
}

function fillTimeline(incident) {
  const timeline = document.getElementById("inc-timeline");
  timeline.innerHTML = (incident.events || []).map(([time, event], index) => {
    const last = index === incident.events.length - 1 ? ' style="background:#f4a151"' : "";
    return `<li><span class="dot"${last}></span><span class="t">${esc(formatStamp(time))}</span><span class="event">${esc(event)}</span></li>`;
  }).join("") || "<li class='empty'>No history recorded.</li>";
}

function fillSelects(incident) {
  const analyst = document.getElementById("assign-analyst");
  const status = document.getElementById("change-status");
  analyst.innerHTML = `<option value="">Select SOC 2 analyst</option>` + SOC2_ANALYSTS.map(item =>
    `<option value="${esc(item.id)}"${String(item.id) === String(incident.assignedUserId) ? " selected" : ""}>${esc(item.name)}</option>`
  ).join("");
  status.innerHTML = MANAGER_STATUS_OPTIONS.map(item =>
    `<option${item === incident.status ? " selected" : ""}>${esc(item)}</option>`
  ).join("");
  // A legacy status remains visible in the incident header. Require an explicit new choice.
  status.value = incident.status;
}

function renderIncident({ preserveWorkflowControls = false } = {}) {
  const incident = getIncident(selectedId());
  const missing = document.getElementById("missing");
  const root = document.getElementById("details-root");
  if (!incident) {
    displayedWorkflow = null;
    missing.hidden = false;
    root.hidden = true;
    return;
  }
  missing.hidden = true;
  root.hidden = false;
  setText("page-title", `${incident.id} · ${incident.title}`);
  setText("page-sub", `${incident.category || "Security incident"} · last updated ${formatStamp(incident.updatedAt)}`);
  setHtml("page-status", statusBadge(incident.status));
  setText("inc-id", incident.id);
  setText("inc-title", incident.title);
  setHtml("inc-severity", severityBadge(incident.severity));
  setHtml("inc-status", statusBadge(incident.status));
  setText("inc-created", formatStamp(incident.created));
  setText("inc-updated", formatStamp(incident.updatedAt));
  setText("inc-deadline", formatStamp(incident.dueAt));
  setText("inc-alert", incident.alertId);
  setText("inc-asset", incident.asset);
  setText("inc-user", incident.user);
  setText("inc-assigned", incident.assigned);
  setText("inc-class", incident.classification);
  setText("inc-tier1", incident.tier1 || "No SOC 1 notes recorded.");
  setText("inc-findings", (incident.findings || []).join(" · ") || incident.notes || "No SOC 2 findings recorded.");
  if(document.getElementById('inc-evidence')) setText('inc-evidence','');
  const evidenceImage = document.getElementById("inc-evidence-image");
  window.SOCEvidence.render(evidenceImage, incident);
  window.SOCResolved.mount(incident, true);
  const actions = [...(Array.isArray(incident.actionsTaken) ? incident.actionsTaken : []), ...(incident.responseActions || [])];
  setText("inc-actions", actions.length ? actions.map(item => typeof item === "string" ? item : `${item.action || item.type || "Action"}: ${item.status || "Recorded"}`).join(" · ") : incident.actions || "No response actions recorded.");
  setText("inc-resolution", incident.resolution || "Not resolved.");
  setText("inc-source", `${incident.escalationSource} (${incident.escalated})`);
  setText("inc-reason", incident.escalationReason || incident.summary);
  setText("inc-next", incident.recommendedNextSteps || "None recorded.");
  fillHistory(incident);
  fillTimeline(incident);
  if (!preserveWorkflowControls) {
    fillSelects(incident);
    displayedWorkflow = workflowSnapshot(incident);
  }
}

function setFeedback(message, isError = false) {
  const node = document.getElementById("action-feedback");
  node.textContent = message;
  node.classList.toggle("error", isError);
}

function updateActionFields() {
  const action = document.getElementById("manager-action").value;
  document.getElementById("assignment-fields").hidden = action !== "assignment";
  document.getElementById("status-fields").hidden = action !== "status";
  document.getElementById("note-fields").hidden = action !== "note";
  document.getElementById("decision-type-fields").hidden = action !== "decision";
}

function bind() {
  if (document.body.dataset.detailsBound) return;
  document.body.dataset.detailsBound = "1";
  const actor = getProfile().name;
  document.getElementById("manager-action").addEventListener("change", updateActionFields);
  updateActionFields();
  document.getElementById("confirm-action").addEventListener("click", async () => {
    if (Number(document.body.dataset.managerSaving || 0)) return;
    const action = document.getElementById("manager-action").value;
    try {
      if (action === "assignment") {
        const analyst = document.getElementById("assign-analyst").value;
        if (!analyst) throw new Error("Select a SOC 2 analyst before assigning.");
        setFeedback("Saving assignment…");
        const updated = await withPending(document.querySelector(".content"), () => assignIncident(selectedId(), analyst, displayedWorkflow));
        renderIncident();
        setFeedback(`Assigned to ${updated.assigned}.`);
        notify(`Incident assigned to ${updated.assigned}`);
      } else if (action === "status") {
        const status = document.getElementById("change-status").value;
        setFeedback("Saving status…");
        await withPending(document.querySelector(".content"), () => updateStatus(selectedId(), status, displayedWorkflow));
        renderIncident();
        setFeedback(`Status updated to ${status}.`);
        notify(`Status updated to ${status}`);
      } else if (action === "note") {
        const text = document.getElementById("manager-note").value.trim();
        if (!text) throw new Error("Enter a management note first.");
        setFeedback("Saving management note…");
        await withPending(document.querySelector(".content"), () => addManagerNote(selectedId(), text, actor));
        document.getElementById("manager-note").value = "";
        renderIncident({ preserveWorkflowControls: true });
        setFeedback("Management note saved to the incident history.");
        notify("Management note recorded");
      } else if (action === "decision") {
        const decision = document.getElementById("decision-type").value;
        if (!decision) throw new Error("Select a management decision.");
        setFeedback("Saving management decision…");
        await withPending(document.querySelector(".content"), () => addManagerDecision(selectedId(), decision, "", actor));
        renderIncident({ preserveWorkflowControls: true });
        setFeedback("Management decision recorded.");
        notify("Management decision recorded");
      } else {
        throw new Error("Select an action to confirm.");
      }
    } catch (error) {
      setFeedback(error.message, true);
      notify(error.message, true);
    }
  });
}

function render() {
  renderIncident();
  bind();
}

void startManagerPage("incidents", render);
