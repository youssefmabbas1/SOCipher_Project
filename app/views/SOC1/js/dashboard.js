onSocReady(function () {

    // ==========================================
    // DASHBOARD DATA
    // ==========================================

    var alerts = getAlerts();
    var incidents = getIncidents();
    var assets = getAssets();

    var openAlerts = alerts.filter(function (item) {
        return item.status !== "Resolved" &&
               item.status !== "Closed";
    });

    var activeIncidents = incidents.filter(isManualOpen);

    var escalatedIncidents = incidents.filter(function (item) {
        return isOpenIncident(item) && item.wasEscalated;
    });

    var resolvedIncidents = incidents.filter(function (item) {
        return isL1Mine(item) &&
            (
                item.status === "Resolved" ||
                item.status === "Closed"
            );
    });


    function setText(id, value) {
        var element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }
    }


    // ==========================================
    // DASHBOARD COUNTERS
    // ==========================================

    setText("openAlerts", openAlerts.length);

    setText(
        "escalatedIncidents",
        escalatedIncidents.length
    );

    setText(
        "resolvedIncidents",
        resolvedIncidents.length
    );

    setText(
        "activeIncidents",
        activeIncidents.length
    );

    setText("onlineAssets", assets.length);


    // ==========================================
    // SVG ICONS
    // ==========================================

    if (window.SOCShell) {

        document.querySelectorAll(
            "[data-l1-icon]"
        ).forEach(function (node) {

            node.innerHTML = SOCShell.icon(
                node.dataset.l1Icon
            );
        });
    }


    // ==========================================
    // SECURITY ALERTS BY DAY CHART
    // ==========================================

    var chartDays = 7;

    var alertDayChart = new window.SOCAlertDayChart(document.getElementById("l1-alert-chart"), document.getElementById("l1-chart-caption"));

    function renderAlertChart() {
        alertDayChart.render(chartDays);
        document.querySelectorAll("[data-l1-days]").forEach(button => button.setAttribute("aria-pressed", String(Number(button.dataset.l1Days) === chartDays)));
    }


    document.querySelectorAll(
        "[data-l1-days]"
    ).forEach(function (button) {

        button.addEventListener(
            "click",
            function () {

                chartDays = Number(
                    button.dataset.l1Days
                );

                renderAlertChart();
            }
        );
    });


    renderAlertChart();


    // ==========================================
    // OPEN ALERTS BY SEVERITY
    // ==========================================

    function renderSeverity() {
        var openAlerts = getAlerts().filter(item => !["Resolved", "Closed"].includes(item.status));
        var colors = {
            Critical: "#f04467",
            High: "#f5af3f",
            Medium: "#f5e75c",
            Low: "#00d4b4"
        };

        var stops = 0;

        var slices = [
            "Critical",
            "High",
            "Medium",
            "Low"
        ].map(function (level) {

            var count = openAlerts.filter(
                function (item) {
                    return item.severity === level;
                }
            ).length;

            setText(
                "l1-count-" + level.toLowerCase(),
                count
            );

            var next = stops + (
                openAlerts.length
                    ? count /
                      openAlerts.length * 100
                    : 0
            );

            var slice =
                colors[level] + " " +
                stops + "% " +
                next + "%";

            stops = next;

            return slice;
        });


        setText(
            "l1-open-count",
            openAlerts.length
        );

        var severityChart =
            document.getElementById("l1-severity");

        if (severityChart) {

            severityChart.style.background =
                openAlerts.length
                    ? "conic-gradient(" +
                      slices.join(",") + ")"
                    : "#24334f";

            severityChart.setAttribute(
                "aria-label",
                "Open alerts by severity"
            );
        }


    }
    renderSeverity();

    // ==========================================
    // RECENT SECURITY ALERTS TABLE
    // ==========================================

    function renderRecentAlerts() {
        var alerts = getAlerts();
        var table =
            document.getElementById("recentAlerts");

        if (table) {

            table.innerHTML = "";

            alerts.forEach(function (alertItem) {

                var row =
                    document.createElement("tr");

                var detailsUrl =
                    "alert-details.php?id=" +
                    encodeURIComponent(
                        alertItem.id
                    );

                var arrowIcon =
                    window.SOCShell
                        ? SOCShell.icon("arrow")
                        : "→";

                row.innerHTML = `
                    <td>
                        <a
                            class="table-link"
                            href="${detailsUrl}">

                            ${safeText(alertItem.id)}
                        </a>
                    </td>

                    <td>${safeText(alertItem.title)}</td>

                    <td>${makeBadge(alertItem.severity)}</td>

                    <td>${safeText(SOCStore.address(alertItem).value)}</td>

                    <td>${makeBadge(alertItem.status)}</td>

                    <td>
                        <a
                            class="vx-case-button"
                            href="${detailsUrl}">

                            See details ${arrowIcon}
                        </a>
                    </td>
                `;

                table.appendChild(row);
            });


            if (alerts.length === 0) {

                table.innerHTML = `
                    <tr>
                        <td
                            colspan="6"
                            class="empty-state">

                            No security alerts found.
                        </td>
                    </tr>
                `;
            }
        }


    }
    renderRecentAlerts();

    // ==========================================
    // CREATE / ESCALATE INCIDENT MODAL
    // ==========================================

    var modal =
        document.getElementById(
            "incidentModal"
        );

    var form =
        document.getElementById(
            "incidentForm"
        );

    var openButton =
        document.getElementById(
            "openIncidentModal"
        );

    var closeButton =
        document.getElementById(
            "closeIncidentModal"
        );

    var createButton =
        document.getElementById(
            "createIncidentBtn"
        );

    var escalateButton =
        document.getElementById(
            "escalateIncidentBtn"
        );

    var imageInput =
        document.getElementById(
            "incidentEvidenceFile"
        );

    var imagePreview =
        document.getElementById(
            "incidentEvidencePreview"
        );

    var message =
        document.getElementById(
            "incidentMessage"
        );

    var isSubmitting = false;

    var maximumImageSize =
        creationImageLimit;

    var categorySelect = document.getElementById("incidentCategory");
    var categoryDetails = document.getElementById("incidentCategoryDetails");

    function syncCategoryDetails() {
        categoryDetails.hidden = !categorySelect.value;
        categoryDetails.querySelectorAll("[data-incident-category]").forEach(function (group) {
            var active = group.dataset.incidentCategory === categorySelect.value;
            group.hidden = !active;
            group.disabled = !active;
        });
    }

    function readCategoryDetails() {
        var group = categoryDetails.querySelector("fieldset:not([disabled])");
        var details = {};
        if (!group) return {};
        group.querySelectorAll("[data-incident-detail]").forEach(function (input) {
            var value = input.value.trim();
            if (value) details[input.dataset.incidentDetail] = input.type === "number" ? Number(value) : value;
        });
        return Object.keys(details).length ? { [group.dataset.payloadKey]: details } : {};
    }

    categorySelect.addEventListener("change", syncCategoryDetails);
    categoryDetails.addEventListener("invalid", function () { categoryDetails.open = true; }, true);
    syncCategoryDetails();


    // ==========================================
    // SHOW MESSAGE
    // ==========================================

    function showIncidentMessage(text) {

        message.textContent = text;
    }


    // ==========================================
    // CLEAR IMAGE
    // ==========================================

    function clearImagePreview() {

        imagePreview.hidden = true;

        imagePreview.removeAttribute(
            "src"
        );
    }


    // ==========================================
    // OPEN MODAL
    // ==========================================

    function openModal() {

        form.reset();

        categoryDetails.open = true;
        syncCategoryDetails();

        clearImagePreview();

        showIncidentMessage("");

        modal.hidden = false;

        document.getElementById(
            "incidentTitle"
        ).focus();
    }


    // ==========================================
    // CLOSE MODAL
    // ==========================================

    function closeModal() {

        if (isSubmitting) {
            return;
        }

        modal.hidden = true;

        showIncidentMessage("");

        clearImagePreview();
    }


    openButton.addEventListener(
        "click",
        openModal
    );

    closeButton.addEventListener(
        "click",
        closeModal
    );


    modal.addEventListener(
        "click",
        function (event) {

            if (event.target === modal) {
                closeModal();
            }
        }
    );


    document.addEventListener(
        "keydown",
        function (event) {

            if (
                event.key === "Escape" &&
                !modal.hidden
            ) {
                closeModal();
            }
        }
    );


    // ==========================================
    // IMAGE VALIDATION
    // ==========================================

    function validateImage(file) {

        if (!file) {
            return true;
        }

        if (
            file.type !== "image/png" &&
            file.type !== "image/jpeg"
        ) {

            showIncidentMessage(
                "Only PNG or JPG images are allowed."
            );

            return false;
        }

        if (
            file.size >
            maximumImageSize
        ) {

            showIncidentMessage(
                "Maximum image size is 5 MB."
            );

            return false;
        }

        return true;
    }


    // ==========================================
    // IMAGE PREVIEW
    // ==========================================

    imageInput.addEventListener(
        "change",
        function () {

            clearImagePreview();

            showIncidentMessage("");

            var file =
                imageInput.files[0];

            if (!file) {
                return;
            }

            if (!validateImage(file)) {

                imageInput.value = "";

                return;
            }

            var reader =
                new FileReader();

            reader.onload = function () {

                imagePreview.src =
                    reader.result;

                imagePreview.hidden =
                    false;
            };

            reader.onerror = function () {

                imageInput.value = "";

                showIncidentMessage(
                    "Could not preview image."
                );
            };

            reader.readAsDataURL(file);
        }
    );


    // ==========================================
    // READ INCIDENT FORM
    // ==========================================

    function readFormData() {

        var title =
            document.getElementById(
                "incidentTitle"
            ).value.trim();

        var severity =
            document.getElementById(
                "incidentSeverity"
            ).value;

        var category =
            document.getElementById(
                "incidentCategory"
            ).value;

        var description =
            document.getElementById(
                "incidentDescription"
            ).value.trim();

        var evidenceNotes =
            document.getElementById(
                "incidentEvidenceNotes"
            ).value.trim();


        if (
            !title ||
            !severity ||
            !category ||
            !description
        ) {

            showIncidentMessage(
                "Please complete all required fields."
            );

            form.reportValidity();

            return null;
        }


        if (!form.checkValidity()) {
            categoryDetails.open = true;
            form.reportValidity();
            showIncidentMessage("Please check the highlighted field.");
            return null;
        }

        return {
            title: title,
            severity: severity,
            category: category,
            description: description,
            evidenceNotes: evidenceNotes,
            categoryDetails: readCategoryDetails()
        };
    }


    // ==========================================
    // SUBMITTING STATE
    // ==========================================

    function setSubmitting(value) {

        isSubmitting = value;

        createButton.disabled = value;
        escalateButton.disabled = value;
        closeButton.disabled = value;
    }


    // ==========================================
    // CREATE OR ESCALATE INCIDENT
    // ==========================================

    function submitIncident(mode) {

        if (isSubmitting) {
            return;
        }

        var data = readFormData();

        if (!data) {
            return;
        }

        var file =
            imageInput.files[0];

        if (
            file &&
            !validateImage(file)
        ) {
            return;
        }

        setSubmitting(true);

        showIncidentMessage("");


        async function saveIncident(imageData, fileName) {
            try {
                var attachment = evidenceUpload(imageData, fileName, file, true);
                var fields = { title: data.title, severity: data.severity, category: data.category, summary: data.description,
                    evidenceNotes: data.evidenceNotes, evidence: attachment ? [attachment] : [], ...data.categoryDetails };
                var observed = fields.unauthorized || fields.network;
                if (observed) {
                    fields.ip = observed.sourceIp || "";
                    fields.user = observed.account || "";
                    fields.asset = observed.destLabel || "";
                    if (observed.attackType) fields.attackType = observed.attackType;
                }
                if (fields.phishing) {
                    fields.user = fields.phishing.to || "";
                    fields.ip = fields.phishing.sourceIp || "";
                }
                var incident = mode === "escalate"
                    ? await SOCStore.createAndEscalate(fields, data.description)
                    : await SOCStore.createIncident(fields);
                syncIncident(incident.id);
                noteSocWrite();
                window.location.href = mode === "escalate" ? "escalated-incidents.php" : "my-incidents.php";
            } catch (error) {
                showIncidentMessage(error.message || "Could not save the incident. Check the XAMPP connection.");
                setSubmitting(false);
            }
        }

        // Without image
        if (!file) {

            saveIncident("", "");

            return;
        }


        // With image
        var reader =
            new FileReader();

        reader.onload = function () {

            saveIncident(
                reader.result,
                file.name
            );
        };

        reader.onerror = function () {

            showIncidentMessage(
                "Could not read the selected image."
            );

            setSubmitting(false);
        };

        reader.readAsDataURL(file);
    }


    // ==========================================
    // CREATE INCIDENT BUTTON
    // ==========================================

    form.addEventListener(
        "submit",
        function (event) {

            event.preventDefault();

            submitIncident("create");
        }
    );


    // ==========================================
    // ESCALATE TO TIER 2 BUTTON
    // ==========================================

    escalateButton.addEventListener(
        "click",
        function () {

            submitIncident("escalate");
        }
    );

    SOCStore.subscribe(function (event) {
        if (event.type !== "refresh") return;
        loadData();
        setText("openAlerts", getAlerts().filter(item => !["Resolved", "Closed"].includes(item.status)).length);
        setText("resolvedIncidents", getIncidents().filter(item => isL1Mine(item) && ["Resolved", "Closed"].includes(item.status)).length);
        setText("activeIncidents", getIncidents().filter(isManualOpen).length);
        setText("escalatedIncidents", getIncidents().filter(item => isOpenIncident(item) && item.wasEscalated).length);
        setText("onlineAssets", getAssets().length);
        renderAlertChart();
        renderSeverity();
        renderRecentAlerts();
    });
});
