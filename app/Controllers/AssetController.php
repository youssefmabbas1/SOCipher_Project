<?php
declare(strict_types=1);

final class AssetController extends BaseController
{
    public function index(): array {
        return (new AssetModel($this->db))->inventory();
    }
}
