<?php
declare(strict_types=1);

final class ValidateEvidence
{
    public static function validate(array $file,bool $creation=false): array {
        $url=$file['dataUrl']??'';
        ValidateRequest::check(is_string($url) && preg_match('#^data:(image/(?:png|jpeg|webp|gif)|application/(?:pdf|json|xml)|text/(?:plain|xml|csv)|message/rfc822);base64,#',$url,$m),'Unsupported attachment.');
        $largeImage=$creation && in_array($m[1],['image/png','image/jpeg'],true);
        $bytes=base64_decode(substr($url,strlen($m[0])),true);
        ValidateRequest::check($bytes!==false && strlen($bytes)>0 && strlen($bytes)<=($largeImage?5*1024*1024:512000),$largeImage?'Invalid image or file over 5 MB.':'Invalid evidence or file over 500 KB.');
        if(str_starts_with($m[1],'image/'))ValidateRequest::check((@getimagesizefromstring($bytes)['mime']??'')===$m[1],'Invalid image.');
        return [$url,$m[1],strlen($bytes)];
    }
}
