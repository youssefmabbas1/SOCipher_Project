<?php
declare(strict_types=1);

abstract class EndpointActionStrategy implements IncidentActionStrategy
{
    public function __construct(protected readonly EndpointAdapter $endpoint) {}

    abstract protected function prepare(array &$case, array $log, array $details, string $id): array;
    abstract protected function target(string $action, array &$case, array $log, array $details, array $prep): string;
    abstract protected function perform(string $action, string $id, string $target): array;

    public function executeAction(string $action, array $case, array $log,
                                  array $actor, array $details, string $time): ResponseAction {
        $mail = $case['category'] === 'Phishing';
        $ref = $mail ? (($case['logId'] ?? '') ?: $case['id']) : $case['id'];
        $id = ($mail ? 'message:' : 'identity:').hash('sha256', $ref);
        $identity = ['labVersion'=>2, 'endpoint'=>$this->endpoint->endpoint, 'resourceId'=>$id];
        if ($action === 'Prepare') {
            $reply = $this->prepare($case, $log, $details, $id);
            $changes = ['simulationPreparation'=>$identity + $reply + [
                'prepared'=>$reply['verified'], 'preparedAt'=>$time, 'preparedByUserId'=>$actor['id']
            ]];
        } else {
            $reason = $details['reason'] ?? '';
            ValidateRequest::check(is_string($reason) && mb_strlen($reason) <= 2000 && ($mail || trim($reason) !== ''),
                'Enter a reason up to 2000 characters.');
            $prep = $case['simulationPreparation'] ?? [];
            ValidateRequest::check(($prep['verified'] ?? false) === true && ($prep['labVersion'] ?? 0) === 2
                && ($prep['endpoint'] ?? '') === $this->endpoint->endpoint && ($prep['resourceId'] ?? '') === $id,
                'Prepare this incident in the Docker lab before executing a response.', 409);
            $target = $this->target($action, $case, $log, $details, $prep);
            $prior = $case['simulationExecutions'][$action] ?? [];
            if (($prior['labVersion'] ?? 0) === 2 && ($prior['verified'] ?? false) === true
                && ($prior['target'] ?? '') === $target) return new ResponseAction('', []);
            $reply = $this->perform($action, $id, $target);
            $executions = $case['simulationExecutions'] ?? [];
            $executions[$action] = $identity + $reply + [
                'action'=>$action, 'target'=>$target, 'environment'=>'simulation', 'executedAt'=>$time,
                'executedByUserId'=>$actor['id'], 'reason'=>trim($reason)
            ];
            $changes = ['simulationExecutions'=>$executions];
        }
        if (isset($case['authPlaybook'])) $changes['authPlaybook'] = $case['authPlaybook'];
        return new ResponseAction($reply['message'], $changes, $action !== 'Prepare');
    }
}
