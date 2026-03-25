import logger from '../observability/logger';
import { AppError } from './errors';

export class CircuitBreaker {
  private failureThreshold: number;
  private recoveryTimeout: number;
  private failures: number = 0;
  private state: 'CLOSED' | 'OPEN' | 'HALF_OPEN' = 'CLOSED';
  private nextAttempt: number = Date.now();

  constructor(failureThreshold = 3, recoveryTimeout = 10000) {
    this.failureThreshold = failureThreshold;
    this.recoveryTimeout = recoveryTimeout;
  }

  public async execute<T>(action: () => Promise<T>): Promise<T> {
    if (this.state === 'OPEN') {
      if (Date.now() > this.nextAttempt) {
        this.state = 'HALF_OPEN';
        logger.info('Circuit breaker shifted to HALF_OPEN state.');
      } else {
        throw new AppError('Circuit breaker is OPEN. Failing fast.', 503);
      }
    }

    try {
      const result = await action();
      this.reset();
      return result;
    } catch (error) {
      this.recordFailure();
      throw error;
    }
  }

  private recordFailure() {
    this.failures++;
    if (this.failures >= this.failureThreshold) {
      this.state = 'OPEN';
      this.nextAttempt = Date.now() + this.recoveryTimeout;
      logger.warn(`Circuit breaker shifted to OPEN state. Prevents requests for ${this.recoveryTimeout}ms.`);
    }
  }

  private reset() {
    if (this.state !== 'CLOSED') {
      logger.info('Circuit breaker shifted to CLOSED state.');
      this.state = 'CLOSED';
      this.failures = 0;
    }
  }
}
