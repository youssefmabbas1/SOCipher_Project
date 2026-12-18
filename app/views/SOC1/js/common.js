// Common functions used by all SOC 1 pages.

function safeText(value) {
    var text = String(value === null || value === undefined ? "" : value);

    text = text.replace(/&/g, "&amp;");
    text = text.replace(/</g, "&lt;");
    text = text.replace(/>/g, "&gt;");
    text = text.replace(/"/g, "&quot;");
    text = text.replace(/'/g, "&#39;");

    return text;
}

function makeBadge(status) {
    var badgeClass = String(status).toLowerCase().replace(/[^a-z0-9-]+/g, "-");

    return '<span class="badge badge-' + badgeClass + '">' +
        safeText(status) + '</span>';
}

function roleKey(role) {
    var value = String(role || "").toLowerCase();
    if (value.includes("manager")) return "manager";
    if (value.includes("soc 1") || value.includes("tier 1") || value.includes("soc1") || value.includes("level 1")) return "soc1";
    if (value.includes("soc 2") || value.includes("tier 2") || value.includes("soc2") || value.includes("level 2")) return "soc2";
    return "";
}

function initialsFor(name) {
    return String(name || "SC")
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, 2)
        .map(function (part) { return part[0].toUpperCase(); })
        .join("") || "SC";
}

function enforceSoc1Session() { return SOCStore.requireRole(document.body.dataset.requiredRole || "soc1"); }

function setupPage() {
    var session = enforceSoc1Session();
    if (!session) {
        return;
    }

    var currentPage = document.body.getAttribute("data-page");
    window.SOCShell.mount({ role: document.body.dataset.requiredRole || "soc1", page: currentPage });
}

function showMessage(elementId, message) {
    document.getElementById(elementId).textContent = message;
}

onSocReady(setupPage);


function noteSocWrite() { window.SOCShell.refresh(); }
function setupSocNotifications() { window.SOCShell.refresh(); }
onSocReady(function () { setupSocNotifications(); });

function labelCells(row, body) {
    const headers = body.closest("table").tHead.rows[0].cells;
    Array.from(row.cells).forEach((cell,i) => { cell.dataset.label = headers[i].textContent.trim(); });
}
