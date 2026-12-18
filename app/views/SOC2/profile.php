<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <title><?= $appName ?> | My Profile</title>
  <link rel="stylesheet" href="/Views/Shared/css/dashboard.css">
  <link rel="stylesheet" href="/Views/SOC2/css/actions.css">
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/profile-view.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
  <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>
<body class="vx-app vx-page-loading" data-page="profile" data-required-role="soc2" data-login-href="/Views/Auth/login.php">
  <div class="shell">
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>
      <section class="content vx-profile-view" id="analystProfile" aria-label="My profile"></section>
    </main>
  </div>
  <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>
  <script defer src="/Views/Shared/js/profile-view.js"></script>
  
  <script type="module" src="/Views/SOC2/js/pages/profile.js"></script>
<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
