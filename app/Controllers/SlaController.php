<?php
declare(strict_types=1);

final class SlaController extends BaseController
{
    public static function deadline(array $incident,array $hours): string {
        $seconds=(int)round($hours[$incident['severity']]*3600);
        // Linked alerts use their first arrival time; standalone manual incidents use creation time.
        $start=($incident['detectedAt']??'') ?: $incident['created'];
        return gmdate('Y-m-d\TH:i:s\Z',strtotime($start)+$seconds);
    }

    public function update(array $actor,array $input): array {
        $hours=ValidateSettings::hours($input);
        $values=[];
        foreach($hours as $level=>$value) $values['sla_'.strtolower($level)]=$value;
        (new SettingModel($this->db))->update($values,$actor['id']);
        $model=new IncidentModel($this->db);
        $cases=new IncidentController($this->db);
        foreach($model->incidents() as $item) {
            if (in_array($item['status'],['Resolved','Closed'],true)) continue;
            $old=$item;
            $item['dueAt']=self::deadline($item,$hours);
            if (($old['dueAt']??null)!==$item['dueAt']) $cases->persist($item,$old,$actor,'updateSlaSettings','SLA updated');
        }
        return $hours;
    }
}
