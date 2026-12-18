import { startPage } from "../shared/page-loader.js";

function fillDetails() {
  const incident = window.currentIncident();
  if (!incident) {
    const content = document.querySelector(".content");
    if (content) content.innerHTML = '<p class="startup-error" role="alert">This incident was not found in the SOC L2 queue.</p>';
    return;
  }
  window.fillIncidentHeader(incident);
  window.SOCEvidence.render(document.getElementById('detailsEvidence'), incident);
  window.SOCResolved.mount(incident);
  if (["Resolved","Closed"].includes(incident.status)) {
    const back = document.querySelector('.heading a[href$="assigned-incidents.php"]');
    if (back) {
      back.href = '/Views/SOC2/resolved-incidents.php';
      back.textContent = '← Resolved Incidents';
    }
  }
}

window.fillDetails = fillDetails;

void startPage({ scripts: ["shared/incident-details.js"] });
