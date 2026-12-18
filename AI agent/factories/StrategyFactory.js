import {NetworkAttackStrategy} from '../strategies/NetworkAttackStrategy.js';
import {PhishingStrategy} from '../strategies/PhishingStrategy.js';
import {UnauthorizedAccessStrategy} from '../strategies/UnauthorizedAccessStrategy.js';

/** Factory method. Categories exactly match the shipped incident taxonomy. */
export class StrategyFactory {
  static create(category) {
    switch (category) {
      case 'Network Attack': return new NetworkAttackStrategy();
      case 'Phishing': return new PhishingStrategy();
      case 'Unauthorized Access': return new UnauthorizedAccessStrategy();
      default: throw new Error('Unsupported playbook category');
    }
  }
}
