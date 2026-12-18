<?php
declare(strict_types=1);

final class IncidentModel
{
    public function __construct(private readonly Database $db) {}

    public function incidents(): array {
        $all=[];
        foreach($this->db->rows('SELECT i.*,u.name AS analyst,
                      (SELECT actor.name FROM incident_history h JOIN users actor ON actor.id=h.actor_id
                       WHERE h.incident_id=i.id AND h.action="escalateToManager"
                       ORDER BY h.id DESC LIMIT 1) AS manager_sender
                      FROM incidents i LEFT JOIN users u ON i.assigned_user_id=u.id ORDER BY i.id') as $r){
            $item=BaseController::unpackJson($r['payload']);
            foreach(['id','title','status'] as $k)$item[$k]=$r[$k];
            $item['assignedUserId']=$r['assigned_user_id'];
            $item['assigned']=$r['analyst']??(($item['aiResolved']??false) || (($item['aiCreated']??false) && ($item['assigned']??'')==='AI') ? 'AI' : '');
            if($r['manager_sender'])$item['managerEscalatedBy']=$r['manager_sender'];
            if($r['alert_id']){
                $item['logId']=$item['sourceLogId']=$r['alert_id'];
                $item['alertId']='ALT-'.$r['alert_id'];
            }
            $all[$item['id']]=$item;
        }
        return $all;
    }

    public function save(array $x,bool $existing): void {
        $data=[$x['logId']?:null,$x['title'],$x['status'],$x['assignedUserId'],(int)($x['status']==='Escalated to Manager'),BaseController::encode($x),$x['id']];
        $this->db->rows($existing?'UPDATE incidents SET alert_id=?,title=?,status=?,assigned_user_id=?,escalated_to_manager=?,payload=? WHERE id=?':
            'INSERT INTO incidents(alert_id,title,status,assigned_user_id,escalated_to_manager,payload,id) VALUES(?,?,?,?,?,?,?)',$data);
    }
}
