<?php
declare(strict_types=1);

abstract class LabAdapter
{
    private readonly string $apiUrl;
    private readonly string $token;

    protected function __construct(string $variable, string $expectedUrl, string $error) {
        $this->apiUrl = rtrim((string)getenv($variable), '/');
        $this->token = (string)getenv('SIMULATION_API_TOKEN');
        ValidateRequest::check($this->apiUrl === $expectedUrl && strlen($this->token) >= 32
            && !preg_match('/[\r\n]/', $this->token), $error, 503);
    }

    protected function call(string $operation, array $payload, int $timeout = 20): array
    {
        $context=stream_context_create(['http'=>[
            'method'=>'POST','header'=>"Content-Type: application/json\r\nAuthorization: Bearer {$this->token}\r\n",
            'content'=>json_encode($payload,JSON_THROW_ON_ERROR|JSON_INVALID_UTF8_SUBSTITUTE),
            'timeout'=>$timeout,'ignore_errors'=>true,'follow_location'=>0
        ]]);
        $raw=@file_get_contents($this->apiUrl.'/'.$operation,false,$context);
        if (!is_string($raw)||strlen($raw)>65536) return ['message'=>'Endpoint did not return valid evidence; inspect the lab logs.'];
        $reply=json_decode($raw,true);
        return is_array($reply)?$reply:['message'=>'Invalid endpoint response.'];
    }
}
