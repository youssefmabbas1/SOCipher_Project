<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Investigation</title>
<link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/SOC2/css/actions.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="investigation" data-default-tab="Evidence" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

      <div class="content">
        <div class="heading">
          <div>
            <h1>Investigate Incident</h1>
            <div class="sub" id="investigation-path">Dashboard / Escalated Incidents</div>
          </div>
          <div class="right">
            <span id="investigation-status"></span>
            <a class="btn secondary" href="/Views/SOC2/escalated-incidents.php">← Incident Queue</a>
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

        <div class="card" id="genericInvestigation">
          <div class="tabs">
            <button class="tab active" type="button" data-tab="Evidence">Evidence</button>
            <button class="tab" type="button" data-tab="SOC Tier 1 Notes">SOC Tier 1 Notes</button>
            <button class="tab" type="button" data-tab="Investigation Notes">Investigation Notes</button>
          </div>

          <div class="tabbody">
            <div class="tab-panel active" data-tab-panel="Evidence">
              <div class="two">
                <div>
                  <h3>Attached Evidence</h3>
                  <div class="evidence" id="investigation-evidence"></div>
                </div>
                <div>
                  <h3>Investigation Context</h3>
                  <div class="kv">
                    <span class="kv-label">Host / Asset</span><span id="inc-asset"></span>
                    <span class="kv-label">Account</span><span id="inc-user"></span>
                    <span class="kv-label">Source IP</span><span id="inc-ip"></span>
                    <span class="kv-label">Detection</span><span id="inc-detection"></span>
                  </div>
                  <p class="note" id="inc-summary"></p>
                  <a class="btn secondary" href="/Views/SOC2/log-explorer.php">Open Log Explorer →</a>
                </div>
              </div>
            </div>

            <div class="tab-panel" data-tab-panel="SOC Tier 1 Notes">
              <h3>Tier 1 Triage / Escalation Handoff</h3>
              <div class="note" id="inc-tier1"></div>
              <p class="helper">Tier 1 notes are preserved separately from Tier 2 findings.</p>
            </div>

            <div class="tab-panel" data-tab-panel="Investigation Notes">
              <div class="gridform">
                <div>
                  <label for="changeSeverity">Update Severity</label>
                  <output class="field" id="changeSeverity"></output>
                </div>
                <div>
                  <label for="changeStatus">Incident Status</label>
                  <output class="field" id="changeStatus"></output>
                </div>
                <div class="wide">
                  <label for="editNotes">Investigation Notes *</label>
                  <textarea class="field" id="editNotes" placeholder="Document evidence, observations, impact and next steps"></textarea>
                </div>
                <div class="wide">
                  <label for="editResolution">Resolution</label>
                  <textarea class="field" id="editResolution" rows="2" maxlength="4000" placeholder="Before resolving, describe the outcome and actions taken."></textarea>
                </div>
                <div class="wide right">
                  <button class="btn" id="resolveCase" type="button">Resolve</button>
                  <button class="btn" type="button" id="saveNotes">Save Investigation Notes</button>
                <button class="btn danger" type="button" id="escalateManager">Escalate to Manager</button>
                </div>
              </div>
            </div>

          </div>
        </div>
      </div>
    </main>
  </div>
  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  
  <script defer src="/Views/Shared/js/evidence-view.js"></script>
  <script type="module" src="/Views/SOC2/js/pages/investigation.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
