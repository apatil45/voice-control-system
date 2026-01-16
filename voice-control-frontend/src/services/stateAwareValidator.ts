/**
 * State-aware command validation.
 * Checks if a command is redundant (already in desired state) and provides
 * context-aware feedback for drivers.
 */

import type { ParsedIntent, VehicleState, ValidationResult } from '../types';

/**
 * Check if a command is redundant (already in the desired state).
 * Returns validation result with appropriate feedback message.
 */
export function checkRedundantCommand(
  parsedIntent: ParsedIntent,
  vehicleState: VehicleState
): ValidationResult | null {
  if (!parsedIntent.success || !parsedIntent.intent) {
    return null;
  }

  const { intent, parameters = {} } = parsedIntent;

  // Check lights commands
  if (intent === 'lights') {
    const state = parameters.state;
    
    if (state === 'on' && vehicleState.lightsOn) {
      return {
        valid: false,
        reason: 'already_on',
        warningMessage: 'Lights are already on.',
      };
    }
    
    if (state === 'off' && !vehicleState.lightsOn) {
      return {
        valid: false,
        reason: 'already_off',
        warningMessage: 'Lights are already off.',
      };
    }
    
    if (state === 'high_beam' && vehicleState.highBeamOn) {
      return {
        valid: false,
        reason: 'already_on',
        warningMessage: 'High beam is already on.',
      };
    }
    
    if (state === 'hazards' && vehicleState.hazardsOn) {
      return {
        valid: false,
        reason: 'already_on',
        warningMessage: 'Hazard lights are already on.',
      };
    }
  }

  // Check wiper commands
  if (intent === 'wipers') {
    const status = parameters.status;
    const currentStatus = vehicleState.wiperStatus;
    
    // Handle increase/decrease commands
    if (status === 'increase') {
      if (currentStatus === 'high') {
        return {
          valid: false,
          reason: 'already_at_max',
          warningMessage: 'Wipers are already at maximum speed.',
        };
      }
      // Will be resolved to next level in App.tsx
    } else if (status === 'decrease') {
      if (currentStatus === 'off') {
        return {
          valid: false,
          reason: 'already_off',
          warningMessage: 'Wipers are already off.',
        };
      }
      // Will be resolved to previous level in App.tsx
    } else if (status === currentStatus) {
      return {
        valid: false,
        reason: 'already_' + status,
        warningMessage: `Wipers are already ${status}.`,
      };
    }
  }

  // Check indicator/turn signal commands
  if (intent === 'indicators') {
    const direction = parameters.direction;
    
    if (direction === 'left' && vehicleState.turnSignal === 'left') {
      return {
        valid: false,
        reason: 'already_on',
        warningMessage: 'Left turn signal is already on.',
      };
    }
    
    if (direction === 'right' && vehicleState.turnSignal === 'right') {
      return {
        valid: false,
        reason: 'already_on',
        warningMessage: 'Right turn signal is already on.',
      };
    }
    
    if (direction === null && vehicleState.turnSignal === null) {
      return {
        valid: false,
        reason: 'already_off',
        warningMessage: 'Turn signal is already off.',
      };
    }
  }

  // Check speed commands
  if (intent === 'throttle') {
    const action = parameters.action;
    
    if (action === 'increase' && vehicleState.speed >= 120) {
      return {
        valid: false,
        reason: 'already_at_max_speed',
        warningMessage: 'Already at maximum speed.',
      };
    }
  }

  if (intent === 'brake') {
    const action = parameters.action;
    
    if (action === 'full_stop' && vehicleState.speed === 0 && !vehicleState.isMoving) {
      return {
        valid: false,
        reason: 'already_stopped',
        warningMessage: 'Vehicle is already stopped.',
      };
    }
  }

  // Check steering commands
  if (intent === 'steer') {
    const direction = parameters.direction;
    
    if (direction === vehicleState.direction && vehicleState.speed === 0) {
      return {
        valid: false,
        reason: 'already_in_direction',
        warningMessage: `Already facing ${direction}.`,
      };
    }
  }

  // No redundancy found
  return null;
}

/**
 * Get context-aware feedback message for a command.
 * Provides driver-friendly, informative messages based on current state.
 */
export function getContextAwareFeedback(
  parsedIntent: ParsedIntent,
  vehicleState: VehicleState,
  wasRedundant: boolean,
  redundantResult?: ValidationResult | null
): string {
  if (!parsedIntent.success || !parsedIntent.intent) {
    return 'Command not recognized.';
  }

  const { intent, parameters = {} } = parsedIntent;

  // If redundant, use provided result instead of recalculating
  if (wasRedundant && redundantResult?.warningMessage) {
    return redundantResult.warningMessage;
  }
  
  // Fallback: if wasRedundant but no result provided, check once
  if (wasRedundant && !redundantResult) {
    const redundantCheck = checkRedundantCommand(parsedIntent, vehicleState);
    if (redundantCheck?.warningMessage) {
      return redundantCheck.warningMessage;
    }
  }

  // Context-aware messages for successful commands
  switch (intent) {
    case 'lights':
      const state = parameters.state;
      if (state === 'on') {
        return vehicleState.lightsOn 
          ? 'Lights are already on.' 
          : 'Turning lights on.';
      }
      if (state === 'off') {
        return !vehicleState.lightsOn 
          ? 'Lights are already off.' 
          : 'Turning lights off.';
      }
      if (state === 'high_beam') {
        return vehicleState.highBeamOn 
          ? 'High beam is already on.' 
          : 'High beam activated.';
      }
      if (state === 'hazards') {
        return vehicleState.hazardsOn 
          ? 'Hazard lights are already on.' 
          : 'Hazard lights activated.';
      }
      return 'Lights command executed.';

    case 'throttle':
      const action = parameters.action;
      if (action === 'increase') {
        const newSpeed = Math.min(120, vehicleState.speed + (parameters.delta || 10));
        if (newSpeed >= 120) {
          return 'Already at maximum speed.';
        }
        return `Accelerating to ${newSpeed} kilometers per hour.`;
      }
      return 'Speed increased.';

    case 'brake':
      if (parameters.action === 'full_stop') {
        if (vehicleState.speed === 0) {
          return 'Vehicle is already stopped.';
        }
        return 'Stopping vehicle.';
      }
      const newSpeed = Math.max(0, vehicleState.speed + (parameters.delta || -10));
      return `Slowing down to ${newSpeed} kilometers per hour.`;

    case 'steer': {
      const direction = parameters.direction;
      const angle = parameters.angle || 0;
      if (direction === 'left') {
        return `Turning left ${angle > 30 ? 'sharply' : ''}.`;
      }
      if (direction === 'right') {
        return `Turning right ${angle > 30 ? 'sharply' : ''}.`;
      }
      if (direction === 'straight') {
        return 'Going straight ahead.';
      }
      return 'Steering command executed.';
    }

    case 'wipers': {
      const status = parameters.status;
      if (status === 'off') {
        return vehicleState.wiperStatus === 'off'
          ? 'Wipers are already off.'
          : 'Wipers turned off.';
      }
      if (status === 'increase') {
        const nextStatus = vehicleState.wiperStatus === 'off' ? 'low' :
                          vehicleState.wiperStatus === 'low' ? 'medium' :
                          vehicleState.wiperStatus === 'medium' ? 'high' : 'high';
        return `Wipers increased to ${nextStatus} speed.`;
      }
      if (status === 'decrease') {
        const prevStatus = vehicleState.wiperStatus === 'high' ? 'medium' :
                          vehicleState.wiperStatus === 'medium' ? 'low' :
                          vehicleState.wiperStatus === 'low' ? 'off' : 'off';
        return prevStatus === 'off' 
          ? 'Wipers turned off.'
          : `Wipers decreased to ${prevStatus} speed.`;
      }
      return `Wipers set to ${status} speed.`;
    }

    case 'indicators': {
      const direction = parameters.direction;
      if (direction === 'left') {
        return vehicleState.turnSignal === 'left'
          ? 'Left turn signal is already on.'
          : 'Left turn signal activated.';
      }
      if (direction === 'right') {
        return vehicleState.turnSignal === 'right'
          ? 'Right turn signal is already on.'
          : 'Right turn signal activated.';
      }
      if (direction === null) {
        return vehicleState.turnSignal === null
          ? 'Turn signal is already off.'
          : 'Turn signal turned off.';
      }
      return 'Turn signal command executed.';
    }

    case 'horn':
      return 'Horn activated.';

    case 'emergency':
      return 'Emergency stop activated. Vehicle stopping immediately.';

    default:
      return 'Command executed.';
  }
}

/**
 * Get driver-friendly status update.
 * Provides helpful information about current vehicle state.
 */
export function getStatusUpdate(vehicleState: VehicleState): string {
  const updates: string[] = [];

  if (vehicleState.speed > 0) {
    updates.push(`Speed: ${vehicleState.speed} kilometers per hour`);
  } else {
    updates.push('Vehicle stopped');
  }

  if (vehicleState.batteryLevel < 20) {
    updates.push(`Low battery: ${vehicleState.batteryLevel} percent`);
  }

  if (vehicleState.emergencyMode) {
    updates.push('Emergency mode active');
  }

  if (vehicleState.lightsOn && !vehicleState.highBeamOn) {
    updates.push('Lights on');
  }

  if (vehicleState.highBeamOn) {
    updates.push('High beam on');
  }

  if (vehicleState.hazardsOn) {
    updates.push('Hazard lights on');
  }

  return updates.length > 0 ? updates.join('. ') + '.' : 'All systems normal.';
}

