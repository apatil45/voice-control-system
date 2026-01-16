/**
 * Context-Aware Logic for Semi-Essential Services
 * Handles intelligent behavior for lights, wipers, horn, indicators, and beams
 * based on vehicle state, time, speed, and other contextual factors.
 */

import type { VehicleState, ParsedIntent, ValidationResult } from '../types';

/**
 * Context for semi-essential service decisions
 */
export interface SemiEssentialContext {
  vehicleState: VehicleState;
  /** Current time in hours (0-23) for time-based logic */
  currentHour?: number;
  /** Whether it's dark (can be inferred from time or sensors) */
  isDark?: boolean;
  /** Recent command history for pattern detection */
  recentCommands?: Array<{ intent: string; timestamp: number }>;
}

/**
 * Context-aware validation result for semi-essential services
 */
export interface ContextAwareResult {
  /** Whether command should be allowed */
  allowed: boolean;
  /** Suggested modification to command (if any) */
  suggestion?: {
    intent: string;
    parameters: Record<string, any>;
    reason: string;
  };
  /** Warning message if command needs attention */
  warning?: string;
  /** Context-aware feedback message */
  feedbackMessage?: string;
}

/**
 * Validate lights command with context awareness
 */
export function validateLightsContext(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext
): ContextAwareResult {
  const { vehicleState, isDark, currentHour } = context;
  const { parameters = {} } = parsedIntent;
  const state = parameters.state;

  // Infer darkness from time if not provided
  const inferredIsDark = isDark ?? (currentHour !== undefined && (currentHour < 6 || currentHour >= 18));

  // Context-aware warnings and suggestions
  if (state === 'off') {
    // Warn if turning off lights at high speed (safety concern)
    if (vehicleState.speed > 60) {
      return {
        allowed: true, // Still allow, but warn
        warning: 'Turning off lights at high speed. Consider keeping them on for safety.',
        feedbackMessage: 'Turning lights off. Please be careful.',
      };
    }
    
    // Warn if turning off lights when dark
    if (inferredIsDark) {
      return {
        allowed: true,
        warning: 'It appears to be dark. Are you sure you want to turn off the lights?',
        feedbackMessage: 'Turning lights off. Visibility may be reduced.',
      };
    }
  }

  if (state === 'on') {
    // Suggest high beam if very dark and on highway
    if (inferredIsDark && vehicleState.speed > 50 && !vehicleState.highBeamOn) {
      return {
        allowed: true,
        suggestion: {
          intent: 'lights',
          parameters: { state: 'high_beam' },
          reason: 'Dark conditions and high speed - high beam recommended',
        },
        feedbackMessage: 'Turning lights on. Consider high beam for better visibility.',
      };
    }
  }

  if (state === 'high_beam') {
    // Warn if battery is low (high beam uses more power)
    if (vehicleState.batteryLevel < 30) {
      return {
        allowed: true,
        warning: 'Battery is low. High beam uses more power.',
        feedbackMessage: 'High beam activated. Battery level is low.',
      };
    }

    // Warn if using high beam in city/traffic (speed < 40)
    if (vehicleState.speed < 40 && vehicleState.speed > 0) {
      return {
        allowed: true,
        warning: 'High beam may blind other drivers at low speeds.',
        feedbackMessage: 'High beam activated. Please use low beam in traffic.',
      };
    }
  }

  if (state === 'hazards') {
    // Auto-suggest if emergency mode is active
    if (vehicleState.emergencyMode && !vehicleState.hazardsOn) {
      return {
        allowed: true,
        feedbackMessage: 'Hazard lights activated. Emergency mode is active.',
      };
    }

    // Warn if turning on hazards while moving at high speed
    if (vehicleState.speed > 80) {
      return {
        allowed: true,
        warning: 'Hazard lights on at high speed. Please slow down and move to safety.',
        feedbackMessage: 'Hazard lights activated. Please slow down.',
      };
    }
  }

  return {
    allowed: true,
  };
}

/**
 * Validate wiper command with context awareness
 */
export function validateWipersContext(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext
): ContextAwareResult {
  const { vehicleState } = context;
  const { parameters = {} } = parsedIntent;
  const status = parameters.status as 'off' | 'low' | 'medium' | 'high';

  // Context-aware wiper speed suggestions based on vehicle speed
  if (status && status !== 'off') {
    // At high speed, suggest higher wiper speed (more rain impact)
    if (vehicleState.speed > 60 && status === 'low') {
      return {
        allowed: true,
        suggestion: {
          intent: 'wipers',
          parameters: { status: 'medium' },
          reason: 'High speed - medium wiper speed recommended',
        },
        feedbackMessage: `Wipers set to ${status}. Consider medium speed at high speeds.`,
      };
    }

    // At low speed, lower wiper speed is fine
    if (vehicleState.speed < 20 && status === 'high') {
      return {
        allowed: true,
        suggestion: {
          intent: 'wipers',
          parameters: { status: 'medium' },
          reason: 'Low speed - medium wiper speed sufficient',
        },
        feedbackMessage: `Wipers set to ${status}. Medium speed may be sufficient at low speeds.`,
      };
    }

    // Battery-aware: High wiper speed uses more power
    if (status === 'high' && vehicleState.batteryLevel < 25) {
      return {
        allowed: true,
        warning: 'Battery is low. High wiper speed uses more power.',
        feedbackMessage: `Wipers set to ${status}. Battery level is low.`,
      };
    }
  }

  // Warn if turning off wipers when it might be raining (speed > 0 suggests movement)
  if (status === 'off' && vehicleState.wiperStatus !== 'off' && vehicleState.speed > 0) {
    return {
      allowed: true,
      warning: 'Wipers turned off. Ensure visibility is clear.',
      feedbackMessage: 'Wipers turned off.',
    };
  }

  return {
    allowed: true,
  };
}

/**
 * Validate horn command with context awareness
 */
export function validateHornContext(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext
): ContextAwareResult {
  const { vehicleState, recentCommands } = context;

  // Rate limiting for horn (prevent spam)
  const hornCommands = recentCommands?.filter(
    cmd => cmd.intent === 'horn' && (Date.now() - cmd.timestamp) < 5000
  ) || [];

  if (hornCommands.length >= 3) {
    return {
      allowed: false,
      warning: 'Horn used too frequently. Please wait before using again.',
      feedbackMessage: 'Horn rate limited. Please wait a moment.',
    };
  }

  // Context-aware feedback based on situation
  let feedbackMessage = 'Horn activated.';

  // At high speed, horn might be for emergency
  if (vehicleState.speed > 80) {
    feedbackMessage = 'Horn activated. High speed detected - use with caution.';
  }

  // In parking/stopped, horn is likely for attention
  if (vehicleState.speed === 0 || vehicleState.gear === 'P') {
    feedbackMessage = 'Horn activated.';
  }

  // Emergency mode - horn might be for help
  if (vehicleState.emergencyMode) {
    feedbackMessage = 'Horn activated. Emergency mode active.';
  }

  return {
    allowed: true,
    feedbackMessage,
  };
}

/**
 * Validate turn signal/indicator command with context awareness
 */
export function validateTurnSignalContext(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext
): ContextAwareResult {
  const { vehicleState } = context;
  const { parameters = {} } = parsedIntent;
  const direction = parameters.direction as 'left' | 'right' | null;

  // Auto-turn-off logic: If going straight, turn off signal
  if (direction === null || direction === 'straight') {
    if (vehicleState.turnSignal !== null) {
      return {
        allowed: true,
        feedbackMessage: 'Turn signal turned off. Going straight.',
      };
    }
  }

  // Context-aware feedback
  if (direction === 'left') {
    // Check if already indicating left
    if (vehicleState.turnSignal === 'left') {
      return {
        allowed: false,
        warning: 'Left turn signal is already on.',
        feedbackMessage: 'Left turn signal is already on.',
      };
    }

    // Warn if indicating left but vehicle is turning right
    if (vehicleState.direction === 'right' && vehicleState.speed > 0) {
      return {
        allowed: true,
        warning: 'Left signal activated, but vehicle is turning right.',
        feedbackMessage: 'Left turn signal activated.',
      };
    }

    return {
      allowed: true,
      feedbackMessage: 'Left turn signal activated.',
    };
  }

  if (direction === 'right') {
    // Check if already indicating right
    if (vehicleState.turnSignal === 'right') {
      return {
        allowed: false,
        warning: 'Right turn signal is already on.',
        feedbackMessage: 'Right turn signal is already on.',
      };
    }

    // Warn if indicating right but vehicle is turning left
    if (vehicleState.direction === 'left' && vehicleState.speed > 0) {
      return {
        allowed: true,
        warning: 'Right signal activated, but vehicle is turning left.',
        feedbackMessage: 'Right turn signal activated.',
      };
    }

    return {
      allowed: true,
      feedbackMessage: 'Right turn signal activated.',
    };
  }

  return {
    allowed: true,
  };
}

/**
 * Get context-aware suggestions for semi-essential services
 * Proactively suggests actions based on current context
 */
export function getContextualSuggestions(
  context: SemiEssentialContext
): Array<{ intent: string; message: string; priority: 'low' | 'medium' | 'high' }> {
  const { vehicleState, isDark, currentHour } = context;
  const suggestions: Array<{ intent: string; message: string; priority: 'low' | 'medium' | 'high' }> = [];

  // Infer darkness from time if not provided
  const inferredIsDark = isDark ?? (currentHour !== undefined && (currentHour < 6 || currentHour >= 18));

  // Lights suggestions
  if (inferredIsDark && !vehicleState.lightsOn && vehicleState.speed > 0) {
    suggestions.push({
      intent: 'lights',
      message: 'It appears to be dark. Consider turning on lights.',
      priority: 'high',
    });
  }

  // High beam suggestions
  if (inferredIsDark && vehicleState.lightsOn && !vehicleState.highBeamOn && vehicleState.speed > 50) {
    suggestions.push({
      intent: 'lights',
      message: 'Dark conditions at high speed. High beam recommended.',
      priority: 'medium',
    });
  }

  // Low beam suggestions (city driving)
  if (vehicleState.highBeamOn && vehicleState.speed < 40 && vehicleState.speed > 0) {
    suggestions.push({
      intent: 'lights',
      message: 'Low speed detected. Consider switching to low beam.',
      priority: 'medium',
    });
  }

  // Battery-aware suggestions
  if (vehicleState.batteryLevel < 20 && vehicleState.highBeamOn) {
    suggestions.push({
      intent: 'lights',
      message: 'Battery is low. Consider switching to low beam to save power.',
      priority: 'high',
    });
  }

  // Wiper suggestions (if wipers are off but conditions suggest need)
  // Note: In real implementation, this would use weather sensors
  // For now, we can suggest based on time/context if available

  return suggestions;
}

/**
 * Main function to validate semi-essential service commands with context
 */
export function validateSemiEssentialCommand(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext
): ContextAwareResult {
  if (!parsedIntent.success || !parsedIntent.intent) {
    return { allowed: false };
  }

  const { intent } = parsedIntent;

  switch (intent) {
    case 'lights':
      return validateLightsContext(parsedIntent, context);

    case 'wipers':
      return validateWipersContext(parsedIntent, context);

    case 'horn':
      return validateHornContext(parsedIntent, context);

    // Turn signals might be part of 'steer' intent, but we handle them separately
    // if they come as a separate intent
    default:
      return { allowed: true };
  }
}

/**
 * Get enhanced feedback message for semi-essential services
 * Combines context-aware validation with user-friendly messages
 */
export function getEnhancedFeedback(
  parsedIntent: ParsedIntent,
  context: SemiEssentialContext,
  baseMessage: string
): string {
  const contextResult = validateSemiEssentialCommand(parsedIntent, context);

  // Use context-aware feedback if available
  if (contextResult.feedbackMessage) {
    return contextResult.feedbackMessage;
  }

  // Add context-aware enhancements to base message
  const { vehicleState } = context;
  const { intent, parameters = {} } = parsedIntent;

  if (intent === 'lights') {
    const state = parameters.state;
    
    if (state === 'high_beam' && vehicleState.batteryLevel < 30) {
      return `${baseMessage} Battery level is low.`;
    }

    if (state === 'off' && vehicleState.speed > 60) {
      return `${baseMessage} Please be careful at high speed.`;
    }
  }

  if (intent === 'wipers') {
    const status = parameters.status;
    if (status === 'high' && vehicleState.batteryLevel < 25) {
      return `${baseMessage} Battery level is low.`;
    }
  }

  return baseMessage;
}

