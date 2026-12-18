<?php
declare(strict_types=1);

final class NotificationModel
{
    public function __construct(
        private readonly Database $db
    ) {}

    public function notice($uid,$title,$body,$incident=null,$type='info',$dest='details'): void {
        $this->db->rows('INSERT INTO notifications(id,recipient_user_id,incident_id,notification_type,title,body,destination) VALUES(UUID(),?,?,?,?,?,?)',
            [$uid,$incident,$type,$title,$body,$dest]);
    }

    public function managers($title,$body,$incident,$type): void {
        foreach($this->db->rows("SELECT id FROM users WHERE role_name='SOC Manager' AND approval_status='approved'") as $m)
            $this->notice($m['id'],$title,$body,$incident,$type,$incident?'details':'team');
    }

    public function markRead($id,$uid): void {
        $this->db->rows('UPDATE notifications SET read_at=COALESCE(read_at,NOW(3)) WHERE id=? AND recipient_user_id=?',[$id,$uid]);
    }

    public function inbox(int $uid): array {
        return $this->db->rows('SELECT n.id,n.recipient_user_id AS recipientUserId,u.name AS recipient,n.incident_id AS incidentId,n.notification_type AS type,n.title,n.body,n.destination AS dest,n.created_at AS time,n.read_at IS NOT NULL AS ' . chr(96).'read'.chr(96).' FROM notifications n JOIN users u ON n.recipient_user_id=u.id WHERE n.recipient_user_id=? ORDER BY n.created_at DESC',[$uid]);
    }
}
