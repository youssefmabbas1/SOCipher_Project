import { getProfile } from "./store.js";
import { initials, setText, notify } from "./ui.js";

export function mountLayout(activePage) {
  window.SOCShell.mount({ role: "manager", page: activePage });
}

function hasUnsavedEntries() {
  if (Number(document.body.dataset.managerSaving || 0)) return true;
  if (document.getElementById("account-edit-form") && !document.getElementById("account-edit-form").hidden) return true;
  if ([...document.querySelectorAll("[data-reassign]")].some(select => select.value !== String(window.SOCStore.getCase(select.dataset.reassign)?.assignedUserId || ""))) return true;
  const typed = ["manager-note", "decision-rationale", "reset-password", "reset-password-confirm", "currentPassword", "newPassword", "confirmPassword"];
  if (typed.some(id => document.getElementById(id)?.value)) return true;
  if ([...document.querySelectorAll('#sla-form input')].some(node => node.dataset.savedValue !== undefined && node.value !== node.dataset.savedValue)) return true;
  const profile = getProfile();
  if (document.getElementById("profileForm") && [["profileName", "name"], ["profileEmail", "email"], ["profileTeam", "team"]].some(([id, key]) => document.getElementById(id)?.value.trim() !== String(profile[key] || "").trim())) return true;
  const incidentId = new URLSearchParams(window.location.search).get("incident");
  const incident = incidentId && window.SOCStore.getCase(incidentId);
  if (incident) {
    const analyst = document.getElementById("assign-analyst");
    const status = document.getElementById("change-status");
    if (analyst && analyst.value !== String(incident.assignedUserId || "")) return true;
    if (status && status.value !== incident.status) return true;
  }
  return false;
}

export async function startManagerPage(activePage, render) {
  try {
    const { initStore, requireManagerSession } = await import("./store.js");
    await initStore();
    if (!requireManagerSession()) return;
    mountLayout(activePage);
    render();
    document.body.dataset.socReady = '1';
    let dirty = false;
    let pending = false;
    const trackChanges = event => {
      if (event.target.matches("input:not([type=search]), textarea, select") && !event.target.closest(".filters, .toolbar")) dirty = true;
    };
    document.addEventListener("input", trackChanges);
    document.addEventListener("change", trackChanges);
    const applyUpdate = metadata => {
      window.SOCShell.refresh();
      if (!metadata?.external) return;
      if (!requireManagerSession()) return;
      if (Number(document.body.dataset.managerSaving || 0)) return;
      dirty = dirty && hasUnsavedEntries();
      if (!dirty) render();
      else if (!pending) {
        pending = true;
        const banner = document.createElement("div");
        banner.className = "callout banner";
        banner.textContent = "Shared records changed. Save your current entries, then refresh to see the latest information. ";
        const refresh = document.createElement("button");
        refresh.className = "btn secondary";
        refresh.type = "button";
        refresh.textContent = "Refresh records";
        refresh.onclick = () => { dirty = false; pending = false; banner.remove(); render(); };
        banner.appendChild(refresh);
        document.querySelector(".content")?.prepend(banner);
      }
      const profile = getProfile();
      setText("topbar-name", profile.name);
      setText("topbar-avatar", initials(profile.name));
      setText("sidebar-analyst", profile.name);
    };
    window.SOCStore.subscribe(applyUpdate);
    window.addEventListener("focus", () => { if (!requireManagerSession()) return; });
  } catch (error) {
    notify(error.message || "Could not load shared records.", true);
    const message = document.createElement("p");
    message.className = "callout startup-error";
    message.setAttribute("role", "alert");
    message.textContent = "Unable to load the system: " + error.message;
    document.querySelector(".content")?.prepend(message);
    document.body.classList.remove("vx-page-loading");
  }
}
