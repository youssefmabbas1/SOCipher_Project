<?php
declare(strict_types=1);

date_default_timezone_set('UTC'); // Audit records and database timestamps use UTC.
ini_set('display_errors','0');
header('Cache-Control: no-store');
header('X-Content-Type-Options: nosniff');
header('X-Frame-Options: DENY');
header('Referrer-Policy: same-origin');
header('Permissions-Policy: camera=(), microphone=(), geolocation=()');
// All JavaScript comes from the shipped application. Inline CSS remains supported
// for the existing dashboards; blob: is used solely for attachment previews.
header("Content-Security-Policy: default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; " .
    "img-src 'self' data: blob:; font-src 'self' data:; connect-src 'self'; " .
    "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; frame-src blob:; form-action 'self'");
spl_autoload_register(static function(string $class): void {
    foreach (['Config','Controllers','Models','Models/Entities','Models/Strategies','Models/Adapters','Middleware','Routes','Models/Clock'] as $folder) {
        $file=dirname(__DIR__)."/$folder/$class.php";
        if (is_file($file)) { require_once $file; return; }
    }
});
require_once dirname(__DIR__).'/Middleware/AuthorizeRole.php';

$path=parse_url($_SERVER['REQUEST_URI'],PHP_URL_PATH);
$page=str_starts_with($path,'/Views/');
try {
    if ($path==='/api.php') {
        $path=$_GET['route']??'';
        ValidateRequest::check(is_string($path) && str_starts_with($path,'/api/'),'Unknown endpoint.',404);
    }
    $method=$_SERVER['REQUEST_METHOD'];
    $body=ValidateRequest::body($method);
    Authenticate::start();
    $db=new Database();
    $router=new Router($db);
    $router->dispatch($method,$path,$_GET,$body);
} catch (Throwable $error) {
    if (isset($db) && $db->inTransaction()) $db->rollBack();
    if ($error instanceof DomainException) {
        $code=$error->getCode();
        $message=$error->getMessage();
    } elseif ($error instanceof PDOException && ($error->errorInfo[1]??0)===1062) {
        $code=409;
        $message='Record already exists. Refresh this page.';
    } elseif ($error instanceof TypeError && !$page && in_array($_SERVER['REQUEST_METHOD'],['POST','PUT'],true)) {
        error_log('SOCipher input: '.$error->getMessage());
        $code=400;
        $message='Invalid request fields.';
    } else {
        error_log('SOCipher: '.$error->getMessage());
        $code=503;
        $message='Check XAMPP MySQL, app/Config/Database.php and the database installation.';
    }
    if ($page && $code===401) {
        header('Location: /Views/Auth/login.php',true,302);
        exit;
    }
    http_response_code($code);
    if ($page) {
        header('Content-Type: text/html; charset=utf-8');
        $errorContext=isset($router)?$router->pageErrorContext():['actor'=>null,'appName'=>'SOCipher'];
        require __DIR__.'/Partials/page-error.php';
    } else BaseController::respond(['error'=>$message]);
}
