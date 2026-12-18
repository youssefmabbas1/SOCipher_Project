<?php
declare(strict_types=1);

final class LogModel
{
    public function __construct(private readonly Database $db) {}

    public function counts(): array {
        return $this->db->rows('SELECT s.category, COUNT(*) AS records FROM logs l
            JOIN siem_alerts s ON s.id=l.id WHERE s.is_visible=1 GROUP BY s.category');
    }

    public function visible(): array {
        return $this->db->rows('SELECT s.*,l.alert_override,l.log_override FROM logs l JOIN siem_alerts s ON l.id=s.id WHERE s.is_visible=1 ORDER BY s.event_time_utc DESC,s.id');
    }

    public function lock(string $id): array {
        $r=$this->db->rows('SELECT l.* FROM logs l JOIN siem_alerts s ON s.id=l.id WHERE l.id=? AND s.is_visible=1 FOR UPDATE',[$id])[0]??null;
        ValidateRequest::check($r,'Record unavailable.');
        return $r;
    }

    public function update(string $id,bool $alert,array $value): void {
        $column=Database::identifier($alert?'alert_override':'log_override',['alert_override','log_override']);
        $this->db->rows("UPDATE logs SET $column=? WHERE id=?",[BaseController::encode($value),$id]);
    }
}
