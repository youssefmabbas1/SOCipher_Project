<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Assignments</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="assignments">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content">
        <div class="heading">
          <div>
            <h1>Incident Assignments</h1>
            <div class="sub">Assign investigations to SOC 2 analysts only</div>
          </div>
        </div>

        <div class="callout banner">Select one incident and one SOC 2 analyst, then confirm. Assignments appear in the selected SOC 2 analyst’s Assigned Incidents.</div>

        <div class="assignment-grid">
          <div class="card tablewrap">
            <h2>Unassigned incidents</h2>
            <table id="unassigned-table" role="grid" aria-label="Unassigned incidents" aria-multiselectable="false">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>TITLE</th>
                  <th>SEV</th>
                  <th>STATUS</th>
                  <th>DEADLINE</th>
                  <th>ACTIONS</th>
                </tr>
              </thead>
              <tbody></tbody>
            </table>
          </div>
          <div class="card">
            <h2>SOC 2 analysts</h2>
            <div class="analyst-list" id="analyst-list"></div>
            <div class="right" style="margin-top:14px">
              <button class="btn" type="button" id="confirm-assign" disabled>Confirm assignment</button>
            </div>
            <p class="feedback" id="assign-feedback"></p>
          </div>
        </div>
        <section class="assigned-investigations" aria-labelledby="assigned-heading">
          <h2 id="assigned-heading">Assigned Investigations</h2>
          <div class="card tablewrap">
            <table id="assigned-table">
              <thead><tr><th>INCIDENT</th><th>TITLE</th><th>SEVERITY</th><th>STATUS</th><th>DEADLINE</th><th>REASSIGN</th></tr></thead>
              <tbody></tbody>
            </table>
          </div>
        </section>
      </div>
    </main>
  </div>
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/assignments.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
