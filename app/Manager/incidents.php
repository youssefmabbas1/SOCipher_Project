<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | All Incidents</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
  <link rel="stylesheet" href="/Views/Manager/css/incidents.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="<?= !empty($escalatedOnly)?'escalated':'incidents' ?>">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content">
        <div class="heading">
          <div>
            <h1>All Incidents</h1>
            <div class="sub">Shared incident records from SOC 1 escalation and SOC 2 investigation</div>
          </div>
        </div>

        <div class="filters">
          <input class="field" id="search" type="search" placeholder="Search incident ID or title">
          <select class="field" id="severity-filter">
            <option value="">All Severities</option>
            <option>Critical</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
          <select class="field" id="status-filter">
            <option value="">All Statuses</option>
          </select>
          <select class="field" id="analyst-filter">
            <option value="">All Analysts</option>
            <option value="Unassigned">Unassigned</option>
          </select>
          <select class="field" id="source-filter">
            <option value="">All Escalation Sources</option>
            <option value="SOC 1">SOC 1</option>
            <option value="SOC 2">SOC 2</option>
            <option value="manager">Escalated to Manager</option>
          </select>
          <button class="btn secondary" type="button" id="clearFilters">Clear Filters</button>
        </div>

        <div class="card tablewrap incident-list">
          <table id="incident-table">
            <thead>
              <tr>
                <th scope="col">Incident</th>
                <th scope="col">Severity</th>
                <th scope="col">Status</th>
                <th scope="col">Escalated by</th>
                <th scope="col">Assigned SOC 2</th>
                <th scope="col">Affected asset</th>
                <th scope="col">Resolution deadline</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </main>
  </div>
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/incidents.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
