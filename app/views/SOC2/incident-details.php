<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Details</title>
<link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="details" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

      <div class="content">
        <div class="heading">
          <div>
            <h1>Incident Details</h1>
            <div class="sub" id="investigation-path">Read-only view</div>
          </div>
          <div class="right">
            <span id="investigation-status"></span>
            <a class="btn secondary" href="/Views/SOC2/assigned-incidents.php">← Assigned Incidents</a>
          </div>
        </div>

        <div class="detail-top">
          <div class="card">
            <h2>Incident Information</h2>
            <div class="kv">
              <span class="kv-label">Incident ID</span><strong id="inc-id"></strong>
              <span class="kv-label">Title</span><span id="inc-title"></span>
              <span class="kv-label">Category</span><span id="inc-category"></span>
              <span class="kv-label">Current Severity</span><span id="inc-severity"></span>
              <span class="kv-label">Reported By</span><span id="inc-reporter"></span>
              <span class="kv-label">Created Date</span><span id="inc-created"></span>
              <span class="kv-label">Escalated By</span><span id="inc-escalated"></span>
              <span class="kv-label">Escalated Date</span><span id="inc-escalated-at"></span>
              <span class="kv-label">Assigned Analyst</span><span id="inc-assigned"></span>
            </div>
          </div>
          <div class="card">
            <h2>Timeline / History</h2>
            <ul class="timeline" id="inc-timeline"></ul>
          </div>
        </div>

        <div class="card">
          <h2>Summary</h2>
          <p class="note" id="inc-summary"></p>
          <div class="kv">
            <span class="kv-label">Host / Asset</span><span id="inc-asset"></span>
            <span class="kv-label">Account</span><span id="inc-user"></span>
            <span class="kv-label">Source IP</span><span id="inc-ip"></span>
            <span class="kv-label">Detection</span><span id="inc-detection"></span>
          </div>
          <h3>Tier 1 Notes</h3>
          <div class="note" id="inc-tier1"></div>
          <h3>Investigation Notes</h3>
          <div class="note" id="inc-notes"></div>
          <h3>Resolution</h3>
          <div class="note" id="inc-resolution"></div>
        </div>
        <section class="card" aria-labelledby="detailsEvidenceTitle">
          <h2 id="detailsEvidenceTitle">SOC1 evidence files</h2>
          <div id="detailsEvidence" aria-live="polite"></div>
        </section>
      </div>
    </main>
  </div>
  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  <script defer src="/Views/Shared/js/evidence-view.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/details.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
