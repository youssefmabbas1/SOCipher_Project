import { startManagerPage } from "../shared/layout.js";
import { getCases, isEscalatedToManager, isUnassigned, SOC2_ANALYSTS, STATUSES, MANAGER_STATUS_OPTIONS } from "../shared/store.js";
import { detailsUrl, emptyRow, esc, formatStamp, severityBadge, statusBadge } from "../shared/ui.js";

const managerEscalations = document.body.dataset.page === "escalated" || new URLSearchParams(window.location.search).get("source") === "manager";

function currentFilters() {
  return {
    search: document.getElementById("search")?.value || "",
    severity: document.getElementById("severity-filter")?.value || "",
    status: document.getElementById("status-filter")?.value || "",
    analyst: document.getElementById("analyst-filter")?.value || "",
    source: document.getElementById("source-filter")?.value || ""
  };
}

function applyQueryToControls() {
  const params = new URLSearchParams(window.location.search);
  const search = document.getElementById("search");
  const severity = document.getElementById("severity-filter");
  const status = document.getElementById("status-filter");
  const analyst = document.getElementById("analyst-filter");
  const source = document.getElementById("source-filter");
  if (search && params.get("q")) search.value = params.get("q");
  if (severity && params.get("severity")) severity.value = params.get("severity");
  if (status && params.get("status")) status.value = params.get("status");
  if (analyst && params.get("analyst")) analyst.value = params.get("analyst");
  if (source && params.get("source")) source.value = params.get("source");
}

function matches(incident, filters) {
  if (managerEscalations && !isEscalatedToManager(incident)) return false;
  const haystack = `${incident.id} ${incident.title}`.toLowerCase();
  if (filters.search && !haystack.includes(filters.search.trim().toLowerCase())) return false;
  if (filters.severity && incident.severity !== filters.severity) return false;
  if (filters.status && incident.status !== filters.status) return false;
  if (filters.analyst === "Unassigned" && !isUnassigned(incident)) return false;
  if (filters.analyst && filters.analyst !== "Unassigned" && String(incident.assignedUserId) !== filters.analyst) return false;
  if (filters.source === "manager" && !isEscalatedToManager(incident)) return false;
  if (filters.source === "SOC 1" || filters.source === "SOC 2") {
    if (incident.escalationSource !== filters.source && incident.source !== filters.source) return false;
  }
  return true;
}

function renderTable() {
  const filters = currentFilters();
  const rows = getCases().filter(incident => matches(incident, filters));
  const tbody = document.querySelector("#incident-table tbody");
  tbody.innerHTML = rows.map(incident => `
    <tr class="severity-${esc(incident.severity.toLowerCase())}">
      <td data-label="Incident">
        <a class="link" href="${detailsUrl(incident.id)}">${esc(incident.id)}</a>
        <span class="case-title">${esc(incident.title)}</span>
      </td>
      <td data-label="Severity">${severityBadge(incident.severity)}</td>
      <td data-label="Status">${statusBadge(incident.status)}</td>
      <td data-label="Escalated by">${esc(incident.escalationSource)}<span class="case-title">${esc(incident.escalationSource === 'SOC 2' ? incident.managerEscalatedBy || 'Not recorded' : incident.escalated || 'Not recorded')}</span></td>
      <td data-label="Assigned SOC 2">${esc(incident.assigned || "Unassigned")}</td>
      <td data-label="Affected asset">${esc(incident.asset || "Not recorded")}</td>
      <td data-label="Resolution deadline">
        ${esc(formatStamp(incident.dueAt))}
        <small>Last updated ${esc(formatStamp(incident.updatedAt))}</small>
      </td>
      <td data-label="Actions"><a class="btn secondary" href="${detailsUrl(incident.id)}" aria-label="Details for ${esc(incident.id)}">Details</a></td>
    </tr>
  `).join("") || emptyRow(8, managerEscalations ? "No incidents escalated to the manager match the selected filters." : "No incidents match the selected filters.");
}

function populateFilters() {
  const status = document.getElementById("status-filter");
  const selectedStatus = status.value;
  status.querySelectorAll("option[data-shared]").forEach(option => option.remove());
  (managerEscalations ? STATUSES : MANAGER_STATUS_OPTIONS).forEach(item => {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = item;
    option.dataset.shared = "1";
    status.appendChild(option);
  });
  status.value = selectedStatus;
  const analyst = document.getElementById("analyst-filter");
  const selectedAnalyst = analyst.value;
  analyst.querySelectorAll("option[data-shared]").forEach(option => option.remove());
  SOC2_ANALYSTS.forEach(item => {
    const option = document.createElement("option");
    option.value = String(item.id);
    option.textContent = item.name;
    option.dataset.shared = "1";
    analyst.appendChild(option);
  });
  analyst.value = selectedAnalyst;
}

function bind() {
  if (document.body.dataset.incidentsBound) return;
  document.body.dataset.incidentsBound = "1";
  ["search", "severity-filter", "status-filter", "analyst-filter", "source-filter"].forEach(id => {
    document.getElementById(id)?.addEventListener("input", renderTable);
    document.getElementById(id)?.addEventListener("change", renderTable);
  });
  document.getElementById("clearFilters")?.addEventListener("click", () => {
    document.getElementById("search").value = "";
    document.getElementById("severity-filter").value = "";
    document.getElementById("status-filter").value = "";
    document.getElementById("analyst-filter").value = "";
    document.getElementById("source-filter").value = "";
    renderTable();
  });
}

function render() {
  if (managerEscalations) {
    document.title = document.documentElement.dataset.appName + " | Escalated Incidents";
    document.querySelector(".heading h1").textContent = "Escalated Incidents";
    document.querySelector(".heading .sub").textContent = "Active incidents SOC 2 escalated to the manager for help";
    document.body.dataset.page = "escalated";
    document.getElementById("source-filter").hidden = true;
  }
  populateFilters();
  if (!document.body.dataset.incidentsBound) applyQueryToControls();
  bind();
  renderTable();
}

void startManagerPage(managerEscalations ? "escalated" : "incidents", render);
