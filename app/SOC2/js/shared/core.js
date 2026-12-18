// =====================================
// 1. SOC INCIDENT DATA
// =====================================

var notifications = window.SOCStore.getNotifications();

// =====================================
// 2. APP STATE AND STORAGE
// =====================================

const incidentBaselines = new Map();
let draftDirty = false;
let handledRevision = window.SOCStore.getRevision();

function roleKey(role) {
  return window.SOCStore.roleKey(role);
}

function isL2Visible(incident) {
  return incident.assignedUserId != null && String(incident.assignedUserId) === String(window.SOCStore.getProfile()?.id);
}

function loadCases() {
  const rows = window.SOCStore.getCases().filter(isL2Visible);
  incidentBaselines.clear();
  rows.forEach(item => incidentBaselines.set(item.id, structuredClone(item)));
  return rows;
}

function getProfile() {
  return window.SOCStore.getProfile() || {};
}

async function setProfile(profile) {
  const updated = await window.SOCStore.updateProfile(profile);
  refreshSharedData();
  return updated;
}

function isLoggedIn() {
  return !!window.SOCStore.getProfile();
}

async function setLoggedIn(value) {
  if (!value) await window.SOCStore.logout();
}

var cases = loadCases();
var profile = getProfile();
var page = document.body.dataset.page || "dashboard";
var current = new URLSearchParams(window.location.search).get("incident") || (cases[0] && cases[0].id) || "";
let tab = document.body.dataset.defaultTab || "Evidence";
let filter = "";
let search = "";

const PAGE_FILES = {
  dashboard: "dashboard.php",
  assigned: "assigned-incidents.php",
  escalated: "escalated-incidents.php",
  investigation: "investigation.php",
  details: "incident-details.php",
  resolved: "resolved-incidents.php",
  logs: "/Views/SOC2/log-explorer.php",
  assets: "assets.php",
  reports: "/Views/SOC2/reports.php",
  profile: "/Views/SOC2/profile.php",
  notifications: "/Views/SOC2/notifications.php",
  login: "/Views/Auth/login.php"
};

const ROLE_HOME = {
  soc1: window.SOCStore.homeFor("soc1"),
  soc2: window.SOCStore.homeFor("soc2"),
  manager: window.SOCStore.homeFor("manager")
};

const $ = selector => document.querySelector(selector);

let saveInFlight = false;
async function save() {
  if (saveInFlight) { notify("A save is already in progress. Please wait."); return false; }
  saveInFlight = true;
  const controls = Array.from(document.querySelectorAll("#saveNotes, #resolveCase, #confirmManagerEscalation, [data-phish-action], [data-net-action], [data-auth-action], #responseActionForm button, [data-response-command=result]"), node => [node, node.disabled]);
  controls.forEach(([node]) => { node.disabled = true; });
  try {
    for (const candidate of cases) {
      const baseline = incidentBaselines.get(candidate.id);
      if (!baseline || JSON.stringify(candidate) === JSON.stringify(baseline)) continue;
      const latest = window.SOCStore.getCase(candidate.id);
      if (!latest || latest.status !== baseline.status || String(latest.assignedUserId) !== String(baseline.assignedUserId)) {
        throw new Error("This incident's status or assignee changed. Refresh before saving your edits.");
      }
      if (!canInvestigate(latest)) throw new Error("Only the assigned analyst can update this active incident.");
      const starting = candidate.status !== baseline.status;
      if (starting && candidate.status !== "Under Investigation") {
        throw new Error("Use an authorized incident action to change status.");
      }
      const draft = { ...candidate, status: baseline.status };
      let saved = await window.SOCStore.saveIncident(draft, baseline);
      if (starting) saved = await window.SOCStore.startInvestigation(candidate.id);
      Object.assign(candidate, saved);
      incidentBaselines.set(candidate.id, structuredClone(saved));
    }
    noteSaved();
    return true;
  } catch (error) {
    // Keep original baselines so a second click cannot bypass a save conflict.
    // Restore only unsaved status changes so validation cannot lock an active form.
    cases.forEach(candidate => {
      const baseline = incidentBaselines.get(candidate.id);
      if (baseline) candidate.status = baseline.status;
    });
    draftDirty = true;
    notify(error.message || "The incident could not be saved.");
    return false;
  } finally { saveInFlight = false; controls.forEach(([node, disabled]) => { if (node.isConnected) node.disabled = disabled; }); }
}

function noteSaved() {
  handledRevision = window.SOCStore.getRevision();
  draftDirty = typeof window.hasInvestigationDrafts === "function" && window.hasInvestigationDrafts();
  notifications = window.SOCStore.getNotifications();
}

function refreshSharedData() {
  cases = loadCases();
  profile = getProfile();
  notifications = window.SOCStore.getNotifications();
  noteSaved();
}

function canInvestigate(incident) {
  return !!incident && incident.status !== "Escalated to Manager" && window.SOCStore.canEditIncident(incident);
}

function setupSharedUpdates() {
  document.addEventListener("input", event => {
    if (event.target.matches("input:not([type=search]), textarea, select") && !event.target.closest(".filters, .toolbar") && !["search","overview-period"].includes(event.target.id)) draftDirty = true;
  });
  document.addEventListener("change", event => {
    if (event.target.matches("input, textarea, select") && !["severity-filter","overview-period"].includes(event.target.id)) draftDirty = true;
  });
  window.SOCStore.subscribe(change => {
    if (!change.external || window.SOCStore.getRevision() === handledRevision) return;
    if (!window.SOCStore.requireRole("soc2")) return;
    const unsaved = draftDirty || cases.some(item => JSON.stringify(item) !== JSON.stringify(incidentBaselines.get(item.id)));
    if (!unsaved) { refreshSharedData(); render(); return; }
    if (document.getElementById("sharedUpdateNotice")) return;
    const banner = document.createElement("p");
    banner.id = "sharedUpdateNotice";
    banner.className = "startup-error";
    banner.setAttribute("role", "status");
    banner.textContent = "Shared records changed. Your draft is preserved. Save it, or refresh to discard it and load the latest records. ";
    const refresh = document.createElement("button");
    refresh.type = "button";
    refresh.textContent = "Refresh records";
    refresh.onclick = () => { window.resetInvestigationDrafts?.(); refreshSharedData(); render(); banner.remove(); };
    banner.appendChild(refresh);
    document.querySelector(".content")?.prepend(banner);
  });
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function initials(name) {
  return String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("") || "SC";
}

function isMine(incident) {
  return incident.assignedUserId != null && String(incident.assignedUserId) === String(profile.id);
}

function pageUrl(destination, id) {
  const file = PAGE_FILES[destination];
  if (!file) return "";
  const url = new URL(file, window.location.href);
  if (id) url.searchParams.set("incident", id);
  return url.href;
}

function go(destination, id) {
  const url = pageUrl(destination, id);
  if (!url) return;

  if (destination !== page) {
    window.location.assign(url);
    return;
  }

  page = destination;
  if (id) current = id;
  filter = "";
  search = "";
  render();
  window.scrollTo(0, 0);
}

function severityBadge(value) {
  return `<span class="badge ${esc(value.toLowerCase())}">${esc(value)}</span>`;
}

function statusBadge(value) {
  const cls = value === "Resolved" ? "green"
    : value === "Under Investigation" ? "high"
    : "neutral";
  return `<span class="badge ${cls}">${esc(value)}</span>`;
}

function notify(message) {
  const element = document.createElement("div");
  element.className = "toast";
  element.textContent = message;
  document.body.appendChild(element);
  setTimeout(() => element.remove(), 3200);
}

function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value ?? "";
}

function setHtml(id, value) {
  const element = document.getElementById(id);
  if (element) element.innerHTML = window.SOCShell.safeHtml(value);
}

function applyProfileToChrome() {
  setText("topbar-name", profile.name);
  setText("topbar-role", profile.role);
  setText("topbar-avatar", initials(profile.name));
  setText("sidebar-analyst", profile.name);
  setText("sidebar-role", profile.role);
}

function actionButton(incident, kind) {
  if (kind === "details") {
    return `<button class="btn secondary" data-details="${esc(incident.id)}">See details →</button>`;
  }
  return `<button class="btn secondary" data-open="${esc(incident.id)}">Investigate →</button>`;
}

function actionKindFor(incident) {
  return canInvestigate(incident) ? "investigate" : "details";
}

function fillIncidentTable(rows) {
  const tbody = document.querySelector("#incident-table tbody");
  if (!tbody) return;

  tbody.innerHTML = rows.map(c => `
    <tr>
      <td class="link" data-${actionKindFor(c) === "details" ? "details" : "open"}="${esc(c.id)}">${esc(c.id)}</td>
      <td>${esc(c.title)}</td>
      <td>${severityBadge(c.severity)}</td>
      <td>${statusBadge(c.status)}</td>
      <td>${esc(c.assigned)}</td>
      <td>${esc(window.SOCStore.displayTime(c.created))}</td>
      <td>${actionButton(c, actionKindFor(c))}</td>
    </tr>
  `).join("") || `
    <tr>
      <td colspan="7" class="empty">No incidents match your filters.</td>
    </tr>
  `;
}

function fillNotificationList(list) {
  if (!list) return;
  list.innerHTML = notifications.map(item => `
    <button type="button" class="notify-item" data-notification="${esc(item.id)}">
      <strong>${esc(item.title)}</strong>
      <span>${esc(item.body)}</span>
      <em>${esc(window.SOCStore.displayTime(item.time))}</em>
    </button>
  `).join("");
}

window.SOC_APP = {
  get cases() { return cases; },
  get profile() { return profile; },
  set profile(value) { profile = value; },
  get page() { return page; },
  get current() { return current; },
  set current(value) { current = value; },
  get tab() { return tab; },
  set tab(value) { tab = value; },
  get filter() { return filter; },
  set filter(value) { filter = value; },
  get search() { return search; },
  set search(value) { search = value; },
  save,
  setProfile,
  setLoggedIn,
  isLoggedIn,
  pageUrl,
  isMine
};

Object.assign(window, {
  $, esc, initials, isMine, pageUrl, go, severityBadge, statusBadge, notify,
  setText, setHtml, applyProfileToChrome, fillIncidentTable, fillNotificationList,
  getCurrentProfileName: () => profile.name,
  roleKey, ROLE_HOME, isLoggedIn, setLoggedIn, canInvestigate, setupSharedUpdates, refreshSharedData, noteSaved
});
