<?php
declare(strict_types=1);

return [
    'reads'=>[
        '/api/event-log'=>'eventLog',
        '/api/bootstrap'=>'snapshot',
        '/api/incidents'=>'cases',
        '/api/notifications'=>'notifications',
        '/api/settings'=>'settings',
    ],
    'commands'=>[
        'changePassword'=>'password',
        'markNotificationRead'=>'readNotice',
        'saveIncident'=>'workflow',
        'patchIncident'=>'workflow',
    ],
    'endpoints'=>[
        'GET /api/incidents/{id}/history'=>'history',
        'PUT /api/cases/{id}'=>'patchIncident',
    ],
];
