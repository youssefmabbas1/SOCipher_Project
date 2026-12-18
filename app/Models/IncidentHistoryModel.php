<?php
declare(strict_types=1);

final class IncidentHistoryModel
{
    public function __construct(private readonly Database $db) {}

    public function history(string $id): array {
        return $this->db->rows('SELECT * FROM incident_history WHERE incident_id=? ORDER BY id',[$id]);
    }

    public function record(array $x,?array $old,array $u,string $action): void {
        $details=['events'=>array_slice($x['events'],count($old['events']??[])),'changed'=>array_values(array_filter(array_keys($x),fn($k)=>($old[$k]??null)!==$x[$k]))];
        $this->db->rows('INSERT INTO incident_history(incident_id,actor_id,action,previous_status,new_status,details) VALUES(?,?,?,?,?,?)',
            [$x['id'],$u['id'],$action,$old['status']??null,$x['status'],BaseController::encode($details)]);
    }
}
