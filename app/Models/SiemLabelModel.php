<?php
declare(strict_types=1);

final class SiemLabelModel
{
    public function __construct(private readonly Database $db) {}

    public function evaluationCount(): int {
        return (int)$this->db->rows('SELECT COUNT(*) AS total FROM siem_labels')[0]['total'];
    }
}
