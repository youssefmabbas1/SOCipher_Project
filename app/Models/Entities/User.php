<?php
declare(strict_types=1);

final class User
{
    public function __construct(
        public readonly int $id,
        public readonly string $name,
        private readonly string $role,
        private readonly string $status
    ) {}

    public static function fromAccount(array $row): self {
        return new self((int)$row['id'], $row['name'], $row['role'], $row['status']);
    }

    public function hasRole(string $role): bool {
        return $this->role === $role;
    }

    public function canReceiveIncident(): bool {
        return $this->hasRole(L2) && $this->status === 'approved';
    }
}
