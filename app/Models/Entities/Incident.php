<?php
declare(strict_types=1);

/**
 * One ticket is one incident. Typed workflow fields live here. The remaining
 * payload preserves category-specific evidence and optional agent fields.
 */
final class Incident
{
    private string $id;
    private string $status;
    private string $severity;
    private ?int $assignedUserId;
    private ?string $resolvedAt;

    public function __construct(private array $details) {
        $this->id = $details['id'];
        $this->status = $details['status'];
        $this->severity = $details['severity'];
        $this->assignedUserId = isset($details['assignedUserId']) ? (int)$details['assignedUserId'] : null;
        $this->resolvedAt = $details['resolvedAt'] ?? null;
    }

    public function toArray(): array {
        $fields = ['id'=>$this->id, 'status'=>$this->status, 'severity'=>$this->severity,
            'assignedUserId'=>$this->assignedUserId];
        if ($this->resolvedAt !== null || array_key_exists('resolvedAt',$this->details)) $fields['resolvedAt'] = $this->resolvedAt;
        return array_replace($this->details,$fields);
    }

    /** Changes have already passed the role and incident validators. */
    public function applyChanges(array $fields): void {
        $this->details = array_replace($this->toArray(), $fields);
        $this->status = $this->details['status'];
        $this->severity = $this->details['severity'];
        $this->assignedUserId = isset($this->details['assignedUserId']) ? (int)$this->details['assignedUserId'] : null;
        $this->resolvedAt = $this->details['resolvedAt'] ?? null;
    }

    public function assignTo(User $analyst, string $time): void {
        ValidateRequest::check($analyst->canReceiveIncident(), 'Select an approved SOC 2 analyst.');
        $this->assignedUserId = $analyst->id;
        $this->details['assigned'] = $analyst->name;
        $this->details['assignedAt'] = $time;
        $this->status = $this->details['assignmentStatus'] = 'Assigned';
        $this->details['escalationTarget'] = 'soc2';
    }

    public function requestAssignment(array $actor, string $reason, string $time): void {
        ValidateRequest::check(trim($reason) !== '', 'Enter an escalation reason.');
        $this->details['escalationTarget'] = 'soc2';
        $this->details['escalated'] = $actor['name'];
        $this->details['escalatedByUserId'] = $actor['id'];
        $this->details['escalatedAt'] = $time;
        $this->details['tier1'] = $this->details['escalationReason'] = trim($reason);
        $this->assignedUserId = null;
        $this->details['assigned'] = '';
        $this->details['assignmentStatus'] = 'Awaiting Manager Assignment';
        $this->status = 'Escalated';
    }

    public function startInvestigation(): void {
        ValidateRequest::check(in_array($this->status, ['Assigned','Escalated','New'], true),
            'This incident is no longer available for investigation.', 409);
        $this->status = 'Under Investigation';
    }

    public function escalateToManager(array $actor, string $reason, string $time): void {
        ValidateRequest::check(trim($reason) !== '', 'Enter an escalation reason.');
        $this->status = 'Escalated to Manager';
        $this->details['managerEscalationReason'] = trim($reason);
        $this->details['managerEscalatedBy'] = $actor['name'];
        $this->details['escalationTarget'] = 'manager';
        $this->details['escalationSource'] = 'SOC 2';
        $this->details['escalatedAt'] = $time;
    }

    public function resolve(array $actor, string $resolution, string $time): void {
        ValidateRequest::check(trim($resolution) !== '', 'Enter a resolution.');
        $this->status = 'Resolved';
        $this->details['resolution'] = trim($resolution);
        $this->resolvedAt = $time;
        $this->details['resolvedByUserId'] = $actor['id'];
    }

    public function closeUnassigned(string $time): void {
        ValidateRequest::check(!$this->assignedUserId, 'Incident already assigned.');
        $this->status = 'Closed';
        $this->details['closedAt'] = $time;
    }

}
