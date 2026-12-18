<?php
declare(strict_types=1);

final class Evidence
{
    private readonly string $id;
    private readonly string $name;
    private readonly string $fileType;
    private readonly string $dataUrl;
    private readonly int $size;

    public function __construct(array $file, bool $creation) {
        [$this->dataUrl, $this->fileType, $this->size] = ValidateEvidence::validate($file, $creation);
        $this->id = bin2hex(random_bytes(16));
        $this->name = basename($file['name'] ?? 'Evidence');
    }

    public function uploadedBy(array $actor): array {
        return [
            'id'=>$this->id, 'name'=>$this->name, 'fileName'=>$this->name,
            'mimeType'=>$this->fileType, 'dataUrl'=>$this->dataUrl, 'size'=>$this->size,
            'uploadedAt'=>BaseController::stamp(), 'uploadedBy'=>$actor['name'], 'uploadedByUserId'=>$actor['id']
        ];
    }
}
