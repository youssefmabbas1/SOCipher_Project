<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Dashboard | <?= $appName ?> SOC Tier 1</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/alert-day-chart.js"></script>
    <script defer src="/Views/Shared/js/shell.js"></script>
    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/SOC1/js/dashboard.js"></script>

    <link rel="stylesheet" href="/Views/Shared/css/theme.css">
    <link rel="stylesheet" href="/Views/SOC1/css/overview.css">
  <link rel="stylesheet" href="/Views/Shared/css/alert-day-chart.css">
    <link rel="stylesheet" href="/Views/Shared/css/compact.css">

    <!-- Keep the working red escalation button -->
    <style>
        body #incidentModal #escalateIncidentBtn {
            background: #DC2626 !important;
            background-color: #DC2626 !important;
            background-image: none !important;
            border: 1px solid #EF4444 !important;
            color: #FFFFFF !important;
            box-shadow: none !important;
        }

        body #incidentModal #escalateIncidentBtn:hover {
            background: #B91C1C !important;
            background-color: #B91C1C !important;
            background-image: none !important;
            border-color: #F87171 !important;
        }
    </style>
    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>

<body class="vx-app vx-page-loading"
    data-page="dashboard"
    data-required-role="soc1"
    data-login-href="/Views/Auth/login.php">

    <!-- Fallback sidebar; SOCShell replaces it -->

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <!-- Fallback header; SOCShell replaces it -->

        <section class="page-content l1-overview">

            <!-- Page title and create button -->
            <div class="vx-overview-heading">
                <div>
                    <h1>Security Operations Overview</h1>
                    <p>
                        Tier 1 monitoring, alert triage
                        and incident response
                    </p>
                </div>

                <button
                    type="button"
                    class="vx-report-button"
                    id="openIncidentModal">
                    <span
                        data-l1-icon="assigned"
                        aria-hidden="true"></span>
                    Create Incident
                </button>
            </div>

            <!-- =================================
                 DASHBOARD KPI CARDS
                 ================================= -->

            <div class="vx-kpis">

                <!-- 1. Open Alerts -->
                <a
                    class="vx-kpi vx-kpi-red"
                    href="/Views/SOC1/security-alerts.php">

                    <span
                        class="vx-kpi-icon"
                        data-l1-icon="alerts"
                        aria-hidden="true"></span>

                    <span class="vx-kpi-copy">
                        <span class="vx-kpi-label">
                            Open Alerts
                        </span>

                        <strong id="openAlerts">0</strong>

                        <span class="vx-kpi-detail">
                            View details
                            <span
                                data-l1-icon="arrow"
                                aria-hidden="true"></span>
                        </span>
                    </span>

                    <svg
                        class="vx-kpi-spark"
                        viewBox="0 0 80 26"
                        aria-hidden="true">
                        <path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/>
                    </svg>

                    <span
                        class="vx-kpi-watermark"
                        data-l1-icon="alerts"
                        aria-hidden="true"></span>

                    <span
                        class="vx-kpi-arrow"
                        data-l1-icon="arrow"
                        aria-hidden="true"></span>
                </a>

                <!-- 2. Escalated Incidents -->
                <a
                    class="vx-kpi vx-kpi-blue"
                    href="/Views/SOC1/escalated-incidents.php">

                    <span
                        class="vx-kpi-icon"
                        data-l1-icon="escalated"
                        aria-hidden="true"></span>

                    <span class="vx-kpi-copy">
                        <span class="vx-kpi-label">
                            Escalated Incidents
                        </span>

                        <strong id="escalatedIncidents">0</strong>

                        <span class="vx-kpi-detail">
                            View details
                            <span
                                data-l1-icon="arrow"
                                aria-hidden="true"></span>
                        </span>
                    </span>

                    <svg
                        class="vx-kpi-spark"
                        viewBox="0 0 80 26"
                        aria-hidden="true">
                        <path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/>
                    </svg>

                    <span
                        class="vx-kpi-watermark"
                        data-l1-icon="escalated"
                        aria-hidden="true"></span>

                    <span
                        class="vx-kpi-arrow"
                        data-l1-icon="arrow"
                        aria-hidden="true"></span>
                </a>

                <!-- 3. Resolved Incidents -->
                <a
                    class="vx-kpi vx-kpi-amber"
                    href="/Views/SOC1/resolved-incidents.php">

                    <span
                        class="vx-kpi-icon"
                        data-l1-icon="resolved"
                        aria-hidden="true"></span>

                    <span class="vx-kpi-copy">
                        <span class="vx-kpi-label">
                            Resolved Incidents
                        </span>

                        <strong id="resolvedIncidents">0</strong>

                        <span class="vx-kpi-detail">
                            View details
                            <span
                                data-l1-icon="arrow"
                                aria-hidden="true"></span>
                        </span>
                    </span>

                    <svg
                        class="vx-kpi-spark"
                        viewBox="0 0 80 26"
                        aria-hidden="true">
                        <path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/>
                    </svg>

                    <span
                        class="vx-kpi-watermark"
                        data-l1-icon="resolved"
                        aria-hidden="true"></span>

                    <span
                        class="vx-kpi-arrow"
                        data-l1-icon="arrow"
                        aria-hidden="true"></span>
                </a>

                <!-- 4. Open Incidents -->
                <a
                    class="vx-kpi vx-kpi-teal"
                    href="/Views/SOC1/my-incidents.php">

                    <span
                        class="vx-kpi-icon"
                        data-l1-icon="assigned"
                        aria-hidden="true"></span>

                    <span class="vx-kpi-copy">
                        <span class="vx-kpi-label">
                            Open Incidents
                        </span>

                        <strong id="activeIncidents">0</strong>

                        <span class="vx-kpi-detail">
                            View details
                            <span
                                data-l1-icon="arrow"
                                aria-hidden="true"></span>
                        </span>
                    </span>

                    <svg
                        class="vx-kpi-spark"
                        viewBox="0 0 80 26"
                        aria-hidden="true">
                        <path d="M1 20C10 21 9 10 16 13S25 25 32 17S41 20 48 15S54 3 62 7S69 4 78 2"/>
                    </svg>

                    <span
                        class="vx-kpi-watermark"
                        data-l1-icon="assigned"
                        aria-hidden="true"></span>

                    <span
                        class="vx-kpi-arrow"
                        data-l1-icon="arrow"
                        aria-hidden="true"></span>
                </a>
            </div>

            <!-- =================================
                 DASHBOARD CHARTS
                 ================================= -->

            <div class="vx-overview-charts">

                <!-- Security Alerts by Day -->
                <section
                    class="vx-overview-panel vx-alert-panel"
                    aria-labelledby="l1-alert-chart-title">

                    <div class="vx-panel-heading">
                        <div class="vx-panel-heading-copy">
                            <h2 id="l1-alert-chart-title">

                                <span
                                    class="vx-section-icon"
                                    data-l1-icon="reports"
                                    aria-hidden="true"></span>

                                Security Alerts by Day

                                <span class="vx-chart-live">
                                    <i></i>Live
                                </span>
                            </h2>

                            <p id="l1-chart-caption">
                                Daily arrivals · Last 7 calendar days
                            </p>
                        </div>

                        <div
                            class="vx-chart-ranges"
                            role="group"
                            aria-label="Chart period">

                            <button
                                type="button"
                                data-l1-days="7"
                                aria-pressed="true">
                                7 days
                            </button>

                            <button
                                type="button"
                                data-l1-days="30"
                                aria-pressed="false">
                                30 days
                            </button>

                            <button
                                type="button"
                                data-l1-days="90"
                                aria-pressed="false">
                                90 days
                            </button>
                        </div>
                    </div>

                    <div
                        class="vx-alert-chart"
                        id="l1-alert-chart"
                        role="img"
                        aria-label="Security alerts by day">
                    </div>
                </section>

                <!-- Open Alerts by Severity -->
                <section
                    class="vx-overview-panel"
                    aria-labelledby="l1-severity-title">

                    <div class="vx-panel-heading">
                        <div class="vx-panel-heading-copy">

                            <h2 id="l1-severity-title">
                                <span
                                    class="vx-section-icon"
                                    data-l1-icon="chart"
                                    aria-hidden="true"></span>

                                Open Alerts by Severity
                            </h2>

                            <p>Current alert triage workload</p>
                        </div>
                    </div>

                    <div class="vx-severity-content">

                        <div
                            class="vx-severity-donut"
                            id="l1-severity"
                            role="img"
                            aria-label="Open alerts by severity">

                            <div>
                                <strong id="l1-open-count">0</strong>
                                <span>Open alerts</span>
                            </div>
                        </div>

                        <div class="vx-severity-legend">

                            <div>
                                <span class="vx-severity-dot critical"></span>
                                <span>Critical</span>
                                <strong id="l1-count-critical">0</strong>
                            </div>

                            <div>
                                <span class="vx-severity-dot high"></span>
                                <span>High</span>
                                <strong id="l1-count-high">0</strong>
                            </div>

                            <div>
                                <span class="vx-severity-dot medium"></span>
                                <span>Medium</span>
                                <strong id="l1-count-medium">0</strong>
                            </div>

                            <div>
                                <span class="vx-severity-dot low"></span>
                                <span>Low</span>
                                <strong id="l1-count-low">0</strong>
                            </div>
                        </div>
                    </div>
                </section>
            </div>

            <!-- =================================
                 RECENT SECURITY ALERTS
                 ================================= -->

            <section
                class="vx-overview-panel vx-priority-panel"
                aria-labelledby="l1-recent-title">

                <div class="vx-panel-heading">

                    <h2 id="l1-recent-title">
                        <span
                            class="vx-section-icon"
                            data-l1-icon="escalated"
                            aria-hidden="true"></span>

                        Recent Security Alerts
                    </h2>

                    <div class="l1-panel-links">

                        <a
                            class="l1-asset-count"
                            href="/Views/SOC1/assets.php">

                            <span
                                data-l1-icon="assets"
                                aria-hidden="true"></span>

                            <strong id="onlineAssets">0</strong>
                            observed assets
                        </a>

                        <a
                            class="vx-view-all"
                            href="/Views/SOC1/security-alerts.php">

                            View all alerts

                            <span
                                data-l1-icon="arrow"
                                aria-hidden="true"></span>
                        </a>
                    </div>
                </div>

                <div class="vx-priority-scroll">
                    <table class="vx-priority-table">
                        <thead>
                            <tr>
                                <th>Alert ID</th>
                                <th>Title</th>
                                <th>Severity</th>
                                <th>IP Address</th>
                                <th>Status</th>
                                <th>Action</th>
                            </tr>
                        </thead>

                        <tbody id="recentAlerts"></tbody>
                    </table>
                </div>
            </section>
        </section>

        <footer class="footer">
            <?= $appName ?> - SOC Tier 1 Analyst
        </footer>
    </main>

    <!-- =================================
         CREATE / ESCALATE INCIDENT MODAL
         ================================= -->

    <div class="modal-overlay" id="incidentModal" hidden>

        <div
            class="modal-box incident-create-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="incidentModalTitle">

            <div class="modal-header">

                <h3 id="incidentModalTitle">
                    Create New Incident
                </h3>

                <button
                    type="button"
                    class="close-button"
                    id="closeIncidentModal"
                    aria-label="Close">
                    &times;
                </button>
            </div>

            <form id="incidentForm">

                <div class="field">
                    <label for="incidentTitle">
                        Incident Title *
                    </label>

                    <input
                        id="incidentTitle"
                        type="text"
                        maxlength="120"
                        required>
                </div>

                <div class="field">
                    <label for="incidentSeverity">
                        Severity *
                    </label>

                    <select id="incidentSeverity" required>
                        <option value="">Select Severity</option>
                        <option value="Low">Low</option>
                        <option value="Medium">Medium</option>
                        <option value="High">High</option>
                        <option value="Critical">Critical</option>
                    </select>
                </div>

                <div class="field">
                    <label for="incidentCategory">
                        Category *
                    </label>

                    <select id="incidentCategory" required>
                        <option value="">Select Category</option>

                        <option value="Phishing">
                            Phishing Email
                        </option>

                        <option value="Network Attack">
                            Network Attack
                        </option>

                        <option value="Unauthorized Access">
                            Unauthorized Access
                        </option>
                    </select>
                </div>

                <div class="field">
                    <label for="incidentDescription">
                        Description *
                    </label>

                    <textarea
                        id="incidentDescription"
                        rows="4"
                        maxlength="1000"
                        placeholder="Describe what happened..."
                        required></textarea>
                </div>

                <div class="field">
                    <label for="incidentEvidenceNotes">
                        Evidence Notes
                    </label>

                    <textarea
                        id="incidentEvidenceNotes"
                        rows="3"
                        maxlength="1000"
                        placeholder="Write your investigation evidence..."></textarea>
                </div>

                <div class="field">
                    <label for="incidentEvidenceFile">
                        Attach Image (Optional)
                    </label>

                    <input
                        id="incidentEvidenceFile"
                        type="file"
                        accept="image/png,image/jpeg">

                    <small>
                        PNG or JPG only — maximum 5 MB.
                    </small>

                    <img
                        id="incidentEvidencePreview"
                        alt="Evidence image preview"
                        hidden
                        style="
                            max-width: 100%;
                            max-height: 180px;
                            object-fit: contain;
                            margin-top: 10px;
                            border-radius: 8px;
                        ">
                </div>

                <details id="incidentCategoryDetails" class="incident-category-details" open hidden>
                    <summary>Category details (optional)</summary>
                    <p class="category-details-hint">Enter observed details. Leave unknown information blank.</p>

                    <fieldset data-incident-category="Phishing" data-payload-key="phishing" hidden disabled>
                        <legend class="sr-only">Phishing details</legend>
                        <div class="field"><label for="phishingSourceIp">Source IP</label><input id="phishingSourceIp" data-incident-detail="sourceIp" type="text" maxlength="45"></div>
                        <div class="field"><label for="incidentSender">Sender</label><input id="incidentSender" data-incident-detail="sender" type="text" maxlength="300"></div>
                        <div class="field"><label for="incidentRecipient">Recipient</label><input id="incidentRecipient" data-incident-detail="to" type="text" maxlength="300"></div>
                        <div class="field"><label for="incidentEmailSubject">Email subject</label><input id="incidentEmailSubject" data-incident-detail="subject" type="text" maxlength="500"></div>
                        <div class="field"><label for="incidentEmailBody">Email body</label><textarea id="incidentEmailBody" data-incident-detail="body" rows="5" maxlength="10000"></textarea></div>
                        <div class="field"><label for="incidentSuspiciousUrl">Suspicious URL</label><input id="incidentSuspiciousUrl" data-incident-detail="url" type="text" maxlength="2000"></div>
                    </fieldset>

                    <fieldset data-incident-category="Unauthorized Access" data-payload-key="unauthorized" hidden disabled>
                        <legend class="sr-only">Unauthorized access details</legend>
                        <div class="field"><label for="incidentAffectedAccount">Affected account</label><input id="incidentAffectedAccount" data-incident-detail="account" type="text" maxlength="300"></div>
                        <div class="field"><label for="incidentAccessSourceIp">Source IP</label><input id="incidentAccessSourceIp" data-incident-detail="sourceIp" type="text" maxlength="64"></div>
                        <div class="field"><label for="incidentObservedLocation">Observed location</label><input id="incidentObservedLocation" data-incident-detail="location" type="text" maxlength="200"></div>
                        <div class="field"><label for="incidentUsualLocation">Usual location</label><input id="incidentUsualLocation" data-incident-detail="usualLocation" type="text" maxlength="200"></div>
                        <div class="field"><label for="incidentMfaStatus">MFA status</label><input id="incidentMfaStatus" data-incident-detail="mfa" type="text" maxlength="200"></div>
                    </fieldset>

                    <fieldset data-incident-category="Network Attack" data-payload-key="network" hidden disabled>
                        <legend class="sr-only">Network attack details</legend>
                        <div class="field"><label for="incidentNetworkSourceIp">Source IP</label><input id="incidentNetworkSourceIp" data-incident-detail="sourceIp" type="text" maxlength="64"></div>
                        <div class="field"><label for="incidentDestinationIp">Destination IP</label><input id="incidentDestinationIp" data-incident-detail="destIp" type="text" maxlength="64"></div>
                        <div class="field"><label for="incidentDestinationAsset">Destination asset</label><input id="incidentDestinationAsset" data-incident-detail="destLabel" type="text" maxlength="200"></div>
                        <div class="field"><label for="incidentDestinationPort">Destination port</label><input id="incidentDestinationPort" data-incident-detail="port" type="number" min="1" max="65535" step="1"></div>
                        <div class="field"><label for="incidentProtocol">Protocol</label><input id="incidentProtocol" data-incident-detail="protocol" type="text" maxlength="40"></div>
                        <div class="field"><label for="incidentAttackType">Attack type</label><input id="incidentAttackType" data-incident-detail="attackType" type="text" maxlength="200"></div>
                        <div class="field"><label for="incidentTrafficVolume">Traffic volume and unit</label><input id="incidentTrafficVolume" data-incident-detail="volume" type="text" maxlength="120"></div>
                    </fieldset>
                </details>

                <p
                    id="incidentMessage"
                    class="notice"
                    aria-live="polite"></p>

                <div class="incident-modal-actions">

                    <button
                        type="button"
                        id="escalateIncidentBtn"
                        class="button incident-escalate-button">
                        Escalate to Tier 2
                    </button>

                    <button
                        type="submit"
                        id="createIncidentBtn"
                        class="button button-primary">
                        Create Incident
                    </button>

                </div>
            </form>
        </div>
    </div>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
