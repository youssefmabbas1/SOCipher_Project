<?php
declare(strict_types=1);

final class ValidateSettings
{
    public const LEVELS=['Critical','High','Medium','Low'];

    public static function hours(array $input): array {
        $hours=[];
        foreach(self::LEVELS as $level) {
            $value=$input[$level]??null;
            ValidateRequest::check(is_numeric($value) && $value>0 && $value<=8760,'Invalid SLA hours for '.$level.'.');
            $hours[$level]=(float)$value;
        }
        return $hours;
    }

    public static function general(array $input): array {
        $name=trim($input['app_name']??'');
        $zone=$input['timezone']??'';
        ValidateRequest::check($name!=='' && mb_strlen($name)<=40,'Enter an application name up to 40 characters.');
        ValidateRequest::check(in_array($zone,DateTimeZone::listIdentifiers(),true),'Choose a valid timezone.');
        return ['app_name'=>$name,'timezone'=>$zone];
    }
}
