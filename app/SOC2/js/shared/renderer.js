// =====================================
// 11. MAIN APPLICATION RENDERER
// =====================================

function render() {
  applyProfileToChrome();
  fillNotificationList($("#notifyList"));

  switch (page) {
    case "dashboard":
      fillDashboard();
      break;
    case "assigned":
    case "escalated":
    case "resolved":
      fillListPage();
      break;
    case "investigation":
      fillInvestigation();
      break;
    case "details":
      fillDetails();
      break;
    case "reports":
      fillReports();
      break;
    case "notifications":
      fillNotificationsPage();
      break;
    case "profile":
      fillProfile();
      bindProfileForm();
      break;
    default:
      break;
  }
}

function bindGlobalEvents() {
  if (document.body.dataset.eventsBound) return;
  document.body.dataset.eventsBound = "1";

  document.addEventListener("click", async event => {
    const notifyBtn = event.target.closest("#notifyBtn");
    const dropdown = $("#notifyDropdown");

    if (notifyBtn && dropdown) {
      dropdown.hidden = !dropdown.hidden;
      return;
    }

    if (dropdown && !event.target.closest(".notify-wrap")) {
      dropdown.hidden = true;
    }

    const notice = event.target.closest("[data-notification]");
    if (notice) {
      const item = window.SOCStore.getNotifications().find(row => String(row.id) === notice.dataset.notification);
      if (!item) return;
      try { await window.SOCStore.markNotificationRead(item.id); } catch (error) { notify(error.message); return; }
      noteSaved();
      go(item.incidentId ? "details" : item.dest === "profile" ? "profile" : "notifications", item.incidentId);
      return;
    }

    const nav = event.target.closest("[data-nav]");
    if (nav) {
      event.preventDefault();
      go(nav.dataset.nav);
      return;
    }

    const open = event.target.closest("[data-open]");
    if (open) {
      const id = open.dataset.open;
      if (open.disabled) return;
      open.disabled = true;
      try {
        const incident = window.SOCStore.getCase(id);
        if (!canInvestigate(incident)) throw new Error("This incident is no longer assigned to you.");
        if (incident.status !== "Under Investigation") await window.SOCStore.startInvestigation(id);
        go("investigation", id);
      } catch (error) {
        open.disabled = false;
        notify(error.message);
      }
      return;
    }

    const details = event.target.closest("[data-details]");
    if (details) {
      current = details.dataset.details;
      go("details", current);
      return;
    }

    const file = event.target.closest("[data-file]");
    if (file) {
      downloadEvidence(Number(file.dataset.file), currentIncident());
    }
  });

  document.addEventListener("input", event => {
    if (event.target.id !== "search") return;
    search = event.target.value;
    fillListPage();
  });

  document.addEventListener("change", event => {
    if (event.target.id !== "severity-filter") return;
    filter = event.target.value;
    fillListPage();
  });

  document.addEventListener("click", event => {
    if (event.target.id === "clearFilters") {
      filter = "";
      search = "";
      const searchField = $("#search");
      const severityField = $("#severity-filter");
      if (searchField) searchField.value = "";
      if (severityField) severityField.value = "";
      fillListPage();
    }
  });

  const saveNotes = $("#saveNotes");
  if (saveNotes) {
    saveNotes.onclick = async () => {
      if (saveNotes.disabled) return;
      const c = currentIncident();
      if (!canInvestigate(c)) { notify("Only the assigned analyst can update this active incident."); return; }
      const notes = $("#editNotes").value.trim();
      if (!notes) {
        notify("Investigation notes are required");
        return;
      }
      c.notes = notes;
      c.events.push([
        new Date().toISOString(),
        "Investigation updated by " + profile.name
      ]);
      saveNotes.disabled = true;
      const saved = await save();
      saveNotes.disabled = false;
      if (!saved) return;
      fillInvestigation({ savedSection: "notes" });
      notify("Investigation updated");
    };
  }

  const resolve = $("#resolveCase");
  if (resolve) resolve.onclick = async () => {
    const item = currentIncident();
    if (resolve.disabled || !canInvestigate(item)) return;
    const resolution = $("#editResolution");
    if (!resolution.value.trim()) {
      resolution.focus();
      notify("Enter the resolution before closing this incident.");
      return;
    }
    const controls = [resolve, saveNotes, $("#escalateManager")];
    controls.forEach(button => button.disabled=true);
    try {
      await window.SOCStore.resolveIncident(item.id, resolution.value.trim(), {
        expectedStatus:item.status, notes:$("#editNotes").value
      });
      refreshSharedData();
      fillInvestigation({savedSection:"notes"});
      notify("Incident resolved");
    } catch (error) {
      controls.forEach(button => button.disabled=false);
      notify(error.message);
    }
  };

  const escalateManager = $("#escalateManager");
  if (escalateManager) escalateManager.onclick = () => window.openManagerEscalation();

  const exportBtn = $("#export");
  if (exportBtn) exportBtn.onclick = exportCSV;
}
