<?php
declare(strict_types=1);

const STATES=['New','Assigned','Escalated','Under Investigation','Escalated to Manager','Resolved','Closed'];

final class ValidateIncident
{
    public static function workflowFields(array $actor,array $fields): void {
        ValidateRequest::check($actor['role']!==L2 || !array_intersect_key($fields,['severity'=>1,'status'=>1]),'Severity and status cannot be edited manually.',403);
    }

    public static function record(array $item): void {
        ValidateRequest::check(in_array($item['status'],STATES,true) && in_array($item['severity'],ValidateSettings::LEVELS,true),'Invalid status or severity.');
    }

    public static function fields(array $x,array $arg,bool $manager): void {
        $allowed=['notes','severity','status','summary','evidence','events','actionsTaken','findings','classification','resolution','investigationNotes','l1Notes','evidenceNotes','phishingPlaybook','phishPlaybook','authPlaybook','networkPlaybook','unauthorizedPlaybook','responseActions','responseResults','tier1'];
        if (array_key_exists('networkPlaybook',$arg)) {
            ValidateRequest::check(is_array($arg['networkPlaybook']),'Invalid network response.');
            foreach (['blockExecution','rateLimitExecution','ipBlocked','blockedSource'] as $field)
                ValidateRequest::check(($arg['networkPlaybook'][$field]??null)===($x['networkPlaybook'][$field]??null),
                    'Use the firewall action to change enforcement state.',403);
        }
        if(isset($arg['authPlaybook'])){
            ValidateRequest::check(is_array($arg['authPlaybook']),'Invalid access response.');
            $account=$arg['authPlaybook']['verifiedAccount']??null;
            if ($account!==null) ValidateRequest::check(is_string($account) && preg_match('/^[\p{L}\p{N}_.@+\\\\-]{1,128}$/uD',$account) && !preg_match('/^(unknown|none|null|-)$/i',$account),'Enter a verified account.');
        }
        if($manager)$allowed=array_merge($allowed,['managerNotes','managerDecisions','escalationSource','escalationTarget','resolvedAt','closedAt']);
        ValidateRequest::check(!array_diff(array_keys($arg),$allowed),'Use the dedicated workflow to change protected fields.');
        if(isset($arg['status'])&&!$manager)ValidateRequest::check(in_array($arg['status'],['New','Under Investigation']),'Use the escalation or resolution action.');
        foreach(['events','managerDecisions','managerNotes'] as $k)if(isset($arg[$k]))
            ValidateRequest::check(array_slice($arg[$k],0,count($x[$k]??[]))==($x[$k]??[]),'Refresh to get the latest history.',409);
        if (isset($arg['status']) && $manager && $arg['status']!==$x['status']) {
            ValidateRequest::check(in_array($arg['status'],['Assigned','Escalated','Under Investigation','Escalated to Manager','Resolved','Closed'],true),'Unsupported status.');
            if (in_array($arg['status'],['Assigned','Under Investigation'],true))
                ValidateRequest::check(!empty($x['assignedUserId']),'Assign the incident to an analyst first.');
        }
        if (isset($arg['status']) && $manager && in_array($arg['status'],['Closed','Resolved'],true)) {
            ValidateRequest::check(trim($arg['resolution']??$x['resolution']??'')!=='','Enter a resolution first.');
        }
        foreach (['events','managerDecisions','managerNotes','evidence','actionsTaken','findings'] as $key) {
            if (array_key_exists($key,$arg)) ValidateRequest::check(is_array($arg[$key]),'Invalid list field.');
        }
    }

    public static function changes(array $x,array $candidate,array $base): array {
        ValidateRequest::check(($base['id']??null)===$x['id'],'Missing baseline.');
        ValidateRequest::check(($base['status']??null)===$x['status'] && ($base['assignedUserId']??null)==$x['assignedUserId'],'Assignment changed. Refresh first.',409);
        $arg=[];
        foreach ($candidate as $key=>$value) {
            if (in_array($key,['updatedAt','phishing','network','unauthorized'],true) || ($base[$key]??null)===$value) continue;
            ValidateRequest::check(($base[$key]??null)==($x[$key]??null),'Incident changed. Refresh first.',409);
            $arg[$key]=$value;
        }
        return $arg;
    }
}
