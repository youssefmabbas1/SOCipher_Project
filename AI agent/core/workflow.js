// The lab's ticket lifecycle is independent from report quality or model output.
export class SimulationWorkflow {
  decide(severity) {
    if (['Low','Medium'].includes(severity)) return 'resolve';
    if (['High','Critical'].includes(severity)) return 'escalate';
    return 'hold';
  }
  owns(incident) {
    return incident.aiCreated===true && !incident.assignedUserId &&
      !incident.escalationTarget && ['New','Under Investigation'].includes(incident.status);
  }
  describe(severity,passed) {
    return 'Simulation ticket '+(this.decide(severity)==='resolve'?'completed':'routed')+
      ' by original '+severity+' severity policy. '+(passed?'Investigation verified.':'Investigation not verified.')+
      ' Threat outcome remains unconfirmed. No external response performed.';
  }
}
export const workflow=new SimulationWorkflow();
