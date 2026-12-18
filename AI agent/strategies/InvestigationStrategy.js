import {loadPlaybook} from '../playbooks/loader.js';

/** Contract for the existing category playbooks. No independent policy decisions. */
export class InvestigationStrategy {
  constructor(category) { if (new.target === InvestigationStrategy) throw new TypeError('Choose a concrete investigation strategy'); this.category = category; }
  loadPlaybook() { return loadPlaybook(this.category); }
}
