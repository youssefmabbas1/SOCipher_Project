<?php
declare(strict_types=1);

final class SecurityAlert
{
    public function __construct(private readonly SecurityLog $log, private readonly ?string $detectedAt) {}

    public function getArrivalTime(): ?string {
        return $this->detectedAt;
    }

    public function toArray(array $overrides): array {
        $log = $this->log->toArray();
        $time = $this->getArrivalTime() ?: $log['timestamp'];
        return array_replace($log, [
            'id'=>'ALT-'.$log['id'], 'logId'=>$log['id'], 'source'=>$log['sourceIp'],
            'ip'=>$log['sourceIp'], 'asset'=>$log['hostname'], 'user'=>$log['username'],
            'time'=>$time, 'notes'=>[]
        ], $overrides, ['status'=>$log['status']]);
    }
}
