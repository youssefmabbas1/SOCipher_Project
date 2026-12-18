<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Reports</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/SOC2/css/actions.css">
  <link rel="stylesheet" href="/Views/SOC2/css/overview.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/SOC2/css/summary-pages.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="reports" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

      <div class="content vx-overview">
        <div class="heading">
          <div>
            <h1>Reports &amp; Analytics</h1>
            <div class="sub">Operational summaries from current incident data</div>
          </div>
        </div>

        <div class="vx-kpis vx-report-kpis">
          <a class="vx-kpi vx-kpi-red" href="/Views/SOC2/escalated-incidents.php?severity=Critical">
            <span class="vx-kpi-icon" data-report-icon="alert" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Critical Cases</span><strong id="report-critical">0</strong><span class="vx-kpi-detail">View details <span data-report-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/></svg>
            <span class="vx-kpi-watermark" data-report-icon="alert" aria-hidden="true"></span><span class="vx-kpi-arrow" data-report-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-blue" href="/Views/SOC2/escalated-incidents.php?all=1">
            <span class="vx-kpi-icon" data-report-icon="assigned" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">All Cases</span><strong id="report-total">0</strong><span class="vx-kpi-detail">View details <span data-report-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 23C9 24 12 11 18 15S26 24 34 19S40 23 46 17S54 5 61 10S70 16 78 3"/></svg>
            <span class="vx-kpi-watermark" data-report-icon="assigned" aria-hidden="true"></span><span class="vx-kpi-arrow" data-report-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-amber" href="/Views/SOC2/escalated-incidents.php?status=Under%20Investigation">
            <span class="vx-kpi-icon" data-report-icon="search" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Under Investigation</span><strong id="report-investigation">0</strong><span class="vx-kpi-detail">View details <span data-report-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 20C10 24 12 12 19 14S27 25 34 19S41 24 47 15S53 4 61 9S69 12 78 2"/></svg>
            <span class="vx-kpi-watermark" data-report-icon="search" aria-hidden="true"></span><span class="vx-kpi-arrow" data-report-icon="arrow" aria-hidden="true"></span>
          </a>
          <a class="vx-kpi vx-kpi-teal" href="/Views/SOC2/resolved-incidents.php">
            <span class="vx-kpi-icon" data-report-icon="resolved" aria-hidden="true"></span>
            <span class="vx-kpi-copy"><span class="vx-kpi-label">Resolved Cases</span><strong id="report-resolved">0</strong><span class="vx-kpi-detail">View details <span data-report-icon="arrow" aria-hidden="true"></span></span></span>
            <svg class="vx-kpi-spark" viewBox="0 0 80 26" aria-hidden="true"><path d="M1 22C10 23 9 12 17 15S26 23 34 18S41 22 48 15S54 5 62 8S70 13 78 3"/></svg>
            <span class="vx-kpi-watermark" data-report-icon="resolved" aria-hidden="true"></span><span class="vx-kpi-arrow" data-report-icon="arrow" aria-hidden="true"></span>
          </a>
        </div>

        <div class="card">
          <h2>Case Disposition</h2>
          <p>Percent resolved: <strong id="report-percent">0%</strong></p>
          <div class="stack">
            <span id="report-resolved-bar" style="background:#3fc398;width:0%"></span>
            <span style="background:#3e7dbe;flex:1"></span>
          </div>
          <p class="helper">Metrics such as MTTA and MTTR require defined timestamps on each case event.</p>
          <button class="btn" type="button" id="export">Export Cases CSV</button>
        </div>
      </div>
    </main>
  </div>

  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/reports.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
