<?php
declare(strict_types=1);

final class AssetModel
{
    public function __construct(private readonly Database $db) {}

    public function inventory(): array {
        return $this->db->rows("SELECT CONCAT('AST-',id) id,hostname,hostname name,ip,os,COALESCE(NULLIF(JSON_VALUE(facts,'$.type'),''),
            CASE WHEN LOWER(hostname) REGEXP '(server$|(^|[_.-])(mail|dns|share|vpn|monitoring)$)' THEN 'Server' ELSE 'Host' END) type,COALESCE(JSON_VALUE(facts,'$.status'),'Not recorded') status,JSON_VALUE(facts,'$.risk') risk FROM assets WHERE LOWER(hostname) NOT REGEXP '^attacker([_.-]|[0-9]|$)' ORDER BY id");
    }
}
