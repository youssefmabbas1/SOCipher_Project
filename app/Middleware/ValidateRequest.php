<?php
declare(strict_types=1);

final class ValidateRequest
{
    public static function check(mixed $condition,string $error,int $code=400): void {
        if (!$condition) throw new DomainException($error,$code);
    }

    public static function body(string $method): array {
        if (!in_array($method,['POST','PUT'],true)) return [];
        self::check(str_starts_with($_SERVER['CONTENT_TYPE'] ?? '','application/json'),'JSON body required.',415);
        $raw=file_get_contents('php://input',false,null,0,32*1024*1024+1);
        self::check($raw!==false && strlen($raw)<=32*1024*1024,'Request too large.',413);
        $body=json_decode($raw,true,512,JSON_BIGINT_AS_STRING);
        self::check(json_last_error()===JSON_ERROR_NONE && is_array($body),'Invalid JSON body.');
        return $body;
    }

    public static function command(array $body,int $uid): array {
        $name=$body['name']??null;
        $args=$body['args']??[];
        self::check(is_string($name) && is_array($args) && array_is_list($args),'Invalid command.');
        self::check(!isset($body['userId']) || (string)$body['userId']===(string)$uid,'Session changed. Reload this page.',409);
        return [$name,$args];
    }
}
