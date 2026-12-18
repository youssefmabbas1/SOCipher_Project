import { startManagerPage } from "../shared/layout.js";
import { getCases, isActive, loadManagerUsers, SEVERITIES, SOC2_ANALYSTS, STATUSES } from "../shared/store.js";
import { esc, notify, parseStamp, setHtml, setText } from "../shared/ui.js";

function inRange(incident, from, to) {
  const day = window.SOCStore.displayDate(incident.created);
  if ((from || to) && !day) return false;
  if (from && day < from) return false;
  if (to && day > to) return false;
  return true;
}

function filteredCases() {
  const severity = document.getElementById("severity-filter").value;
  const status = document.getElementById("status-filter").value;
  const from = document.getElementById("from-date").value;
  const to = document.getElementById("to-date").value;
  return getCases().filter(incident => {
    if (severity && incident.severity !== severity) return false;
    if (status && incident.status !== status) return false;
    return inRange(incident, from, to);
  });
}

function barChart(container, rows, tone) {
  const max = Math.max(1, ...rows.map(row => row.value));
  setHtml(container, rows.map(row => `
    <div class="chart-row">
      <span>${esc(row.label)}</span>
      <div class="chart-track ${tone ? esc(String(row.label).toLowerCase()) : ""}"><span style="width:${(row.value / max) * 100}%"></span></div>
      <b>${row.value}</b>
    </div>
  `).join(""));
}

function averageResolution(cases) {
  const durations = cases.filter(incident => incident.status === "Resolved" || incident.status === "Closed").map(incident => {
    const start = parseStamp(incident.created);
    const end = parseStamp(incident.resolvedAt || incident.closedAt);
    if (!start || !end || end < start) return null;
    return (end - start) / 36e5;
  }).filter(value => value !== null);
  if (!durations.length) return "—";
  const hours = durations.reduce((sum, value) => sum + value, 0) / durations.length;
  return `${hours.toFixed(1)}h`;
}

function analystReportRows() {
  const cases = getCases();
  const users = loadManagerUsers().filter(user => ["soc1", "soc2"].includes(window.SOCStore.roleKey(user.role)));
  const columns = [
    "Analyst", "Role", "Account Status", "Total Incidents", "Active", "Resolved", "Closed",
    "Critical", "High", "Medium", "Low", "Overdue Active", "Average Resolution Hours"
  ];
  // Use exactly the same metrics for human analysts and the AI analyst.
  const reportRow = (user, assigned) => {
    const done = assigned.filter(incident => incident.status === "Resolved" || incident.status === "Closed");
    const durations = done.map(incident => {
      const created = parseStamp(incident.created);
      const resolved = parseStamp(incident.resolvedAt || incident.closedAt);
      return created && resolved && resolved >= created ? (resolved - created) / 36e5 : null;
    }).filter(value => value !== null);
    const average = durations.length ? durations.reduce((sum, value) => sum + value, 0) / durations.length : "";
    const overdue = assigned.filter(incident => {
      const deadline = parseStamp(incident.dueAt);
      return isActive(incident) && deadline && deadline < new Date();
    }).length;
    return [
      user.name,
      user.role,
      user.status,
      assigned.length,
      assigned.filter(isActive).length,
      assigned.filter(incident => incident.status === "Resolved").length,
      assigned.filter(incident => incident.status === "Closed").length,
      ...SEVERITIES.map(severity => assigned.filter(incident => incident.severity === severity).length),
      overdue,
      average === "" ? "" : average.toFixed(1)
    ];
  };
  const rows = users.map(user => {
    const role = window.SOCStore.roleKey(user.role);
    const assigned = cases.filter(incident => role === "soc1"
      ? String(incident.l1OwnerUserId || incident.reporterUserId) === String(user.id)
      : String(incident.assignedUserId) === String(user.id));
    return reportRow(user, assigned);
  });
  // Like SOC 1's origin-based row, AI includes its recorded cases even after handoff.
  const recordedFlag = value => [true, 1, "1"].includes(value);
  const aiCases = cases.filter(incident => recordedFlag(incident.aiCreated) || recordedFlag(incident.aiResolved));
  rows.push(reportRow({name: "AI", role: "SOC 1 AI", status: "N/A (automated)"}, aiCases));
  return [columns, ...rows];
}

async function exportAnalystReport() {
  const button=document.getElementById("export-analyst-report");
  if (button.disabled) return;
  button.disabled=true;
  try {
    await window.SOCStore.refresh();
    const rows=analystReportRows();
    const csv = rows.map(row => row.map(value => window.SOCStore.csvCell(value)).join(",")).join("\r\n");
    const blob = new Blob(["\uFEFF", csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `socipher_analyst_performance_${window.SOCStore.displayDate(new Date())}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify("Analyst and AI performance report exported");
  } catch (error) {
    notify(error.message || "Unable to export report",true);
  } finally { button.disabled=false; }
}

function renderCharts() {
  const cases = filteredCases();
  const done = cases.filter(incident => incident.status === "Resolved" || incident.status === "Closed");
  setText("kpi-total", String(cases.length));
  setText("kpi-open", String(cases.filter(isActive).length));
  setText("kpi-done", String(done.length));
  setText("kpi-avg", averageResolution(cases));
  barChart("chart-severity", SEVERITIES.map(label => ({
    label,
    value: cases.filter(incident => incident.severity === label).length
  })), true);
  barChart("chart-status", STATUSES.map(label => ({
    label,
    value: cases.filter(incident => incident.status === label).length
  })));
  barChart("chart-source", ["SOC 1", "SOC 2"].map(label => ({
    label,
    value: cases.filter(incident => incident.escalationSource === label || incident.source === label).length
  })));
  barChart("chart-analyst", SOC2_ANALYSTS.map(analyst => ({
    label: analyst.name,
    value: cases.filter(incident => String(incident.assignedUserId) === String(analyst.id) && isActive(incident)).length
  })));
}

function render() {
  if (!document.body.dataset.performanceBound) {
  document.body.dataset.performanceBound = "1";
  const status = document.getElementById("status-filter");
  STATUSES.forEach(item => {
    const option = document.createElement("option");
    option.value = item;
    option.textContent = item;
    status.appendChild(option);
  });
  ["severity-filter", "status-filter", "from-date", "to-date"].forEach(id => {
    document.getElementById(id).addEventListener("change", renderCharts);
  });
  document.getElementById("export-analyst-report").addEventListener("click", exportAnalystReport);
  document.getElementById("clearFilters").addEventListener("click", () => {
    document.getElementById("severity-filter").value = "";
    document.getElementById("status-filter").value = "";
    document.getElementById("from-date").value = "";
    document.getElementById("to-date").value = "";
    renderCharts();
  });
  }
  renderCharts();
}

void startManagerPage("performance", render);
