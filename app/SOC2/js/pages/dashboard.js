import { startPage } from "../shared/page-loader.js";

const overviewState = { days: 7, bound: false };
const levels = ["Critical", "High", "Medium", "Low"];
const colors = { Critical: "#f04467", High: "#f5af3f", Medium: "#f5e75c", Low: "#00d4b4" };
const terminal = item => ["Resolved", "Closed"].includes(item.status);
const escape = value => window.esc(value);
const fallbackPaths = {
  alert: '<path d="M12 3 2 21h20L12 3Z"/><path d="M12 9v5m0 3h.01"/>',
  chart: '<path d="M12 2v10h10A10 10 0 0 0 12 2Z"/><path d="M8 3A10 10 0 1 0 21 16H8V3Z"/>',
  arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
  assigned: '<rect x="5" y="5" width="14" height="16" rx="2"/><path d="M9 3h6v4H9zM9 12h6m-6 4h6"/>',
  resolved: '<circle cx="12" cy="12" r="9"/><path d="m8 12 3 3 5-6"/>',
  search: '<circle cx="10" cy="10" r="7"/><path d="m15 15 6 6"/>',
  calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4"/>',
  download: '<path d="M12 3v12m-5-5 5 5 5-5M3 15v6h18v-6"/>',
  reports: '<path d="M4 20v-7h4v7m3 0V4h4v16m3 0V9h4v11"/>',
  escalated: '<path d="M7 5h14M7 12h14M7 19h14"/><circle cx="3" cy="5" r="1"/><circle cx="3" cy="12" r="1"/><circle cx="3" cy="19" r="1"/>'
};
function icon(name) {
  if (["alert", "chart"].includes(name)) return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fallbackPaths[name]}</svg>`;
  return window.SOCShell?.icon(name) || `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${fallbackPaths[name] || fallbackPaths.assigned}</svg>`;
}
function timestamp(value) {
  if (!value) return 0;
  const normalized = /^\d{4}-\d\d-\d\d \d/.test(String(value)) ? String(value).replace(" ", "T") : value;
  const parsed = new Date(normalized).getTime();
  return Number.isFinite(parsed) ? parsed : 0;
}
function lastUpdated(item) {
  return Math.max(timestamp(item.updatedAt), timestamp(item.resolvedAt), timestamp(item.assignedAt), timestamp(item.escalatedAt), timestamp(item.created), ...(item.events || []).map(event => timestamp(Array.isArray(event) ? event[0] : event.time || event.at)));
}
function relativeTime(value) {
  if (!value) return "Not recorded";
  const elapsed = Math.max(0, Date.now() - value);
  if (elapsed < 60000) return "Just now";
  if (elapsed < 3600000) return `${Math.floor(elapsed / 60000)} min ago`;
  if (elapsed < 86400000) return `${Math.floor(elapsed / 3600000)} hr ago`;
  const days = Math.floor(elapsed / 86400000);
  return days < 30 ? `${days} ${days === 1 ? "day" : "days"} ago` : new Date(value).toLocaleDateString(undefined, { day: "numeric", month: "short", timeZone:window.SOCStore.getSettings().timezone });
}
function queueRows() {
  return window.SOC_APP.cases.filter(window.canInvestigate);
}
function renderQueue() {
  const body = document.querySelector("#incident-table tbody");
  if (!body) return;
  body.innerHTML = queueRows().map(item => {
    const status = item.status === "Under Investigation" ? "Investigating" : item.status;
    const type = /network/i.test(item.category || "") ? "network" : /unauth|access/i.test(item.category || "") ? "access" : "alert";
    const rowIcon = type === "network" ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><circle cx="12" cy="4" r="2.5"/><circle cx="5" cy="19" r="2.5"/><circle cx="19" cy="19" r="2.5"/><path d="m10.5 6-4 10m7-10 4 10M8 19h8"/></svg>' : type === "access" ? '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>' : icon("alert");
    const updated = lastUpdated(item);
    return `<tr data-incident="${escape(item.id)}" class="vx-queue-owned">
      <td><div class="vx-incident-cell"><span class="vx-incident-symbol vx-type-${type}" aria-hidden="true">${rowIcon}</span><button type="button" class="vx-incident-title" data-open="${escape(item.id)}">${escape(item.title)}<small>${escape(item.id)}</small></button></div></td>
      <td><span class="vx-priority-badge vx-priority-${escape(String(item.severity).toLowerCase())}">${escape(item.severity)}</span></td>
      <td><span class="vx-case-status vx-status-${escape(String(item.status).toLowerCase().replace(/[^a-z]+/g, "-"))}"><i></i>${escape(status)}</span></td>
      <td>${escape(item.assigned || "Unassigned")}</td>
      <td class="vx-updated" title="${escape(updated ? window.SOCStore.displayTime(updated) : "No timestamp recorded")}">${escape(relativeTime(updated))}</td>
      <td><button type="button" class="vx-case-button vx-case-primary" data-open="${escape(item.id)}">Investigate${icon("arrow")}</button></td>
    </tr>`;
  }).join("") || '<tr><td colspan="6" class="vx-queue-empty">There are no active investigations in the queue.</td></tr>';
}
let alertDayChart;
function renderAlertChart() {
  alertDayChart ||= new window.SOCAlertDayChart(document.getElementById("overview-alert-chart"),document.getElementById("overview-chart-caption"));
  alertDayChart.render(overviewState.days);
  for (const button of document.querySelectorAll("[data-chart-days]")) button.setAttribute("aria-pressed", String(Number(button.dataset.chartDays) === overviewState.days));
  document.getElementById("overview-period").value = String(overviewState.days);
}
function renderSeverity(active) {
  let stop = 0;
  const slices = levels.map(level => {
    const count = active.filter(item => item.severity === level).length;
    window.setText("count-" + level.toLowerCase(), String(count));
    const next = stop + (active.length ? count / active.length * 100 : 0);
    const value = `${colors[level]} ${stop}% ${next}%`;
    stop = next;
    return value;
  });
  const donut = document.getElementById("severity-stack");
  donut.style.background = active.length ? `conic-gradient(${slices.join(",")})` : "#24334f";
  donut.setAttribute("aria-label", levels.map(level => `${level}: ${active.filter(item => item.severity === level).length}`).join(", "));
  window.setText("overview-open-count", String(active.length));
}
function downloadReport() {
  const cell = value => window.SOCStore.csvCell(value);
  const active = queueRows();
  const rows = [
    [document.documentElement.dataset.appName + " SOC L2 incident report"],
    ["Analyst", window.SOC_APP.profile.name],
    ["Exported", window.SOCStore.displayTime(new Date())],
    ["Alert reporting period", `Last ${overviewState.days} days`],
    ["Active L2 cases", active.length],
    ["My active cases", active.length],
    [], ["Incident ID", "Title", "Severity", "Status", "Assigned to", "Updated"],
    ...active.map(item => [item.id, item.title, item.severity, item.status, item.assigned || "Unassigned", lastUpdated(item) ? window.SOCStore.displayTime(lastUpdated(item)) : ""]),
    [], ["Alert chart period", "Alert count"], ...window.SOCStore.alertSeries(overviewState.days).bins.map(bin => [bin.label, bin.count])
  ];
  const blob = new Blob(['\uFEFF' + rows.map(row => row.map(cell).join(",")).join("\r\n")], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `socipher-l2-report-${window.SOCStore.displayDate(new Date())}.csv`;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  window.setText("overview-feedback", "Incident report exported.");
  window.notify("Incident report exported");
}
function bindOverview() {
  if (overviewState.bound) return;
  overviewState.bound = true;
  document.getElementById("overview-period").addEventListener("change", event => { overviewState.days = Number(event.target.value); renderAlertChart(); });
  for (const button of document.querySelectorAll("[data-chart-days]")) button.addEventListener("click", () => { overviewState.days = Number(button.dataset.chartDays); renderAlertChart(); });
  document.getElementById("overview-export").addEventListener("click", downloadReport);
  for (const target of document.querySelectorAll("[data-overview-icon]")) target.innerHTML = icon(target.dataset.overviewIcon);
}
function fillDashboard() {
  const { cases } = window.SOC_APP;
  const active = queueRows();
  const managerCount = window.SOCStore.getManagerEscalationCount();
  window.setText("kpi-escalated", String(managerCount ?? cases.filter(item => item.status === "Escalated to Manager").length));
  window.setText("kpi-assigned", String(active.length));
  window.setText("kpi-investigation", String(active.filter(item => item.status === "Under Investigation").length));
  window.setText("kpi-resolved", String(cases.filter(item=>terminal(item)&&!item.aiResolved&&String(item.resolvedByUserId)===String(window.SOC_APP.profile.id)).length));
  bindOverview(); renderSeverity(active); renderAlertChart(); renderQueue();
}
window.fillDashboard = fillDashboard;
void startPage();
