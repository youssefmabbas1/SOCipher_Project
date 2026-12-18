<?php
declare(strict_types=1);

final class PhishingActionStrategy extends EndpointActionStrategy
{
    public function supportsAction(string $action): bool {
        return in_array($action, ['Prepare', 'Quarantine email', 'Block sender domain'], true);
    }

    protected function perform(string $action, string $id, string $target): array {
        return match ($action) {
            'Quarantine email' => $this->endpoint->quarantineEmail($id, $target),
            'Block sender domain' => $this->endpoint->blockSenderDomain($id, $target),
        };
    }

    protected function prepare(array &$case, array $log, array $details, string $id): array {
        [$sender, $known] = $this->sender($case, $log);
        $subject = $log['phishing']['subject'] ?? $case['phishing']['subject'] ?? $case['title'];
        $reply = $this->endpoint->prepareLabEmail($id, $sender, (string)$subject);
        if ($reply['verified'] && !$known) $reply['message'] .= ' — unidentified sender; quarantine only.';
        return $reply + ['target'=>$id, 'senderKnown'=>$known];
    }

    protected function target(string $action, array &$case, array $log, array $details, array $prep): string {
        if ($action === 'Quarantine email') return $prep['resourceId'];
        [$sender, $known] = $this->sender($case, $log);
        ValidateRequest::check($known && ($prep['senderKnown'] ?? false),
            'No recorded sender domain; only quarantine is available for this lab replica.');
        return strtolower(substr($sender, strrpos($sender, '@') + 1));
    }

    private function sender(array $case,array $log): array
    {
        $value=$log['phishing']['sender']??($case['phishing']['sender']??'');
        if (is_string($value)&&preg_match('/@((?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63})(?![a-z0-9.-])/i',$value,$domain)) {
            // Use a harmless lab envelope with the observed domain. No real messages are sent.
            return ['fixture@'.strtolower($domain[1]),true];
        }
        return ['unknown@unidentified.example.test',false];
    }
}
