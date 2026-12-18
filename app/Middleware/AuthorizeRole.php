<?php
declare(strict_types=1);

const L1='SOC 1 Analyst', L2='SOC 2 Analyst', MANAGER='SOC Manager';

final class AuthorizeRole
{
    public static function permit(array $actor,string ...$roles): void {
        ValidateRequest::check(in_array($actor['role'],$roles,true),'Your role cannot perform this action.',403);
    }

    public static function folder(string $role): string {
        return match($role) { L1=>'SOC1', L2=>'SOC2', MANAGER=>'Manager' };
    }
}
