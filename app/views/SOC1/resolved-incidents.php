<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title>Resolved Incidents | <?= $appName ?> SOC Tier 1</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">

    <script defer src="/Views/Shared/js/store.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>

    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/Shared/js/evidence-view.js"></script>
    <script defer src="/Views/SOC1/js/incidents.js"></script>

    <!-- Tier 2 style report layout -->
    <script defer src="/Views/SOC1/js/report-view.js"></script>
    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="resolved-incidents"
    data-required-role="soc1"
    data-login-href="/Views/Auth/login.php">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <section class="page-content">

            <div class="welcome-row">
                <div>
                    <h1>Resolved Incidents</h1>

                    <p>
                        Review completed security investigations.
                    </p>
                </div>
            </div>

            <section class="panel">

                <h3>Resolved Cases</h3>

                <p id="incidentCount"></p>

                <div class="table-wrap">

                    <table>

                        <thead>
                            <tr>
                                <th>Incident ID</th>
                                <th>Title</th>
                                <th>Severity</th>
                                <th>Status</th>
                                <th>Owner</th>
                                <th>Date</th>
                                <th>Actions</th>
                            </tr>
                        </thead>

                        <tbody id="incidentsTable"></tbody>

                    </table>

                </div>

            </section>

        </section>

        <footer class="footer">
            <?= $appName ?> - SOC Tier 1 Analyst
        </footer>

    </main>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
