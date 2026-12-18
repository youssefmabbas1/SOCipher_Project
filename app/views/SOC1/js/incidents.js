onSocReady(function () {

    // ==========================
    // PAGE INFORMATION
    // ==========================

    var page = document.body.getAttribute("data-page");

    var table = document.getElementById("incidentsTable");

    var selectedIncidentId = "";
    var selectedAction = "";

    var isSubmitting = false;

    // Maximum screenshot size: 250 KB
    var maximumFileSize = 250 * 1024;


    // ==========================
    // MY INCIDENTS MODAL
    // ==========================

    var actionModal = document.getElementById("actionModal");

    var actionTitle =
        document.getElementById("actionModalTitle");

    var actionDescription =
        document.getElementById("actionModalDescription");

    var actionNotes =
        document.getElementById("actionNotes");

    var confirmAction =
        document.getElementById("confirmAction");


    // Screenshot elements
    var evidenceInput =
        document.getElementById("incidentEvidence");

    var evidencePreview =
        document.getElementById("incidentEvidencePreview");

    var evidenceMessage =
        document.getElementById("incidentEvidenceMessage");


    // ==========================
    // DISPLAY INCIDENTS
    // ==========================

    function displayIncidents() {

        var incidents = getIncidents();

        var count = 0;

        table.innerHTML = "";


        for (var i = 0; i < incidents.length; i++) {

            var incident = incidents[i];

            var show = false;


            // Keep L1 history visible after the incident moves to L2 or is resolved.
            if (page === "my-incidents") show = isManualOpen(incident);
            if (page === "escalated-incidents") show = isOpenIncident(incident) && incident.wasEscalated;
            if (page === "resolved-incidents") show = isL1Mine(incident) && ["Resolved", "Closed"].includes(incident.status);


            if (show === false) {
                continue;
            }


            count++;

            const row = document.createElement("tr");

            row.innerHTML = `
                <td>${safeText(incident.id)}</td>
                <td>${safeText(incident.title)}</td>
                <td>${makeBadge(incident.severity)}</td>
                <td>${makeBadge(incident.status)}${incident.aiResolved ? '<br><small>Resolved by AI</small>' : ''}</td>
                <td>${safeText(incident.owner)}</td>
                <td>${safeText(incident.date)}</td>
                <td class="action-cell"></td>
            `;

            table.appendChild(row);


            var actionCell =
                row.querySelector(".action-cell");


            // ==========================
            const reportButton = document.createElement("button");
            reportButton.type = "button";
            reportButton.className = "button button-secondary";
            reportButton.textContent = "View Details";
            reportButton.onclick = () => openReportModal(getIncident(row.dataset.id));
            row.dataset.id = incident.id;
            actionCell.append(reportButton);
            labelCells(row, table);
        }

        document.getElementById("incidentCount").textContent =
            count + " incident(s)";


        if (count === 0) {

            table.innerHTML =
                '<tr><td colspan="7" class="empty-state">' +
                'No incidents found.</td></tr>';
        }
    }


    // ==========================
    // OPEN ACTION MODAL
    // ==========================

    function openActionModal(incidentId, action) {

        if (actionModal === null) {
            return;
        }

        selectedIncidentId = incidentId;

        selectedAction = action;

        actionNotes.value = "";

        clearEvidence();


        if (action === "Resolved") {

            actionTitle.textContent =
                "Resolve Incident";

            actionDescription.textContent =
                "Write the resolution notes and attach " +
                "evidence if available.";

            confirmAction.textContent =
                "Confirm Resolve";
        }


        if (action === "Escalated") {

            actionTitle.textContent =
                "Escalate to Tier 2";

            actionDescription.textContent =
                "Explain why Tier 2 investigation is needed " +
                "and attach supporting evidence.";

            confirmAction.textContent =
                "Confirm Escalation";
        }


        actionModal.hidden = false;

        actionNotes.focus();
    }


    // ==========================
    // CLOSE ACTION MODAL
    // ==========================

    function closeActionModal() {

        if (isSubmitting) {
            return;
        }

        if (actionModal === null) {
            return;
        }

        actionModal.hidden = true;

        selectedIncidentId = "";

        selectedAction = "";

        clearEvidence();
    }


    // ==========================
    // SCREENSHOT FUNCTIONS
    // ==========================

    function clearEvidence() {

        if (evidenceInput === null) {
            return;
        }

        evidenceInput.value = "";

        evidencePreview.hidden = true;

        evidencePreview.removeAttribute("src");

        evidenceMessage.textContent = "";
    }


    function validImage(file) {

        // Allow only PNG and JPG
        if (file.type !== "image/png" &&
            file.type !== "image/jpeg") {

            evidenceMessage.textContent =
                "Only PNG or JPG images are allowed.";

            return false;
        }


        // Check screenshot size
        if (file.size > maximumFileSize) {

            evidenceMessage.textContent =
                "The image must be 250 KB or smaller.";

            return false;
        }


        return true;
    }


    // ==========================
    // MODAL EVENTS
    // ==========================

    // The action modal exists only in My Incidents
    if (page === "my-incidents" &&
        actionModal !== null) {


        // Close button
        document.getElementById("closeActionModal").onclick =
            closeActionModal;


        // Cancel button
        document.getElementById("cancelAction").onclick =
            closeActionModal;


        // Click outside modal
        actionModal.onclick = function (event) {

            if (event.target === actionModal) {

                closeActionModal();
            }
        };


        // Escape key
        document.addEventListener("keydown", function (event) {

            if (event.key === "Escape" &&
                !actionModal.hidden) {

                closeActionModal();
            }
        });


        // ==========================
        // SCREENSHOT PREVIEW
        // ==========================

        evidenceInput.onchange = function () {

            evidencePreview.hidden = true;

            evidencePreview.removeAttribute("src");

            evidenceMessage.textContent = "";


            var file = evidenceInput.files[0];

            if (!file) {
                return;
            }


            if (!validImage(file)) {

                evidenceInput.value = "";

                return;
            }


            var reader = new FileReader();

            reader.onload = function () {

                evidencePreview.src = reader.result;

                evidencePreview.hidden = false;

                evidenceMessage.textContent =
                    "Screenshot ready to attach.";
            };


            reader.onerror = function () {

                evidenceMessage.textContent =
                    "Could not read the screenshot.";

                evidenceInput.value = "";
            };


            reader.readAsDataURL(file);
        };


        // ==========================
        // SUBMIT RESOLVE OR ESCALATE
        // ==========================

        document.getElementById("actionForm").onsubmit =
            function (event) {

                event.preventDefault();


                if (isSubmitting) {
                    return;
                }


                var notes = actionNotes.value.trim();


                if (notes === "") {

                    actionNotes.value = "";

                    actionNotes.focus();

                    return;
                }


                var file = evidenceInput.files[0];


                // No screenshot attached
                if (!file) {

                    finishAction(notes, "", "");

                    return;
                }


                if (!validImage(file)) {
                    return;
                }


                // Read the selected screenshot
                var reader = new FileReader();

                isSubmitting = true;

                confirmAction.disabled = true;


                reader.onload = function () {

                    isSubmitting = false;

                    confirmAction.disabled = false;


                    finishAction(
                        notes,
                        reader.result,
                        file.name
                    );
                };


                reader.onerror = function () {

                    isSubmitting = false;

                    confirmAction.disabled = false;

                    evidenceMessage.textContent =
                        "Could not read the screenshot.";
                };


                reader.readAsDataURL(file);
            };
    }


    // ==========================
    // SAVE RESOLVE OR ESCALATE
    // ==========================

    async function finishAction(notes, imageData, fileName) {
        if (isSubmitting) return;
        var incidentId = selectedIncidentId;
        var action = selectedAction;
        isSubmitting = true; confirmAction.disabled = true;
        try {
            var file = evidenceInput.files[0];
            var attachment = evidenceUpload(imageData, fileName, file);
            await updateIncident(incidentId, action, notes, attachment);
            isSubmitting = false;
            closeActionModal(); displayIncidents();
            showPageMessage(action === "Escalated" ? "Incident and evidence saved. Awaiting manager assignment to SOC L2." : "Incident and evidence saved.");
        } catch (error) {
            evidenceMessage.textContent = error.message || "Could not save the incident. Please check the XAMPP connection.";
        } finally { isSubmitting = false; confirmAction.disabled = false; }
    }


    // ==========================
    // SHOW MESSAGE IN PAGE
    // ==========================

    function showPageMessage(message) {

        var messageBox =
            document.getElementById("incidentNotice");


        if (messageBox === null) {

            messageBox = document.createElement("p");

            messageBox.id = "incidentNotice";

            messageBox.className = "notice";

            table.parentElement.parentElement.appendChild(
                messageBox
            );
        }


        messageBox.textContent = message;
    }


    // ==========================
    // VIEW INCIDENT REPORT
    // ==========================

    function addManualControls(footer, incident, close) {
        function button(text, click) {
            const control = document.createElement("button");
            control.type = "button";
            control.className = "button button-secondary";
            control.textContent = text;
            control.onclick = click;
            footer.append(control);
            return control;
        }
        for (const action of ["Resolved", "Escalated"]) {
            button(action.slice(0, -1), () => {
                close();
                openActionModal(incident.id, action);
            });
        }
    }

    function openReportModal(incident) {

        // Dark background
        var overlay = document.createElement("div");

        overlay.className = "modal-overlay incident-report";
        overlay.dataset.ticketId = incident.id;


        // Modal box
        var box = document.createElement("div");

        box.className = "modal-box";

        box.setAttribute("role", "dialog");

        box.setAttribute("aria-modal", "true");


        // ==========================
        // REPORT HEADER
        // ==========================

        var header = document.createElement("div");

        header.className = "modal-header";


        var title = document.createElement("h3");

        title.textContent =
            "Incident Report - " + incident.id;


        var closeButton = document.createElement("button");

        closeButton.type = "button";

        closeButton.className = "close-button";

        closeButton.textContent = "×";

        closeButton.setAttribute(
            "aria-label",
            "Close report"
        );


        header.appendChild(title);

        header.appendChild(closeButton);

        box.appendChild(header);


        // ==========================
        // INCIDENT INFORMATION
        // ==========================

        const resolved = !isOpenIncident(incident);
        const reportBody = resolved || incident.aiCreated ? document.createElement('div') : box;
        const ai = document.createElement('div');
        addReportText(
            reportBody,
            "Incident Title",
            incident.title
        );

        addReportText(reportBody, "Category", incident.category || "Not recorded");
        const address = SOCStore.address(incident);
        addReportText(reportBody, address.label, address.value);
        var categoryFields = incident.category === "Phishing"
            ? [incident.phishing, { sender: "Sender", to: "Recipient", subject: "Email subject", body: "Email body", url: "Suspicious URL" }]
            : incident.category === "Unauthorized Access"
            ? [incident.unauthorized, { account: "Affected account", location: "Observed location", usualLocation: "Usual location", mfa: "MFA status" }]
            : [incident.network, { destIp: "Destination IP", destLabel: "Destination asset", port: "Destination port", protocol: "Protocol", attackType: "Attack type", volume: "Traffic volume and unit" }];
        var categoryLines = Object.entries(categoryFields[1]).filter(function (entry) {
            var value = categoryFields[0] && categoryFields[0][entry[0]];
            return value !== undefined && value !== null && String(value).trim() !== "";
        }).map(function (entry) { return entry[1] + ": " + categoryFields[0][entry[0]]; });
        if (categoryLines.length) addReportText(reportBody, "Category Details", categoryLines.join("\n"));
        if (incident.evidenceNotes) addReportText(reportBody, "Evidence Notes", incident.evidenceNotes);

        addReportText(
            reportBody,
            "Status",
            incident.status
        );

        addReportText(
            reportBody,
            "Severity",
            incident.severity
        );

        addReportText(
            reportBody,
            "Owner",
            incident.owner
        );

        addReportText(
            reportBody,
            "Date",
            incident.date
        );


        // ==========================
        // SOURCE INFORMATION
        // ==========================

        // Show source Log ID if created from Log Explorer
        if (incident.logId) {

            addReportText(
                reportBody,
                "Source Log",
                incident.logId
            );
        }


        // Show related Alert ID if available
        if (incident.alertId) {

            addReportText(
                reportBody,
                "Related Alert",
                incident.alertId
            );
        }


        // ==========================
        // INCIDENT DESCRIPTION
        // ==========================

        if (incident.description) {

            addReportText(
                reportBody,
                "Description",
                incident.description
            );
        }


        // ==========================
        // INITIAL INVESTIGATION NOTES
        // ==========================

        // Notes saved when creating an Incident
        // from Log Explorer
        if (incident.investigationNotes) {

            addReportText(
                reportBody,
                "Initial Investigation Notes",
                incident.investigationNotes
            );
        }


        // ==========================
        // ESCALATION NOTES
        // ==========================

        if (incident.escalationReason) {

            addReportText(
                reportBody,
                "Escalation Notes",
                incident.escalationReason
            );
        }


        // ==========================
        // RESOLUTION NOTES
        // ==========================

        if (incident.resolutionNote) {

            addReportText(
                reportBody,
                "Resolution Notes",
                incident.resolutionNote
            );
        }


        // If there are no saved notes
        if (page !== "my-incidents" && !incident.investigationNotes &&
            !incident.escalationReason &&
            !incident.resolutionNote) {

            addReportText(
                reportBody,
                "Investigation Notes",
                "No notes saved."
            );
        }


        // ==========================
        // SCREENSHOT EVIDENCE
        // ==========================

        if (incident.aiNotes) addReportText(resolved || incident.aiCreated ? ai : reportBody, "Investigation observations", incident.aiNotes);
        if (incident.notes && incident.notes !== incident.aiNotes) addReportText(reportBody, "L2 Investigation Notes", incident.notes);

        if (incident.escalatedAt) addReportText(reportBody, "Escalated At", SOCStore.displayTime(incident.escalatedAt));
        if (incident.assignmentStatus) addReportText(reportBody, "Assignment", incident.assignmentStatus);
        if (incident.actionsTaken && incident.actionsTaken.length) {
            addReportText(reportBody, "Actions Taken", incident.actionsTaken.map(function (item) {
                return typeof item === "string" ? item : [item.action || item.type, item.status, item.analyst, SOCStore.displayTime(item.time)].filter(Boolean).join(" — ");
            }).join("\n"));
        }
        if (incident.responseActions && incident.responseActions.length) {
            addReportText(reportBody, "Response Requests", incident.responseActions.map(function (item) {
                return [item.type, item.target, item.status, item.proof].filter(Boolean).join(" — ");
            }).join("\n"));
        }
        if (incident.managerNotes && incident.managerNotes.length) {
            addReportText(reportBody, "Manager Notes", incident.managerNotes.map(function (item) {
                return [SOCStore.displayTime(item.at), item.author, item.text].filter(Boolean).join(" — ");
            }).join("\n"));
        }
        if (incident.managerDecisions && incident.managerDecisions.length) {
            addReportText(reportBody, "Manager Decisions", incident.managerDecisions.map(function (item) {
                return [SOCStore.displayTime(item.at), item.author, item.decision, item.rationale].filter(Boolean).join(" — ");
            }).join("\n"));
        }
        if (incident.events && incident.events.length) {
            addReportText(reportBody, "Incident History", incident.events.map(function (item) {
                return Array.isArray(item) ? [SOCStore.displayTime(item[0]), ...item.slice(1)].join(" — ") : [SOCStore.displayTime(item.time), item.actor, item.action].filter(Boolean).join(" — ");
            }).join("\n"));
        }

        const evidenceContainer = document.createElement('div');
        if (resolved || incident.aiCreated) {
            if (!ai.childNodes.length) ai.textContent = 'No AI findings recorded.';
            if (incident.aiCreated || incident.aiNotes) ai.dataset.reportCase = incident.id;
            box.append(window.SOCResolved.sections(reportBody, ai.dataset.reportCase ? ai : null, evidenceContainer, true));
        } else {
            const title = document.createElement('h3');
            title.textContent = 'Attached Evidence';
            box.append(title, evidenceContainer);
        }
        window.SOCEvidence.render(evidenceContainer, incident);

        // ==========================
        // REPORT FOOTER
        // ==========================

        var footer = document.createElement("div");

        footer.className = "action-row";


        var doneButton = document.createElement("button");

        doneButton.type = "button";

        doneButton.className =
            "button button-primary";

        doneButton.textContent =
            "Close Report";


        if (page === "my-incidents" && isManualOpen(incident) && isL1Actionable(incident)) {
            addManualControls(footer, incident, closeReport);
        }
        footer.appendChild(doneButton);

        box.appendChild(footer);


        // ==========================
        // CLOSE REPORT
        // ==========================

        function closeReport() {

            overlay.remove();
            const url = new URL(location.href);
            if (url.searchParams.get("incident") === incident.id) {
                url.searchParams.delete("incident");
                history.replaceState(null, "", url);
            }

            document.removeEventListener(
                "keydown",
                handleEscape
            );
        }


        function handleEscape(event) {

            if (event.key === "Escape") {

                closeReport();
            }
        }


        closeButton.onclick = closeReport;

        doneButton.onclick = closeReport;


        overlay.onclick = function (event) {

            if (event.target === overlay) {

                closeReport();
            }
        };


        document.addEventListener(
            "keydown",
            handleEscape
        );


        // Show the report
        overlay.appendChild(box);

        document.body.appendChild(overlay);
        if (ai.dataset.reportCase) document.dispatchEvent(new Event('socipher-report-open'));

        closeButton.focus();
    }


    // ==========================
    // ADD SECTION TO REPORT
    // ==========================

    function addReportText(container, label, value) {

        var section = document.createElement("div");

        section.className = "description-box";


        var heading = document.createElement("h3");

        heading.textContent = label;


        var paragraph = document.createElement("p");

        paragraph.textContent =
            value || "Not available";


        // Keep line breaks in long notes
        paragraph.style.whiteSpace = "pre-wrap";

        paragraph.style.overflowWrap = "anywhere";


        section.appendChild(heading);

        section.appendChild(paragraph);

        container.appendChild(section);
    }


    // ==========================
    // START PAGE
    // ==========================

    displayIncidents();
    SOCStore.subscribe(function (event) {
        if (event.type !== "refresh" || isSubmitting || selectedIncidentId) return;
        loadData();
        displayIncidents();
        document.querySelectorAll(".incident-report").forEach(function (overlay) {
            if(!getIncident(overlay.dataset.ticketId))overlay.remove();
        });
    });
    var requestedId = new URLSearchParams(window.location.search).get("incident");
    var requestedIncident = requestedId && getIncident(requestedId);
    if (requestedIncident) openReportModal(requestedIncident);
    else if (requestedId) showPageMessage("Incident unavailable or no longer accessible.");

});
