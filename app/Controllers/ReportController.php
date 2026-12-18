<?php
declare(strict_types=1);

final class ReportController extends BaseController
{
    public function health(): array {
        $counts=(new LogModel($this->db))->counts();
        $total=(new SiemLabelModel($this->db))->evaluationCount();
        return ['ok'=>true,'database'=>$this->db->name,'evaluationLabels'=>$total,'visible'=>$counts];
    }

    public function snapshot(array $actor,string $investigation,string $order,array $settings): array {
        $uid=$actor['id'];
        $cases=(new IncidentModel($this->db))->incidents();
        // Only the aggregate is shared here. Incident data remains scoped to the PHP workspace.
        $managerCount=$actor['role']===L2 && getenv('SOCIPHER_AGENT')==='1'
            ? count(array_filter($cases,fn($x)=>$x['status']==='Escalated to Manager')) : null;
        $hidden=AuthorizeIncident::hiddenLogs($actor,$cases);
        $cases=array_filter($cases,fn($x)=>AuthorizeIncident::visible($actor,$x));
        if ($investigation!=='' && $investigation!=='*') AuthorizeIncident::read($actor,$cases[$investigation]??null);
        $logs=[]; $alerts=[]; $logOverrides=[]; $links=[];
        foreach($cases as $id=>$item){
            if(empty($item['logId']))continue;
            $links[$item['logId']][]=$id;
            // Discard legacy derived observations. Hydrate linked records below.
            unset($cases[$id]['network'],$cases[$id]['phishing'],$cases[$id]['unauthorized']);
        }
        $reader=new LogController($this->db);
        foreach((new LogModel($this->db))->visible() as $r){
            if(isset($hidden[$r['id']])) continue;
            $id=$r['id'];$a='ALT-'.$id;
            $log=$reader->asLog($r);
            if($r['alert_override'])$alerts[$a]=array_intersect_key(BaseController::unpackJson($r['alert_override']),array_flip(['status','notes','evidence']));
            if($r['log_override'])$logOverrides[$id]=BaseController::unpackJson($r['log_override']);
            if(isset($logOverrides[$id]['incidentId']) && !isset($cases[$logOverrides[$id]['incidentId']]))unset($logOverrides[$id]);
            $linked=$links[$id]??[];$case=end($linked);
            $log['status']=$cases[$case]['status']??$alerts[$a]['status']??'Open';
            foreach($linked as $case){
                $cases[$case]['ip']=$log['sourceIp'] ?: ($cases[$case]['ip']??'');
                foreach(['network','phishing','unauthorized'] as $key){
                    unset($cases[$case][$key]);
                    if(isset($log[$key]))$cases[$case][$key]=$log[$key];
                }
                if(isset($log['network']) && $investigation===$case)
                    $cases[$case]['network']+=$reader->traffic($log,$hidden);
            }
            $logs[]=$log+array_intersect_key($logOverrides[$id]??[],array_flip(['reviewStatus','reviewedBy','incidentId']));
        }
        $assets=(new AssetController($this->db))->index();
        EvidenceController::enrich($logs,$cases,$links,$assets);
        // The session order changes on login and remains stable through edits.
        $rank=[];
        foreach($logs as $log)$rank[$log['id']]=hash('sha256',$order.$log['id']);
        usort($logs,fn($a,$b)=>strcmp($rank[$a['id']],$rank[$b['id']]));
        $accounts=(new UserModel($this->db))->accounts();
        if ($actor['role']!==MANAGER) {
            $accounts=array_values(array_filter($accounts,fn($row)=>$row['status']==='approved'));
            foreach ($accounts as &$row) if ($row['id']!=$uid) unset($row['email'],$row['team']);
        }
        $result=['version'=>2,'backend'=>true,'revision'=>(int)(microtime(true)*1000),'updatedAt'=>BaseController::stamp(),
            'currentUserId'=>$uid,'users'=>$accounts,'logs'=>$logs,'cases'=>array_values($cases),
            'assets'=>$assets,'notifications'=>(new NotificationController($this->db))->index($actor,$cases),
            'slaHours'=>$settings['sla'],'appName'=>$settings['app_name'],'timezone'=>$settings['timezone'],
            'alertDailyCounts'=>(new AlertModel($this->db))->dailyArrivals($settings['timezone'])];
        if ($managerCount!==null) $result['managerEscalationCount']=$managerCount;
        $result['alerts']=(new AlertController($this->db))->alerts(['logs'=>$logs,'alertOverrides'=>(object)$alerts]);
        return $result;
    }
}
