<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">

    <title>Alert Details | <?= $appName ?> SOC Tier 1</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <script defer src="/Views/Shared/js/store.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>

    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/alert-details.js"></script>

    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">

    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="alerts"
    data-required-role="soc1"
    data-login-href="/Views/Auth/login.php">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <!-- Fallback Header -->

        <section class="page-content">

            <!-- Page heading -->
            <div class="welcome-row">

                <div>

                    <h1 id="alertTitle">
                        Alert Details
                    </h1>

                    <p>
                        Review the alert and its AI investigation.
                    </p>

                </div>

                <a
                    class="button button-secondary"
                    href="/Views/SOC1/security-alerts.php">

                    Back to Alerts

                </a>

            </div>

            <div id="alertContent">

                <!-- =========================
                     ALERT INFORMATION
                     ========================= -->

                <section class="panel">

                    <h3>Alert Information</h3>

                    <div class="details-grid">

                        <div class="detail-box">

                            <small>Alert ID</small>

                            <strong id="detailId"></strong>

                        </div>

                        <div class="detail-box">

                            <small>Severity</small>

                            <strong id="detailSeverity"></strong>

                        </div>

                        <div class="detail-box">

                            <small>Status</small>

                            <strong id="detailStatus"></strong>

                        </div>

                        <div class="detail-box">

                            <small>Source IP</small>

                            <strong id="detailSource"></strong>

                        </div>

                        <div class="detail-box">

                            <small>Detected At</small>

                            <strong id="detailTime"></strong>

                        </div>

                    </div>

                    <div class="description-box">

                        <h3>Description</h3>

                        <p id="detailDescription"></p>

                    </div>

                </section>


                <section class="panel">
                    <h3>AI Investigation</h3>
                    <div id="alertInvestigation">No AI investigation has been recorded for this alert.</div>
                </section>
            </div>
        </section>

        <footer class="footer">
            <?= $appName ?> - SOC Tier 1 Analyst
        </footer>

    </main>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
