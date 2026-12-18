import { bindSettings } from "./settings.js";
bindSettings();
import { startManagerPage } from "../shared/layout.js";
import { getCases, getSlaSettings, isPendingAssignment, teamStats, loadManagerUsers, approveUser, deleteAnalystAccount, resetPassword, updateAnalystAccount, updateSlaSettings } from "../shared/store.js";
import { emptyRow, esc, formatStamp, notify, setText, severityBadge, statusBadge, withPending } from "../shared/ui.js";

let resetUserId = "";
let editUser = null;
let deleteUser = null;

function accountFeedback(message, isError = false) {
  const feedback = document.getElementById("account-feedback");
  feedback.textContent = message;
  feedback.classList.toggle("error", isError);
}

function renderAccounts() {
  document.querySelector("#accounts-table tbody").innerHTML = loadManagerUsers().map(user => `
    <tr>
      <td>${esc(user.name)}</td><td>${esc(user.email)}</td><td>${esc(user.role)}</td>
      <td><div class="account-actions">
        ${user.status === "pending" ? `<button class="btn" type="button" data-approve-user="${esc(user.id)}">Approve</button>` : ""}
        <button class="btn secondary" type="button" data-reset-user="${esc(user.id)}">Reset password</button>
        ${window.SOCStore.roleKey(user.role) !== "manager" ? `<button class="btn secondary" type="button" data-edit-user="${esc(user.id)}">Edit role</button><button class="btn danger" type="button" data-delete-user="${esc(user.id)}">Delete</button>` : ""}
      </div></td>
    </tr>
  `).join("") || emptyRow(4, "No accounts found.");
}

function renderSlaSettings() {
  const settings = getSlaSettings();
  Object.entries(settings).forEach(([severity, hours]) => {
    const field = document.getElementById(`sla-${severity.toLowerCase()}`);
    if (field.dataset.savedValue === undefined || field.value === field.dataset.savedValue) field.value = hours;
    field.dataset.savedValue = String(hours);
  });
}

function bindAccounts() {
  if (document.body.dataset.accountsBound) return;
  document.body.dataset.accountsBound = "1";
  const deleteDialog = document.getElementById("delete-account-dialog");
  deleteDialog.addEventListener("close", async () => {
    const user = deleteUser; deleteUser = null;
    if (deleteDialog.returnValue !== "delete" || !user) return;
    try {
      accountFeedback("Deleting account…");
      await withPending(document.querySelector(".content"), () => deleteAnalystAccount(user.id, user));
      accountFeedback("Deleted account for " + user.name + ". Incident records and history were retained.");
      notify("Analyst account deleted"); render();
      document.querySelector("#accounts-table button")?.focus();
    } catch (error) { accountFeedback(error.message, true); notify(error.message, true); }
  });
  document.getElementById("accounts-table").addEventListener("click", async event => {
    if (Number(document.body.dataset.managerSaving || 0)) return;
    const approval = event.target.closest("[data-approve-user]");
    if (approval) {
      try {
        accountFeedback("Approving account…");
        await withPending(document.querySelector(".content"), () => approveUser(approval.dataset.approveUser));
        accountFeedback("Account approved. The analyst can now sign in.");
        render();
      } catch (error) { accountFeedback(error.message, true); }
      return;
    }
    const edit = event.target.closest("[data-edit-user]");
    if (edit) {
      editUser = loadManagerUsers().find(user => String(user.id) === edit.dataset.editUser);
      if (!editUser) return;
      document.getElementById("account-reset-form").hidden = true;
      document.getElementById("account-edit-form").hidden = false;
      setText("edit-account-name", `Edit role for ${editUser.name}`);
      document.getElementById("edit-account-role").value = editUser.role;
      document.getElementById("edit-account-role").focus();
      return;
    }
    const deletion = event.target.closest("[data-delete-user]");
    if (deletion) {
      const user = loadManagerUsers().find(item => String(item.id) === deletion.dataset.deleteUser);
      if (!user) return;
      deleteUser = user;
      setText("delete-account-name", user.name + " (" + user.email + ")");
      deleteDialog.returnValue = "cancel"; deleteDialog.showModal();
      return;
    }
    const reset = event.target.closest("[data-reset-user]");
    if (reset) {
      const user = loadManagerUsers().find(item => String(item.id) === reset.dataset.resetUser);
      if (!user) return;
      document.getElementById("account-edit-form").hidden = true;
      editUser = null;
      resetUserId = String(user.id);
      document.getElementById("account-reset-form").reset();
      document.getElementById("account-reset-form").hidden = false;
      setText("reset-account-name", `Reset password for ${user.name}`);
      document.getElementById("reset-password").focus();
    }
  });
  document.getElementById("cancel-account-edit").addEventListener("click", () => {
    document.getElementById("account-edit-form").hidden = true;
    editUser = null;
  });
  document.getElementById("account-edit-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (!editUser || Number(document.body.dataset.managerSaving || 0)) return;
    const form = event.currentTarget;
    const user = editUser;
    const role = document.getElementById("edit-account-role").value;
    try {
      accountFeedback("Saving account role…");
      await withPending(form, () => updateAnalystAccount(user.id, { role }, user));
      document.getElementById("account-edit-form").hidden = true;
      editUser = null;
      accountFeedback("Account role updated.");
      notify("Account updated");
      render();
    } catch (error) { accountFeedback(error.message, true); }
  });
  document.getElementById("sla-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (Number(document.body.dataset.managerSaving || 0)) return;
    const form = event.currentTarget;
    const settings = Object.fromEntries(["Critical", "High", "Medium", "Low"].map(severity => [
      severity,
      Number(document.getElementById(`sla-${severity.toLowerCase()}`).value)
    ]));
    try {
      setText("sla-feedback", "Saving SLA settings…");
      await withPending(form, () => updateSlaSettings(settings));
      renderSlaSettings();
      setText("sla-feedback", "SLA settings saved and incident deadlines recalculated.");
      document.getElementById("sla-feedback").classList.remove("error");
      notify("SLA settings updated");
    } catch (error) {
      setText("sla-feedback", error.message);
      document.getElementById("sla-feedback").classList.add("error");
      notify(error.message, true);
    }
  });
  document.getElementById("cancel-account-reset").addEventListener("click", () => {
    document.getElementById("account-reset-form").hidden = true;
    document.getElementById("account-reset-form").reset();
    resetUserId = "";
  });
  document.getElementById("account-reset-form").addEventListener("submit", async event => {
    event.preventDefault();
    if (Number(document.body.dataset.managerSaving || 0)) return;
    const form = event.currentTarget;
    const userId = resetUserId;
    const password = document.getElementById("reset-password").value;
    const confirmation = document.getElementById("reset-password-confirm").value;
    if (password !== confirmation) { accountFeedback("Passwords do not match.", true); return; }
    try {
      accountFeedback("Resetting password…");
      await withPending(form, () => resetPassword(userId, password));
      document.getElementById("account-reset-form").reset();
      document.getElementById("account-reset-form").hidden = true;
      resetUserId = "";
      accountFeedback("Password reset. The account can sign in with the new password.");
      notify("Account password updated");
    } catch (error) { accountFeedback(error.message, true); }
  });
}

function render() {
  const stats = teamStats();
  const cases = getCases();
  const unassigned = cases.filter(isPendingAssignment);

  setText("kpi-unassigned", String(stats.unassigned));
  setText("kpi-soc1-high", String(stats.soc1.filter(analyst => analyst.awaiting >= 8).length));
  setText("kpi-soc2-high", String(stats.soc2.filter(analyst => analyst.active >= 3).length));
  setText("kpi-overdue", String(stats.soc2.reduce((sum, analyst) => sum + analyst.overdue, 0)));

  document.querySelector("#soc1-table tbody").innerHTML = stats.soc1.map(analyst => `
    <tr class="${analyst.workload === "High" ? "severity-critical" : ""}">
      <td>${esc(analyst.name)}</td>
      <td>${analyst.awaiting}</td>
      <td>${analyst.reviewed}</td>
      <td>${statusBadge(analyst.workload)}</td>
    </tr>
  `).join("") || emptyRow(4, "No approved SOC 1 analysts.");

  document.querySelector("#soc2-table tbody").innerHTML = stats.soc2.map(analyst => {
    const workload = analyst.active >= 3 ? "High" : analyst.active >= 2 ? "Moderate" : "Normal";
    return `
      <tr class="${workload === "High" ? "severity-critical" : ""}">
        <td>${esc(analyst.name)}</td>
        <td>${analyst.active}</td>
        <td>${analyst.critical}</td>
        <td>${analyst.overdue}</td>
        <td>${statusBadge(workload)}</td>
      </tr>
    `;
  }).join("");

  document.querySelector("#unassigned-table tbody").innerHTML = unassigned.map(incident => `
    <tr class="severity-${esc(incident.severity.toLowerCase())}">
      <td>${esc(incident.id)}</td>
      <td>${esc(incident.title)}</td>
      <td>${severityBadge(incident.severity)}</td>
      <td>${statusBadge(incident.status)}</td>
      <td>${esc(incident.escalationSource)}</td>
      <td>${esc(formatStamp(incident.dueAt))}</td>
      <td><a class="btn secondary" href="assignments.php">Assign →</a></td>
    </tr>
  `).join("") || emptyRow(7, "There are currently no unassigned incidents.");
  renderAccounts();
  renderSlaSettings();
  bindAccounts();
}

void startManagerPage("team", render);
