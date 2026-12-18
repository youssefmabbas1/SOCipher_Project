import { startManagerPage } from "../shared/layout.js";
import {
  analystWorkload,
  getCases,
  isActive,
  isEscalatedToManager,
  isPendingAssignment,
  recentActivity,
  SOC2_ANALYSTS,
  teamStats
} from "../shared/store.js";
import { detailsUrl, emptyRow, esc, formatStamp, isSameDay, setHtml, setText, severityBadge, statusBadge } from "../shared/ui.js";

function managerEscalations(cases) {
  return cases.filter(isEscalatedToManager);
}

function renderEscalated(cases) {
  const rows = managerEscalations(cases);
  const table = `
    <table>
      <thead>
        <tr>
          <th>INCIDENT</th>
          <th>SEVERITY</th>
          <th>STATUS</th>
          <th>ASSIGNED</th>
          <th>DEADLINE</th>
          <th>UPDATED</th>
          <th>OPEN</th>
        </tr>
      </thead>
      <tbody>
        ${rows.map(incident => `
          <tr class="severity-${esc(incident.severity.toLowerCase())}">
            <td><a class="manager-incident-link" href="${detailsUrl(incident.id)}"><strong>${esc(incident.title)}</strong><small>${esc(incident.id)} · SOC 2 requests help</small></a></td>
            <td>${severityBadge(incident.severity)}</td>
            <td>${statusBadge(incident.status)}</td>
            <td>${esc(incident.assigned || "Unassigned")}</td>
            <td>${esc(formatStamp(incident.dueAt))}</td>
            <td>${esc(formatStamp(incident.updatedAt))}</td>
            <td><a class="btn secondary" href="${detailsUrl(incident.id)}">See details →</a></td>
          </tr>
        `).join("") || emptyRow(7, "No active SOC 2 incidents are currently escalated for management help.")}
      </tbody>
    </table>
  `;
  setHtml("escalated-panel", table);
}

function renderEscalations(cases) {
  const items = [...cases]
    .filter(incident => incident.escalatedAt || /escalat/i.test(JSON.stringify(incident.events || [])))
    .map(incident => `
      <li>
        <strong><a class="link" href="${detailsUrl(incident.id)}">${esc(incident.title)}</a></strong>
        <span class="meta">${esc(incident.id)} · ${esc(incident.escalationSource)} · ${esc(incident.escalated || "SOC analyst")}</span>
        <small>${esc(formatStamp(incident.escalatedAt || incident.updatedAt))}</small>
      </li>
    `).join("");
  setHtml("recent-escalations", items || "<li class='empty'>No recent escalations.</li>");
}

function renderWorkload() {
  const stats = teamStats();
  setText("wl-soc1", String(stats.soc1Awaiting));
  setText("wl-soc2", String(stats.soc2Active));
  setText("wl-unassigned", String(stats.unassigned));
  const max = Math.max(1, ...SOC2_ANALYSTS.map(analyst => analystWorkload(analyst.id).active));
  setHtml("analyst-workload", SOC2_ANALYSTS.map(analyst => {
    const load = analystWorkload(analyst.id);
    const high = load.active >= 3;
    return `
      <a class="workload-card${high ? " high" : ""}" href="incidents.php?analyst=${encodeURIComponent(analyst.id)}">
        <div class="manager-analyst-heading"><strong>${esc(analyst.name)}</strong><b>${load.active}</b></div>
        <div class="meta">Active investigations · ${load.critical} critical</div>
        <div class="meter${high ? " high" : ""}"><span style="width:${(load.active / max) * 100}%"></span></div>
      </a>
    `;
  }).join(""));
}

function renderActivity() {
  const items = recentActivity(Infinity).map(item => `
    <li>
      <strong><a class="link" href="${detailsUrl(item.id)}">${esc(item.title)}</a></strong>
      <span class="meta">${esc(item.text)}</span>
      <small>${esc(item.id)} · ${esc(formatStamp(item.at))}</small>
    </li>
  `).join("");
  setHtml("recent-activity", items || "<li class='empty'>No recorded activity yet.</li>");
}

function renderSeverity(active) {
  const levels = ["Critical", "High", "Medium", "Low"];
  const colors = ["#f04467", "#f5af3f", "#f5e75c", "#00d4b4"];
  const counts = levels.map(level => active.filter(incident => incident.severity === level).length);
  let start = 0;
  const stops = counts.map((count, index) => {
    const end = start + (active.length ? count / active.length * 100 : 0);
    const stop = `${colors[index]} ${start}% ${end}%`;
    start = end;
    return stop;
  });
  const chart = document.getElementById("manager-severity-donut");
  chart.style.background = active.length ? `conic-gradient(${stops.join(",")})` : "#243653";
  chart.setAttribute("aria-label", `${active.length} active incidents: ${levels.map((level, index) => `${counts[index]} ${level.toLowerCase()}`).join(", ")}`);
  setText("manager-open-count", active.length);
  levels.forEach((level, index) => setText(`manager-count-${level.toLowerCase()}`, counts[index]));
}

function render() {
  const cases = getCases();
  const active = cases.filter(isActive);
  setText("kpi-active", String(active.length));
  setText("kpi-escalated", String(active.filter(isEscalatedToManager).length));
  setText("kpi-unassigned", String(active.filter(isPendingAssignment).length));
  setText("kpi-resolved-today", String(cases.filter(incident =>
    !incident.aiResolved && SOC2_ANALYSTS.some(user=>String(user.id)===String(incident.resolvedByUserId)) && (incident.status === "Resolved" || incident.status === "Closed") && isSameDay(incident.resolvedAt || incident.updatedAt)
  ).length));
  renderEscalated(cases);
  renderEscalations(cases);
  renderWorkload();
  renderActivity();
  renderSeverity(active);
  document.querySelectorAll("[data-manager-icon]").forEach(node => {
    if (!node.dataset.iconReady && window.SOCShell) {
      node.innerHTML = window.SOCShell.icon(node.dataset.managerIcon);
      node.dataset.iconReady = "1";
    }
  });
}

void startManagerPage("dashboard", render);
