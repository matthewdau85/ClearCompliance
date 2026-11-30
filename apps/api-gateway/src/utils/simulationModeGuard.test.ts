import { describe, expect, it } from 'vitest';
import { assertSimulationModeEnabled } from './simulationModeGuard.js';

describe('assertSimulationModeEnabled', () => {
  it('allows simulation mode in production', () => {
    expect(() => assertSimulationModeEnabled(true, 'production')).not.toThrow();
  });

  it('allows simulation mode to be disabled only in automated tests', () => {
    expect(() => assertSimulationModeEnabled(false, 'test')).not.toThrow();
  });

  it.each(['development', 'production'])(
    'rejects non-test startup when simulation mode is disabled (%s)',
    (nodeEnv) => {
      expect(() => assertSimulationModeEnabled(false, nodeEnv)).toThrow(
        'SIMULATION_MODE must remain ON outside automated tests',
      );
    },
  );
});
