<?php
declare(strict_types=1);

final class AlertController extends BaseController
{
    public function alerts($data): array {
        $result=[];
        foreach($data['logs'] as $log){
            $id='ALT-'.$log['id'];
            $result[]=(new SecurityLog($log))->alert()->toArray((array)($data['alertOverrides']->$id??[]));
        }
        return $result;
    }

    public function patch(array $actor,string $key,array $patch): bool {
        $logs=new LogModel($this->db);
        $id=preg_replace('/^ALT-/','',$key);
        $value=BaseController::unpackJson($logs->lock($id)['alert_override']);
        ValidateRequest::check(!array_diff(array_keys($patch),['notes','status','evidence']),'Alert details are read only.');
        if (isset($patch['status'])) ValidateRequest::check(in_array($patch['status'],['Open','Investigating','Escalated','Resolved'],true),'Invalid alert status.');
        if (isset($patch['notes'])) ValidateRequest::check(is_array($patch['notes']) && !array_filter($patch['notes'],fn($n)=>!is_string($n)),'Invalid notes.');
        if (isset($patch['evidence'])) $patch['evidence']=EvidenceController::appendEvidence($value['evidence']??[],$patch['evidence'],$actor);
        $logs->update($id,true,array_replace($value,$patch));
        return true;
    }
}
