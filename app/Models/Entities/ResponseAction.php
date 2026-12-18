<?php
declare(strict_types=1);

final class ResponseAction
{
    public function __construct(
        public readonly string $message,
        private readonly array $changes,
        private readonly bool $recordAction = true
    ) {}

    public function recordResult(array $case): array {
        $case = array_replace($case, $this->changes);
        if ($this->recordAction && $this->message !== '') $case['actionsTaken'][] = $this->message;
        return $case;
    }
}
