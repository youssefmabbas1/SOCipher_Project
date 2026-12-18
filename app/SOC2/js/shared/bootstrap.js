// Start the requested PHP view.
(function start() {
  const app = window.SOC_APP;
  const currentPage = app.page;
  if (!window.SOCStore.requireRole("soc2")) return;
  const incident = app.cases.find(item => item.id === app.current);
  if (currentPage === "investigation" && incident && !window.canInvestigate(incident)) {
    window.location.replace(window.pageUrl("details", incident.id));
    return;
  }

  const logoutBtn = document.getElementById("logoutBtn");
  if (logoutBtn && !logoutBtn.dataset.bound) {
    logoutBtn.dataset.bound = "1";
    logoutBtn.addEventListener("click", () => {
      window.SOCStore.logout().catch(error => window.notify(error.message));
    });
  }

  bindGlobalEvents();
  render();
  setupSharedUpdates();
  document.body.dataset.socReady = "1";
})();
