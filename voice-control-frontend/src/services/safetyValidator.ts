/**
 * Comprehensive safety validation service for vehicle commands.
 * This service ensures all voice commands are safe to execute by checking
 * physical constraints, rate limiting, and safety rules before execution.
 */

import type { ParsedIntent, ValidationResult, VehicleState } from '../types';
import { SAFETY_RULES } from '../utils/constants';
import { checkRedundantCommand } from './stateAwareValidator';

/**
 * Check if a command is allowed based on rate limiting rules.
 * Prevents command spam and ensures adequate time between commands for safety.
 * Emergency commands can override rate limiting if configured.
 * 
 * @param lastCommandTime - Timestamp (ms) of the last executed command
 * @param isEmergency - Whether this is an emergency command
 * @returns Object indicating if command is allowed and wait time if not
 * 
 * @example
 * checkRateLimit(Date.now() - 1000, false)
 * // { allowed: false, waitTimeMs: 1000 }
 * 
 * checkRateLimit(Date.now() - 3000, false)
 * // { allowed: true }
 * 
 * checkRateLimit(Date.now() - 100, true)
 * // { allowed: true } (emergency override)
 */
export function checkRateLimit(
  lastCommandTime: number,
  isEmergency: boolean
): { allowed: boolean; waitTimeMs?: number } {
  const currentTime = Date.now();
  const timeSinceLastCommand = currentTime - lastCommandTime;
  const minInterval = SAFETY_RULES.rateLimiting.minCommandIntervalMs;
  
  // Emergency commands can override rate limiting
  if (isEmergency && SAFETY_RULES.rateLimiting.emergencyOverride) {
    console.log('[SafetyValidator] Emergency command - rate limit bypassed');
    return { allowed: true };
  }
  
  // Check if enough time has passed
  if (timeSinceLastCommand < minInterval) {
    const waitTime = minInterval - timeSinceLastCommand;
    console.warn(
      `[SafetyValidator] Rate limit exceeded. Last command ${timeSinceLastCommand}ms ago. ` +
      `Need to wait ${waitTime}ms more.`
    );
    return { allowed: false, waitTimeMs: waitTime };
  }
  
  return { allowed: true };
}

/**
 * Validate steering commands against safety rules.
 * Checks speed limits for sharp turns, maximum angle constraints, and confirmation requirements.
 * 
 * Safety rationale:
 * - Sharp turns at high speed can cause loss of control or rollover
 * - Excessive steering angles can damage steering mechanism or cause instability
 * - Sharp turn commands require confirmation to prevent accidental execution
 * 
 * @param parameters - Extracted parameters from the steering command
 * @param vehicleState - Current vehicle state
 * @returns ValidationResult indicating if the steering command is safe
 * 
 * @example
 * validateSteeringCommand(
 *   { direction: 'right', angle: 45, sharpTurn: true },
 *   { speed: 50, ... }
 * )
 * // Returns: { valid: false, reason: "too_fast_for_sharp_turn", ... }
 */
export function validateSteeringCommand(
  parameters: Record<string, any>,
  vehicleState: VehicleState
): ValidationResult {
  const { speedLimitForSharpTurns, maxAngle, confirmationRequired } = SAFETY_RULES.steering;
  
  // Check if attempting sharp turn at high speed
  // Safety: Sharp turns at high speed can cause loss of control
  if (parameters.sharpTurn === true && vehicleState.speed > speedLimitForSharpTurns) {
    console.warn(
      `[SafetyValidator] Sharp turn rejected: speed ${vehicleState.speed}km/h > limit ${speedLimitForSharpTurns}km/h`
    );
    
    // Suggest safe alternative: slow down first
    const safeAlternative: ParsedIntent = {
      success: true,
      intent: 'brake',
      action: 'slow down',
      parameters: {
        action: 'decrease',
        delta: -10,
      },
      confidence: 1.0,
      originalTranscript: 'slow down',
      timestamp: Date.now(),
    };
    
    return {
      valid: false,
      reason: 'too_fast_for_sharp_turn',
      warningMessage: `Speed too high for sharp turn. Maximum speed: ${speedLimitForSharpTurns}km/h`,
      safeAlternative,
    };
  }
  
  // Check maximum steering angle
  // Safety: Excessive angles can damage steering or cause instability
  if (Math.abs(parameters.angle) > maxAngle) {
    console.warn(
      `[SafetyValidator] Steering angle ${parameters.angle}° exceeds maximum ${maxAngle}°`
    );
    return {
      valid: false,
      reason: 'angle_too_large',
      warningMessage: `Steering angle cannot exceed ${maxAngle} degrees`,
    };
  }
  
  // Check if sharp turn requires confirmation
  // Safety: Prevents accidental execution of dangerous maneuvers
  const action = parameters.direction ? `${parameters.sharpTurn ? 'sharp ' : ''}${parameters.direction}` : '';
  if (parameters.sharpTurn && confirmationRequired.some(cmd => action.includes(cmd))) {
    console.log('[SafetyValidator] Sharp turn requires confirmation');
    return {
      valid: true,
      requiresConfirmation: true,
      warningMessage: 'Sharp turn detected. Please confirm.',
    };
  }
  
  return { valid: true };
}

/**
 * Validate speed commands against safety rules.
 * Checks increment limits, battery levels, and confirmation requirements for stops.
 * 
 * Safety rationale:
 * - Sudden large speed increases can cause loss of control
 * - Starting vehicle with low battery can leave user stranded
 * - Full stops require confirmation to prevent accidental emergency stops
 * 
 * @param parameters - Extracted parameters from the speed command
 * @param vehicleState - Current vehicle state
 * @returns ValidationResult indicating if the speed command is safe
 * 
 * @example
 * validateSpeedCommand(
 *   { action: 'increase', delta: 30 },
 *   { speed: 50, batteryLevel: 80, ... }
 * )
 * // Returns: { valid: false, reason: "increment_too_large", ... }
 */
export function validateSpeedCommand(
  parameters: Record<string, any>,
  vehicleState: VehicleState
): ValidationResult {
  const { maxIncrementPercent, minDecrementPercent } = SAFETY_RULES.speed;
  
  // Check speed increment limits
  // Safety: Prevents sudden acceleration that could cause loss of control
  if (parameters.action === 'increase' && parameters.delta) {
    const currentSpeed = vehicleState.speed;
    
    // Guard against division by zero - if speed is 0, increment is always valid (starting from stop)
    if (currentSpeed === 0) {
      // Starting from stop - allow any reasonable increment
      return { valid: true };
    }
    
    const incrementPercent = (parameters.delta / currentSpeed) * 100;
    
    if (incrementPercent > maxIncrementPercent) {
      console.warn(
        `[SafetyValidator] Speed increment ${incrementPercent.toFixed(1)}% exceeds maximum ${maxIncrementPercent}%`
      );
      
      // Suggest safe alternative with max increment
      const safeDelta = Math.round((currentSpeed * maxIncrementPercent) / 100);
      const safeAlternative: ParsedIntent = {
        success: true,
        intent: 'throttle',
        action: 'speed up',
        parameters: {
          action: 'increase',
          delta: safeDelta,
        },
        confidence: 1.0,
        originalTranscript: 'speed up',
        timestamp: Date.now(),
      };
      
      return {
        valid: false,
        reason: 'increment_too_large',
        warningMessage: `Speed increase too large. Maximum: ${maxIncrementPercent}% per command`,
        safeAlternative,
      };
    }
  }
  
  // Check for full stop confirmation requirement
  // Safety: Prevents accidental emergency stops
  if (parameters.action === 'full_stop') {
    // If already slow (< 10 km/h), no confirmation needed
    if (vehicleState.speed >= 10) {
      console.log('[SafetyValidator] Full stop requires confirmation');
      return {
        valid: true,
        requiresConfirmation: true,
        warningMessage: 'Full stop detected. Please confirm.',
      };
    }
  }
  
  // Check battery level for starting vehicle
  // Safety: Low battery can leave user stranded
  if (parameters.action === 'start' && vehicleState.batteryLevel < 10) {
    console.warn(
      `[SafetyValidator] Cannot start: battery level ${vehicleState.batteryLevel}% < 10%`
    );
    return {
      valid: false,
      reason: 'battery_too_low',
      warningMessage: 'Battery level too low to start. Please charge first.',
    };
  }
  
  return { valid: true };
}

/**
 * Validate lights commands.
 * Lights are non-critical systems and generally always safe to toggle.
 * 
 * @param parameters - Extracted parameters from the lights command
 * @param vehicleState - Current vehicle state
 * @returns ValidationResult (always valid for lights)
 */
export function validateLightsCommand(
  parameters: Record<string, any>,
  vehicleState: VehicleState
): ValidationResult {
  const state = parameters.state;
  
  // Context-aware warnings (non-blocking, but informative)
  if (state === 'off' && vehicleState.speed > 60) {
    return {
      valid: true,
      warningMessage: 'Turning off lights at high speed. Please be careful.',
    };
  }
  
  if (state === 'high_beam' && vehicleState.batteryLevel < 30) {
    return {
      valid: true,
      warningMessage: 'Battery is low. High beam uses more power.',
    };
  }
  
  if (state === 'high_beam' && vehicleState.speed < 40 && vehicleState.speed > 0) {
    return {
      valid: true,
      warningMessage: 'High beam may blind other drivers at low speeds.',
    };
  }
  
  // Lights are non-critical and always safe to toggle
  return { valid: true };
}

/**
 * Check if a command is physically possible given the current vehicle state.
 * Validates that the command makes sense in the current context.
 * 
 * Safety rationale:
 * - Can't turn while stopped (no steering effect)
 * - Can't accelerate beyond maximum speed
 * - Can't decelerate when already stopped
 * 
 * @param intent - The intent type of the command
 * @param parameters - Extracted parameters from the command
 * @param vehicleState - Current vehicle state
 * @returns ValidationResult indicating if the command is physically possible
 * 
 * @example
 * checkPhysicalPossibility('steer', { direction: 'left' }, { speed: 0, ... })
 * // Returns: { valid: false, reason: "cannot_turn_while_stopped" }
 */
export function checkPhysicalPossibility(
  intent: string,
  parameters: Record<string, any>,
  vehicleState: VehicleState
): ValidationResult {
  const MAX_SPEED = 120; // km/h
  
  // Can't turn if vehicle is stopped
  // Safety: Steering has no effect when stationary, could confuse user
  if (intent === 'steer' && vehicleState.speed === 0) {
    console.warn('[SafetyValidator] Cannot turn while vehicle is stopped');
    return {
      valid: false,
      reason: 'cannot_turn_while_stopped',
      warningMessage: 'Vehicle must be moving to turn. Please start moving first.',
    };
  }
  
  // Can't accelerate if already at maximum speed
  // Safety: Prevents attempting to exceed vehicle capabilities
  if ((intent === 'throttle' || parameters.action === 'increase') && vehicleState.speed >= MAX_SPEED) {
    console.warn(
      `[SafetyValidator] Cannot accelerate: already at max speed ${MAX_SPEED}km/h`
    );
    return {
      valid: false,
      reason: 'already_at_max_speed',
      warningMessage: `Already at maximum speed of ${MAX_SPEED}km/h`,
    };
  }
  
  // Can't decelerate if already stopped
  // Safety: Prevents redundant commands
  if ((intent === 'brake' || parameters.action === 'decrease' || parameters.action === 'full_stop') && 
      vehicleState.speed === 0) {
    console.warn('[SafetyValidator] Cannot decelerate: vehicle already stopped');
    return {
      valid: false,
      reason: 'already_stopped',
      warningMessage: 'Vehicle is already stopped.',
    };
  }
  
  return { valid: true };
}

/**
 * Main function to validate a parsed command against all safety rules.
 * Orchestrates all validation checks including rate limiting, physical possibility,
 * and intent-specific validations.
 * 
 * @param parsedIntent - The parsed intent from the intent parser
 * @param vehicleState - Current vehicle state
 * @returns ValidationResult with validation status and any warnings/alternatives
 * 
 * @example
 * validateCommand(
 *   { success: true, intent: 'steer', parameters: { direction: 'left', angle: 45, sharpTurn: true }, ... },
 *   { speed: 50, ... }
 * )
 * // Returns validation result with safety checks applied
 */
export function validateCommand(
  parsedIntent: ParsedIntent,
  vehicleState: VehicleState
): ValidationResult {
  // If parsing already failed, command is invalid
  if (!parsedIntent.success) {
    console.warn('[SafetyValidator] Command validation skipped: parsing failed');
    return {
      valid: false,
      reason: parsedIntent.reason || 'parsing_failed',
    };
  }
  
  const { intent, parameters = {} } = parsedIntent;
  
  if (!intent) {
    console.warn('[SafetyValidator] Command validation failed: no intent specified');
    return {
      valid: false,
      reason: 'no_intent',
    };
  }
  
  // Check if it's an emergency command
  // Safety: Emergency commands must always be allowed (highest priority)
  const isEmergency = intent === 'emergency' || 
                      SAFETY_RULES.criticalCommands.some(cmd => 
                        parsedIntent.originalTranscript.toLowerCase().includes(cmd.toLowerCase())
                      );
  
  if (isEmergency && SAFETY_RULES.speed.emergencyStopAlways) {
    console.log('[SafetyValidator] Emergency command - all safety checks bypassed');
    return { valid: true };
  }
  
  // Check for redundant commands (state-aware validation)
  const redundantCheck = checkRedundantCommand(parsedIntent, vehicleState);
  if (redundantCheck) {
    console.log('[SafetyValidator] Command is redundant - already in desired state');
    return redundantCheck;
  }
  
  // Check rate limiting
  const rateLimitCheck = checkRateLimit(vehicleState.lastCommandTime, isEmergency);
  if (!rateLimitCheck.allowed) {
    return {
      valid: false,
      reason: 'rate_limited',
      warningMessage: `Please wait ${Math.ceil((rateLimitCheck.waitTimeMs || 0) / 1000)} seconds between commands.`,
    };
  }
  
  // Check physical possibility
  const physicalCheck = checkPhysicalPossibility(intent, parameters, vehicleState);
  if (!physicalCheck.valid) {
    return physicalCheck;
  }
  
  // Intent-specific validation
  let intentValidation: ValidationResult;
  
  switch (intent) {
    case 'steer':
      intentValidation = validateSteeringCommand(parameters, vehicleState);
      break;
      
    case 'throttle':
    case 'brake':
      intentValidation = validateSpeedCommand(parameters, vehicleState);
      break;
      
    case 'lights':
      intentValidation = validateLightsCommand(parameters, vehicleState);
      break;
    
    case 'wipers':
      // Wipers are non-critical, always safe to toggle
      intentValidation = { valid: true };
      break;
    
    case 'indicators':
      // Turn signals are non-critical, always safe to toggle
      intentValidation = { valid: true };
      break;
      
    case 'horn':
      // Horn is always safe (non-critical)
      intentValidation = { valid: true };
      break;
      
    case 'emergency':
      // Emergency commands already handled above
      intentValidation = { valid: true };
      break;
      
    default:
      console.warn(`[SafetyValidator] Unknown intent type: ${intent}`);
      intentValidation = {
        valid: false,
        reason: 'unknown_intent',
      };
  }
  
  // Combine validation results
  if (!intentValidation.valid) {
    return intentValidation;
  }
  
  // If all checks pass, return valid
  // Merge any warnings or confirmation requirements from intent validation
  return {
    valid: true,
    requiresConfirmation: intentValidation.requiresConfirmation,
    warningMessage: intentValidation.warningMessage,
  };
}

/**
 * Generate user-friendly feedback message from validation result.
 * Converts technical validation reasons into actionable messages for the user.
 * 
 * @param validationResult - The validation result to convert to a message
 * @returns User-friendly feedback message
 * 
 * @example
 * generateUserFeedback({ valid: false, reason: "too_fast_for_sharp_turn" })
 * // Returns: "Speed too high for that turn. Please slow down first."
 * 
 * generateUserFeedback({ valid: false, reason: "rate_limited", waitTimeMs: 1500 })
 * // Returns: "Please wait 2 seconds between commands."
 */
export function generateUserFeedback(validationResult: ValidationResult): string {
  if (validationResult.valid) {
    if (validationResult.requiresConfirmation) {
      // Extract command from warning message if available
      const commandMatch = validationResult.warningMessage?.match(/confirm: (.+)/i);
      if (commandMatch) {
        return `Please confirm: Are you sure you want to ${commandMatch[1]}?`;
      }
      return validationResult.warningMessage || 'Please confirm this command.';
    }
    if (validationResult.warningMessage) {
      return validationResult.warningMessage;
    }
    return 'Command validated successfully.';
  }
  
  // Map validation reasons to user-friendly messages (natural, layman language)
  const reasonMessages: Record<string, string> = {
    too_fast_for_sharp_turn: "You're going too fast for that turn. Slow down a bit first.",
    angle_too_large: "That turn is too sharp. Try a gentler turn instead.",
    increment_too_large: "That's too much speed at once. Let's increase it gradually.",
    battery_too_low: "Battery is too low. Please charge it before starting.",
    rate_limited: validationResult.warningMessage || "Hold on, wait a moment before the next command.",
    cannot_turn_while_stopped: "The vehicle needs to be moving to turn. Start moving first.",
    already_at_max_speed: "We're already at top speed. Can't go any faster.",
    already_stopped: "We're already stopped.",
    low_confidence: "I didn't catch that clearly. Could you repeat that?",
    ambiguous: "I'm not sure what you meant. Could you be more specific?",
    not_recognized: "I'm not sure what you mean. Try saying 'turn left', 'speed up', or 'lights on'.",
    parsing_failed: "I couldn't process that. Let's try again.",
    no_intent: "I couldn't figure out what you want. Try again?",
    unknown_intent: "I don't know how to do that. Try a different command.",
  };
  
  // Return specific message or generic error
  const message = reasonMessages[validationResult.reason || ''] || 
                  validationResult.warningMessage || 
                  'Command validation failed. Please try again.';
  
  return message;
}
