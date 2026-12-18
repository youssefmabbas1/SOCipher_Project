<?php
declare(strict_types=1);

final class SecurityLog
{
    public function __construct(private readonly array $event) {}

    public function toArray(): array {
        return $this->event;
    }

    public function alert(): SecurityAlert {
        return new SecurityAlert($this, $this->event['detectedAt'] ?? null);
    }

    public function incidentDetails(): array {
        $log = $this->event;
        return [
            'title'=>$log['title'], 'category'=>$log['category'], 'severity'=>$log['severity'],
            'summary'=>$log['description'], 'ip'=>$log['sourceIp'], 'asset'=>$log['hostname'],
            'user'=>$log['username'], 'detectedAt'=>$this->alert()->getArrivalTime() ?: $log['timestamp'],
            'detection'=>$log['title']
        ];
    }
}
