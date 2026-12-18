// L1 view adapter. All records use the PHP API.
var socData = { profile: {}, incidents: [], alerts: [], logs: [], assets: [], users: [] };
var incidentOriginals = new Map();
var incidentViews = new Map();
var logViews = new Map();

function cloneData(value) { return JSON.parse(JSON.stringify(value)); }
function sameData(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function mapSharedIncident(item) {
    return Object.assign({}, cloneData(item), {
        workflowStatus: item.status,
        status: item.status,
        owner: item.assigned || "Unassigned",
        description: item.summary || item.description || "",
        date: SOCStore.displayDate(item.created),
        resolutionNote: item.resolution || "",
        escalationReason: item.tier1 || item.escalationReason || "",
        wasEscalated: !!(item.escalatedAt || item.escalatedByUserId || item.escalationTarget),
        evidenceImage: item.evidenceImage || "",
        evidenceName: item.evidenceName || ""
    });
}
function mapLog(row) {
    var type = /windows|authentication/i.test(row.source) ? "Authentication"
        : /firewall/i.test(row.source) ? "Firewall"
        : /dns/i.test(row.source) ? "DNS"
        : /email/i.test(row.source) ? "Email Gateway"
        : /ids|network/i.test(row.source) ? "Network IDS" : row.source || "System";
    return Object.assign({}, row, {
        time: row.timestamp || row.time || "",
        type: type,
        source: row.sourceIp || "",
        destination: row.destinationIp || "",
        event: row.eventType || row.event || "",
        message: row.message || "",
        raw: JSON.stringify(row, null, 2)
    });
}
function mergeRows(target, next) {
    var previous = new Map(target.map(function (row) { return [row.id, row]; }));
    var rows = next.map(function (row) {
        var existing = previous.get(row.id);
        return existing ? Object.assign(existing, row) : row;
    });
    target.splice.apply(target, [0, target.length].concat(rows));
}
function loadData() {
    var profile = SOCStore.getProfile();
    socData.profile = profile ? Object.assign({}, profile, {
        department: profile.team || "Security Operations",
        employeeId: "SOC-" + String(profile.id).padStart(3, "0")
    }) : {};
    var canonical = SOCStore.getCases();
    mergeRows(socData.incidents, canonical.map(mapSharedIncident));
    incidentOriginals = new Map(canonical.map(function (item) { return [item.id, cloneData(item)]; }));
    incidentViews = new Map(socData.incidents.map(function (item) { return [item.id, cloneData(item)]; }));
    mergeRows(socData.alerts, SOCStore.getAlerts());
    mergeRows(socData.logs, SOCStore.getLogs().map(mapLog));
    logViews = new Map(socData.logs.map(function (row) { return [row.id, cloneData(row)]; }));
    socData.assets = SOCStore.getAssets().map(function (asset) {
        var risks = canonical.filter(function (item) { return item.asset === asset.name || item.asset === asset.id || item.asset === asset.hostname; })
            .map(function (item) { return item.severity; });
        var ranking = ["Critical", "High", "Medium", "Low"];
        var risk = ranking.find(function (severity) { return risks.includes(severity); });
        return Object.assign({}, asset, { risk: asset.risk || risk || "Unknown", status: asset.status || "Unknown" });
    });
    socData.users = SOCStore.getUsers();
}
function toSharedCase(incident, baseline, projected) {
    var candidate = cloneData(baseline);
    var aliases = { description: "summary", resolutionNote: "resolution", escalationReason: "tier1", owner: "assigned" };
    var ignored = ["workflowStatus", "wasEscalated", "date"];
    Object.keys(incident).forEach(function (key) {
        if (ignored.includes(key) || sameData(incident[key], projected[key])) return;
        if (key === "status") {
            candidate.status = incident.status === "Open" ? "New"
                : incident.status === "Investigating" ? "Under Investigation" : incident.status;
        } else {
            candidate[aliases[key] || key] = cloneData(incident[key]);
        }
    });
    return candidate;
}
async function saveData() {
    // Await persistence before advancing local baselines or showing success.
    for (var incident of socData.incidents) {
        var original = incidentOriginals.get(incident.id);
        var view = incidentViews.get(incident.id);
        if (!original || !view) continue;
        var candidate = toSharedCase(incident, original, view);
        if (!sameData(candidate, original)) {
            var saved = await SOCStore.saveIncident(candidate, original);
            incidentOriginals.set(incident.id, cloneData(saved));
            incidentViews.set(incident.id, cloneData(incident));
        }
    }
    for (var row of socData.logs) {
        var previous = logViews.get(row.id);
        if (previous && row.reviewStatus !== previous.reviewStatus) {
            await SOCStore.patchLog(row.id, { reviewStatus: row.reviewStatus });
            logViews.set(row.id, cloneData(row));
        }
    }
}
function syncIncident(id) {
    var latest = SOCStore.getCase(id);
    var mapped = mapSharedIncident(latest);
    var current = socData.incidents.find(function (item) { return item.id === id; });
    if (current) Object.assign(current, mapped);
    else { current = mapped; socData.incidents.push(current); }
    incidentOriginals.set(id, cloneData(latest));
    incidentViews.set(id, cloneData(current));
    mergeRows(socData.alerts, SOCStore.getAlerts());
    return current;
}
function getAlerts() { return socData.alerts; }
function getAlert(id) { return socData.alerts.find(function (item) { return item.id === id; }) || null; }
function getIncidents() { return socData.incidents; }
function getIncident(id) { return socData.incidents.find(function (item) { return item.id === id; }) || null; }
function isL1Mine(incident) {
    var user = SOCStore.getProfile();
    if (!user) return false;
    if (incident.aiResolved && incident.status === "Resolved") return true;
    var ids = [incident.l1OwnerUserId, incident.reporterUserId, incident.escalatedByUserId, incident.assignedUserId];
    if (ids.some(function (id) { return id != null && String(id) === String(user.id); })) return true;
    return !ids.some(function (id) { return id != null && id !== ""; })
        && [incident.reporter, incident.escalated, incident.assigned, incident.owner].includes(user.name);
}
function isOpenIncident(incident) {
    return !!incident && !["Resolved", "Closed"].includes(incident.status);
}
function isManualOpen(incident) {
    return isOpenIncident(incident) && !incident.aiCreated && !incident.wasEscalated && !["Escalated", "Assigned", "Escalated to Manager"].includes(incident.status);
}
function isL1Actionable(incident) {
    return isL1Mine(incident) && !incident.wasEscalated
        && !["Resolved", "Closed"].includes(incident.status)
        && (incident.assignedUserId != null && String(incident.assignedUserId) === String(getProfile().id));
}
const creationImageLimit = 5 * 1024 * 1024;
function evidenceUpload(dataUrl, fileName, file, creationImage = false) {
    if (!dataUrl) return null;
    if (typeof dataUrl !== "string" || !/^data:[^,]*,/i.test(dataUrl)) throw new Error("The evidence file could not be read.");
    var mime = file && file.type || (dataUrl.match(/^data:([^;,]+)/i) || [])[1] || "application/octet-stream";
    var extension = String(fileName || "").split(".").pop().toLowerCase();
    var inferred = { eml: "message/rfc822", txt: "text/plain", log: "text/plain", csv: "text/csv", json: "application/json", pdf: "application/pdf" };
    if ((!mime || mime === "application/octet-stream") && inferred[extension]) mime = inferred[extension];
    var size = file && file.size;
    if (size == null) { var encoded = dataUrl.slice(dataUrl.indexOf(",") + 1); size = /;base64,/i.test(dataUrl) ? atob(encoded).length : new TextEncoder().encode(decodeURIComponent(encoded)).length; }
    if (creationImage && size > creationImageLimit) throw new Error("Maximum image size is 5 MB.");
    if (!creationImage && size > 500 * 1024) throw new Error("The evidence file must be 500 KB or smaller.");
    return { name: fileName || "Evidence file", mimeType: mime, dataUrl: dataUrl.replace(/^data:[^;]*;/, "data:" + mime + ";"), size: size };
}
async function updateIncident(id, status, note, attachment) {
    await saveData();
    var incident = getIncident(id);
    if (!incident || !isL1Actionable(incident)) throw new Error("This incident has already been handed off or belongs to another analyst.");
    if (!["Escalated", "Resolved"].includes(status)) throw new Error("Unsupported L1 action.");
    await SOCStore.finishIncident(id, status, note, attachment || null);
    noteSocWrite(); return syncIncident(id);
}
function getAssets() { return socData.assets; }
function getUsers() { return socData.users; }
function getLogs() { return socData.logs; }
function getProfile() { return socData.profile; }
async function updateProfile(name, email, department) {
    await SOCStore.updateProfile({ name: name, email: email, team: department });
    loadData();
    noteSocWrite();
}
function showStartupError(error) {
    var box = document.createElement("p");
    box.className = "notice startup-error";
    box.setAttribute("role", "alert");
    box.textContent = "Could not load the shared data. " + error.message;
    document.body.prepend(box);
    document.body.classList.remove("vx-page-loading");
}
function onSocReady(callback) {
    document.addEventListener("DOMContentLoaded", function () {
        SOCStore.ready.then(function () {
            if (!SOCStore.requireRole(document.body.dataset.requiredRole || "soc1")) return;
            loadData();
            callback();
            document.body.dataset.socReady = '1';
        }).catch(showStartupError);
    });
}
