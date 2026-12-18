<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">

    <meta
        name="viewport"
        content="width=device-width, initial-scale=1.0">

    <title><?= $appName ?> | My Profile</title>

    <!-- Tier 1 CSS -->
    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <!-- Shared CSS -->
    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/Shared/css/profile-view.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">

    <!-- Shared JavaScript -->
    <script defer src="/Views/Shared/js/store.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>
    <script defer src="/Views/Shared/js/profile-view.js"></script>

    <!-- Tier 1 JavaScript -->
    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/profile.js"></script>

    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="profile"
    data-required-role="soc1"
    data-login-href="/Views/Auth/login.php">

    <div class="shell">

        <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

            <section
                class="content vx-profile-view"
                id="analystProfile"
                aria-label="My profile">
            </section>

        </main>

    </div>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
