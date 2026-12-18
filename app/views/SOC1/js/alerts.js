onSocReady(function () {

    // ==========================================
    // SECURITY ALERTS
    // ==========================================

    var search =
        document.getElementById("alertSearch");

    var severityFilter =
        document.getElementById("severityFilter");

    var statusFilter =
        document.getElementById("statusFilter");

    var table =
        document.getElementById("alertsTable");

    var alertCount =
        document.getElementById("alertCount");


    // ==========================================
    // Include every actual database status, even after a handoff.
    statusFilter.length = 1;
    for (const value of [...new Set(getAlerts().map(item=>item.status))].sort()) {
        statusFilter.add(new Option(value,value));
    }
    // DISPLAY ALERTS
    // ==========================================

    function displayAlerts() {

        var alerts = getAlerts();

        table.innerHTML = "";

        var searchValue =
            search.value.toLowerCase().trim();

        var selectedSeverity =
            severityFilter.value;

        var selectedStatus =
            statusFilter.value;

        var count = 0;


        for (var i = 0; i < alerts.length; i++) {

            var item = alerts[i];

            var text = (
                String(item.id || "") + " " +
                String(item.title || "") + " " +
                SOCStore.address(item).value
            ).toLowerCase();


            // Search filter
            var matchSearch =
                text.includes(searchValue);


            // Severity filter
            var matchSeverity =
                selectedSeverity === "" ||
                item.severity === selectedSeverity;


            // Status filter
            var matchStatus =
                selectedStatus === "" ||
                item.status === selectedStatus;


            if (
                !matchSearch ||
                !matchSeverity ||
                !matchStatus
            ) {
                continue;
            }


            count++;

            var row =
                document.createElement("tr");


            // Detail link for this specific alert
            var detailsUrl =
                "alert-details.php?id=" +
                encodeURIComponent(item.id);


            row.innerHTML = `
                <td>
                    ${safeText(item.id)}
                </td>

                <td>
                    ${safeText(item.title)}
                </td>

                <td>
                    ${makeBadge(item.severity)}
                </td>

                <td>
                    ${safeText(SOCStore.address(item).value)}
                </td>

                <td>
                    ${makeBadge(item.status)}
                </td>

                <td>
                    ${safeText(SOCStore.displayTime(item.time))}
                </td>

                <td class="action-cell">

                    <a
                        class="alert-view-button"
                        href="${detailsUrl}">

                        View Details
                    </a>

                </td>
            `;


            labelCells(row, table);
            table.appendChild(row);
        }


        // ======================================
        // UPDATE COUNT
        // ======================================

        alertCount.textContent =
            "Showing " + count + " alerts";


        // ======================================
        // EMPTY STATE
        // ======================================

        if (count === 0) {

            table.innerHTML = `
                <tr>
                    <td
                        colspan="7"
                        class="empty-state">

                        No alerts found.

                    </td>
                </tr>
            `;
        }
    }


    // ==========================================
    // FILTER EVENTS
    // ==========================================

    search.addEventListener(
        "input",
        displayAlerts
    );

    severityFilter.addEventListener(
        "change",
        displayAlerts
    );

    statusFilter.addEventListener(
        "change",
        displayAlerts
    );


    // ==========================================
    // INITIAL DISPLAY
    // ==========================================

    displayAlerts();

    SOCStore.subscribe(function (event) {
        if (event.type !== "refresh") return;
        loadData();
        displayAlerts();
    });
});
