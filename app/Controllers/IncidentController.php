<?php
declare(strict_types=1);

final class IncidentController extends BaseController
{
    public function history(array $actor,string $id): array {
        $item=(new IncidentModel($this->db))->incidents()[$id]??null;
        AuthorizeIncident::read($actor,$item);
        return (new IncidentHistoryModel($this->db))->history($id);
    }

    public function persist(array $x,?array $old,array $u,string $action,string $message): array {
        ValidateIncident::record($x);
        $time=BaseController::stamp();
        if($message)$x['events'][]=[$time,$u['name'].' - '.$message];
        $x['updatedAt']=$time;
        (new IncidentModel($this->db))->save($x,$old!==null);
        (new IncidentHistoryModel($this->db))->record($x,$old,$u,$action);
        return $x;
    }

    public function newIncident(array $u,array $input,array $cases,array $hours): array {
        AuthorizeRole::permit($u,L1);
        $id=($input['logId']??'')?:($input['sourceLogId']??'')?:preg_replace('/^ALT-/','',$input['alertId']??'');
        $ref=[];
        if($id!==''){
            foreach($cases as $case)ValidateRequest::check(($case['logId']??'')!==$id,'An incident already exists for this alert.',409);
            $log=(new LogController($this->db))->visibleLog($id);
            $ref=(new SecurityLog($log))->incidentDetails();
        }
        $prefix='INC-'.gmdate('Y').'-';$n=0;
        foreach(array_keys($cases) as $key)if(str_starts_with($key,$prefix))$n=max($n,(int)substr($key,strlen($prefix)));
        $t=BaseController::stamp();
        $x=$ref+array_intersect_key($input,array_flip(['title','category','severity','summary','asset','ip','user','attackType','description','investigationNotes','l1Notes','evidenceNotes','detection']));
        ValidateRequest::check(trim($x['title']??'') && isset($hours[$x['severity']??'']) && in_array($x['category']??'',['Phishing','Unauthorized Access','Network Attack'],true),'Invalid incident details.');
        $x+=['id'=>$prefix.sprintf('%04d',$n+1),'status'=>'New','logId'=>$id,'sourceLogId'=>$id,'alertId'=>$id?'ALT-'.$id:'',
            'assigned'=>$u['name'],'assignedUserId'=>$u['id'],'reporterUserId'=>$u['id'],'reporter'=>$u['name'],'l1OwnerUserId'=>$u['id'],
            'created'=>$t,'events'=>[[$t,$u['name'].' - Incident created']],'escalationTarget'=>'','escalated'=>'','escalatedAt'=>'',
            'evidence'=>EvidenceController::appendEvidence([],$input['evidence']??[],$u,true),'managerNotes'=>[],'managerDecisions'=>[],'actionsTaken'=>[],'findings'=>[],'notes'=>'','resolution'=>''];
        if(!$id){
            if (!empty($x['ip'])) ValidateRequest::check(is_string($x['ip']) && filter_var($x['ip'],FILTER_VALIDATE_IP),'Enter a valid source IP.');
            // Store only the observations entered by the reporting analyst.
            $forms=['phishing'=>['sender','to','subject','body','url'],
                'network'=>['sourceIp','destIp','destLabel','port','protocol','attackType','volume'],
                'unauthorized'=>['account','sourceIp','location','usualLocation','mfa']];
            foreach($forms as $key=>$fields)if(isset($input[$key]))
                $x[$key]=array_intersect_key($input[$key],array_flip($fields));
        }
        $x['dueAt']=SlaController::deadline($x,$hours);
        return (new Incident($x))->toArray();
    }

    public function patch(array $actor,array $case,array $fields,array $hours,string $action): array {
        AuthorizeIncident::edit($actor,$case,$fields);
        ValidateIncident::workflowFields($actor,$fields);
        ValidateIncident::fields($case,$fields,$actor['role']===MANAGER);
        if (!$fields) return $case;
        if (isset($fields['evidence'])) $fields['evidence']=EvidenceController::appendEvidence($case['evidence']??[],$fields['evidence'],$actor);
        $incident=new Incident($case);
        $incident->applyChanges($fields);
        $next=$incident->toArray();
        if (isset($fields['severity']) && isset($hours[$fields['severity']])) $next['dueAt']=SlaController::deadline($next,$hours);
        return $this->persist($next,$case,$actor,$action,'');
    }

    public function assignment(array $actor,string $action,array $case,array $args): array {
        $assign=$action==='assignIncident';
        AuthorizeIncident::assignment($case,$args[$assign?2:1]??null);
        $old=$case;
        if ($assign) {
            $users=(new UserModel($this->db))->accounts();
            $analyst=array_column($users,null,'id')[(int)($args[1]??0)]??null;
            ValidateRequest::check($analyst,'Select an approved SOC 2 analyst.');
            $incident=new Incident($case);
            $incident->assignTo(User::fromAccount($analyst),BaseController::stamp());
            $case=$incident->toArray();
            $message='Assigned to '.$analyst['name'];
            (new NotificationModel($this->db))->notice($analyst['id'],'Incident assigned',$case['id'].' - '.$case['title'],$case['id'],'assignment');
        } else {
            $incident=new Incident($case);
            $incident->closeUnassigned(BaseController::stamp());
            $case=$incident->toArray();
            $message='Closed before assignment';
        }
        return $this->persist($case,$old,$actor,$action,$message);
    }
}
