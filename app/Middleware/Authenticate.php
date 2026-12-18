<?php
declare(strict_types=1);

final class Authenticate
{
    public static function start(): void {
        // CGI may ignore command-line ini options on requests with a query string.
        $directory=getenv('SOCIPHER_SESSION_DIR');
        if ($directory) session_save_path($directory);
        session_name('socipher_php');
        ValidateRequest::check(session_start(['use_strict_mode'=>1,'use_only_cookies'=>1,'cookie_httponly'=>1,'cookie_samesite'=>'Lax',
            'cookie_path'=>'/','cookie_secure'=>!empty($_SERVER['HTTPS'])]),'PHP cannot save sessions.',503);
    }

    public static function user(UserModel $users): array {
        $actor=$users->approved((int)($_SESSION['uid']??0));
        ValidateRequest::check($actor,'Sign in required.',401);
        return $actor;
    }
}
