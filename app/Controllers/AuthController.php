<?php
declare(strict_types=1);

final class AuthController
{
    public function __construct(
        private readonly Database $db,
        private readonly UserModel $users,
        private readonly NotificationModel $notices
    ) {}

    public function login(array $body): array {
        $row = $this->users->credentials(trim($body['email'] ?? ''));
        ValidateRequest::check($row && password_verify($body['password'] ?? '', $row['password_hash']), 'Invalid email or password.', 401);
        ValidateRequest::check($row['approval_status'] === 'approved', 'Waiting for SOC manager approval.', 403);
        session_regenerate_id(true);
        $_SESSION['uid'] = $row['id'];
        $_SESSION['order'] = bin2hex(random_bytes(12));
        return $this->me();
    }

    public function me(): array {
        $user=Authenticate::user($this->users);
        $page='/Views/'.AuthorizeRole::folder($user['role']).'/dashboard.php';
        return ['authenticated'=>true,'user'=>$user,'home'=>$page];
    }

    public function register(array $body): array {
        $email = ValidateAccount::validEmail($body['email'] ?? '');
        $hash = ValidateAccount::validPassword($body['password'] ?? '');
        $name = trim($body['name'] ?? '');
        $role = $body['role'] ?? '';
        ValidateRequest::check($name!=='' && mb_strlen($name)<=255,'Enter your name.');
        ValidateAccount::analystRole($role);
        $this->db->beginTransaction();
        $this->users->register($name,$email,$role,$hash);
        $this->notices->managers('Account approval requested', "$name requested $role access.", null, 'approval');
        $this->db->commit();
        return ['ok'=>true,'pending'=>true];
    }

    public function logout(): array {
        $_SESSION = [];
        session_destroy();
        return ['ok'=>true];
    }
}
