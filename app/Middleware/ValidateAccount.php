<?php
declare(strict_types=1);

final class ValidateAccount
{
    public static function validEmail($email): string {
        ValidateRequest::check(is_string($email),"Enter an email address.");
        $email=strtolower(trim($email));
        ValidateRequest::check(filter_var($email,FILTER_VALIDATE_EMAIL) && str_ends_with($email,'@socipher.local'),'Use a valid @socipher.local email address.');
        return $email;
    }

    public static function validPassword($p): string {
        ValidateRequest::check(is_string($p) && !str_contains($p,chr(0)) && strlen($p)>=8 && strlen($p)<=72 && preg_match('/[A-Z]/',$p) &&
            preg_match('/[a-z]/',$p) && preg_match('/\d/',$p) && preg_match('/[^A-Za-z0-9]/',$p),
            'Use 8–72 bytes with uppercase, lowercase, a number and a symbol.');
        return password_hash($p,PASSWORD_BCRYPT);
    }

    public static function analystRole(string $role): void {
        ValidateRequest::check(in_array($role,[L1,L2],true),'Choose an analyst role.');
    }
}
