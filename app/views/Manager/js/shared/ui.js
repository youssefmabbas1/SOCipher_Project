export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

export function initials(name) {
  return String(name || "")
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map(part => part[0].toUpperCase())
    .join("") || "SC";
}

export function notify(message, isError = false) {
  const element = document.createElement("div");
  element.className = isError ? "toast error" : "toast";
  element.textContent = message;
  document.body.appendChild(element);
  window.setTimeout(() => element.remove(), 3200);
}

// Keep a pending write from being submitted twice or replaced by a live refresh.
export async function withPending(container, action) {
  if (!container || container.dataset.saving === "1") return;
  container.dataset.saving = "1";
  container.setAttribute("aria-busy", "true");
  document.body.dataset.managerSaving = String(Number(document.body.dataset.managerSaving || 0) + 1);
  const controls = [...container.querySelectorAll("button, input, select, textarea")];
  if (container.matches("button, input, select, textarea")) controls.push(container);
  const disabled = controls.map(node => [node, node.disabled]);
  disabled.forEach(([node]) => { node.disabled = true; });
  try { return await action(); }
  finally {
    disabled.forEach(([node, wasDisabled]) => { node.disabled = wasDisabled; });
    delete container.dataset.saving;
    container.removeAttribute("aria-busy");
    document.body.dataset.managerSaving = String(Math.max(0, Number(document.body.dataset.managerSaving || 1) - 1));
  }
}

export function setText(id, value) {
  const element = document.getElementById(id);
  if (element) element.textContent = value ?? "";
}

export function setHtml(id, value) {
  const element = document.getElementById(id);
  if (element) element.innerHTML = window.SOCShell.safeHtml(value);
}

export function severityClass(value) {
  return String(value || "").toLowerCase().replace(/\s+/g, "-");
}

export function severityBadge(value) {
  return `<span class="badge ${esc(severityClass(value))}">${esc(value)}</span>`;
}

export function statusBadge(value) {
  const cls = value === "Resolved" || value === "Closed" ? "green"
    : value === "Escalated to Manager" || value === "Critical" ? "critical"
    : value === "Under Investigation" ? "high"
    : value === "Escalated" || value === "New" ? "medium"
    : "neutral";
  return `<span class="badge ${cls}">${esc(value)}</span>`;
}

export function parseStamp(value) {
  if (!value) return null;
  const normalized = String(value).replace(" ", "T");
  const date = new Date(normalized);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function formatStamp(value) {
  const date = value instanceof Date ? value : parseStamp(value);
  if (!date) return value || "—";
  const format = new Intl.DateTimeFormat('en-GB', {
    timeZone: document.documentElement.dataset.timezone || "Africa/Cairo",
    year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hour12:true
  });
  const parts = Object.fromEntries(format.formatToParts(date).map(part => [part.type, part.value]));
  return parts.year + '-' + parts.month + '-' + parts.day + ' ' + parts.hour + ':' + parts.minute + ' ' + parts.dayPeriod.toUpperCase();
}

export function nowStamp() {
  return new Date().toISOString();
}

export function isSameDay(value, reference = new Date()) {
  const date = parseStamp(value);
  return date && formatStamp(date).slice(0,10) === formatStamp(reference).slice(0,10);
}

export function emptyRow(colspan, message) {
  return `<tr><td colspan="${colspan}" class="empty">${esc(message)}</td></tr>`;
}

export function detailsUrl(id) {
  return new URL(`incident-details.php?incident=${encodeURIComponent(id)}`, window.location.href).href;
}
