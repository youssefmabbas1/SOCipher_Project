<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Resolved</title>
<link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="resolved" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

      <div class="content">
        <div class="heading">
          <div>
            <h1>Resolved by me</h1>
            <div class="sub">Cases with documented final disposition</div>
          </div>
        </div>

        <div class="toolbar">
          <label class="sr-only" for="search">Search incidents</label>
          <input class="field" id="search" type="search" placeholder="Search case, asset, account...">
          <label class="sr-only" for="severity-filter">Filter incidents by severity</label>
          <select class="field" id="severity-filter">
            <option value="">All Severities</option>
            <option>Critical</option>
            <option>High</option>
            <option>Medium</option>
            <option>Low</option>
          </select>
          <button class="btn secondary" id="clearFilters" type="button">Clear Filters</button>
        </div>

        <div class="card tablewrap">
          <table id="incident-table">
            <thead>
              <tr>
                <th>INCIDENT ID</th>
                <th>TITLE</th>
                <th>SEVERITY</th>
                <th>STATUS</th>
                <th>ASSIGNED TO</th>
                <th>CREATED</th>
                <th>OPEN</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>
      </div>
    </main>
  </div>
  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/resolved.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
