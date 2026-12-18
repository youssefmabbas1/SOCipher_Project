<?php
declare(strict_types=1);

final class SettingModel
{
    public function __construct(private readonly Database $db) {}

    // One additive upgrade for existing eight-table installations.
    // Normal requests only read the six settings. No table or column is removed.
    public function load(): array {
        try {
            $rows=$this->read();
        } catch (PDOException $error) {
            if (($error->errorInfo[1]??0)!==1146) throw $error;
            $this->db->exec(<<<'SQL'
CREATE TABLE IF NOT EXISTS application_settings (
    setting_key VARCHAR(64) PRIMARY KEY,
    setting_value VARCHAR(255) NOT NULL,
    value_type ENUM('string','number') NOT NULL,
    updated_by INT UNSIGNED NULL,
    updated_at TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3) ON UPDATE CURRENT_TIMESTAMP(3),
    CONSTRAINT fk_setting_editor FOREIGN KEY (updated_by) REFERENCES users(id) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
SQL);
            $rows=[];
        }
        if (count($rows)<6) {
            $this->db->exec(<<<'SQL'
INSERT INTO application_settings (setting_key,setting_value,value_type)
SELECT seed.k,
       CASE WHEN seed.t='number'
                 AND CAST(JSON_VALUE(manager.sla_hours, seed.path_key) AS DECIMAL(12,4)) BETWEEN 0.0001 AND 8760
            THEN JSON_VALUE(manager.sla_hours, seed.path_key)
            ELSE seed.v END, seed.t
FROM (
    SELECT 'app_name' AS k, 'SOCipher' AS v, 'string' AS t, '$.name' AS path_key
    UNION ALL SELECT 'timezone','Africa/Cairo','string','$.timezone'
    UNION ALL SELECT 'sla_critical','4','number','$.Critical'
    UNION ALL SELECT 'sla_high','8','number','$.High'
    UNION ALL SELECT 'sla_medium','24','number','$.Medium'
    UNION ALL SELECT 'sla_low','72','number','$.Low'
) AS seed
LEFT JOIN (SELECT sla_hours FROM users WHERE role_name='SOC Manager' ORDER BY id LIMIT 1) AS manager ON 1=1
WHERE 1=1
ON DUPLICATE KEY UPDATE setting_key=VALUES(setting_key)
SQL);
            $rows=$this->read();
        }
        return $rows;
    }

    private function read(): array {
        $rows=$this->db->rows("SELECT setting_key,setting_value FROM application_settings
            WHERE setting_key IN ('app_name','timezone','sla_critical','sla_high','sla_medium','sla_low')");
        return array_column($rows,'setting_value','setting_key');
    }

    public function update(array $values,int $editor): void {
        foreach ($values as $key=>$value) {
            $this->db->rows('UPDATE application_settings SET setting_value=?,updated_by=?,updated_at=CURRENT_TIMESTAMP(3) WHERE setting_key=?',
                [(string)$value,$editor,$key]);
        }
    }
}
