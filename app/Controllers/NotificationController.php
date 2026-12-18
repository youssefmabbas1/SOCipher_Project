<?php
declare(strict_types=1);

final class NotificationController extends BaseController
{
    public function index(array $actor,?array $cases=null): array {
        $uid=$actor['id'];
        $notices=(new NotificationModel($this->db))->inbox($uid);
        if ($actor['role']!==MANAGER){
            $cases??=(new IncidentModel($this->db))->incidents();
            $notices=array_values(array_filter($notices,static function($n)use($actor,$cases){
                $key=$n['incidentId'];
                return !$key || (isset($cases[$key]) && AuthorizeIncident::visible($actor,$cases[$key]));
            }));
        }
        foreach ($notices as &$notice) {
            $notice['time']=BaseController::iso($notice['time']);
            $notice['read']=(bool)$notice['read'];
        }
        return $notices;
    }

    public function markRead(int $uid,string $id): bool {
        (new NotificationModel($this->db))->markRead($id,$uid);
        return true;
    }

    public function send(array $data): bool {
        ValidateRequest::check(!empty($data['recipientUserId']) && !empty($data['title']) && !empty($data['body']),'Missing notification fields.');
        (new NotificationModel($this->db))->notice($data['recipientUserId'],$data['title'],$data['body'],$data['incidentId']??null);
        return true;
    }
}
