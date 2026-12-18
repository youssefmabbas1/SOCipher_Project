<?php
declare(strict_types=1);

final class LogController extends BaseController
{
    // Read source events independently of the ticket and alert presentations.
    public function events(array $args,array $actor,string $order): array {
        $term=$args['q']??''; $category=$args['category']??'';
        $groups=['Unauthorized Access','Network Attack','Phishing','Informational'];
        $shuffle=$args['shuffle']??'';
        $cursor=$args['after']??'';
        ValidateRequest::check(is_string($cursor) && strlen($cursor)<=131,'Invalid event cursor.');
        $after=explode(',',$cursor);
        ValidateRequest::check(is_string($term) && mb_strlen($term)<=100 && is_string($category) &&
            ($category==='' || in_array($category,$groups,true)) &&
            is_string($shuffle) && preg_match('/^[a-f0-9]{0,32}$/D',$shuffle) && count($after)<=count($groups),
            'Invalid event filter.');
        foreach($after as $key)ValidateRequest::check($key==='' || preg_match('/^[a-f0-9]{32}$/D',$key),'Invalid event cursor.');
        $after=array_pad($after,count($groups),'');
        $seed=hash('sha256',$order.$shuffle);
        $where=['(s.is_visible=1 OR s.id NOT IN (SELECT id FROM logs))'];$params=[];
        if($actor['role']!==MANAGER){
            $hidden=AuthorizeIncident::hiddenLogs($actor,(new IncidentModel($this->db))->incidents());
            if($hidden){
                $where[]='s.id NOT IN ('.implode(',',array_fill(0,count($hidden),'?')).')';
                $params=array_keys($hidden);
            }
        }
        $where[]="(s.category<>'Other' OR s.severity='Informational')";
        if ($category!=='') {
            $where[]='s.category=?';
            $params[]=$category==='Informational'?'Other':$category;
        }
        if ($term!==''){
            $where[]="(s.source_ip=? OR s.id=? OR LOCATE(?,s.agent_name)>0 OR
                (s.category='Other' AND s.source_ip IS NULL AND JSON_VALUE(s.raw_event,'$.agent_id')=?))";
            array_push($params,$term,$term,$term,$term);
        }
        // A separate cursor per category keeps scrolling stable as new records arrive.
        // Only sort IDs. Fetch potentially large event payloads for the displayed batch.
        $stmt=$this->db->prepare('SELECT s.id,s.category FROM siem_alerts s WHERE '.implode(' AND ',$where));
        $stmt->execute($params);
        $indexes=array_flip($groups);
        $buckets=[];
        while($row=$stmt->fetch(PDO::FETCH_NUM)){
            [$id,$group]=$row;
            $index=$indexes[$group==='Other'?'Informational':$group];
            $key=substr(hash('sha256',$seed.$id),0,32);
            if(strcmp($key,$after[$index])>0)$buckets[$index][$key]=$id;
        }
        $stmt->closeCursor();
        foreach($buckets as $index=>$entries){
            ksort($entries,SORT_STRING);
            $buckets[$index]=array_slice($entries,0,51,true);
        }
        unset($entries);
        $picked=[];
        for($i=0;$i<51 && count($picked)<51;$i++){
            $round=[];
            foreach($buckets as $k=>$batch){
                if(!$batch)continue;
                $key=array_key_first($batch);
                $round[$k]=['id'=>$batch[$key],'sort_key'=>$key];
                unset($buckets[$k][$key]);
            }
            if(!$round)break;
            uasort($round,fn($a,$b)=>strcmp($a['sort_key'],$b['sort_key']));
            foreach($round as $k=>$item){
                $picked[]=$item['id'];
                if(count($picked)===51)break;
                $after[$k]=$item['sort_key'];
            }
        }
        $ids=array_slice($picked,0,50);
        $rows=$ids?$this->db->rows('SELECT id,title,event_time_utc,provider_code,category,agent_name,source_ip,destination_address,raw_event
            FROM siem_alerts WHERE id IN ('.implode(',',array_fill(0,count($ids),'?')).')',$ids):[];
        $byId=array_column($rows,null,'id');
        $out=[];
        foreach($ids as $id){
            if(!isset($byId[$id]))continue;
            $r=$byId[$id];
            $raw=BaseController::unpackJson($r['raw_event']);
            $event=$raw['event']??[];$data=$event['data']??[];
            $value=$event['full_log']??$raw['record']??$event['LogData']['RawLogData']??$raw['subject_header']??'';
            if(is_array($value))$value=BaseController::encode($value);
            $value=(string)$value;
            $inner=json_decode($value,true);
            $host=$inner['host']['name']??$inner['agent']['hostname']??$r['agent_name']??$event['agent']['name']??'';
            $source=EvidenceController::sourceIp($r,$raw,$value);
            $info=$r['category']==='Other';
            $agent=$info && !$source ? filter_var($raw['agent_id']??'',FILTER_VALIDATE_IP) : '';
            if($r['category']==='Unauthorized Access'){
                $auth=EvidenceController::parse($r+['title'=>'Access activity'],['id'=>$r['id'],'hostname'=>$host,'timestamp'=>self::iso($r['event_time_utc']),
                    'username'=>'','sourceIp'=>$source],$value,$event);
                $host=$auth['host'];$source=$auth['sourceIp'];
            }
            if(isset($inner['system']['cpu']))$value='Host activity observation';
            elseif(is_array($inner))$value=$inner['message']??$inner['event']['action']??$inner['event']['dataset']??'Host activity observation';
            if($value==='')$value=implode(' · ',array_filter([$data['event_type']??'', $data['alert']['signature']??'',
                $data['proto']??'', $data['app_proto']??'', $data['dest_ip']??'', $event['decoder']['name']??''])) ?: 'Structured event';
            $value=preg_replace('/\b(password|passwd|token|api[_-]?key|authorization|cookie)\s*[:=]\s*.+/i','$1=[redacted]',mb_substr((string)$value,0,1800));
            $out[]=['id'=>$r['id'],'timestamp'=>self::iso($r['event_time_utc']),'host'=>$host,'sourceIp'=>$source,
                'agentIp'=>$agent?:'','event'=>$info?$r['title'].' ['.$id.'] · '.$value:$value,
                'classification'=>$info?'Informational':$r['category'],'provider'=>$r['provider_code'],'destination'=>$r['destination_address']];
        }
        return ['rows'=>$out,'more'=>count($picked)>50,'after'=>implode(',',$after)];
    }

    public function patch(array $actor,string $id,array $patch): bool {
        ValidateRequest::check(!array_diff(array_keys($patch),['reviewStatus','incidentId','reviewedBy']),'Logs are read only.');
        $logs=new LogModel($this->db);
        $value=BaseController::unpackJson($logs->lock($id)['log_override']);
        $patch['reviewedBy']=$actor['name'];
        $logs->update($id,false,array_replace($value,$patch));
        return true;
    }

    public function visibleLog(string $id): array {
        return $this->asLog((new AlertModel($this->db))->visible($id));
    }

    public function asLog(array $r): array {
        $raw=BaseController::unpackJson($r['raw_event']);
        $event=$raw['event']??[];
        $content=$event['full_log']??$raw['record']??$raw['raw_mbox_record']??$r['title'];
        $msg=is_array($content) ? BaseController::encode($content) : (string)$content;
        $user=$event['data']['srcuser']??$event['data']['dstuser']??'';
        if(!$user && preg_match('/(?:user=<|acct=")([^>"]+)/i',$msg,$m))$user=$m[1];
        $log=['id'=>$r['id'],'timestamp'=>BaseController::iso($r['event_time_utc']),'source'=>strtoupper($r['provider_code']),
            'type'=>$r['provider_code'],'title'=>$r['title'],'eventType'=>$r['title'],'eventId'=>$r['rule_id']??'',
            'category'=>$r['category'],'severity'=>$r['severity'],
            'detectedAt'=>BaseController::iso($r['detectedAt']??null),'message'=>mb_substr($msg,0,1400),
            'description'=>mb_substr($msg,0,1400),'hostname'=>$r['agent_name']??'','username'=>$user,
            'sourceIp'=>EvidenceController::sourceIp($r,$raw,$msg),'destinationIp'=>$r['destination_address']??'','isSecurityAlert'=>true];
        if($r['category']==='Phishing'){
            [$headers,$body]=array_pad(preg_split('/\r?\n\r?\n/',$msg,2),2,'');
            $to=$raw['recipient_header']??'';
            $log['phishing']=['sender'=>$raw['sender_header']??'','to'=>$to,'subject'=>$r['title'],
                'rawHeaders'=>mb_substr($headers,0,12000),'body'=>mb_substr($body,0,4000),
                'spf'=>$this->authValue($headers,'spf'),'dkim'=>$this->authValue($headers,'dkim'),'dmarc'=>$this->authValue($headers,'dmarc'),
                'affectedUsers'=>$to?[$to]:[]];
            $log['description']=$r['title'].' · '.$log['phishing']['sender'];
        }elseif($r['category']==='Network Attack'){
            $obs=$this->networkRow($r,$msg);
            $log['network']=['sourceIp'=>$log['sourceIp'],'destIp'=>$log['destinationIp'],'destLabel'=>$log['hostname'],
                'port'=>$obs['port'],'protocol'=>$obs['protocol'],'attackType'=>$r['title']];
        }elseif($r['category']==='Unauthorized Access'){
            $auth=EvidenceController::parse($r,$log,$msg,$event);
            $log['unauthorized']=$auth;
            $log['hostname']=$auth['host'];
            $log['username']=$auth['account'];
            $log['sourceIp']=$auth['sourceIp'];
            if($auth['kind']==='Host activity')$log['message']=$log['description']=$auth['observation']['details'];
        }
        return $log;
    }

    public function authValue(string $headers,string $key): string {
        $headers=preg_replace('/\r?\n[ \t]+/',' ',$headers);
        if(preg_match('/^(?:ARC-)?Authentication-Results:[^\r\n]*?[; \t]'.$key.'=([a-z]+)/im',$headers,$m))
            return ucfirst(strtolower($m[1]));
        return 'Not recorded';
    }

    public function networkRow($r,$msg): array {
        $dest=$r['destination_address']??'';
        return ['time'=>BaseController::iso($r['event_time_utc']),'source'=>$r['source_ip']??'','dest'=>$dest,
            'port'=>preg_match('/:(\d+)$/',$dest,$p)?(int)$p[1]:null,
            'protocol'=>preg_match('/\{(TCP|UDP|ICMP)\}/i',$msg,$m)?strtoupper($m[1]):'',
            'action'=>preg_match('/\b(blocked|dropped|denied|rejected)\b/i',$r['title'],$m)?ucfirst(strtolower($m[1])):'Observed'];
    }

    public function traffic(array $log,array $hidden=[]): array {
        $data=array_filter((new AlertModel($this->db))->traffic($log),fn($r)=>!isset($hidden[$r['id']]));
        $points=[];$lines=[];
        $detected=strtotime($log['timestamp']??'');
        if($detected!==false){
            for($i=-12;$i<=12;$i++)$points[gmdate('Y-m-d\TH',$detected+3600*$i)]=0;
        }
        foreach($data as $r){
            $line=$this->networkRow($r,$r['line']??'');
            $key=substr($line['time'],0,13);
            $points[$key]??=0;
            if ($line['action']==='Observed') $points[$key]++;
            if(count($lines)<200)$lines[]=$line;
            elseif($r['id']===$log['id'])$lines[199]=$line;
        }
        return ['logs'=>$lines,'chartLabels'=>array_map(fn($s)=>substr($s,11).':00',array_keys($points)),
            'chartTimes'=>array_map(fn($s)=>$s.':00:00Z',array_keys($points)),
            'incoming'=>array_values($points),
            'chartUnit'=>($log['sourceIp']?'Same source · 12 hours before and after detection':'Linked event only').' · UTC · '.count($data).' events · '.count($lines).' shown',
            'volume'=>count($data).' events'];
    }

}
