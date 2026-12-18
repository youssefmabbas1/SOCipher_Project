<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Performance &amp; Reports</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="performance">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content">
        <div class="heading">
          <div>
            <h1>Performance and Reports</h1>
            <div class="sub">Metrics calculated from shared incident records</div>
          </div>
          <div class="right">
            <button class="btn" type="button" id="export-analyst-report">Export all-analyst report</button>
          </div>
        </div>

        <div class="filters">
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
          <input class="field" id="from-date" type="date">
          <input class="field" id="to-date" type="date">
          <button class="btn secondary" type="button" id="clearFilters">Clear Filters</button>
        </div>

        <div class="cards">
          <div class="card kpi">
            <div class="label">Incidents in view</div>
            <div class="num" id="kpi-total">0</div>
          </div>
          <div class="card kpi">
            <div class="label">Unresolved</div>
            <div class="num" id="kpi-open">0</div>
          </div>
          <div class="card kpi">
            <div class="label">Resolved / closed</div>
            <div class="num" id="kpi-done">0</div>
          </div>
          <div class="card kpi">
            <div class="label">Avg. resolution time</div>
            <div class="num" id="kpi-avg">—</div>
            <div class="mini" id="avg-note">Calculated only when created and resolved timestamps exist</div>
          </div>
        </div>

        <div class="two">
          <div class="card">
            <h2>By severity</h2>
            <div class="chart-bars" id="chart-severity"></div>
          </div>
          <div class="card">
            <h2>By status</h2>
            <div class="chart-bars" id="chart-status"></div>
          </div>
        </div>

        <div class="two">
          <div class="card">
            <h2>By escalation source</h2>
            <div class="chart-bars" id="chart-source"></div>
          </div>
          <div class="card">
            <h2>Workload by SOC 2 analyst</h2>
            <div class="chart-bars" id="chart-analyst"></div>
          </div>
        </div>
      </div>
    </main>
  </div>
  
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/performance.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
