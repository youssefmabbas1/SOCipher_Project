<?php
declare(strict_types=1);

final class EndpointAdapter extends LabAdapter
{
    private const VERIFICATION = [
        'Block sender domain'=>'smtp-rejection','Quarantine email'=>'mailbox-file-move',
        'Reset password'=>'identity-password-change','Secure account with MFA'=>'identity-mfa-challenge',
        'Block account'=>'identity-login-denial','Revoke active sessions'=>'identity-session-denial',
    ];

    public function __construct(public readonly string $endpoint) {
        $variable = match ($endpoint) {
            'endpoint-01' => 'SIM_ENDPOINT_01_URL',
            'endpoint-02' => 'SIM_ENDPOINT_02_URL',
        };
        parent::__construct($variable, 'http://sim-'.$endpoint.':4200', 'Docker lab endpoint is not configured.');
    }

    public function prepareLabEmail(string $id, string $sender, string $subject): array {
        return $this->prepare(['resourceId'=>$id, 'sender'=>$sender, 'subject'=>mb_substr($subject, 0, 120)], $id, true);
    }

    public function prepareLabAccount(string $id, string $account): array {
        return $this->prepare(['resourceId'=>$id, 'target'=>$account], $account, false);
    }

    private function prepare(array $payload, string $target, bool $mail): array {
        $endpoint = $this->endpoint;
        $resourceId = $payload['resourceId'];
        $reply = $this->call('prepare', $payload);
        $proof=is_array($reply['evidence']??null)?$reply['evidence']:[];
        $verification=$reply['verification']??'';
        $verified=$this->matches($reply,$endpoint,$resourceId,$target) && ($reply['prepared']??false)===true;
        if ($mail) {
            $message=$proof['message']??$proof;
            $verified=$verified && is_array($message) && ($message['id']??'')===$resourceId &&
                ($message['checksumVerified']??false)===true &&
                in_array($message['status']??'',['delivered','quarantined'],true) &&
                in_array($verification,['smtp-delivery-and-mailbox-file','mailbox-file-present'],true) &&
                ($verification==='mailbox-file-present'||(($proof['smtp']['code']??0)===250&&($proof['smtp']['stage']??'')==='DATA'));
        } else {
            $account=$proof['account']??[];
            $verified=$verified && ($account['username']??'')===$target &&
                in_array($verification,['identity-login-session','existing-lab-identity'],true) &&
                ($verification==='existing-lab-identity'||(($proof['login']['code']??0)===200&&($proof['session']['code']??0)===200));
        }
        $message=$verified
            ? ($mail?'Lab email prepared':'Lab account prepared').' and verified on '.$endpoint.' ('.$target.')'
            : 'Lab preparation not verified: '.$this->message($reply);
        return ['verified'=>$verified, 'verification'=>$verified ? $verification : null,
            'evidence'=>$proof, 'message'=>$message];
    }

    public function quarantineEmail(string $id, string $target): array {
        return $this->perform('Quarantine email', $id, $target);
    }

    public function blockSenderDomain(string $id, string $target): array {
        return $this->perform('Block sender domain', $id, $target);
    }

    public function resetPassword(string $id, string $target): array {
        return $this->perform('Reset password', $id, $target);
    }

    public function enableMfa(string $id, string $target): array {
        return $this->perform('Secure account with MFA', $id, $target);
    }

    public function blockAccount(string $id, string $target): array {
        return $this->perform('Block account', $id, $target);
    }

    public function revokeActiveSessions(string $id, string $target): array {
        return $this->perform('Revoke active sessions', $id, $target);
    }

    private function perform(string $action, string $resourceId, string $target): array {
        $endpoint = $this->endpoint;
        $operationId=hash('sha256',$resourceId.'|'.$action.'|'.$target);
        $reply=$this->call('actions',['action'=>$action,'target'=>$target,'resourceId'=>$resourceId,'operationId'=>$operationId]);
        $proof=is_array($reply['evidence']??null)?$reply['evidence']:[];
        $verified=$this->matches($reply,$endpoint,$resourceId,$target)&&($reply['action']??'')===$action&&
            ($reply['verification']??'')===self::VERIFICATION[$action]&&$this->proof($action,$proof);
        $message=$verified
            ? $action.' — '.$target.' — '.$endpoint.' — '.$this->summary($action,$proof)
            : $action.' not verified on '.$endpoint.': '.$this->message($reply);
        return ['verified'=>$verified, 'success'=>$verified,
            'verification'=>$verified ? self::VERIFICATION[$action] : null,
            'evidence'=>$proof, 'message'=>$message];
    }

    private function matches(array $reply,string $endpoint,string $resourceId,string $target): bool
    {
        return ($reply['success']??false)===true&&($reply['verified']??false)===true&&($reply['endpoint']??'')===$endpoint&&
            ($reply['environment']??'')==='simulation'&&($reply['resourceId']??'')===$resourceId&&($reply['target']??'')===$target;
    }
    private function proof(string $action,array $p): bool
    {
        return match($action) {
            'Quarantine email'=>($p['after']['status']??'')==='quarantined'&&($p['after']['inMailbox']??null)===false&&
                ($p['after']['inQuarantine']??false)===true&&($p['after']['checksumVerified']??false)===true&&
                !empty($p['before']['checksum'])&&($p['before']['checksum']??'')===($p['after']['checksum']??null),
            'Block sender domain'=>($p['after']['stage']??'')==='MAIL FROM'&&($p['after']['code']??0)===550&&($p['policyBlocked']??false)===true,
            'Reset password'=>($p['oldPasswordLogin']['code']??0)===401&&($p['oldPasswordLogin']['reason']??'')==='invalid_credentials'&&
                ($p['newPasswordLogin']['code']??0)===200&&($p['oldSession']['code']??0)===401&&
                ($p['after']['passwordVersion']??0)===($p['before']['passwordVersion']??0)+1,
            'Secure account with MFA'=>($p['passwordOnly']['code']??0)===401&&($p['passwordOnly']['reason']??'')==='mfa_required'&&
                ($p['incorrectOtp']['code']??0)===401&&($p['validOtp']['code']??0)===200&&($p['after']['mfaEnabled']??false)===true,
            'Revoke active sessions'=>($p['sessionBefore']['code']??0)===200&&($p['sessionAfter']['code']??0)===401&&
                ($p['after']['activeSessions']??-1)===0&&($p['revokedSessions']??0)>0,
            'Block account'=>($p['loginAfter']['code']??0)===403&&($p['loginAfter']['reason']??'')==='account_blocked'&&
                ($p['after']['enabled']??true)===false&&($p['after']['activeSessions']??-1)===0,
            default=>false
        };
    }
    private function summary(string $action,array $p): string
    {
        return match($action) {
            'Quarantine email'=>'Verified physical .eml move to quarantine; original checksum unchanged',
            'Block sender domain'=>'Verified SMTP MAIL FROM rejection (550)',
            'Reset password'=>'Verified old password rejected (401), new password accepted (200), old session denied',
            'Secure account with MFA'=>'Verified password-only and incorrect OTP rejected; valid TOTP accepted',
            'Revoke active sessions'=>'Verified authenticated session denied (401); zero active sessions',
            'Block account'=>'Verified login blocked (403); zero active sessions',
            default=>'Verified'
        };
    }
    private function message(array $reply): string
    {
        $text=$reply['message']??($reply['evidence']['smtp']['text']??'No matching verified evidence; inspect the endpoint logs before retrying.');
        return mb_substr(is_string($text)?$text:'Endpoint verification failed.',0,350);
    }
}
