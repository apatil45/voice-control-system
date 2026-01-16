/**
 * Context-aware command parsing and expansion.
 * Uses vehicle state and command history to improve recognition accuracy.
 */

import type { VehicleState, CommandLog } from '../types';
import { COMMAND_GRAMMAR } from '../utils/constants';

/**
 * Get contextually relevant commands based on current vehicle state.
 * Suggests commands that make sense in the current situation.
 */
export function getContextualCommands(vehicleState: VehicleState): string[] {
  const commands: string[] = [];

  // Speed-based suggestions
  if (vehicleState.speed === 0) {
    commands.push('go', 'start', 'begin', 'move forward', 'accelerate');
  } else if (vehicleState.speed > 0 && vehicleState.speed < 20) {
    commands.push('speed up', 'accelerate', 'go faster');
  } else if (vehicleState.speed > 50) {
    commands.push('slow down', 'reduce speed', 'brake');
  }

  // Direction-based suggestions
  if (vehicleState.direction === 'straight' && vehicleState.speed > 10) {
    commands.push('turn left', 'turn right', 'veer left', 'veer right');
  }

  // Battery-based suggestions
  if (vehicleState.batteryLevel < 20) {
    commands.push('slow down', 'reduce speed', 'conserve energy');
  }

  // Lights-based suggestions
  if (!vehicleState.lightsOn) {
    commands.push('lights on', 'turn on lights');
  } else {
    commands.push('lights off', 'turn off lights');
  }

  // Emergency suggestions (always available)
  commands.push('stop', 'emergency stop', 'brake');

  return commands;
}

/**
 * Check if a command is a follow-up to a previous command.
 * Handles commands like "now right" after "turn left".
 */
export function isFollowUpCommand(
  transcript: string,
  recentCommands: CommandLog[]
): boolean {
  if (recentCommands.length === 0) return false;

  const normalized = transcript.toLowerCase().trim();
  const followUpIndicators = ['now', 'then', 'next', 'also', 'and', 'after'];
  const directionWords = ['left', 'right', 'straight', 'forward', 'backward'];
  const speedWords = ['faster', 'slower', 'speed', 'stop'];

  // Check if transcript starts with a follow-up indicator
  const startsWithFollowUp = followUpIndicators.some(indicator =>
    normalized.startsWith(indicator)
  );

  // Check if it's just a direction or speed word (likely a follow-up)
  const isJustDirection = directionWords.some(word => normalized === word);
  const isJustSpeed = speedWords.some(word => normalized === word);

  // Check if last command was a steering command and this is a direction
  const lastCommand = recentCommands[0];
  if (lastCommand && lastCommand.intent === 'steer' && isJustDirection) {
    return true;
  }

  return startsWithFollowUp || isJustDirection || isJustSpeed;
}

/**
 * Parse a follow-up command using context from previous commands.
 */
export function parseFollowUpCommand(
  transcript: string,
  recentCommands: CommandLog[],
  vehicleState: VehicleState
): { intent: string; parameters: Record<string, any> } | null {
  if (recentCommands.length === 0) return null;

  const normalized = transcript.toLowerCase().trim();
  const lastCommand = recentCommands[0];

  // Handle "now [direction]" after a steering command
  if (lastCommand.intent === 'steer') {
    if (normalized.includes('left') || normalized === 'left' || normalized.startsWith('now left')) {
      return {
        intent: 'steer',
        parameters: { direction: 'left', angle: 30 },
      };
    }
    if (normalized.includes('right') || normalized === 'right' || normalized.startsWith('now right')) {
      return {
        intent: 'steer',
        parameters: { direction: 'right', angle: 30 },
      };
    }
    if (normalized.includes('straight') || normalized === 'straight' || normalized.startsWith('now straight')) {
      return {
        intent: 'steer',
        parameters: { direction: 'straight', angle: 0 },
      };
    }
  }

  // Handle "now [speed]" after a speed command
  if (lastCommand.intent === 'throttle' || lastCommand.intent === 'brake') {
    if (normalized.includes('faster') || normalized.includes('speed up') || normalized.startsWith('now faster')) {
      return {
        intent: 'throttle',
        parameters: { action: 'increase', delta: 10 },
      };
    }
    if (normalized.includes('slower') || normalized.includes('slow down') || normalized.startsWith('now slower')) {
      return {
        intent: 'brake',
        parameters: { action: 'decrease', delta: -10 },
      };
    }
    if (normalized.includes('stop') || normalized.startsWith('now stop')) {
      return {
        intent: 'brake',
        parameters: { action: 'full_stop', delta: -100 },
      };
    }
  }

  return null;
}

/**
 * Get command suggestions when a command is not recognized.
 * Uses fuzzy matching and contextual commands to suggest alternatives.
 */
export function getCommandSuggestions(
  transcript: string,
  vehicleState: VehicleState,
  allCommands: string[] = []
): string[] {
  const suggestions: string[] = [];

  // Get all commands from grammar
  const allGrammarCommands = [
    ...COMMAND_GRAMMAR.steering,
    ...COMMAND_GRAMMAR.speed,
    ...COMMAND_GRAMMAR.lights,
    ...COMMAND_GRAMMAR.horn,
    ...COMMAND_GRAMMAR.emergency,
  ];

  const commandsToSearch = allCommands.length > 0 ? allCommands : allGrammarCommands;

  // Find similar commands using fuzzy matching
  // This would use the findSimilarCommands function from fuzzyMatching
  // For now, do simple substring matching
  const normalized = transcript.toLowerCase();
  for (const cmd of commandsToSearch) {
    const normalizedCmd = cmd.toLowerCase();
    if (
      normalizedCmd.includes(normalized) ||
      normalized.includes(normalizedCmd) ||
      normalizedCmd.split(' ').some(word => normalized.includes(word))
    ) {
      suggestions.push(cmd);
      if (suggestions.length >= 5) break;
    }
  }

  // Add contextual commands
  const contextual = getContextualCommands(vehicleState);
  for (const cmd of contextual) {
    if (!suggestions.includes(cmd) && suggestions.length < 8) {
      suggestions.push(cmd);
    }
  }

  return suggestions.slice(0, 8); // Return top 8 suggestions
}

