onSocReady(function () {

    // ==========================================
    // GET SELECTED ALERT
    // ==========================================

    var params = new URLSearchParams(
        window.location.search
    );

    var alertId = params.get("id");

    if (!alertId) {
        var allAlerts = getAlerts();

        if (allAlerts.length > 0) {
            alertId = allAlerts[0].id;
        }
    }

    var selectedAlert = getAlert(alertId);

    if (!selectedAlert) {
        document.getElementById(
            "alertTitle"
        ).textContent = "Alert Not Found";

        document.getElementById(
            "alertContent"
        ).hidden = true;

        return;
    }


    function setText(id, value) {
        var element = document.getElementById(id);

        if (element) {
            element.textContent = value || "";
        }
    }


    function displayDetails() {

        // Refresh from shared storage
        selectedAlert = getAlert(alertId) || selectedAlert;

        setText("alertTitle", selectedAlert.title);
        setText("detailId", selectedAlert.id);
        setText("detailSeverity", selectedAlert.severity);
        setText("detailStatus", selectedAlert.status);
        const address = SOCStore.address(selectedAlert);
        document.getElementById("detailSource").previousElementSibling.textContent = address.label;
        setText("detailSource", address.value);
    
        setText("detailTime", SOCStore.displayTime(selectedAlert.time));
        setText(
            "detailDescription",
            selectedAlert.description
        );

        var evidenceList = document.getElementById("savedEvidence");
        if (!evidenceList) {
            evidenceList = document.createElement("div");
            evidenceList.id = "savedEvidence";
            document.getElementById("detailDescription").parentElement.appendChild(evidenceList);
        }
        var savedEvidence = selectedAlert.evidence || [];
        evidenceList.textContent = "";
        if (savedEvidence.length) {
            var heading = document.createElement("p");
            heading.textContent = "Attached evidence";
            evidenceList.appendChild(heading);
            savedEvidence.forEach(function (item) {
                var line = document.createElement("p");
                line.textContent = item.name || item.fileName || "Evidence file";
                evidenceList.appendChild(line);
            });
        }
    }

    displayDetails();
});
