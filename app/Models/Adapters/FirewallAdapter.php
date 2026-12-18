<?php
declare(strict_types=1);

final class FirewallAdapter extends LabAdapter
{
    public function __construct() {
        parent::__construct('SIM_FIREWALL_URL', 'http://sim-firewall:4100', 'Simulation firewall is not configured.');
    }

    public function blockSourceIp(string $source, string $incidentId, int $actorId): array {
        return $this->applyRule('Block source IP', $source, $incidentId, $actorId, null);
    }

    public function applyRateLimit(string $source, string $incidentId, int $actorId, int $rate): array {
        return $this->applyRule('Rate Limit', $source, $incidentId, $actorId, $rate);
    }

    private function applyRule(string $action, string $source, string $incidentId, int $actorId, ?int $rate): array {
        $limit = $rate !== null;
        $payload = ['action'=>$action, 'target'=>$source, 'incidentId'=>$incidentId, 'actorId'=>(string)$actorId];
        if ($limit) $payload['rate'] = $rate;
        $result = $this->call('actions', $payload, 15);
        $verified=($result['success']??false)===true&&($result['verified']??false)===true&&
            ($result['action']??'')===$action&&($result['environment']??'')==='simulation'&&
            is_string($result['target']??null)&&inet_pton($result['target'])===inet_pton($source)&&
            ($result['persisted']??false)===true&&(!$limit||($result['rate']??null)===$rate);
        return ['verified'=>$verified, 'verification'=>$verified ? ($result['verification'] ?? null) : null];
    }
}
