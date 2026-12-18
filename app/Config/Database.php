<?php
declare(strict_types=1);

final class Database extends PDO
{
    public readonly string $name;

    public function __construct() {
        $config = [
            'host'=>getenv('DB_HOST') ?: '127.0.0.1',
            'port'=>(int)(getenv('DB_PORT') ?: 3306),
            'database'=>getenv('DB_NAME') ?: 'socipher_data',
            'user'=>getenv('DB_USER') ?: 'root',
            'password'=>getenv('DB_PASS') ?: '',
        ];
        $this->name=$config['database'];
        parent::__construct("mysql:host={$config['host']};port={$config['port']};dbname={$config['database']};charset=utf8mb4",
            $config['user'],$config['password'],[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,
            PDO::ATTR_EMULATE_PREPARES=>false,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC,
            PDO::MYSQL_ATTR_MULTI_STATEMENTS=>false]);
        $this->exec("SET time_zone = '+00:00'");
    }

    // SQL identifiers cannot be bound as values: accept only explicit server-owned names.
    public static function identifier(string $name,array $allowlist): string {
        if (!in_array($name,$allowlist,true)) throw new DomainException('Unknown database field.',400);
        return '`'.$name.'`';
    }

    public function rows(string $sql, array $params=[]): array {
        $stmt=$this->prepare($sql);
        $stmt->execute($params);
        return $stmt->columnCount() ? $stmt->fetchAll() : [];
    }
}
