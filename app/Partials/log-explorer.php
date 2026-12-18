<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title><?= $appName ?> | Log Explorer</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>

    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/log-explorer.js"></script>
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
    <link rel="stylesheet" href="/Views/Shared/css/fit.css">
</head>

<body class="vx-app vx-page-loading" data-page="log-explorer" data-required-role="<?= $role ?>" data-login-href="/Views/Auth/login.php">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <section class="page-content">
            <div class="welcome-row"><h1>Log Explorer</h1></div>
            <section class="panel">
                <div class="filters">
                    <input type="search" maxlength="100" id="logSearch" aria-label="Search by host, source IP or event ID" placeholder="Host, source IP or event ID">
                    <select id="logClass" aria-label="Classification">
                      <option value="">All classifications</option><option>Phishing</option>
                      <option>Network Attack</option><option>Unauthorized Access</option><option>Informational</option>
                    </select>
                </div>
                <p id="logCount" role="status"></p>
                <div class="table-wrap"><table><thead><tr>
                    <th>Timestamp</th><th>IP Address</th><th>Event</th><th>Classification</th><th>View details</th>
                </tr></thead><tbody id="logsTable"></tbody></table></div>
                <button type="button" class="button button-secondary" id="retryLogs" hidden>Retry loading events</button>
            </section>
            <dialog class="panel" id="logDetails" aria-labelledby="logDetailsTitle">
                <div class="modal-header"><h3 id="logDetailsTitle">Event</h3>
                  <button type="button" class="close-button" id="closeLogDetails" aria-label="Close details">&times;</button></div>
                <div class="details-grid" id="eventFields"></div>
            </dialog>
        </section>
    </main>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
