import { ensureActionDialogs, openManagerEscalation, setupEvidenceTabs } from "../features/investigation-controls.js";
import { ensurePhishingWorkspace, bindPhishingWorkspace, renderPhishingWorkspace } from "../features/phishing.js";
import { ensureNetworkWorkspace, bindNetworkWorkspace, renderNetworkWorkspace } from "../features/network.js";
import { ensureAuthWorkspace, bindAuthWorkspace, renderAuthWorkspace } from "../features/unauthorized.js";
import { startPage } from "../shared/page-loader.js";

const renderedFields = new Map();
const workflowOpenStates = new Map();
const sectionFields = {
  notes: ["editNotes"],
  resolution: ["editResolution"],
  access: ["authFindings"],
  response: []
};
const trackedFields = Object.values(sectionFields).flat();
function hasInvestigationDrafts(excludedSections = []) {
  const excluded = new Set((Array.isArray(excludedSections) ? excludedSections : [excludedSections]).flatMap(section => sectionFields[section] || []));
  return trackedFields.some(id => {
    const field = document.getElementById(id);
    return !excluded.has(id) && field && renderedFields.has(id) && field.value !== renderedFields.get(id);
  });
}
window.hasInvestigationDrafts = hasInvestigationDrafts;
window.resetInvestigationDrafts = () => renderedFields.clear();

function showInvestigationTab(name) {
  const buttons = document.querySelectorAll(".tabs button[data-tab]");
  const panels = document.querySelectorAll(".tab-panel[data-tab-panel]");
  if (!Array.from(buttons).some(button => button.dataset.tab === name)) return;

  window.SOC_APP.tab = name;
  buttons.forEach(button => {
    button.classList.toggle("active", button.dataset.tab === name);
  });
  panels.forEach(panel => {
    panel.classList.toggle("active", panel.dataset.tabPanel === name);
  });
}

function bindInvestigationTabs() {
  const tabs = document.querySelector(".tabs");
  if (!tabs || tabs.dataset.bound) return;
  tabs.dataset.bound = "1";
  tabs.addEventListener("click", event => {
    const button = event.target.closest("button[data-tab]");
    if (button && tabs.contains(button)) showInvestigationTab(button.dataset.tab);
  });
}

function actionTemplateFor(incident) {
  const value = String(incident.category || incident.attackType || "").toLowerCase();
  if (value.includes("phish")) return "phishing";
  if (value.includes("network") || value.includes("ddos") || value.includes("scan")) return "network";
  if (value.includes("unauth") || value.includes("access") || value.includes("identity") || value.includes("login")) {
    return "unauthorized";
  }
  return "generic";
}

// Category investigations start at their own header. Reuse the existing controls
// below the category workspace so there is only one bound form for each action.
function arrangeCategoryInterface(workspace, incident) {
  const generic = document.getElementById("genericInvestigation");
  if (!generic) return;
  let workflow = document.getElementById("categoryWorkflow");
  if (workspace) {
    generic.classList.add("is-hidden");
    if (!workflow) {
      workflow = document.createElement("section");
      workflow.id = "categoryWorkflow";
      workflow.className = "category-workflow";
      workflow.innerHTML = '<h2>Investigation workflow</h2>';
      const addSection = (key, label) => {
        const section = document.createElement("details");
        section.className = "workflow-section";
        section.dataset.workflowSection = key;
        section.addEventListener("toggle", () => { if (section.dataset.incidentId) workflowOpenStates.set(section.dataset.incidentId + ":" + key, section.open); });
        const summary = document.createElement("summary");
        summary.textContent = label;
        const body = document.createElement("div");
        body.className = "workflow-body";
        section.append(summary, body);
        workflow.append(section);
        return body;
      };
      addSection("ai", "AI investigation & notes").id = "aiWorkflowSlot";
      const handoff = addSection("soc1", "SOC 1 notes");
      handoff.id = "soc1Handoff";
      handoff.classList.add("soc1-handoff");
      const panel = generic.querySelector('[data-tab-panel="Investigation Notes"]');
      addSection("manager", "Manager notes").id = "managerHandoff";
      const notes = addSection("notes", "Investigation notes");
      if (panel) {
        panel.dataset.originalTab = "Investigation Notes";
        panel.removeAttribute("data-tab-panel");
        panel.classList.remove("tab-panel", "active");
        notes.append(panel);
      }
    }
    workspace.append(workflow);
    for (const section of workflow.querySelectorAll(".workflow-section")) {
      const key = incident.id + ":" + section.dataset.workflowSection;
      if (section.dataset.incidentId !== incident.id) section.open = workflowOpenStates.get(key) || false;
      section.dataset.incidentId = incident.id;
      if (section.dataset.workflowSection === "soc1") {
        const count = window.SOCEvidence ? window.SOCEvidence.records(incident).length : (incident.evidence || []).length;
        section.querySelector("summary").textContent = "SOC 1 notes — " + count + (count === 1 ? " attachment" : " attachments");
      }
    }
    window.renderSoc1Handoff(document.getElementById("soc1Handoff"), incident);
    renderManagerHandoff(document.getElementById("managerHandoff"), incident);
    return;
  }
  generic.classList.remove("is-hidden");
  if (workflow) {
    for (const panel of workflow.querySelectorAll("[data-original-tab]")) {
      panel.dataset.tabPanel = panel.dataset.originalTab;
      delete panel.dataset.originalTab;
      panel.classList.add("tab-panel");
      generic.querySelector(".tabbody").append(panel);
    }
    workflow.remove();
  }
}

function renderManagerHandoff(container, incident) {
  if (!container) return;
  container.replaceChildren();
  const add = (title, rows) => {
    const heading = document.createElement("h3");
    heading.textContent = title;
    const list = document.createElement("ul");
    list.className = "manager-history-list";
    for (const text of rows) {
      const item = document.createElement("li");
      item.textContent = text;
      list.append(item);
    }
    if (!rows.length) {
      const item = document.createElement("li");
      item.className = "helper";
      item.textContent = "No " + title.toLowerCase() + " recorded.";
      list.append(item);
    }
    container.append(heading, list);
  };
  const managers = (window.SOCStore?.getUsers?.() || []).filter(user => /manager/i.test(user.role || ""));
  const ids = new Set(managers.map(user => String(user.id)));
  const isManager = entry => ids.has(String(entry?.actorUserId ?? entry?.performedByUserId ?? entry?.userId ?? "")) || /manager/i.test(entry?.actorRole || entry?.role || "") || managers.some(user => [entry?.author, entry?.actor, entry?.performedBy].includes(user.name));
  const format = entry => typeof entry === "string" ? entry : [window.SOCStore.displayTime(entry.at || entry.time || entry.createdAt || entry.timestamp), entry.author || entry.actor || entry.performedBy, entry.text || entry.action || entry.type || entry.event, entry.decision, entry.rationale || entry.reason || entry.details, entry.status, entry.proof].filter(Boolean).join(" — ");
  add("Manager notes", (incident.managerNotes || []).map(format));
  add("Manager decisions", (incident.managerDecisions || []).map(format));
  const events = (incident.events || []).filter(event => {
    if (!Array.isArray(event)) return isManager(event) || managers.some(user => event.actor === user.name);
    const text = String(event[1] || "");
    return managers.some(user => {
      const name = String(user.name || "");
      return name && (text.startsWith(name + " — ") || text.includes(" by " + name) || text.startsWith(name + ": "));
    });
  }).map(event => Array.isArray(event) ? [window.SOCStore.displayTime(event[0]), ...event.slice(1)].filter(Boolean).join(" — ") : format(event));
  const actions = [...(incident.managerActions || []), ...(incident.actionAudit || []).filter(isManager), ...(incident.responseActions || []).filter(isManager)].map(format);
  add("Manager activity", [...new Set([...events, ...actions].filter(Boolean))]);
}

window.openManagerEscalation = openManagerEscalation;

function fillInvestigation({ savedSection } = {}) {
  const savedFields = new Set(sectionFields[savedSection] || []);
  const drafts = new Map();
  for (const id of trackedFields) {
    const field = document.getElementById(id);
    if (field && renderedFields.has(id) && field.value !== renderedFields.get(id) && !savedFields.has(id)) drafts.set(id, field.value);
  }
  const incident = window.currentIncident();
  if (!incident) {
    const content = document.querySelector(".content");
    if (content) content.innerHTML = '<p class="startup-error" role="alert">This incident was not found in the SOC L2 queue.</p>';
    return;
  }

  const template = actionTemplateFor(incident);
  const isPhishing = template === "phishing";
  const isNetwork = template === "network";
  const isUnauthorized = template === "unauthorized";
  const useWorkspace = isPhishing || isNetwork || isUnauthorized;

  ensureActionDialogs();
  ensurePhishingWorkspace();
  bindPhishingWorkspace();
  ensureNetworkWorkspace();
  bindNetworkWorkspace();
  ensureAuthWorkspace();
  bindAuthWorkspace();
  ["phish","net","auth"].forEach(setupEvidenceTabs);

  document.querySelectorAll(".content > .detail-top").forEach(section => {
    section.classList.toggle("is-hidden", useWorkspace);
  });
  const phishWorkspace = document.getElementById("phishingWorkspace");
  if (phishWorkspace) phishWorkspace.classList.toggle("is-hidden", !isPhishing);
  const netWorkspace = document.getElementById("networkWorkspace");
  if (netWorkspace) netWorkspace.classList.toggle("is-hidden", !isNetwork);
  const authWorkspace = document.getElementById("authWorkspace");
  if (authWorkspace) authWorkspace.classList.toggle("is-hidden", !isUnauthorized);

  arrangeCategoryInterface(isPhishing ? phishWorkspace : isNetwork ? netWorkspace : isUnauthorized ? authWorkspace : null, incident);

  const heading = document.querySelector(".content > .heading");
  if (heading) heading.classList.toggle("is-hidden", useWorkspace);

  window.fillIncidentHeader(incident);
  const genericEvidence = document.getElementById("investigation-evidence");
  if (genericEvidence && window.SOCEvidence && !useWorkspace) window.SOCEvidence.render(genericEvidence, incident);
  const notes = window.$("#editNotes");
  const resolution = window.$("#editResolution");

  if (notes) notes.value = incident.notes || "";
  window.setText("changeSeverity", incident.severity);
  window.setText("changeStatus", incident.status);
  if (resolution) resolution.value = incident.resolution || "";

  if (isPhishing) renderPhishingWorkspace(incident);
  if (isNetwork) renderNetworkWorkspace(incident);
  if (isUnauthorized) renderAuthWorkspace(incident);

  if (typeof window.fillResponseTables === "function") window.fillResponseTables(incident);
  bindInvestigationTabs();
  showInvestigationTab(window.SOC_APP.tab);
  for (const id of trackedFields) {
    const field = document.getElementById(id);
    if (!field) continue;
    if (savedSection === "response" && savedFields.has(id)) field.value = "";
    if (!sectionFields.response.includes(id) || !renderedFields.has(id) || savedFields.has(id)) renderedFields.set(id, field.value);
    if (drafts.has(id)) field.value = drafts.get(id);
  }
  window.noteSaved();
  const editable = window.canInvestigate(incident);
  document.querySelectorAll("#editNotes, #editResolution, #saveNotes, #saveResolution, #resolveCase, #escalateManager, [data-phish-action], [data-net-action], [data-auth-action], #phishFindings, #authFindings, #responseActionForm input, #responseActionForm select, #responseActionForm textarea, #responseActionForm button, [data-response-command=result]").forEach(control => { control.disabled = !editable; });
  let notice = document.getElementById("incidentReadOnly");
  if (!editable && !notice) {
    notice = document.createElement("p");
    notice.id = "incidentReadOnly";
    notice.className = "startup-error";
    notice.textContent = "This incident is read only. Only its assigned analyst can update an active investigation.";
    document.querySelector(".content")?.prepend(notice);
  } else if (editable && notice) notice.remove();
}

Object.assign(window, { showInvestigationTab, fillInvestigation, actionTemplateFor });

void startPage({
  scripts: ["shared/incident-details.js", "shared/soc1-handoff.js"],
  downloads: true
});
