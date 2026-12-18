<?php
declare(strict_types=1);

final class AccessActionStrategy extends EndpointActionStrategy
{
    public function supportsAction(string $action): bool {
        return in_array($action, ['Prepare', 'Reset password', 'Secure account with MFA', 'Block account', 'Revoke active sessions'], true);
    }

    protected function perform(string $action, string $id, string $target): array {
        return match ($action) {
            'Reset password' => $this->endpoint->resetPassword($id, $target),
            'Secure account with MFA' => $this->endpoint->enableMfa($id, $target),
            'Block account' => $this->endpoint->blockAccount($id, $target),
            'Revoke active sessions' => $this->endpoint->revokeActiveSessions($id, $target),
        };
    }

    protected function prepare(array &$case, array $log, array $details, string $id): array {
        $target = $this->account($case, $log, $details['verifiedAccount'] ?? '');
        return $this->endpoint->prepareLabAccount($id, $target) + ['target'=>$target, 'senderKnown'=>true];
    }

    protected function target(string $action, array &$case, array $log, array $details, array $prep): string {
        $target = $this->account($case, $log, $details['verifiedAccount'] ?? '');
        ValidateRequest::check(($prep['target'] ?? '') === $target,
            'Prepared identity differs from the incident account; reopen and prepare the correct resource.', 409);
        return $target;
    }

    private function account(array &$case,array $log,mixed $verified): string
    {
        if (!$log) {
            $manual=[$case['id']=>$case];$logs=[];EvidenceController::enrich($logs,$manual,[],[]);
            $observed=$manual[$case['id']]['unauthorized']['account']??'';
        } else $observed=$log['unauthorized']['account']??'';
        foreach ([$observed,$case['user']??'', $case['authPlaybook']['verifiedAccount']??''] as $candidate) {
            if ($this->validAccount($candidate)) return trim($candidate);
        }
        ValidateRequest::check($this->validAccount($verified),'No account identified; specify a verified lab account.');
        $account=trim($verified);
        ValidateIncident::fields($case,['authPlaybook'=>['verifiedAccount'=>$account]],false);
        $case['authPlaybook']['verifiedAccount']=$account;
        return $account;
    }
    private function validAccount(mixed $value): bool
    {
        return is_string($value) && (bool)preg_match('~^[\p{L}\p{N}_.@+\x{005c}-]{1,128}$~uD',trim($value))
            && !preg_match('/^(unknown|none|null|-|n\/a|not recorded)$/i',trim($value));
    }
}
