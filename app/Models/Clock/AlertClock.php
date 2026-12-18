<?php
declare(strict_types=1);

/** Sole alert producer. Schedule, queue and arrival are committed together in MySQL. */
final class AlertClock
{
    private const DEFAULT_INTERVAL = 60;
    private const ALLOWED_INTERVALS = [30, 60];
    public function __construct(private readonly Database $db) {}

    public function ensureArrivalColumn(): void
    {
        $column=$this->db->rows("SELECT COUNT(*) AS n FROM information_schema.COLUMNS WHERE TABLE_SCHEMA=DATABASE() AND TABLE_NAME='siem_alerts' AND COLUMN_NAME='detectedAt'");
        if ((int)$column[0]['n']===0) {
            $this->db->exec('ALTER TABLE siem_alerts ADD COLUMN IF NOT EXISTS detectedAt DATETIME(6) NULL DEFAULT NULL');
        }
    }

    private function state(): array
    {
        // Same lock order as website edits, AI worker and reset.
        $this->db->rows('SELECT id FROM users ORDER BY id FOR UPDATE');
        $row=$this->db->rows("SELECT setting_value FROM application_settings WHERE setting_key='socipher_intake' FOR UPDATE")[0]??null;
        if (!$row) throw new RuntimeException('Run SOCipher database setup first.');
        $state=json_decode($row['setting_value'],true,512,JSON_THROW_ON_ERROR);
        if (empty($state['individual'])) throw new RuntimeException('Run database setup to schedule individual alerts.');
        return $state;
    }

    private function save(array $state): void
    {
        $this->db->rows("UPDATE application_settings SET setting_value=? WHERE setting_key='socipher_intake'",
            [json_encode($state,JSON_THROW_ON_ERROR)]);
    }

    private function interval(array $state): int
    {
        $seconds=(int)($state['seconds']??0);
        return in_array($seconds,self::ALLOWED_INTERVALS,true) ? $seconds : self::DEFAULT_INTERVAL;
    }

    private function now(): int
    {
        return (int)$this->db->rows('SELECT CAST(UNIX_TIMESTAMP(CURRENT_TIMESTAMP(3))*1000 AS UNSIGNED) AS ms')[0]['ms'];
    }

    public function control(string $operation='status',?string $value=null): array
    {
        $this->db->beginTransaction();
        try {
            $state=$this->state();
            if (!in_array($operation,['status','resume','pause','interval'],true)
                || ($operation==='interval' && !in_array($value,array_map('strval',self::ALLOWED_INTERVALS),true))
                || ($operation!=='interval' && $value!==null)) {
                throw new InvalidArgumentException('Use status, pause, resume, or interval 30|60.');
            }
            if ($operation!=='status') {
                $state['seconds']=$operation==='interval' ? (int)$value : $this->interval($state);
                if ($operation==='resume') $state['paused']=false;
                if ($operation==='pause') $state['paused']=true;
                $state['next']=$this->now()+$state['seconds']*1000;
                $this->save($state);
            }
            $waiting=$this->db->rows('SELECT COUNT(*) AS waiting FROM logs WHERE ai_group=id AND ai_seq IS NOT NULL AND ai_released IS NULL')[0];
            $this->db->commit();
            return $state+$waiting;
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $e;
        }
    }

    /** Called by the website scheduler. Concurrent calls cannot release twice. */
    public function releaseNextAlert(): ?array
    {
        $this->db->beginTransaction();
        try {
            $state=$this->state();
            $now=$this->now();
            if (!empty($state['paused'])) {
                $this->db->commit();
                return null;
            }
            // Upgrade a legacy interval without immediately advancing the queue.
            if (!in_array((int)($state['seconds']??0),self::ALLOWED_INTERVALS,true)) {
                $state['seconds']=$this->interval($state);
                $state['next']=$now+$state['seconds']*1000;
                $this->save($state);
                $this->db->commit();
                return null;
            }
            if ((int)($state['next']??0)>$now) {
                $this->db->commit();
                return null;
            }
            // Newly imported visible SIEM rows require the same category/title
            // scheduling used by database setup, before they can join the clock.
            if ($this->db->rows('SELECT 1 FROM logs l JOIN siem_alerts s USING(id) WHERE l.ai_seq IS NULL AND s.is_visible=1 LIMIT 1')) {
                $this->db->commit();
                return ['scheduleRequired'=>true];
            }
            $row=$this->db->rows('SELECT l.id FROM logs l JOIN siem_alerts s USING(id) WHERE l.ai_group=l.id AND l.ai_seq IS NOT NULL AND l.ai_released IS NULL ORDER BY l.ai_seq LIMIT 1 FOR UPDATE')[0]??null;
            if (!$row) {
                $this->db->commit();
                return null;
            }
            $id=(string)$row['id'];
            // One authoritative real arrival time, also feeding the existing AI queue.
            $arrival=gmdate('Y-m-d H:i:s',intdiv($now,1000)).sprintf('.%03d',$now%1000);
            $this->db->rows('UPDATE siem_alerts SET is_visible=1,detectedAt=COALESCE(detectedAt,?) WHERE id=?',[$arrival,$id]);
            $this->db->rows('UPDATE logs SET ai_released=? WHERE ai_group=? AND ai_released IS NULL',[$now,$id]);
            $state['next']=$now+$this->interval($state)*1000;
            $this->save($state);
            $detectedAt=$this->db->rows('SELECT detectedAt FROM siem_alerts WHERE id=?',[$id])[0]['detectedAt'];
            $this->db->commit();
            return ['id'=>$id,'detectedAt'=>$detectedAt];
        } catch (Throwable $e) {
            if ($this->db->inTransaction()) $this->db->rollBack();
            throw $e;
        }
    }
}
