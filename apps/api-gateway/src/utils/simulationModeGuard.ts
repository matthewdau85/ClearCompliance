/**
 * Fail closed when a non-test API process attempts to disable simulation mode.
 * Live payments, PayTo and ATO/SBR access must not be activated by configuration
 * alone; require a reviewed code change after regulatory and operational approval.
 */
export function assertSimulationModeEnabled(simulationMode: boolean, nodeEnv: string): void {
  if (!simulationMode && nodeEnv !== 'test') {
    throw new Error(
      'FATAL: SIMULATION_MODE must remain ON outside automated tests. ' +
        'Live payment, PayTo and ATO/SBR functionality is not approved for this product.',
    );
  }
}
