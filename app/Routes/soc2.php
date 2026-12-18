<?php
declare(strict_types=1);

return [
    'role'=>L2,
    'pages'=>[
        '/Views/SOC2/dashboard.php'=>'SOC2/dashboard.php',
        '/Views/SOC2/assigned-incidents.php'=>'SOC2/assigned-incidents.php',
        '/Views/SOC2/escalated-incidents.php'=>'SOC2/escalated-incidents.php',
        '/Views/SOC2/resolved-incidents.php'=>'SOC2/resolved-incidents.php',
        '/Views/SOC2/incident-details.php'=>'SOC2/incident-details.php',
        '/Views/SOC2/investigation.php'=>'SOC2/investigation.php',
        '/Views/SOC2/log-explorer.php'=>'Partials/log-explorer.php',
        '/Views/SOC2/assets.php'=>'Partials/assets.php',
        '/Views/SOC2/reports.php'=>'SOC2/reports.php',
        '/Views/SOC2/notifications.php'=>'SOC2/notifications.php',
        '/Views/SOC2/profile.php'=>'SOC2/profile.php',
    ],
    'reads'=>[
        '/api/alerts'=>'alerts',
        '/api/logs'=>'logs',
        '/api/assets'=>'assets',
    ],
    'commands'=>[
        'startInvestigation'=>'workflow',
        'resolveIncident'=>'workflow',
        'escalateToManager'=>'workflow',
        'executeNetworkBlock'=>'response',
        'executeNetworkRateLimit'=>'response',
        'prepareEndpointSimulation'=>'response',
        'executeEndpointAction'=>'response',
    ],
    'endpoints'=>[
        'POST /api/incidents/{id}/escalate'=>'escalateToManager',
    ],
];
