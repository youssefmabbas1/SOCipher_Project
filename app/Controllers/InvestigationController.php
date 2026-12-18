<?php
declare(strict_types=1);

final class InvestigationController extends BaseController
{
    public function execute(array $u,string $name,array $args,array $hours): array {
        // Route permissions apply again at the business-logic boundary.
        if (in_array($name,['assignIncident','closeUnassignedIncident'],true)) AuthorizeRole::permit($u,MANAGER);
        elseif (in_array($name,['startInvestigation','escalateToManager'],true)) AuthorizeRole::permit($u,L2);
        elseif (in_array($name,['createIncident','createAndEscalate','escalateAlert','escalateIncident','finishIncident'],true))
            AuthorizeRole::permit($u,L1);
        $id=$args[0]??null;
        $arg=$args[1]??null;
        $extra=$args[2]??null;
        $cases=(new IncidentModel($this->db))->incidents();
        $controller=new IncidentController($this->db);
        $file=null;
        $action=$name;
        if ($name==='escalateAlert') {
            $logId=preg_replace('/^ALT-/','',$id);
            $linked=array_values(array_filter($cases,fn($v)=>($v['logId']??'')===$logId));
            if ($linked) {
                $id=end($linked)['id'];
                $name='escalateIncident';
            } else {
                $id=['logId'=>$logId];
                $name='createAndEscalate';
            }
            $file=$extra;
        }
        if (in_array($name,['createIncident','createAndEscalate'],true)) {
            $x=$controller->newIncident($u,$id,$cases,$hours);
            $id=$x['id'];
            $old=null;
            if ($name==='createIncident') return $controller->persist($x,null,$u,$name,'');
            $name='escalateIncident';
        } else {
            if ($name==='saveIncident') $id=$args[0]['id']??'';
            ValidateRequest::check(is_string($id),'Provide an incident ID.');
            $old=$x=$cases[$id]??null;
            AuthorizeIncident::read($u,$x);
            if ($name==='saveIncident' || $name==='patchIncident') {
                if ($name==='saveIncident') $arg=ValidateIncident::changes($x,$args[0],$arg);
                return $controller->patch($u,$x,$arg,$hours,$name);
            }
            if (in_array($name,['assignIncident','closeUnassignedIncident'],true)) {
                return $controller->assignment($u,$name,$x,$args);
            }
        }
        ValidateRequest::check(AuthorizeIncident::owner($u,$x),'Only the assigned analyst can update this active incident.',403);
        if ($name==='startInvestigation') {
            if ($x['status']==='Under Investigation') return $x;
        }
        if ($name==='finishIncident') {
            ValidateRequest::check(in_array($arg,['Resolved','Escalated'],true),'Invalid final status.');
            $name=$arg==='Resolved'?'resolveIncident':'escalateIncident';
            $file=$args[3]??null;
            $arg=$extra;
            $extra=null;
        }
        if ($file) $x['evidence']=EvidenceController::appendEvidence($x['evidence']??[],array_merge($x['evidence']??[],[$file]),$u);
        $time=BaseController::stamp();
        [$next,$message,$notification]=match ($name) {
            'escalateIncident'=>$this->handoff($x,$u,$arg,$time),
            'startInvestigation'=>$this->start($x),
            'escalateToManager'=>$this->escalateToManager($x,$u,$arg,$time),
            'resolveIncident'=>$this->resolve($x,$u,$arg,$extra,$hours,$time),
            default=>throw new DomainException('Unknown incident action.',400),
        };
        $saved=$controller->persist($next,$old,$u,$action,$message);
        if ($notification) {
            (new NotificationModel($this->db))->managers($notification,$id.' - '.$message,$id,$action);
        }
        return $saved;
    }

    private function handoff(array $case,array $actor,string $reason,string $time): array {
        $reason=trim($reason);
        $incident=new Incident($case);
        $incident->requestAssignment($actor,$reason,$time);
        $case=$incident->toArray();
        return [$case,'Escalated to SOC 2 - '.$reason,'Assignment requested'];
    }

    private function start(array $case): array {
        $incident=new Incident($case);
        $incident->startInvestigation();
        $case=$incident->toArray();
        return [$case,'Investigation started',null];
    }

    private function escalateToManager(array $case,array $actor,string $reason,string $time): array {
        $reason=trim($reason);
        $incident=new Incident($case);
        $incident->escalateToManager($actor,$reason,$time);
        $case=$incident->toArray();
        return [$case,'Escalated to Manager - '.$reason,'Escalated to Manager'];
    }

    private function resolve(array $case,array $actor,string $resolution,?array $extra,array $hours,string $time): array {
        $resolution=trim($resolution);
        ValidateRequest::check($resolution!=='','Enter a resolution.');
        if ($extra) {
            ValidateIncident::workflowFields($actor,$extra);
            ValidateRequest::check(($extra['expectedStatus']??$case['status'])===$case['status'],'Refresh before resolving.',409);
            $case=array_replace($case,array_intersect_key($extra,['severity'=>1,'notes'=>1]));
        }
        ValidateIncident::record($case);
        $case['dueAt']=SlaController::deadline($case,$hours);
        $incident=new Incident($case);
        $incident->resolve($actor,$resolution,$time);
        $case=$incident->toArray();
        return [$case,'Resolved - '.$resolution,'Incident resolved'];
    }

}
