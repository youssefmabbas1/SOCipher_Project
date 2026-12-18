<?php
declare(strict_types=1);

final class AlertModel
{
    public function __construct(private readonly Database $db) {}

    public function visible(string $id): array {
        $row=$this->db->rows('SELECT s.* FROM siem_alerts s JOIN logs l ON l.id=s.id WHERE s.id=? AND s.is_visible=1',[$id])[0]??null;
        ValidateRequest::check($row,'Alert unavailable.',404);
        return $row;
    }

    /** Rolling calendar days, using only actual arrivals; no source-event timestamp fallback. */
    public function dailyArrivals(string $timezone): array {
        $utc=new DateTimeZone('UTC');
        $zone=new DateTimeZone($timezone);
        $now=new DateTimeImmutable('now',$zone);
        // Iterate calendar keys in UTC, then convert the first local midnight to an instant.
        // This avoids missing a day when Cairo's DST transition skips local midnight.
        $today=new DateTimeImmutable($now->format('Y-m-d'),$utc);
        $firstDay=$today->modify('-89 days');
        $first=new DateTimeImmutable($firstDay->format('Y-m-d'),$zone);
        $counts=[];
        for ($day=$firstDay;$day<=$today;$day=$day->modify('+1 day')) $counts[$day->format('Y-m-d')]=0;
        $rows=$this->db->rows('SELECT s.detectedAt FROM siem_alerts s JOIN logs l ON l.id=s.id
            WHERE s.is_visible=1 AND s.detectedAt IS NOT NULL AND s.detectedAt>=? AND s.detectedAt<=?',
            [$first->setTimezone($utc)->format('Y-m-d H:i:s.u'),$now->setTimezone($utc)->format('Y-m-d H:i:s.u')]);
        foreach ($rows as $row) {
            $key=(new DateTimeImmutable($row['detectedAt'],$utc))->setTimezone($zone)->format('Y-m-d');
            if (isset($counts[$key])) $counts[$key]++;
        }
        return $counts;
    }

    public function traffic(array $log): array {
        $filter="s.id=?";
        $args=[$log['id']];
        if($log['sourceIp']!=='' && $log['timestamp']){
            $center=strtotime($log['timestamp']);
            $filter="s.source_ip=? AND s.event_time_utc>=? AND s.event_time_utc<?";
            $args=[$log['sourceIp'],gmdate('Y-m-d H:i:s',$center-43200),gmdate('Y-m-d H:i:s',$center+43200)];
        }
        return $this->db->rows("SELECT s.id,s.source_ip,s.destination_address,s.title,s.event_time_utc,
            LEFT(JSON_VALUE(s.raw_event,'$.event.full_log'),512) AS line FROM siem_alerts s
            WHERE s.category='Network Attack' AND $filter ORDER BY s.event_time_utc,s.id",$args);
    }
}
