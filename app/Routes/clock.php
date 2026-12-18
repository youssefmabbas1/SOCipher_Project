<?php
declare(strict_types=1);

if (PHP_SAPI!=='cli') {http_response_code(403);exit;}
date_default_timezone_set('UTC');
require_once dirname(__DIR__).'/Config/Database.php';
require_once dirname(__DIR__).'/Models/Clock/AlertClock.php';
try {
    if ($argc>3) throw new InvalidArgumentException('Usage: clock.php status|pause|resume|interval 30|60|tick');
    $operation=$argv[1]??'status';
    $clock=new AlertClock(new Database());
    if ($operation==='tick') {
        if ($argc!==2) throw new InvalidArgumentException('Usage: clock.php tick');
        $result=$clock->releaseNextAlert();
    } else {
        $clock->ensureArrivalColumn();
        $result=$clock->control($operation,$argv[2]??null);
    }
    echo json_encode($result,JSON_THROW_ON_ERROR).PHP_EOL;
} catch (Throwable $e) {
    fwrite(STDERR,'Clock: '.$e->getMessage().PHP_EOL);
    exit(1);
}
