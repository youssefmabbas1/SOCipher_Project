<!DOCTYPE html>
<html lang="en" data-timezone="<?= $timezone ?>" data-app-name="<?= $appName ?>">

<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">

    <title><?= $appName ?> | Open Incidents</title>

    <link rel="stylesheet" href="/Views/SOC1/css/global.css">
    <link rel="stylesheet" href="/Views/SOC1/css/layout.css">
    <link rel="stylesheet" href="/Views/SOC1/css/components.css">
    <link rel="stylesheet" href="/Views/SOC1/css/soc1.css">

    <script defer src="/Views/Shared/js/store.js"></script>
  <script defer src="/Views/Shared/js/shell.js"></script>

    <script defer src="/Views/SOC1/js/storage.js"></script>
    <script defer src="/Views/SOC1/js/common.js"></script>
    <script defer src="/Views/Shared/js/evidence-view.js"></script>
    <script defer src="/Views/SOC1/js/incidents.js"></script>
    <script defer src="/Views/SOC1/js/report-view.js"></script>
  <link rel="stylesheet" href="/Views/Shared/css/theme.css">
  <link rel="stylesheet" href="/Views/Shared/css/compact.css">
    <link rel="stylesheet" href="/Views/Shared/css/boot.css">
</head>

<body class="vx-app vx-page-loading" data-page="my-incidents" data-required-role="soc1" data-login-href="/Views/Auth/login.php">

    <?php require dirname(__DIR__).'/Partials/sidebar.php'; ?>
    <main class="main-area">
      <?php require dirname(__DIR__).'/Partials/header.php'; ?>

        <section class="page-content">

            <div class="welcome-row">
                <div>
                    <h1>Open Incidents</h1>

                    <p>View open incidents created manually.</p>
                </div>
            </div>

            <section class="panel">

                <h3>Manual Incidents</h3>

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
            <?= $appName ?> - Tier 1 Console
        </footer>

    </main>

    <!-- Resolve / Escalate Modal -->
    <div class="modal-overlay" id="actionModal" hidden>

        <div class="modal-box"
             role="dialog"
             aria-modal="true"
             aria-labelledby="actionModalTitle">

            <div class="modal-header">

                <h3 id="actionModalTitle">
                    Incident Action
                </h3>

                <button type="button"
                        class="close-button"
                        id="closeActionModal"
                        aria-label="Close">
                    &times;
                </button>

            </div>

            <p id="actionModalDescription">
                Write your investigation notes.
            </p>

            <form id="actionForm">

                <div class="field">

                    <label for="actionNotes">
                        Investigation Notes *
                    </label>

                    <textarea
                        id="actionNotes"
                        placeholder="Write your investigation findings..."
                        required
                        maxlength="1000"></textarea>

                </div>

                <!-- Screenshot Evidence -->
                <div class="field">

                    <label for="incidentEvidence">
                        Attach Evidence (Optional)
                    </label>

                    <input
                        type="file"
                        id="incidentEvidence"
                        accept="image/png,image/jpeg">

                    <small>
                        PNG or JPG only - Maximum 250 KB
                    </small>

                    <img
                        id="incidentEvidencePreview"
                        alt="Evidence Preview"
                        hidden
                        style="
                            max-width: 100%;
                            max-height: 220px;
                            object-fit: contain;
                            border-radius: 8px;
                            margin-top: 10px;
                        ">

                    <p class="notice"
                       id="incidentEvidenceMessage"
                       aria-live="polite"></p>

                </div>

                <div class="action-row">

                    <button type="button"
                            class="button button-secondary"
                            id="cancelAction">
                        Cancel
                    </button>

                    <button type="submit"
                            class="button button-primary"
                            id="confirmAction">
                        Confirm
                    </button>

                </div>

            </form>

        </div>

    </div>

<?php require dirname(__DIR__).'/Partials/footer.php'; ?>
