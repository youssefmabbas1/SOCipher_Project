import { startManagerPage } from "../shared/layout.js";
import { analystWorkload, assignIncident, closeUnassignedIncident, getCases, getIncident, workflowSnapshot, isActive, isUnassigned, isPendingAssignment, isL2Incident, SOC2_ANALYSTS } from "../shared/store.js";
import { detailsUrl, emptyRow, esc, formatStamp, notify, severityBadge, statusBadge, withPending } from "../shared/ui.js";

const reassignmentSnapshots = new Map();
const reassignmentDrafts = new Map();

const state = { incidentId: "", analyst: "", workflow: null };

function selectedClass(id) {
  return state.incidentId === id ? " is-selected" : "";
}

function renderTables() {
  const cases = getCases();
  const unassigned = cases.filter(isPendingAssignment);
  const assigned = cases.filter(incident => isActive(incident) && isL2Incident(incident) && !isUnassigned(incident));
  if (state.incidentId && !unassigned.some(incident => incident.id === state.incidentId)) {
    state.incidentId = "";
    state.workflow = null;
    setFeedback("The selected incident is no longer available for assignment. Select another incident.", true);
  }

  document.querySelector("#unassigned-table tbody").innerHTML = unassigned.map(incident => `
    <tr class="severity-${esc(incident.severity.toLowerCase())}${selectedClass(incident.id)}" data-select="${esc(incident.id)}">
      <td>${esc(incident.id)}</td>
      <td>${esc(incident.title)}</td>
      <td>${severityBadge(incident.severity)}</td>
      <td>${statusBadge(incident.status)}</td>
      <td>${esc(formatStamp(incident.dueAt))}</td>
      <td><button class="btn secondary" type="button" data-close-unassigned="${esc(incident.id)}">Close</button></td>
    </tr>
  `).join("") || emptyRow(6, "No unassigned active incidents.");

  reassignmentSnapshots.clear();
  document.querySelector("#assigned-table tbody").innerHTML = assigned.map(incident => {
    reassignmentSnapshots.set(incident.id, workflowSnapshot(incident));
    return `
    <tr>
      <td><a class="link" href="${detailsUrl(incident.id)}">${esc(incident.id)}</a></td>
      <td>${esc(incident.title)}</td>
      <td>${severityBadge(incident.severity)}</td>
      <td>${statusBadge(incident.status)}</td>
      <td>${esc(formatStamp(incident.dueAt))}</td>
      <td><div class="reassign-controls">
        <select class="field" data-reassign="${esc(incident.id)}" aria-label="Reassign ${esc(incident.id)}" ${SOC2_ANALYSTS.length ? "" : "disabled"}>
          <option value="">Select SOC 2 analyst</option>
          ${SOC2_ANALYSTS.map(analyst => `<option value="${esc(analyst.id)}" ${String(reassignmentDrafts.get(incident.id) ?? incident.assignedUserId) === String(analyst.id) ? "selected" : ""}>${esc(analyst.name)} (${analystWorkload(analyst.id).active} active)</option>`).join("")}
        </select>
        <button class="btn secondary" type="button" data-save-reassignment="${esc(incident.id)}" ${SOC2_ANALYSTS.length ? "" : "disabled"}>Save</button>
      </div></td>
    </tr>`;
  }).join("") || emptyRow(6, "No currently assigned active incidents.");

  document.getElementById("analyst-list").innerHTML = SOC2_ANALYSTS.map(analyst => {
    const load = analystWorkload(analyst.id);
    const selected = String(state.analyst) === String(analyst.id) ? " is-selected" : "";
    return `
      <button type="button" class="analyst-option${selected}" data-analyst="${esc(analyst.id)}">
        <span>
          <strong>${esc(analyst.name)}</strong>
          <div class="meta">${esc(analyst.role)}</div>
        </span>
        <span>${load.active} active</span>
      </button>
    `;
  }).join("");
  document.querySelectorAll("#unassigned-table [data-select]").forEach(row => {
    row.tabIndex = 0;
    row.setAttribute("aria-selected", String(state.incidentId === row.dataset.select));
  });
  document.querySelectorAll("[data-analyst]").forEach(button => {
    button.setAttribute("aria-pressed", String(String(state.analyst) === String(button.dataset.analyst)));
  });
  const confirm = document.getElementById("confirm-assign");
  if (confirm) confirm.disabled = !state.incidentId || !state.analyst || Number(document.body.dataset.managerSaving || 0) > 0;
}

function toggleIncident(id, preserveFocus = false) {
  const selected = state.incidentId === id;
  state.incidentId = selected ? "" : id;
  state.workflow = selected ? null : workflowSnapshot(getIncident(id));
  setFeedback(selected ? "Incident selection cleared." : id + " selected. Choose a SOC 2 analyst, or select this row again to deselect it.");
  renderTables();
  if (preserveFocus) [...document.querySelectorAll("#unassigned-table [data-select]")].find(row => row.dataset.select === id)?.focus({ preventScroll: true });
}

function setFeedback(message, isError = false) {
  const node = document.getElementById("assign-feedback");
  node.textContent = message;
  node.classList.toggle("error", isError);
}

function bind() {
  if (document.body.dataset.assignmentBound) return;
  document.body.dataset.assignmentBound = "1";
  document.getElementById("unassigned-table").addEventListener("keydown", event => {
    if (Number(document.body.dataset.managerSaving || 0) || !["Enter", " "].includes(event.key)) return;
    const row = event.target.closest("[data-select]");
    if (!row || event.target !== row || event.repeat) return;
    event.preventDefault();
    toggleIncident(row.dataset.select, true);
  });
  document.getElementById("assigned-table").addEventListener("change", event => {
    const select = event.target.closest("[data-reassign]");
    if (select) reassignmentDrafts.set(select.dataset.reassign, select.value);
  });
  document.addEventListener("click", async event => {
    if (Number(document.body.dataset.managerSaving || 0)) return;
    const close = event.target.closest("[data-close-unassigned]");
    if (close) {
      const id = close.dataset.closeUnassigned;
      try {
        setFeedback(`Closing ${id}…`);
        await withPending(document.querySelector(".content"), () => closeUnassignedIncident(id, workflowSnapshot(getIncident(id))));
        if (state.incidentId === id) {
          state.incidentId = "";
          state.workflow = null;
        }
        setFeedback(`${id} closed and removed from the unassigned list. Its incident record and history were retained.`);
        notify(`${id} closed`);
        renderTables();
      } catch (error) {
        setFeedback(error.message, true);
        notify(error.message, true);
      }
      return;
    }
    const save = event.target.closest("[data-save-reassignment]");
    if (save) {
      const id = save.dataset.saveReassignment;
      const select = [...document.querySelectorAll("[data-reassign]")].find(node => node.dataset.reassign === id);
      try {
        setFeedback(`Saving assignment for ${id}…`);
        const incident = await withPending(document.querySelector(".content"), () => assignIncident(id, select.value, reassignmentSnapshots.get(id)));
        reassignmentDrafts.delete(id);
        setFeedback(`${incident.id} is now assigned to ${incident.assigned}.`);
        notify(`${incident.id} assigned to ${incident.assigned}`);
        renderTables();
      } catch (error) { setFeedback(error.message, true); notify(error.message, true); }
      return;
    }
    const row = event.target.closest("[data-select]");
    if (row) {
      if (event.target.closest("button, input, select, textarea, a")) return;
      toggleIncident(row.dataset.select, true);
      return;
    }
    const analyst = event.target.closest("[data-analyst]");
    if (analyst) {
      state.analyst = analyst.dataset.analyst;
      renderTables();
    }
  });

  document.getElementById("confirm-assign")?.addEventListener("click", async () => {
    if (Number(document.body.dataset.managerSaving || 0)) return;
    if (!state.incidentId) {
      setFeedback("Select an incident first.", true);
      notify("Select an incident first", true);
      return;
    }
    if (!state.analyst) {
      setFeedback("Select a SOC 2 analyst. SOC 1 analysts cannot be assigned investigations.", true);
      notify("Select a SOC 2 analyst", true);
      return;
    }
    try {
      setFeedback(`Saving assignment for ${state.incidentId}…`);
      const incident = await withPending(document.querySelector(".content"), () => assignIncident(state.incidentId, state.analyst, state.workflow));
      state.incidentId = "";
      state.workflow = null;
      setFeedback(`${incident.id} is now assigned to ${incident.assigned}.`);
      notify(`${incident.id} assigned to ${incident.assigned}`);
      renderTables();
    } catch (error) {
      setFeedback(error.message, true);
      notify(error.message, true);
    }
  });
}

function render() {
  bind();
  renderTables();
}

void startManagerPage("assignments", render);
