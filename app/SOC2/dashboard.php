<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Dashboard</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/SOC2/css/overview.css">
  <link rel="stylesheet" href="/Views/Shared/css/alert-day-chart.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="dashboard" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content vx-overview">
        <div class="vx-overview-heading">
          <div>
            <h1>Security Operations Overview</h1>
            <p>Tier 2 monitoring and incident workload</p>
          </div>
          <div class="vx-overview-actions">
            <label class="vx-period-control">
              <span data-overview-icon="calendar" aria-hidden="true"></span>
              <span class="vx-visually-hidden">Reporting period</span>
              <select id="overview-period" aria-label="Reporting period">
                <option value="7">7 days</option>
                <option value="30">Last 30 days</option>
                <option value="90">Last 90 days</option>
              </select>
            </label>
            <button type="button" class="vx-report-button" id="overview-export"><span data-overview-icon="download" aria-hidden="true"></span>Export report</button>
          </div>
        </div>

        <div class="vx-kpis">
          <a class="vx-kpi vx-kpi-red" href="<?= getenv('SOCIPHER_AGENT')==='1' ? 'dashboard.php?agent=1&amp;filter=manager' : 'escalated-incidents.php?status=Escalated%20to%20Manager' ?>">
            <span class="vx-kpi-icon" data-overview-icon="alert" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Escalated to Manager</span><strong id="kpi-escalated">0</strong><span class="vx-kpi-detail">View details <span data-overview-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/></svg>
            <span class="vx-kpi-watermark" data-overview-icon="alert" aria-hidden="true"></span><span class="vx-kpi-arrow" data-overview-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-blue" href="/Views/SOC2/assigned-incidents.php">
            <span class="vx-kpi-icon" data-overview-icon="assigned" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">My Active Cases</span><strong id="kpi-assigned">0</strong><span class="vx-kpi-detail">View details <span data-overview-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 23C9 24 12 11 18 15S26 24 34 19S40 23 46 17S54 5 61 10S70 16 78 3"/></svg>
            <span class="vx-kpi-watermark" data-overview-icon="assigned" aria-hidden="true"></span><span class="vx-kpi-arrow" data-overview-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-amber" href="/Views/SOC2/escalated-incidents.php?status=Under%20Investigation">
            <span class="vx-kpi-icon" data-overview-icon="search" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Under Investigation</span><strong id="kpi-investigation">0</strong><span class="vx-kpi-detail">View details <span data-overview-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 24 12 12 19 14S27 25 34 19S41 24 47 15S53 4 61 9S69 12 78 2"/></svg>
            <span class="vx-kpi-watermark" data-overview-icon="search" aria-hidden="true"></span><span class="vx-kpi-arrow" data-overview-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-teal" href="/Views/SOC2/resolved-incidents.php">
            <span class="vx-kpi-icon" data-overview-icon="resolved" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Resolved by me</span><strong id="kpi-resolved">0</strong><span class="vx-kpi-detail">View details <span data-overview-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 22C10 23 9 12 17 15S26 23 34 18S41 22 48 15S54 5 62 8S70 13 78 3"/></svg>
            <span class="vx-kpi-watermark" data-overview-icon="resolved" aria-hidden="true"></span><span class="vx-kpi-arrow" data-overview-icon="arrow" aria-hidden="true"></span>
          </a>
        </div>

        <div class="vx-overview-charts">
          <section class="vx-overview-panel vx-alert-panel" aria-labelledby="alert-chart-title">
            <div class="vx-panel-heading">
              <div class="vx-panel-heading-copy"><h2 id="alert-chart-title"><span class="vx-section-icon" data-overview-icon="reports" aria-hidden="true"></span>Security Alerts by Day <span class="vx-chart-live"><i></i>Live</span></h2><p id="overview-chart-caption">Daily arrivals · Last 7 calendar days</p></div>
              <div class="vx-chart-ranges" role="group" aria-label="Chart period">
                <button type="button" data-chart-days="7" aria-pressed="true">7 days</button>
                <button type="button" data-chart-days="30" aria-pressed="false">30 days</button>
                <button type="button" data-chart-days="90" aria-pressed="false">90 days</button>
              </div>
            </div>
            <div class="vx-alert-chart" id="overview-alert-chart" role="img" aria-label="Security alert counts by day"></div>
          </section>

          <section class="vx-overview-panel vx-severity-panel" aria-labelledby="severity-chart-title">
            <div class="vx-panel-heading"><div class="vx-panel-heading-copy"><h2 id="severity-chart-title"><span class="vx-section-icon vx-icon-purple" data-overview-icon="chart" aria-hidden="true"></span>Open Cases by Severity</h2><p>Active incident workload</p></div></div>
            <div class="vx-severity-content">
              <div class="vx-severity-donut" id="severity-stack" role="img" aria-label="Open cases by severity"><div><strong id="overview-open-count">0</strong><span>Open cases</span></div></div>
              <div class="vx-severity-legend">
                <div><span class="vx-severity-dot critical"></span><span>Critical</span><strong id="count-critical">0</strong></div>
                <div><span class="vx-severity-dot high"></span><span>High</span><strong id="count-high">0</strong></div>
                <div><span class="vx-severity-dot medium"></span><span>Medium</span><strong id="count-medium">0</strong></div>
                <div><span class="vx-severity-dot low"></span><span>Low</span><strong id="count-low">0</strong></div>
              </div>
            </div>
          </section>
        </div>

        <section class="vx-overview-panel vx-priority-panel" id="priority-queue" aria-labelledby="priority-queue-title">
          <div class="vx-panel-heading"><h2 id="priority-queue-title"><span class="vx-section-icon" data-overview-icon="escalated" aria-hidden="true"></span>Priority Investigation Queue</h2><a class="vx-view-all" href="/Views/SOC2/escalated-incidents.php?all=1">View all incidents <span data-overview-icon="arrow" aria-hidden="true"></span></a></div>
          <div class="vx-priority-scroll"><table id="incident-table" class="vx-priority-table"><thead><tr><th>Incident</th><th>Severity</th><th>Status</th><th>Assigned to</th><th>Updated</th><th><span class="vx-visually-hidden">Actions</span></th></tr></thead><tbody></tbody></table></div>
        </section>
        <p class="vx-visually-hidden" id="overview-feedback" role="status" aria-live="polite"></p>
      </div>
    </main>
  </div>
  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/alert-day-chart.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/dashboard.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
