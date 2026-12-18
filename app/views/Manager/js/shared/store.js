import { formatStamp, nowStamp, parseStamp } from "./ui.js";

// Manager views adapt shared records; no role-specific database is kept here.
const store = () => window.SOCStore;
export const STATUSES = ["New", "Assigned", "Escalated", "Under Investigation", "Escalated to Manager", "Resolved", "Closed"];
export const MANAGER_STATUS_OPTIONS = STATUSES.filter(status => status !== "New");
export const SEVERITIES = ["Critical", "High", "Medium", "Low"];
export const SOC2_ANALYSTS = [];
export const SOC1_ANALYSTS = [];

function refreshAnalysts() {
  const users = store().getUsers().filter(user => user.status === "approved");
  SOC2_ANALYSTS.splice(0, SOC2_ANALYSTS.length, ...users.filter(user => store().roleKey(user.role) === "soc2"));
  SOC1_ANALYSTS.splice(0, SOC1_ANALYSTS.length, ...users.filter(user => store().roleKey(user.role) === "soc1"));
}

function normalizeIncident(incident) {
  return {
    ...incident,
    source: incident.escalationSource || (incident.escalationTarget === "manager" ? "SOC 2" : "SOC 1"),
    escalationSource: incident.escalationSource || (incident.escalationTarget === "manager" ? "SOC 2" : "SOC 1"),
    escalationReason: incident.escalationTarget === "manager" ? incident.managerEscalationReason || incident.escalationReason || incident.tier1 || "" : incident.escalationReason || incident.tier1 || "",
    classification: incident.classification || (incident.resolution && /false positive/i.test(incident.resolution) ? "False Positive" : "Not recorded"),
    findings: Array.isArray(incident.findings) ? incident.findings : [],
    evidence: Array.isArray(incident.evidence) ? incident.evidence : [],
    managerNotes: Array.isArray(incident.managerNotes) ? incident.managerNotes : [],
    managerDecisions: Array.isArray(incident.managerDecisions) ? incident.managerDecisions : [],
    updatedAt: incident.updatedAt || incident.escalatedAt || incident.created || "",
    events: incident.events || []
  };
}

export function isActive(incident) { return !["Resolved", "Closed"].includes(incident.status); }
export function isUnassigned(incident) { return !incident.assignedUserId && (!incident.assigned || incident.assigned.toLowerCase() === "unassigned"); }
export function isPendingAssignment(incident) { return isActive(incident) && isUnassigned(incident) && (incident.escalationTarget === "soc2" || incident.status === "Escalated"); }
export function isL2Incident(incident) { return incident.escalationTarget === "soc2" || incident.escalationTarget === "manager" || !!incident.escalatedAt || !!incident.escalatedByUserId || SOC2_ANALYSTS.some(user => String(user.id) === String(incident.assignedUserId)); }
export function isEscalatedToManager(incident) { return isActive(incident) && (incident.escalationTarget === "manager" || incident.status === "Escalated to Manager"); }
export function soc2Names() { refreshAnalysts(); return SOC2_ANALYSTS.map(user => user.name); }
export function getCases() { refreshAnalysts(); return store().getCases().map(normalizeIncident); }

export function getUsers() { refreshAnalysts(); return store().getUsers(); }
export function getProfile() { return store().getProfile() || {}; }
export function getIncident(id) { const incident = store().getCase(id); return incident ? normalizeIncident(incident) : null; }

function manager() {
  const profile = store().getProfile();
  if (!profile || store().roleKey(profile.role) !== "manager") throw new Error("Sign in as a SOC Manager to make this change.");
  return profile;
}

export function workflowSnapshot(incident) {
  return incident ? { id: incident.id, status: incident.status, assignedUserId: incident.assignedUserId == null ? null : String(incident.assignedUserId) } : null;
}

function assertWorkflow(current, expected) {
  if (!expected) return;
  const actual = workflowSnapshot(current);
  if (!actual || actual.id !== expected.id || actual.status !== expected.status || actual.assignedUserId !== (expected.assignedUserId == null ? null : String(expected.assignedUserId))) {
    throw new Error("This incident's status or assignee changed. Refresh the record before applying this action.");
  }
}

async function recordChange(id, mutate, text, expectedWorkflow) {
  const actor = manager();
  const baseline = store().getCase(id);
  if (!baseline) throw new Error("Incident not found.");
  assertWorkflow(baseline, expectedWorkflow);
  const candidate = structuredClone(baseline);
  mutate(candidate);
  candidate.updatedAt = nowStamp();
  candidate.events = [...(candidate.events || []), [candidate.updatedAt, text(actor)]];
  return normalizeIncident(await store().saveIncident(candidate, baseline));
}

export async function assignIncident(id, analystId, expectedWorkflow) {
  manager();
  refreshAnalysts();
  const analyst = SOC2_ANALYSTS.find(user => String(user.id) === String(analystId));
  if (!analyst) throw new Error("Select an approved SOC 2 analyst.");
  const incident = store().getCase(id);
  assertWorkflow(incident, expectedWorkflow);
  if (!incident || !isActive(incident) || !isL2Incident(incident)) throw new Error("Only active escalated investigations can be assigned to SOC 2.");
  return normalizeIncident(await store().assignIncident(id, analyst.id, expectedWorkflow));
}

export async function closeUnassignedIncident(id, expectedWorkflow) {
  manager();
  return normalizeIncident(await store().closeUnassignedIncident(id, expectedWorkflow));
}

export function addManagerNote(id, text) {
  if (!String(text || "").trim()) throw new Error("Enter a management note.");
  return recordChange(id, incident => {
    const profile = getProfile();
    incident.managerNotes = [...(incident.managerNotes || []), { at: nowStamp(), author: profile.name, actorUserId: profile.id, actorRole: profile.role, text: text.trim() }];
  }, actor => `Manager note recorded by ${actor.name}`);
}

export function addManagerDecision(id, decision, rationale) {
  if (!decision) throw new Error("Select a management decision.");
  return recordChange(id, incident => {
    const profile = getProfile();
    incident.managerDecisions = [...(incident.managerDecisions || []), { at: nowStamp(), author: profile.name, actorUserId: profile.id, actorRole: profile.role, decision, rationale: String(rationale || "").trim() }];
  }, actor => `Manager decision recorded by ${actor.name}: ${decision}`);
}

export function updateStatus(id, status, expectedWorkflow) {
  if (!MANAGER_STATUS_OPTIONS.includes(status)) throw new Error("Unsupported status.");
  return recordChange(id, incident => {
    const before = incident.status;
    if (["Assigned", "Under Investigation"].includes(status) && !incident.assignedUserId) throw new Error("Assign the incident to an analyst first.");
    if (["Resolved", "Closed"].includes(status) && !String(incident.resolution || "").trim()) throw new Error("An analyst must record a resolution before this status can be selected.");
    incident.status = status;
    if (status === "Escalated to Manager") {
      incident.escalationTarget = "manager";
      incident.escalationSource = "SOC 2";
    } else if (before === "Escalated to Manager" && status === "Under Investigation") {
      incident.escalationTarget = "soc2";
    }
    if (status === "Resolved" && !incident.resolvedAt) incident.resolvedAt = nowStamp();
    if (status === "Closed") incident.closedAt = nowStamp();
  }, actor => `Response status changed to ${status} by ${actor.name}`, expectedWorkflow);
}

export function recentActivity(limit = 8) {
  return getCases().flatMap(incident => (incident.events || []).map(([at, text]) => ({ id: incident.id, title: incident.title, at, text, severity: incident.severity })))
    .sort((a, b) => (parseStamp(b.at)?.getTime() || 0) - (parseStamp(a.at)?.getTime() || 0)).slice(0, limit);
}

export function analystWorkload(userId) {
  refreshAnalysts();
  const analyst = SOC2_ANALYSTS.find(user => String(user.id) === String(userId));
  const assigned = getCases().filter(incident => isActive(incident) && analyst && String(incident.assignedUserId) === String(analyst.id));
  return { id: analyst?.id ?? userId, name: analyst?.name || "Unknown analyst", active: assigned.length, critical: assigned.filter(incident => incident.severity === "Critical").length, overdue: assigned.filter(incident => incident.dueAt && parseStamp(incident.dueAt) < new Date()).length };
}

export function teamStats() {
  const incidents = getCases();
  const soc1 = SOC1_ANALYSTS.map(user => {
    const owned = incidents.filter(incident => String(incident.l1OwnerUserId || incident.reporterUserId) === String(user.id));
    const awaiting = owned.filter(incident => isActive(incident) && !isL2Incident(incident)).length;
    const reviewed = owned.filter(incident => isL2Incident(incident) || !isActive(incident)).length;
    return { ...user, awaiting, reviewed, workload: awaiting >= 8 ? "High" : awaiting >= 5 ? "Moderate" : "Normal" };
  });
  const soc2 = SOC2_ANALYSTS.map(user => analystWorkload(user.id));
  return { soc1, soc2, unassigned: incidents.filter(isPendingAssignment).length, soc1Awaiting: soc1.reduce((sum, user) => sum + user.awaiting, 0), soc2Active: soc2.reduce((sum, user) => sum + user.active, 0) };
}

export function loadManagerUsers() { return store().getUsers(); }
export function updateProfile(profile) { return store().updateProfile(profile); }
export function changePassword(currentPassword, nextPassword) { return store().changePassword(currentPassword, nextPassword); }
export function approveUser(id) { return store().approveUser(id); }
export function resetPassword(id, password) { return store().resetPassword(id, password); }
export function requireManagerSession() { return !!store().requireRole("manager"); }
export function logout() { return store().logout(); }
export async function initStore() { if (!store()) throw new Error("Shared data could not be loaded."); await store().ready; refreshAnalysts(); return getCases(); }
export function formatIncidentTime(incident) { return formatStamp(incident.updatedAt || incident.escalatedAt || incident.created); }

export function updateAnalystAccount(id, fields, expected) { return store().updateAnalystAccount(id, fields, expected); }
export function deleteAnalystAccount(id, expected) { return store().deleteAnalystAccount(id, expected); }
export function getSlaSettings() { return store().getSlaSettings(); }
export function updateSlaSettings(settings) { return store().updateSlaSettings(settings); }
