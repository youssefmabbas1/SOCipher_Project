<?php
declare(strict_types=1);

/** Normalizes stored evidence without modifying SIEM rows or inferring identities from nearby events. */
final class EvidenceController extends BaseController
{
    private static function match(string $pattern, string $message): string {
        return preg_match($pattern,$message,$parts) ? trim($parts[1]) : '';
    }

    private static function hostKey(string $host): string {
        return strtolower(str_replace('_','-',trim($host)));
    }

    private static function address(...$values): string {
        foreach ($values as $value) {
            if (is_string($value) && filter_var($value,FILTER_VALIDATE_IP)) return $value;
        }
        return '';
    }

    public static function sourceIp(array $row,array $raw,string $message): string {
        $data=$raw['event']['data']??[];
        $inner=json_decode($message,true);
        return self::address($row['source_ip']??null,$data['srcip']??null,$data['src_ip']??null,
            $raw['source_address']??null,$inner['source']['ip']??null,$inner['sourceIp']??null,
            self::match('/(?:rip|srcip|src_ip|rhost|addr|src)=([da-f.:]+)/i',$message),
            self::match('/^([d.]+)s+-s+/',$message),
            self::match('~^S+ S+ (?:[^/s]+/)?([d.]+):d+s~',$message),
            self::match('/query[.*?] S+ from ([da-f.:]+)/i',$message),
            self::match('/from ([da-f.:]+) port d+/i',$message));
    }

    public static function parse(array $row, array $log, string $message, array $event): array {
        $record = json_decode($message,true);
        if (!is_array($record)) $record=[];
        if (is_string($record['record'] ?? null)) {
            $message=$record['record'];
            $nested=json_decode($message,true);
            if (is_array($nested)) $record=$nested;
        }
        if (is_string($record['event']['full_log'] ?? null)) {
            $event=$record['event'];
            $message=$event['full_log'];
        }
        $host = (string)($record['host']['name'] ?? $record['agent']['hostname'] ?? $log['hostname'] ?? '');
        $account = $log['username'] ?: ($event['data']['srcuser'] ?? $record['user']['name'] ?? $record['account'] ?? '');
        if (!$account && preg_match('/(?:user=<|acct=")([^>"]+)/i',$message,$match)) $account=$match[1];
        $ip = self::sourceIp(['source_ip'=>$log['sourceIp']],['event'=>$event],$message);
        $kind='Access event';
        $summary=$row['title'];
        $status='Observed';
        $failed=$success=null;
        $fields=[];
        $labels=json_decode($row['labels_json'] ?? '[]',true);
        if (isset($record['system']['cpu'])) {
            $kind='Host activity';
            $fields['Collector']=$record['agent']['name']??'';
            $summary='Host observation on '.$host.'. Check related activity for sign-in evidence.';
        } elseif (stripos($message,'dovecot:')!==false) {
            $kind='Mail authentication';
            $host=self::match('/\s([^\s]+)\s+dovecot:/i',$message) ?: $host;
            $fields['Method']=self::match('/\bmethod=([^,\s]+)/i',$message);
            $fields['Service']=self::match('/dovecot:\s*([^:]+):/i',$message);
            $fields['Local IP']=self::address(self::match('/\blip=([^,\s]+)/',$message));
            $fields['Transport']=preg_match('/\bTLS\b/',$message)?'TLS':'';
            if (preg_match('/auth failed|authentication fail/i',$message)) {
                $status='Failed';
                $failed=(int)(self::match('/(\d+) attempts?/i',$message) ?: 1);
                $success=0;
                $fields['Attempt window']=self::match('/attempts? in (\d+ secs?)/i',$message);
            } elseif (preg_match('/:\s*Login:\s*user=/i',$message)) {
                $status='Success'; $success=1; $failed=0;
            }
            $summary=trim($fields['Service'].' '.$status);
            if ($failed) $summary.=' ('.$failed.' attempts)';
        } elseif (preg_match('/^type=([A-Z_]+)\s+msg=audit/',$message,$parts)) {
            $kind='Linux audit';
            $fields['Audit event']=$parts[1];
            $fields['Operation']=self::match('/\bop=([^\s]+)/',$message);
            $fields['Executable']=self::match('/\bexe="([^"]+)"/',$message);
            $fields['Terminal']=self::match('/\bterminal=([^\s]+)/',$message);
            $fields['Process ID']=self::match('/\bpid=(\d+)/',$message);
            $result=self::match('/\bres=(\w+)/',$message);
            $status=match ($result) {'success'=>'Success','failed','failure'=>'Failed',default=>'Observed'};
            if ($parts[1]==='USER_AUTH' && $status!=='Observed') {
                $success=(int)($status==='Success'); $failed=1-$success;
            }
            $summary=$fields['Operation'] ?: $parts[1];
        } elseif (preg_match('/\bsudo:\s+(\S+)\s*:\s*TTY=([^\s;]+)/',$message,$parts)) {
            $account=$parts[1]; $kind='Privilege request';
            $fields['Terminal']=$parts[2];
            $fields['Target user']=self::match('/\bUSER=([^\s;]+)/',$message);
            $summary='sudo request for '.$fields['Target user'];
        } elseif (preg_match('/\bsu\[\d+\]:\s+([+-])\s+(\S+)\s+([^: ]+):(\S+)/',$message,$parts)) {
            $kind='Account switch'; $account=$parts[4];
            $fields=['Initiating user'=>$parts[3],'Terminal'=>$parts[2]];
            $status=$parts[1]==='+'?'Success':'Failed';
            $summary='Account switch from '.$parts[3];
        } elseif (preg_match('/(?:New session (\S+) of user |session opened for user )([\w.-]+)/i',$message,$parts)) {
            $kind='Session opened'; $status='Opened'; $account=rtrim($parts[2],'.');
            $fields['Session ID']=$parts[1] ?? '';
            $summary='Session opened for '.$account;
        } elseif (preg_match('/dnsmasq\[\d+\]:\s+(\S+)\s+(\S+)\s+(from|to|is)\s+(\S+)/i',$message,$parts)) {
            $kind='DNS activity'; $fields=['Operation'=>$parts[1],'Domain'=>$parts[2]];
            $label=match($parts[3]){'from'=>'Client','to'=>'Resolver',default=>'Response'};
            $fields[$label]=$parts[4];
            if ($label==='Client') $ip=self::address($ip,$parts[4]);
            $summary=$parts[1].' '.$parts[2];
        } elseif (preg_match('~^\S+ \S+ (?:([^/\s]+)/)?([\d.]+):(\d+) (.+)$~',$message,$parts)) {
            $kind='VPN activity'; $account=$parts[1] ?: $account; $ip=self::address($ip,$parts[2]);
            $fields['Peer port']=$parts[3];
            $fields['Virtual IP']=self::match('/(?:Learn: |primary virtual IP for [^ ]+ )([\d.]+)/',$message);
            $fields['Client version']=self::match('/IV_VER=([\d.]+)/',$message);
            $summary=trim(explode(':',$parts[4],2)[0]);
            $fields['VPN event']=mb_substr($parts[4],0,110);
        } elseif (preg_match('~^(\S+).*?"([A-Z]+) ([^ ]+) HTTP/[^"]+" (\d+)~',$message,$parts)) {
            $kind='Web request'; $ip=self::address($ip,$parts[1]);
            $fields=['Method'=>$parts[2],'Request path'=>explode('?',$parts[3],2)[0],'HTTP status'=>$parts[4]];
            $summary=$parts[2].' request, HTTP '.$parts[4];
        } else {
            $account=$account ?: self::match('/\b(?:username|account|user)\s*[:=]\s*["<]?([a-z0-9_.@-]+)/i',$message);
            $ip=self::address($ip,self::match('/\b(?:source[ _]?ip|from)\s*[:=]?\s*([\da-f.:]+)/i',$message));
            $failedText=self::match('/(?:failed[ _]?attempts?|failed logins?)\s*[:=]\s*(\d+)/i',$message);
            $successText=self::match('/successful[ _]?logins?\s*[:=]\s*(\d+)/i',$message);
            $failed=$record['failedAttempts'] ?? ($failedText!==''?(int)$failedText:null);
            $success=$record['successfulLogins'] ?? ($successText!==''?(int)$successText:null);
            $fields['Description']=mb_substr($message,0,550);
        }
        if (is_array($labels)) $fields['SIEM labels']=implode(', ',array_filter($labels,'is_string'));
        $location=$event['GeoLocation']['city_name'] ?? $record['location'] ??
            self::match('/\blocation\s*[:=]\s*([^,;\r\n]+)/i',$message);
        $details=array_filter($fields,fn($v)=>is_scalar($v) && $v!=='' && $v!=='?');
        return [
            'account'=>(string)$account,'sourceIp'=>$ip,'host'=>$host,'kind'=>$kind,'details'=>$details,
            'location'=>is_string($location)?$location:'','failedAttempts'=>$failed,'successfulLogins'=>$success,
            'observation'=>['id'=>$log['id'],'time'=>$log['timestamp'],'device'=>$host,'ip'=>$ip,'account'=>$account,
                'status'=>$status,'details'=>$summary,'kind'=>$kind]
        ];
    }

    public static function enrich(array &$logs, array &$cases, array $links, array $assets): void {
        $inventory=[];
        foreach ($assets as $asset) $inventory[self::hostKey($asset['hostname'])]=$asset;
        $events=[];
        foreach ($logs as $log) {
            if (isset($log['unauthorized'])) $events[$log['id']]=$log['unauthorized'];
        }
        foreach ($logs as $index=>$log) {
            if (!isset($log['unauthorized'])) continue;
            $auth=$log['unauthorized'];
            $asset=$inventory[self::hostKey($auth['host'])] ?? [];
            $auth['assetIp']=$asset['ip'] ?? '';
            $auth['os']=$asset['os'] ?? '';
            $logs[$index]['unauthorized']=$auth;
            if (!isset($links[$log['id']])) continue;
            $related=[];
            foreach ($events as $id=>$peer) {
                if ($id===$log['id'] || !$auth['host'] || self::hostKey($auth['host'])!==self::hostKey($peer['host'])) continue;
                if ($peer['kind']==='Host activity') continue;
                if ($auth['account'] && $peer['account']!==$auth['account']) continue;
                $time=strtotime($peer['observation']['time']);
                $start=strtotime($log['timestamp']);
                if ($time && $start && abs($time-$start)<=1800) $related[]=$peer['observation'];
            }
            usort($related,fn($a,$b)=>strcmp($a['time'],$b['time']));
            $auth['related']=$related;
            foreach ($links[$log['id']] as $id) {
                $cases[$id]['unauthorized']=$auth;
                $cases[$id]['asset']=$auth['host'] ?: ($cases[$id]['asset'] ?? '');
                $cases[$id]['user']=$auth['account'] ?: ($cases[$id]['user']??'');
                $cases[$id]['ip']=$auth['sourceIp'] ?: ($cases[$id]['ip']??'');
            }
        }
        // Older or manually entered cases may carry their evidence only in the description.
        foreach ($cases as $id=>$case) {
            if (($case['category']??'')!=='Unauthorized Access' || isset($case['unauthorized']['observation'])) continue;
            $message=trim($case['summary']??'') ?: trim($case['description']??'');
            $data=$case['unauthorized']??[];
            $parsed=self::parse(['title'=>$case['title']],[
                'hostname'=>$case['asset']??'', 'username'=>$case['user']??'', 'sourceIp'=>$case['ip']??'',
                'id'=>$id, 'timestamp'=>($case['detectedAt']??'') ?: $case['created']
            ],$message,[]);
            $auth=array_replace($parsed,array_filter($data,fn($v)=>$v!==null && $v!=='' && $v!=='Not recorded'));
            $auth['observation']['ip']=$auth['sourceIp'];
            $auth['observation']['account']=$auth['account'];
            $cases[$id]['unauthorized']=$auth;
        }
    }

    public static function appendEvidence(array $old,mixed $next,array $u,bool $creation=false): array {
        ValidateRequest::check(is_array($next) && array_is_list($next) && array_slice($next,0,count($old))==$old,'Existing evidence must be retained.');
        foreach(array_slice($next,count($old)) as $file) {
            ValidateRequest::check(is_array($file),'Invalid evidence.');
            $old[]=(new Evidence($file,$creation))->uploadedBy($u);
        }
        return $old;
    }
}
