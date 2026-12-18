<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Incident Details</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/Manager/css/manager.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-required-role="manager" data-page="incident-details">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <div class="content">
        <div class="heading">
          <div>
            <h1 id="page-title">Incident Details</h1>
            <div class="sub" id="page-sub">Select an incident from the list</div>
          </div>
          <div class="right">
            <span id="page-status"></span>
            <a class="btn secondary" href="/Views/Manager/incidents.php">← All Incidents</a>
          </div>
        </div>

        <div id="missing" class="card" hidden>
          <p class="empty">No incident matches this ID. Return to the incident list and choose a record.</p>
        </div>

        <div id="details-root">
          <div class="detail-top">
            <div class="card">
              <h2>Incident Information</h2>
              <div class="kv">
                <span class="kv-label">Incident ID</span><strong id="inc-id"></strong>
                <span class="kv-label">Title</span><span id="inc-title"></span>
                <span class="kv-label">Severity</span><span id="inc-severity"></span>
                <span class="kv-label">Status</span><span id="inc-status"></span>
                <span class="kv-label">Created</span><span id="inc-created"></span>
                <span class="kv-label">Last updated</span><span id="inc-updated"></span>
                <span class="kv-label">Resolution deadline</span><span id="inc-deadline"></span>
                <span class="kv-label">Source alert ID</span><span id="inc-alert"></span>
                <span class="kv-label">Affected asset</span><span id="inc-asset"></span>
                <span class="kv-label">Identity</span><span id="inc-user"></span>
                <span class="kv-label">Assigned SOC 2</span><span id="inc-assigned"></span>
              </div>
            </div>
            <div class="card">
              <h2>Escalation and Activity History</h2>
              <ul class="timeline" id="inc-timeline"></ul>
            </div>
          </div>

          <div class="two">
            <div class="card">
              <h2>Investigation Information</h2>
              <div class="kv">
                <span class="kv-label">SOC 1 classification</span><span id="inc-class"></span>
                <span class="kv-label">SOC 1 notes</span><span id="inc-tier1"></span>
                <span class="kv-label">SOC 2 findings</span><span id="inc-findings"></span>
                <span class="kv-label">Evidence</span><span><span id="inc-evidence"></span><span id="inc-evidence-image"></span></span>
                <span class="kv-label">Actions taken</span><span id="inc-actions"></span>
                <span class="kv-label">Resolution</span><span id="inc-resolution"></span>
                <span class="kv-label">Escalation source</span><span id="inc-source"></span>
                <span class="kv-label">Escalation reason</span><span id="inc-reason"></span>
                <span class="kv-label">Recommended next steps</span><span id="inc-next"></span>
              </div>
            </div>
            <div class="card">
              <h2>Manager notes and decisions</h2>
              <div id="manager-history" class="note-list"></div>
            </div>
          </div>

          <div class="card">
            <h2>Manager Actions</h2>
            <p class="helper">Choose an action and confirm it. Changes update the shared incident record and do not perform a live containment or isolation action.</p>
            <form class="gridform" id="manager-form">
              <div class="wide">
                <label for="manager-action">Action</label>
                <select class="field" id="manager-action" required>
                  <option value="">Select an action</option>
                  <option value="assignment">Assign / reassign SOC 2 analyst</option>
                  <option value="status">Update incident status</option>
                  <option value="note">Add management note</option>
                  <option value="decision">Record management decision</option>
                </select>
              </div>
              <div class="wide action-fields" id="assignment-fields" hidden>
                <label for="assign-analyst">Assign / reassign SOC 2 analyst</label>
                <select class="field" id="assign-analyst"></select>
              </div>
              <div class="wide action-fields" id="status-fields" hidden>
                <label for="change-status">Update status</label>
                <select class="field" id="change-status"></select>
              </div>
              <div class="wide action-fields" id="note-fields" hidden>
                <label for="manager-note">Management note</label>
                <textarea class="field" id="manager-note" placeholder="Record coordination, approvals, or follow-up"></textarea>
              </div>
              <div class="action-fields" id="decision-type-fields" hidden>
                <label for="decision-type">Management decision</label>
                <select class="field" id="decision-type">
                  <option value="">Select a decision</option>
                  <option>Authorize containment</option>
                  <option>Continue investigation</option>
                  <option>Escalate to incident commander</option>
                  <option>Approve resolution</option>
                  <option>Request additional evidence</option>
                </select>
              </div>
              <div class="wide right">
                <button class="btn" type="button" id="confirm-action">Confirm Action</button>
              </div>
            </form>
            <p class="feedback" id="action-feedback"></p>
          </div>
        </div>
      </div>
    </main>
  </div>
  <script src="/Views/Shared/js/store.js"></script>
  <script src="/Views/Shared/js/shell.js"></script>
  <script type="module" src="/Views/Manager/js/pages/incident-details.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
