<?php
declare(strict_types=1);

final class ResponseController extends BaseController
{
    public function executeAction(array $actor, string $command, array $args): array {
        $model = new IncidentModel($this->db);
        $id = $args[0] ?? '';
        ValidateRequest::check(is_string($id), 'Provide an incident ID.');
        $case = $model->incidents()[$id] ?? null;
        AuthorizeIncident::read($actor, $case);
        ValidateRequest::check(AuthorizeIncident::canExecuteResponse($actor, $case),
            'Only the assigned SOC 2 analyst can operate this active lab incident.', 403);

        [$action, $details] = match ($command) {
            'executeNetworkBlock' => ['Block source IP', []],
            'executeNetworkRateLimit' => ['Rate Limit', ['rate'=>$args[1] ?? null]],
            'prepareEndpointSimulation' => ['Prepare', $args[1] ?? []],
            'executeEndpointAction' => [$args[1] ?? '', $args[2] ?? []],
            default => throw new DomainException('Unknown response command.', 400)
        };
        $network = $case['category'] === 'Network Attack';
        ValidateRequest::check($network === str_starts_with($command, 'executeNetwork')
            && is_string($action)
            && ($action !== 'Prepare' || $command === 'prepareEndpointSimulation'),
            'This action is not available for the incident category.');
        $details = $details ?? [];
        ValidateRequest::check(is_array($details), 'Invalid simulation details.');
        $strategy = $this->strategyFor($case['category']);
        ValidateRequest::check($strategy->supportsAction($action), 'This action is not available for the incident category.');
        $log = empty($case['logId']) ? [] : (new LogController($this->db))->visibleLog($case['logId']);
        $result = $strategy->executeAction($action, $case, $log, $actor, $details, self::stamp());
        // Preserve history, response shape and transaction behavior of the original route.
        return (new IncidentController($this->db))->persist(
            $result->recordResult($case), $case, $actor, $command, $result->message);
    }

    private function strategyFor(string $category): IncidentActionStrategy {
        return match ($category) {
            'Network Attack' => new NetworkActionStrategy(new FirewallAdapter()),
            'Phishing' => new PhishingActionStrategy(new EndpointAdapter('endpoint-01')),
            'Unauthorized Access' => new AccessActionStrategy(new EndpointAdapter('endpoint-02')),
            default => throw new DomainException('Unsupported incident category.', 400)
        };
    }
}
