<?php
declare(strict_types=1);

abstract class BaseController
{
    public function __construct(protected readonly Database $db) {}

    public static function encode($value): string {
        return json_encode($value, JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE|JSON_UNESCAPED_SLASHES);
    }

    public static function unpackJson($s): array {
        return $s===null ? [] : (json_decode($s,true,512,JSON_THROW_ON_ERROR) ?? []);
    }

    public static function stamp(): string {return (new DateTimeImmutable())->format('Y-m-d\TH:i:s.v\Z');}

    public static function iso($d): string {return $d ? (new DateTimeImmutable($d))->format('Y-m-d\TH:i:s.v\Z') : '';}

    public static function respond(mixed $value): void {
        header('Content-Type: application/json; charset=utf-8');
        echo self::encode($value);
    }

    public static function escape(string $text): string {
        return htmlspecialchars($text,ENT_QUOTES|ENT_SUBSTITUTE|ENT_HTML5,'UTF-8');
    }
}
