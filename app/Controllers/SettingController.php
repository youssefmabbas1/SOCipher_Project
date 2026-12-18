<?php
declare(strict_types=1);

final class SettingController extends BaseController
{
    public function read(): array {
        $values=(new SettingModel($this->db))->load();
        $hours=[];
        foreach(ValidateSettings::LEVELS as $level) $hours[$level]=$values['sla_'.strtolower($level)]??null;
        return ValidateSettings::general($values)+['sla'=>ValidateSettings::hours($hours)];
    }

    public function update(array $actor,array $input): array {
        $values=ValidateSettings::general($input);
        (new SettingModel($this->db))->update($values,$actor['id']);
        return $values;
    }
}
