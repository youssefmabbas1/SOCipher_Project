<?php
declare(strict_types=1);

interface IncidentActionStrategy
{
    public function supportsAction(string $action): bool;

    public function executeAction(string $action, array $case, array $log,
                                  array $actor, array $details, string $time): ResponseAction;
}
