<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">

    <title>Assets | <?= $appName ?> </title>

    
    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <!-- Shared system -->
    <script defer src="/Views/Shared/js/store.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>

    
    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/assets-users.js"></script>

    <!-- Shared styling -->
    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">
    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
    <link rel="stylesheet" href="/Views/Shared/css/fit.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="assets-users"
    data-required-role="<?= $role ?>"
    data-login-href="/Views/Auth/login.php">

    <!-- Main -->
    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <!-- Header -->

        <!-- Page -->
        <section class="page-content">

            <div class="welcome-row">

                <div>
                    <h1>Assets</h1>

                    <p>
                        View the device inventory and network addresses.
                    </p>
                </div>

            </div>

            <?php foreach (['hosts'=>'Hosts','servers'=>'Servers'] as $key=>$label): ?>
            <section class="panel" id="<?= $key ?>Section">

                <h3><?= $label ?></h3>

                <p id="<?= $key ?>Count"></p>

                <div class="table-wrap">

                    <table>

                        <thead>
                            <tr>
                                <th>ID</th>
                                <th>Name</th>
                                <th>IP Address</th>
                                <th>Type</th>
                            </tr>
                        </thead>

                        <tbody id="<?= $key ?>Table"></tbody>

                    </table>

                </div>

            </section>
            <?php endforeach; ?>
        </section>

        <footer class="footer">
            <?= $appName ?>
        </footer>

    </main>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
