<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Team Overview</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
  <link rel="stylesheet" href="/Views/Manager/css/team.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="team">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content">
        <div class="heading">
          <div>
            <h1>Team Overview</h1>
            <div class="sub">Operational workload monitoring for SOC 1 and SOC 2</div>
          </div>
        </div>

        <div class="two">
          <div class="card tablewrap">
            <h2>SOC 1 — Alert review</h2>
            <p class="helper">Counts come from the shared incidents owned or reviewed by each SOC 1 analyst.</p>
            <table id="soc1-table">
              <thead>
                <tr>
                  <th>ANALYST</th>
                  <th>AWAITING REVIEW</th>
                  <th>ESCALATED / RESOLVED</th>
                  <th>WORKLOAD</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="card tablewrap">
            <h2>SOC 2 — Investigations</h2>
            <p class="helper">Active investigations come from the same records used by SOC 1 and SOC 2.</p>
            <table id="soc2-table">
              <thead>
                <tr>
                  <th>ANALYST</th>
                  <th>ACTIVE</th>
                  <th>CRITICAL</th>
                  <th>OVERDUE</th>
                  <th>WORKLOAD</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
        </div>

        <div class="card sla-management">
          <div class="heading"><h2>Application settings</h2>
          </div>
          <form id="settings-form" class="gridform sla-form">
            <div><label for="app-name">Application name</label>
              <input id="app-name" class="field" maxlength="40" required value="<?= $appName ?>"></div>
            <div><label for="app-timezone">Display timezone</label>
              <select id="app-timezone" class="field" required>
                <?php foreach (DateTimeZone::listIdentifiers() as $zone): ?>
                  <option <?= $zone===$timezone?'selected':'' ?>><?= BaseController::escape($zone) ?></option>
                <?php endforeach; ?>
              </select></div>
            <div class="wide right"><button class="btn" type="submit">Save application settings</button></div>
          </form>
          <p class="helper">Audit records and original security events keep their UTC timestamps.</p>
          <p id="settings-feedback" role="status" aria-live="polite"></p>
        </div>

        <div class="card sla-management">
          <h2>Incident SLA</h2>
          <p class="helper">Set the resolution deadline in hours for each severity. Deadlines are calculated from when an incident was created.</p>
          <form id="sla-form" class="gridform sla-form">
            <div><label for="sla-critical">Critical (hours)</label><input class="field" id="sla-critical" type="number" min="0.1" max="8760" step="0.1" required></div>
            <div><label for="sla-high">High (hours)</label><input class="field" id="sla-high" type="number" min="0.1" max="8760" step="0.1" required></div>
            <div><label for="sla-medium">Medium (hours)</label><input class="field" id="sla-medium" type="number" min="0.1" max="8760" step="0.1" required></div>
            <div><label for="sla-low">Low (hours)</label><input class="field" id="sla-low" type="number" min="0.1" max="8760" step="0.1" required></div>
            <div class="wide right"><button class="btn" type="submit">Save SLA settings</button></div>
          </form>
          <p class="feedback" id="sla-feedback" role="status" aria-live="polite"></p>
        </div>

        <div class="card tablewrap">
          <h2>Unassigned incidents</h2>
          <table id="unassigned-table">
            <thead>
              <tr>
                <th>INCIDENT ID</th>
                <th>TITLE</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
                <th>SOURCE</th>
                <th>DEADLINE</th>
                <th>OPEN</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
        <div class="card tablewrap account-management">
          <h2>Account Management</h2>
          <p class="helper">Approve requested analyst accounts, edit analyst roles, reset passwords, or remove accounts. Assignment choices include approved SOC 2 accounts.</p>
          <table id="accounts-table">
            <thead><tr><th>NAME</th><th>EMAIL</th><th>ROLE</th><th>ACTIONS</th></tr></thead>
            <tbody></tbody>
          </table>
          <form id="account-edit-form" class="gridform" hidden>
            <div class="wide"><strong id="edit-account-name"></strong></div>
            <div><label for="edit-account-role">Role</label><select class="field" id="edit-account-role" required><option>SOC 1 Analyst</option><option>SOC 2 Analyst</option></select></div>
            <div class="wide right"><button class="btn secondary" type="button" id="cancel-account-edit">Cancel</button><button class="btn" type="submit">Save role</button></div>
          </form>
          <form id="account-reset-form" class="gridform" hidden>
            <div class="wide"><strong id="reset-account-name"></strong></div>
            <div><label for="reset-password">New password</label><input class="field" id="reset-password" type="password" minlength="8" autocomplete="new-password" required></div>
            <div><label for="reset-password-confirm">Confirm password</label><input class="field" id="reset-password-confirm" type="password" minlength="8" autocomplete="new-password" required></div>
            <div class="wide right"><button class="btn secondary" type="button" id="cancel-account-reset">Cancel</button><button class="btn" type="submit">Save password</button></div>
          </form>
          <p class="feedback" id="account-feedback" role="status" aria-live="polite"></p>
        </div>
      </div>
    </main>
  </div>
  <dialog id="delete-account-dialog" aria-labelledby="delete-account-title" aria-describedby="delete-account-name">
    <form method="dialog">
      <span class="delete-account-warning" aria-hidden="true">!</span>
      <h2 id="delete-account-title">Are you sure you want to delete this Account?</h2>
      <p id="delete-account-name"></p>
      <div class="delete-account-actions">
        <button class="btn" id="cancel-account-delete" value="cancel" autofocus>Cancel</button>
        <button class="btn" id="confirm-account-delete" value="delete">Delete</button>
      </div>
    </form>
  </dialog>
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/team.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
