<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | Notifications</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/SOC2/css/actions.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="notifications" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

      <div class="content">
        <div class="heading">
          <div>
            <h1>Notifications</h1>
            <div class="sub">Incident assignments, escalations and case updates</div>
          </div>
        </div>

        <div class="card notify-page">
          <div class="notify-head">Inbox</div>
          <div id="notifyPageList"></div>
        </div>
      </div>
    </main>
  </div>

  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/notifications.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
