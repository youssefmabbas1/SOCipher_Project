<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Manager Dashboard</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Manager/css/overview.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="dashboard">
  <div class="shell"><?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?><div class="content manager-overview">
    <div class="manager-heading">
      <div><h1>SOC Manager Overview</h1><p>Incident oversight, escalation priorities and team performance</p></div>
      <div class="manager-heading-actions"><a class="btn secondary" href="/Views/Manager/team.php"><span data-manager-icon="team" aria-hidden="true"></span>Manage team</a><a class="btn" href="/Views/Manager/assignments.php"><span data-manager-icon="assignments" aria-hidden="true"></span>Assign incidents</a></div>
    </div>

    <div class="manager-kpis">
      <a class="manager-kpi manager-kpi-red" href="#escalated-queue">
        <span class="manager-kpi-icon" data-manager-icon="alert" aria-hidden="true"></span><span class="manager-kpi-copy"><span>Escalated Incidents</span><strong id="kpi-escalated">0</strong><small>SOC 2 requests for help <span data-manager-icon="arrow" aria-hidden="true"></span></small></span>
        <svg class="manager-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/></svg><span class="manager-watermark" data-manager-icon="alert" aria-hidden="true"></span><span class="manager-kpi-arrow" data-manager-icon="arrow" aria-hidden="true"></span>
      </a>
      <a class="manager-kpi manager-kpi-blue" href="/Views/Manager/incidents.php">
        <span class="manager-kpi-icon" data-manager-icon="assigned" aria-hidden="true"></span><span class="manager-kpi-copy"><span>Active Incidents</span><strong id="kpi-active">0</strong><small>Open SOC cases <span data-manager-icon="arrow" aria-hidden="true"></span></small></span>
        <svg class="manager-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 23C9 24 12 11 18 15S26 24 34 19S40 23 46 17S54 5 61 10S70 16 78 3"/></svg><span class="manager-watermark" data-manager-icon="assigned" aria-hidden="true"></span><span class="manager-kpi-arrow" data-manager-icon="arrow" aria-hidden="true"></span>
      </a>
      <a class="manager-kpi manager-kpi-amber" href="/Views/Manager/assignments.php">
        <span class="manager-kpi-icon" data-manager-icon="search" aria-hidden="true"></span><span class="manager-kpi-copy"><span>Awaiting Assignment</span><strong id="kpi-unassigned">0</strong><small>Assign an analyst <span data-manager-icon="arrow" aria-hidden="true"></span></small></span>
        <svg class="manager-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 24 12 12 19 14S27 25 34 19S41 24 47 15S53 4 61 9S69 12 78 2"/></svg><span class="manager-watermark" data-manager-icon="search" aria-hidden="true"></span><span class="manager-kpi-arrow" data-manager-icon="arrow" aria-hidden="true"></span>
      </a>
      <a class="manager-kpi manager-kpi-teal" href="/Views/Manager/performance.php">
        <span class="manager-kpi-icon" data-manager-icon="resolved" aria-hidden="true"></span><span class="manager-kpi-copy"><span>Resolved by SOC 2 today</span><strong id="kpi-resolved-today">0</strong><small>View performance <span data-manager-icon="arrow" aria-hidden="true"></span></small></span>
        <svg class="manager-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 22C10 23 9 12 17 15S26 23 34 18S41 22 48 15S54 5 62 8S70 13 78 3"/></svg><span class="manager-watermark" data-manager-icon="resolved" aria-hidden="true"></span><span class="manager-kpi-arrow" data-manager-icon="arrow" aria-hidden="true"></span>
      </a>
    </div>

    <div class="manager-chart-grid">
      <section class="manager-panel manager-workload-panel" aria-labelledby="manager-workload-title">
        <div class="manager-panel-heading"><div><h2 id="manager-workload-title"><span data-manager-icon="reports" aria-hidden="true"></span>Team Workload Overview</h2><p>Live allocation across the security operations team</p></div><a class="manager-view-link" href="/Views/Manager/team.php">View team <span data-manager-icon="arrow" aria-hidden="true"></span></a></div>
        <div class="manager-workload-summary"><a href="/Views/Manager/team.php"><strong id="wl-soc1">0</strong><span>SOC1 awaiting review</span></a><a href="/Views/Manager/incidents.php"><strong id="wl-soc2">0</strong><span>SOC2 active cases</span></a><a href="/Views/Manager/assignments.php"><strong id="wl-unassigned">0</strong><span>Unassigned cases</span></a></div>
        <div class="workload-grid" id="analyst-workload"></div>
      </section>
      <section class="manager-panel manager-severity-panel" aria-labelledby="manager-severity-title">
        <div class="manager-panel-heading"><div><h2 id="manager-severity-title"><span data-manager-icon="chart" aria-hidden="true"></span>Open Cases by Severity</h2><p>Active incident workload across all SOC tiers</p></div></div>
        <div class="manager-severity-content"><div class="manager-severity-donut" id="manager-severity-donut" role="img"><div><strong id="manager-open-count">0</strong><span>Open cases</span></div></div><div class="manager-severity-legend"><div><i class="critical"></i>Critical<strong id="manager-count-critical">0</strong></div><div><i class="high"></i>High<strong id="manager-count-high">0</strong></div><div><i class="medium"></i>Medium<strong id="manager-count-medium">0</strong></div><div><i class="low"></i>Low<strong id="manager-count-low">0</strong></div></div></div>
      </section>
    </div>

    <section class="manager-panel manager-priority-panel" id="escalated-queue" aria-labelledby="manager-priority-title">
      <div class="manager-panel-heading"><div><h2 id="manager-priority-title"><span data-manager-icon="escalated" aria-hidden="true"></span>Escalated Incidents</h2><p>Active SOC 2 investigations escalated because they need management help</p></div><a class="manager-view-link" href="/Views/Manager/incidents.php">View all incidents <span data-manager-icon="arrow" aria-hidden="true"></span></a></div>
      <div class="manager-table-scroll" id="escalated-panel"></div>
    </section>

    <div class="manager-bottom-grid">
      <section class="manager-panel"><div class="manager-panel-heading"><div><h2><span data-manager-icon="escalated" aria-hidden="true"></span>Recent Escalations</h2><p>Latest handoffs from SOC1 and SOC2</p></div><a class="manager-view-link" href="/Views/Manager/assignments.php">Assignments <span data-manager-icon="arrow" aria-hidden="true"></span></a></div><ul class="activity-list" id="recent-escalations"></ul></section>
      <section class="manager-panel"><div class="manager-panel-heading"><div><h2><span data-manager-icon="logs" aria-hidden="true"></span>Recent Activity</h2><p>Recorded incident actions and team updates</p></div></div><ul class="activity-list" id="recent-activity"></ul></section>
    </div>
  </div></main></div>
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/dashboard.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
