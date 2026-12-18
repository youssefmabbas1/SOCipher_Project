<?php
declare(strict_types=1);

final class AuthorizeIncident
{
    public static function active(array $case): bool {
        return !in_array($case['status'],['Resolved','Closed'],true);
    }

    public static function inTierTwo(array $case): bool {
        return !empty($case['escalationTarget']) || !empty($case['escalatedAt']) || !empty($case['escalatedByUserId'])
            || in_array($case['status'],['Assigned','Escalated','Escalated to Manager'],true);
    }

    public static function owner(array $actor,array $case): bool {
        $id=filter_var($actor['id']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        $assigned=filter_var($case['assignedUserId']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]]);
        return $id!==false && $assigned!==false && $assigned===$id && self::active($case)
            && ($actor['role']!==L1 || empty($case['escalationTarget']));
    }

    public static function canExecuteResponse(array $actor,array $case): bool {
        return ($actor['role']??null)===L2 && self::owner($actor,$case) && $case['status']!=='Escalated to Manager';
    }

    public static function visible(array $actor,array $case): bool {
        $id=(int)($actor['id']??0);
        if ($id<=0) return false;
        $assigned=filter_var($case['assignedUserId']??null,FILTER_VALIDATE_INT,['options'=>['min_range'=>1]])===$id;
        return match($actor['role']??''){
            MANAGER=>true,
            L2=>$assigned,
            L1=>self::active($case) || $assigned
                || (int)($case['reporterUserId']??0)===$id
                || (int)($case['resolvedByUserId']??0)===$id
                || (!empty($case['aiResolved']) && !self::inTierTwo($case)),
            default=>false
        };
    }

    public static function read(array $actor,?array $case): void {
        ValidateRequest::check($case && self::visible($actor,$case),'Incident not found.',404);
    }

    // Exclude event rows attached to a case outside this user's scope.
    public static function hiddenLogs(array $actor,array $cases): array {
        $hidden=[];
        foreach($cases as $item){
            if(!empty($item['logId']) && !self::visible($actor,$item))$hidden[$item['logId']]=true;
        }
        return $hidden;
    }

    public static function edit(array $actor,array $case,array $changes): void {
        self::read($actor,$case);
        ValidateRequest::check($actor['role']===MANAGER || self::owner($actor,$case),'Incident is read only.',403);
    }

    public static function assignment(array $case,?array $expected): void {
        if ($expected) ValidateRequest::check($expected['id']===$case['id'] && $expected['status']===$case['status']
            && $expected['assignedUserId']==$case['assignedUserId'],'Assignment changed. Refresh first.',409);
        ValidateRequest::check(self::active($case) && self::inTierTwo($case),'Select an active escalated incident.');
    }
}
