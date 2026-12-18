<?php
declare(strict_types=1);

final class UserModel
{
    public function __construct(private readonly Database $db) {}

    public function accounts(): array {
        return $this->db->rows('SELECT id,name,email,role_name AS role,team,approval_status AS status FROM users ORDER BY id');
    }

    public function approved($uid): ?array {
        $actor=$this->db->rows("SELECT id,name,email,team,role_name AS role,approval_status AS status FROM users WHERE id=? AND approval_status='approved'",[$uid])[0]??null;
        return $actor;
    }

    public function credentials(string $email): ?array {
        return $this->db->rows('SELECT id,approval_status,password_hash FROM users WHERE email=?',[$email])[0]??null;
    }
    public function register($name,$email,$role,$hash): void {
        $this->db->rows("INSERT INTO users(name,email,role_name,team,approval_status,password_hash) VALUES(?,?,?,'Security Operations','pending',?)",[$name,$email,$role,$hash]);
    }
    public function lockAccounts(): void {
        $this->db->rows('SELECT id FROM users ORDER BY id FOR UPDATE');
    }

    public function password(int $id): string {
        return $this->db->rows('SELECT password_hash FROM users WHERE id=?',[$id])[0]['password_hash'];
    }

    public function setPassword(int $id,string $hash): void {
        $this->db->rows('UPDATE users SET password_hash=? WHERE id=?',[$hash,$id]);
    }

    public function profile(int $id,string $name,string $team,string $email): void {
        $this->db->rows('UPDATE users SET name=?,team=?,email=? WHERE id=?',[$name,$team,$email,$id]);
    }

    public function approve(int $id): void {
        $this->db->rows("UPDATE users SET approval_status='approved' WHERE id=?",[$id]);
    }

    public function changeRole(int $id,string $role): void {
        $this->db->rows('UPDATE users SET role_name=? WHERE id=?',[$role,$id]);
    }

    public function delete(int $id): void {
        $this->db->rows('DELETE FROM users WHERE id=?',[$id]);
    }
}
