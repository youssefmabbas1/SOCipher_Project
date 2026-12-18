<?php
declare(strict_types=1);

final class NetworkActionStrategy implements IncidentActionStrategy
{
    public function __construct(private readonly FirewallAdapter $firewall) {}

    public function supportsAction(string $action): bool {
        return in_array($action, ['Block source IP','Rate Limit'], true);
    }

    public function executeAction(string $action, array $case, array $log,
                                  array $actor, array $details, string $time): ResponseAction {
        $rate = $details['rate'] ?? null;
        $limit=$action==='Rate Limit';
        ValidateRequest::check(!$limit || (is_int($rate)&&$rate>=1&&$rate<=1000),'Set a whole-number rate of 1–1000 packets/second.');
        $source=$case['network']['sourceIp']??'';
        if (!empty($case['logId'])) {
            $source=$log['network']['sourceIp']??$log['sourceIp']??$source;
        }
        $source=$source?:($case['ip']??'');
        ValidateRequest::check(filter_var($source,FILTER_VALIDATE_IP)!==false,'A valid incident source IP is required.');
        // Match the canonical form returned by the firewall, including compressed IPv6.
        $source=inet_ntop(inet_pton($source));
        $result = $limit
            ? $this->firewall->applyRateLimit($source, $case['id'], (int)$actor['id'], $rate)
            : $this->firewall->blockSourceIp($source, $case['id'], (int)$actor['id']);
        $verified = $result['verified'];
        $key=$limit?'rateLimitExecution':'blockExecution';
        $case['networkPlaybook'][$key]=[
            'target'=>$source,'success'=>$verified,'verified'=>$verified,'persisted'=>$verified,'environment'=>'simulation',
            'rate'=>$limit?$rate:null,'executedAt'=>$time,'executedByUserId'=>$actor['id'],
            'verification'=>$verified?($result['verification']??null):null
        ];
        if ($verified&&!$limit) {
            $case['networkPlaybook']['ipBlocked']=true;
            $case['networkPlaybook']['blockedSource']=$source;
        }
        $message=$action.($verified?' — persisted and rule verified: ':' — execution not verified: ').$source;
        if ($limit) $message.=' ('.$rate.' packets/sec)';
        return new ResponseAction($message, ['networkPlaybook'=>$case['networkPlaybook']]);
    }
}
