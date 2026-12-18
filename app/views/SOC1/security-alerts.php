<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport"
          content="width=device-width, initial-scale=1.0">

    <title>Security Alerts | <?= $appName ?> SOC Tier 1</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <script defer src="/Views/Shared/js/store.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>

    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/alerts.js"></script>

    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">

    <style>
        #alertsTable .alert-view-button {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            white-space: nowrap;
            padding: 8px 12px;
            border-radius: 7px;
            background: #25365A;
            border: 1px solid #38537D;
            color: #FFFFFF;
            font-size: 12px;
            font-weight: 600;
            text-decoration: none;
        }

        #alertsTable .alert-view-button:hover {
            background: #4F46E5;
            border-color: #6366F1;
            color: #FFFFFF;
        }

        #alertsTable td:last-child {
            text-align: right;
        }

        .alerts-list-table th:last-child {
            text-align: right;
        }
    </style>

    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
    <link rel="stylesheet" href="/Views/Shared/css/fit.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="alerts"
    data-required-role="soc1"
    data-login-href="/Views/Auth/login.php">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <!-- Fallback header -->

        <section class="page-content">

            <div class="welcome-row">

                <div>
                    <h1>Security Alerts</h1>

                    <p>
                        Search and investigate security alerts.
                    </p>
                </div>

            </div>

            <section class="panel">

                <h3>All Alerts</h3>

                <!-- Filters -->
                <div class="filters">

                    <input
                        id="alertSearch"
                        type="search"
                        placeholder="Search by ID, title, or IP">

                    <select id="severityFilter">

                        <option value="">
                            All Severities
                        </option>

                        <option>Critical</option>
                        <option>High</option>
                        <option>Medium</option>
                        <option>Low</option>

                    </select>

                    <select id="statusFilter">

                        <option value="">
                            All Statuses
                        </option>

                        <option>Open</option>
                        <option>Investigating</option>
                        <option>Resolved</option>
                        <option>Escalated</option>

                    </select>

                </div>

                <p id="alertCount"></p>

                <!-- Alerts Table -->
                <div class="table-wrap">

                    <table class="alerts-list-table">

                        <thead>
                            <tr>
                                <th>Alert ID</th>
                                <th>Title</th>
                                <th>Severity</th>
                                <th>IP Address</th>
                                <th>Status</th>
                                <th>Detected At</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody id="alertsTable"></tbody>

                    </table>

                </div>

            </section>

        </section>

        <footer class="footer">
            <?= $appName ?> - SOC Tier 1 Analyst
        </footer>

    </main>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
