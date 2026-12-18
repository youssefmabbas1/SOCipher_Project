import {InvestigationStrategy} from './InvestigationStrategy.js';

export class UnauthorizedAccessStrategy extends InvestigationStrategy {
  constructor() { super('Unauthorized Access'); }
}
