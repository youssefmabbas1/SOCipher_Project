import { startPage } from "../shared/page-loader.js";

// =====================================
// 9. REPORTS & ANALYTICS PAGE
// =====================================

function fillReports() {
  for (const target of document.querySelectorAll("[data-report-icon]")) {
    target.innerHTML = window.SOCShell.icon(target.dataset.reportIcon);
  }
  const cases = window.SOC_APP.cases;
  const total = cases.length;
  const resolved = cases.filter(c => ["Resolved", "Closed"].includes(c.status)).length;
  const percentage = total ? Math.round(resolved / total * 100) : 0;

  window.setText("report-total", String(total));
  window.setText("report-critical", String(cases.filter(c => c.severity === "Critical").length));
  window.setText("report-resolved", String(resolved));
  window.setText("report-investigation", String(cases.filter(c => c.status === "Under Investigation").length));
  window.setText("report-percent", percentage + "%");

  const bar = document.getElementById("report-resolved-bar");
  if (bar) bar.style.width = percentage + "%";
}

window.fillReports = fillReports;

void startPage({ downloads: true });
