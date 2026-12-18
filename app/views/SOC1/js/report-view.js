/*
 * ==========================================
 * SOCipher - SOC TIER 1
 * WIDE INCIDENT REPORT VIEW
 * ==========================================
 *
 * Used by:
 * 1. Escalated Incidents
 * 2. Resolved Incidents
 *
 * Keeps original incidents.js functionality.
 * Changes report presentation only.
 */

(function () {
    "use strict";

    // ==========================================
    // REPORT CSS
    // ==========================================

    var style = document.createElement("style");

    style.textContent = `

        /* ================================
           REPORT BACKGROUND
           ================================ */

        body .modal-overlay.vr-overlay {
            position: fixed !important;
            inset: 0 !important;

            z-index: 9999 !important;

            display: flex !important;
            justify-content: center !important;
            align-items: flex-start !important;

            padding: 24px !important;

            overflow-y: auto !important;
            overflow-x: hidden !important;

            background: rgba(2, 8, 20, 0.85) !important;

            backdrop-filter: blur(8px);

            box-sizing: border-box;
        }


        /* ================================
           WIDE REPORT WINDOW
           OVERRIDES OLD MODAL GRID
           ================================ */

        body .modal-overlay.vr-overlay > .modal-box.vr-modal {
            display: block !important;

            position: relative !important;

            width: min(1240px, 96vw) !important;
            max-width: 1240px !important;
            min-width: 0 !important;

            height: auto !important;
            min-height: 0 !important;
            max-height: none !important;

            overflow: visible !important;

            flex: 0 1 1240px !important;

            margin: 0 auto !important;
            padding: 25px !important;

            box-sizing: border-box !important;

            background: #0B172C !important;

            border: 1px solid #294267 !important;
            border-radius: 14px !important;

            box-shadow:
                0 25px 70px rgba(0, 0, 0, 0.55) !important;

            color: #F8FAFC !important;

            align-content: normal !important;
            grid-template-columns: none !important;
            gap: 0 !important;
        }


        /* Every direct section occupies full width */

        body .vr-modal > .vr-report-header,
        body .vr-modal > .vr-top-grid,
        body .vr-modal > .vr-summary,
        body .vr-modal > .vr-footer {
            display: block;
            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;
            box-sizing: border-box !important;
            margin-left: 0 !important;
            margin-right: 0 !important;
        }


        /* ================================
           REPORT HEADER
           ================================ */

        body .vr-modal > .vr-report-header {
            display: flex !important;
            align-items: flex-start !important;
            justify-content: space-between !important;

            gap: 18px !important;

            padding-bottom: 18px !important;
            margin-bottom: 18px !important;

            border-bottom: 1px solid #273E60;
        }

        .vr-report-header h2 {
            margin: 0 0 6px;

            color: #FFFFFF;

            font-size: 27px;
            font-weight: 800;
        }

        .vr-report-header p {
            margin: 0;

            color: #93A9C8;

            font-size: 13px;
        }

        .vr-report-header .close-button {
            flex-shrink: 0;

            border: none;
            background: transparent;

            color: #CBD5E1;

            font-size: 27px;
            cursor: pointer;
        }

        .vr-report-header .close-button:hover {
            color: #FFFFFF;
        }


        /* ================================
           TWO CARDS SIDE BY SIDE
           ================================ */

        body .vr-modal > .vr-top-grid {
            display: grid !important;

            grid-template-columns:
                minmax(0, 1.1fr)
                minmax(0, 1fr) !important;

            gap: 18px !important;

            align-items: stretch !important;

            margin-bottom: 18px !important;
        }


        /* ================================
           INCIDENT CARDS
           ================================ */

        .vr-modal .vr-card {
            display: block !important;

            width: 100% !important;
            max-width: 100% !important;
            min-width: 0 !important;

            margin: 0 !important;
            padding: 22px !important;

            background: #101F39 !important;

            border: 1px solid #2A4163 !important;
            border-radius: 12px !important;

            box-sizing: border-box !important;

            overflow-wrap: anywhere;
        }

        .vr-modal .vr-card > h3 {
            margin: 0 0 18px !important;

            color: #FFFFFF !important;

            font-size: 19px;
            font-weight: 750;
        }


        /* ================================
           INCIDENT INFORMATION
           ================================ */

        .vr-modal .vr-info {
            display: grid !important;

            grid-template-columns:
                155px minmax(0, 1fr) !important;

            column-gap: 16px !important;
            row-gap: 13px !important;

            align-items: start;
        }

        .vr-modal .vr-label {
            color: #88A4C8;

            font-size: 13px;
            font-weight: 500;

            line-height: 1.6;
        }

        .vr-modal .vr-value {
            color: #F1F5F9;

            font-size: 13px;
            font-weight: 600;

            line-height: 1.7;

            white-space: pre-wrap;
            overflow-wrap: anywhere;
        }


        /* ================================
           TIMELINE / HISTORY
           ================================ */

        .vr-modal .vr-timeline {
            display: flex !important;
            flex-direction: column !important;

            gap: 16px !important;
        }

        .vr-modal .vr-event {
            display: grid !important;

            grid-template-columns:
                14px minmax(0, 1fr) !important;

            gap: 13px !important;

            align-items: start !important;
        }

        .vr-modal .vr-dot {
            display: block;

            width: 10px;
            height: 10px;

            margin-top: 6px;

            border-radius: 50%;

            background: #4F8DFF;

            box-shadow: 0 0 0 3px #182F52;
        }

        .vr-modal .vr-event:last-child .vr-dot {
            background: #F5A83C;

            box-shadow: 0 0 0 3px #44301D;
        }

        .vr-modal .vr-event-text {
            margin: 0;

            color: #DDEAFF;

            font-size: 13px;
            line-height: 1.8;

            white-space: pre-wrap;
            overflow-wrap: anywhere;
        }


        /* ================================
           FULL WIDTH SUMMARY
           ================================ */

        body .vr-modal > .vr-summary {
            display: block !important;

            width: 100% !important;
            max-width: 100% !important;

            margin-top: 0 !important;
        }

        .vr-modal .vr-summary-main,
        .vr-modal .vr-note-text {
            margin: 0;

            padding: 14px 16px;

            border-radius: 8px;

            border-left: 3px solid #22D3EE;

            background: #142846;

            color: #DCEBFF;

            font-size: 13px;
            line-height: 1.75;

            white-space: pre-wrap;
            overflow-wrap: anywhere;
        }


        /* ================================
           SOURCE INFORMATION
           ================================ */

        .vr-modal .vr-summary-info {
            display: grid !important;

            grid-template-columns:
                repeat(2, minmax(0, 1fr)) !important;

            gap: 18px !important;

            margin: 18px 0;
        }

        .vr-modal .vr-detail {
            display: flex !important;
            flex-direction: column !important;

            gap: 6px;

            min-width: 0;
        }


        /* ================================
           INVESTIGATION NOTES
           ================================ */

        .vr-modal .vr-note {
            margin-top: 18px;
        }

        .vr-modal .vr-note h4 {
            margin: 0 0 9px;

            color: #F8FAFC;

            font-size: 14px;
            font-weight: 700;
        }


        /* ================================
           SCREENSHOT EVIDENCE
           ================================ */

        .vr-modal .vr-evidence {
            margin-top: 20px;
        }

        .vr-modal .vr-evidence h4 {
            margin: 0 0 10px;

            color: #F8FAFC;

            font-size: 14px;
        }

        .vr-modal .vr-evidence img {
            display: block;

            width: auto !important;

            max-width: 100% !important;
            max-height: 320px !important;

            object-fit: contain;

            margin-top: 12px;

            border: 1px solid #304466;
            border-radius: 8px;
        }


        /* ================================
           FOOTER
           ================================ */

        body .vr-modal > .vr-footer {
            display: flex !important;
            justify-content: flex-end !important;
            align-items: center !important;

            gap: 10px !important;

            margin-top: 20px !important;
            padding-top: 16px !important;

            border-top: 1px solid #2A4163;
        }

        .vr-modal .vr-footer .button {
            margin: 0;
        }


        /* ================================
           TABLET RESPONSIVE
           ================================ */

        @media (max-width: 800px) {

            body .vr-modal > .vr-top-grid {
                grid-template-columns: 1fr !important;
            }

            .vr-modal .vr-summary-info {
                grid-template-columns: 1fr !important;
            }

            .vr-report-header h2 {
                font-size: 23px;
            }

        }


        /* ================================
           MOBILE RESPONSIVE
           ================================ */

        @media (max-width: 520px) {

            body .modal-overlay.vr-overlay {
                padding: 10px !important;
            }

            body .modal-overlay.vr-overlay > .modal-box.vr-modal {
                width: 100% !important;
                padding: 16px !important;
            }

            .vr-modal .vr-card {
                padding: 16px !important;
            }

            .vr-modal .vr-info {
                grid-template-columns: 1fr !important;
                row-gap: 5px !important;
            }

            .vr-modal .vr-info .vr-value {
                margin-bottom: 10px;
            }

            .vr-report-header h2 {
                font-size: 21px;
            }

        }
    `;

    document.head.appendChild(style);


    // ==========================================
    // HELPER FUNCTIONS
    // ==========================================

    function element(tag, className, value) {

        var node = document.createElement(tag);

        if (className) {
            node.className = className;
        }

        if (
            value !== undefined &&
            value !== null
        ) {
            node.textContent = String(value);
        }

        return node;
    }


    function addInfo(container, label, value) {

        container.appendChild(
            element("span", "vr-label", label)
        );

        container.appendChild(
            element(
                "span",
                "vr-value",
                value === undefined ||
                value === null ||
                value === ""
                    ? "Not available"
                    : value
            )
        );
    }


    function addNote(container, label, value) {

        if (
            value === undefined ||
            value === null ||
            value === ""
        ) {
            return;
        }

        var section = element("div", "vr-note");

        section.appendChild(
            element("h4", "", label)
        );

        section.appendChild(
            element("p", "vr-note-text", value)
        );

        container.appendChild(section);
    }


    function addEvent(container, value) {

        var row = element("div", "vr-event");

        row.appendChild(
            element("span", "vr-dot")
        );

        row.appendChild(
            element("p", "vr-event-text", value)
        );

        container.appendChild(row);
    }


    // ==========================================
    // CONVERT OLD REPORT TO WIDE REPORT
    // ==========================================

    function convertReport(overlay) {

        if (
            !overlay ||
            overlay.classList.contains("vr-overlay")
        ) {
            return;
        }

        var box = overlay.querySelector(
            ":scope > .modal-box"
        );

        if (!box) {
            return;
        }

        var originalHeader = box.querySelector(
            ":scope > .modal-header"
        );

        if (!originalHeader) {
            return;
        }

        var originalTitle =
            originalHeader.querySelector("h3");

        if (
            !originalTitle ||
            !originalTitle.textContent.includes(
                "Incident Report"
            )
        ) {
            return;
        }


        // Read existing report fields.
        // Do not invent new incident information.
        var data = {};

        Array.from(box.querySelectorAll('.description-box')).forEach(
            function (child) {

                if (
                    !child.classList.contains(
                        "description-box"
                    )
                ) {
                    return;
                }

                var heading = child.querySelector("h3");
                var content = child.querySelector("p");

                if (heading && content) {

                    data[heading.textContent.trim()] =
                        content.textContent.trim();
                }
            }
        );


        // Existing buttons keep original
        // JavaScript close handlers.
        var closeButton =
            originalHeader.querySelector("button");

        var oldFooter = box.querySelector(
            ":scope > .action-row"
        );

        // Preserve the original screenshot.
        var attachments = box.querySelector(".soc-evidence-list");
        var screenshot = box.querySelector(
            ":scope > img"
        );

        var evidenceFile = screenshot
            ? screenshot.previousElementSibling
            : null;


        // ==================================
        // HEADER
        // ==================================

        var header = element(
            "header",
            "vr-report-header"
        );

        var headerCopy = element("div");

        headerCopy.appendChild(
            element("h2", "", "Incident Details")
        );

        var reportId = originalTitle.textContent
            .replace("Incident Report -", "")
            .trim();

        headerCopy.appendChild(
            element(
                "p",
                "",
                "Incident Report / " + reportId
            )
        );

        header.appendChild(headerCopy);

        if (closeButton) {
            header.appendChild(closeButton);
        }


        // ==================================
        // INCIDENT INFORMATION
        // ==================================

        var topGrid = element(
            "div",
            "vr-top-grid"
        );

        var information = element(
            "section",
            "vr-card"
        );

        information.appendChild(
            element("h3", "", "Incident Information")
        );

        var infoGrid = element(
            "div",
            "vr-info"
        );

        addInfo(infoGrid, "Incident ID", reportId);

        addInfo(
            infoGrid,
            "Title",
            data["Incident Title"]
        );

        if (data["Category"]) {

            addInfo(
                infoGrid,
                "Category",
                data["Category"]
            );
        }

        addInfo(
            infoGrid,
            "Current Severity",
            data["Severity"]
        );

        addInfo(
            infoGrid,
            "Status",
            data["Status"]
        );

        addInfo(
            infoGrid,
            "Owner",
            data["Owner"]
        );

        addInfo(
            infoGrid,
            "Created Date",
            data["Date"]
        );

        if (data["Escalated At"]) {

            addInfo(
                infoGrid,
                "Escalated At",
                data["Escalated At"]
            );
        }

        if (data["Assignment"]) {

            addInfo(
                infoGrid,
                "Assignment",
                data["Assignment"]
            );
        }

        information.appendChild(infoGrid);
        topGrid.appendChild(information);


        // ==================================
        // TIMELINE / HISTORY
        // ==================================

        var timeline = element(
            "section",
            "vr-card"
        );

        timeline.appendChild(
            element("h3", "", "Timeline / History")
        );

        var timelineList = element(
            "div",
            "vr-timeline"
        );

        var history = (
            data["Incident History"] || ""
        ).split("\n").filter(Boolean);

        if (history.length > 0) {

            history.forEach(function (entry) {
                addEvent(timelineList, entry);
            });

        } else {

            if (data["Date"]) {

                addEvent(
                    timelineList,
                    data["Date"] +
                    " — Incident created"
                );
            }

            if (data["Escalated At"]) {

                addEvent(
                    timelineList,
                    data["Escalated At"] +
                    " — Escalated to Tier 2"
                );
            }

            if (
                !data["Date"] &&
                !data["Escalated At"]
            ) {

                addEvent(
                    timelineList,
                    "No history available."
                );
            }
        }

        timeline.appendChild(timelineList);
        topGrid.appendChild(timeline);


        // ==================================
        // FULL-WIDTH SUMMARY
        // ==================================

        var summary = element(
            "section",
            "vr-card vr-summary"
        );

        summary.appendChild(
            element("h3", "", document.body.dataset.page === "my-incidents" ? "Investigation Notes" : "Summary")
        );

        summary.appendChild(
            element(
                "p",
                "vr-summary-main",
                data["Description"] ||
                "No incident description available."
            )
        );


        // Source information, if saved
        var summaryInfo = element(
            "div",
            "vr-summary-info"
        );

        [
            ["Source IP", "Source IP"],
            ["Asset IP", "Asset IP"],
            ["Agent IP", "Agent IP"],
            ["Source Log", "Source Log"],
            ["Related Alert", "Related Alert"]
        ].forEach(function (field) {

            var value = data[field[0]];

            if (!value) {
                return;
            }

            var detail = element(
                "div",
                "vr-detail"
            );

            detail.appendChild(
                element(
                    "span",
                    "vr-label",
                    field[1]
                )
            );

            detail.appendChild(
                element(
                    "span",
                    "vr-value",
                    value
                )
            );

            summaryInfo.appendChild(detail);
        });

        if (summaryInfo.children.length > 0) {
            summary.appendChild(summaryInfo);
        }


        // ==================================
        // INVESTIGATION NOTES
        // ==================================

        addNote(
            summary,
            "Tier 1 Notes",
            data["Initial Investigation Notes"]
        );

        addNote(
            summary,
            "Escalation Notes",
            data["Escalation Notes"]
        );

        addNote(
            summary,
            "Investigation Notes",
            data["Investigation Notes"]
        );

        addNote(
            summary,
            "L2 Investigation Notes",
            data["L2 Investigation Notes"]
        );

        addNote(
            summary,
            "Resolution",
            data["Resolution Notes"]
        );


        addNote(summary, "Category Details", data["Category Details"]);
        addNote(summary, "Evidence Notes", data["Evidence Notes"]);

        // Keep additional existing report data
        [
            "Actions Taken",
            "Response Requests",
            "Manager Notes",
            "Manager Decisions"
        ].forEach(function (label) {

            addNote(
                summary,
                label,
                data[label]
            );
        });


        // ==================================
        // SCREENSHOT EVIDENCE
        // ==================================

        var evidence = element(
            "div",
            "vr-evidence"
        );

        evidence.appendChild(
            element(
                "h4",
                "",
                "Attached Evidence"
            )
        );

        if (attachments) {
            evidence.appendChild(attachments);
        } else if (screenshot) {

            if (
                evidenceFile &&
                evidenceFile.tagName === "P"
            ) {

                evidence.appendChild(
                    element(
                        "p",
                        "vr-label",
                        evidenceFile.textContent
                    )
                );
            }

            evidence.appendChild(screenshot);

        } else {

            evidence.appendChild(
                element(
                    "p",
                    "vr-label",
                    "No evidence files are attached to this incident."
                )
            );
        }

        const ai = box.querySelector('[data-report-case]');
        if (ai) {
            summary.querySelector('h3').remove();
            summary.className = 'vr-summary';
            evidence.querySelector('h4').remove();
            summary = window.SOCResolved.sections(summary, ai, evidence, true);
        } else {
            summary.appendChild(evidence);
        }


        // ==================================
        // REPORT FOOTER
        // ==================================

        var footer = element(
            "footer",
            "vr-footer"
        );

        if (oldFooter) footer.append(...oldFooter.childNodes);


        // ==================================
        // BUILD FINAL WIDE LAYOUT
        // ==================================

        box.replaceChildren(
            header,
            topGrid,
            summary,
            footer
        );

        box.classList.add("vr-modal");
        overlay.classList.add("vr-overlay");
    }


    // ==========================================
    // WATCH FOR NEW REPORT MODALS
    // ==========================================

    function checkAddedNode(node) {

        if (!(node instanceof Element)) {
            return;
        }

        if (node.classList.contains("modal-overlay")) {
            convertReport(node);
        }

        node.querySelectorAll(
            ".modal-overlay"
        ).forEach(convertReport);
    }


    var observer = new MutationObserver(
        function (mutations) {

            mutations.forEach(function (mutation) {

                mutation.addedNodes.forEach(
                    checkAddedNode
                );
            });
        }
    );


    observer.observe(
        document.body,
        {
            childList: true,
            subtree: false
        }
    );


    // Convert existing report if needed
    document.querySelectorAll(
        ".modal-overlay"
    ).forEach(convertReport);

})();
