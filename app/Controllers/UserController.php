<?php
declare(strict_types=1);

final class UserController extends BaseController
{
    public function changePassword(array $actor,string $current,string $next): bool {
        $users=new UserModel($this->db);
        ValidateRequest::check(password_verify($current,$users->password($actor['id'])),'Current password is incorrect.');
        $users->setPassword($actor['id'],ValidateAccount::validPassword($next));
        return true;
    }

    public function updateProfile(array $actor,array $fields): array {
        $name=trim($fields['name']??$actor['name']);
        $team=trim($fields['team']??$actor['team']);
        ValidateRequest::check($name && $team,'Enter your name and team.');
        $users=new UserModel($this->db);
        $users->profile($actor['id'],$name,$team,ValidateAccount::validEmail($fields['email']??$actor['email']));
        return $users->approved($actor['id']);
    }

    public function manage(array $actor,string $action,array $args): array {
        AuthorizeRole::permit($actor,MANAGER);
        ValidateRequest::check(in_array($action,['approveUser','resetPassword','updateAnalystAccount','deleteAnalystAccount'],true),
            'Unknown account operation.',404);
        $users=new UserModel($this->db);
        $notices=new NotificationModel($this->db);
        $id=(int)($args[0]??0);
        $target=array_column($users->accounts(),null,'id')[$id]??null;
        ValidateRequest::check($target && $target['role']!==MANAGER,'Choose an analyst account.');
        $expected=match($action){'deleteAnalystAccount'=>$args[1]??null,'updateAnalystAccount'=>$args[2]??null,default=>null};
        if ($expected) ValidateRequest::check($expected['role']===$target['role'] && $expected['status']===$target['status'],'Account changed. Refresh and retry.',409);
        switch($action) {
            case 'approveUser':
                $users->approve($id);
                $notices->notice($id,'Account approved','Your account is approved.',null,'approval','profile');
                break;
            case 'resetPassword':
                $users->setPassword($id,ValidateAccount::validPassword($args[1]??''));
                $notices->notice($id,'Password reset','Your manager reset your password.',null,'account','profile');
                break;
            case 'updateAnalystAccount':
                $role=$args[1]['role']??'';
                ValidateAccount::analystRole($role);
                $users->changeRole($id,$role);
                break;
            case 'deleteAnalystAccount':
                $this->releaseAssignments($actor,$id);
                $users->delete($id);
                return $target;
        }
        return array_column($users->accounts(),null,'id')[$id];
    }

    private function releaseAssignments(array $actor,int $id): void {
        $controller=new IncidentController($this->db);
        foreach((new IncidentModel($this->db))->incidents() as $item) {
            $old=$item;
            foreach(['assignedUserId','l1OwnerUserId','reporterUserId','escalatedByUserId'] as $key) {
                if (($item[$key]??null)==$id) $item[$key]=null;
            }
            if ($item==$old) continue;
            if ($old['assignedUserId']==$id) {
                $item['assigned']='';
                $item['assignmentStatus']='Awaiting Manager Assignment';
            }
            $controller->persist($item,$old,$actor,'deleteAnalystAccount','Analyst account removed');
        }
    }
}
