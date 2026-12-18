import { startPage } from "../shared/page-loader.js";

const parameters = new URLSearchParams(window.location.search);
let selectedStatus = parameters.get("status");
const selectedSeverity = parameters.get("severity");
window.getPageIncidentRows = incidents => incidents.filter(incident => {
  if (selectedStatus === "Escalated to Manager") return window.SOC_APP.isMine(incident) && incident.status === selectedStatus;
  return window.canInvestigate(incident) && (!selectedStatus || incident.status === selectedStatus);
});

async function openQueue() {
  await startPage({ scripts: ["features/incident-lists.js"] });
  if (!window.SOC_APP) return;
  if (["Critical", "High", "Medium", "Low"].includes(selectedSeverity)) {
    window.SOC_APP.filter = selectedSeverity;
    window.fillListPage();
  }
  const description = document.querySelector(".heading .sub");
  if (description) description.textContent = selectedStatus
    ? "Your assigned incidents · " + selectedStatus
    : "Active incidents assigned to you";
  document.getElementById("clearFilters")?.addEventListener("click", () => {
    selectedStatus = "";
    const location = new URL(window.location.href);
    location.searchParams.delete("status");
    location.searchParams.delete("severity");
    window.history.replaceState(null, "", location.href);
    if (description) description.textContent = "Active incidents assigned to you";
  });
}
void openQueue();
