/**
 * Robust intent parser service for voice commands with fuzzy matching.
 * This service parses natural language voice commands and extracts structured intents
 * with confidence scores, handling variations and typos through fuzzy matching.
 */

import type { ParsedIntent, VehicleState } from '../types';
import { COMMAND_GRAMMAR, SPEECH_CONFIG } from '../utils/constants';
import { enhancedFuzzyMatch, findSimilarCommands } from './fuzzyMatching';
import { matchCommandPattern } from './commandTemplates';
import { isFollowUpCommand, parseFollowUpCommand, getCommandSuggestions } from './contextAwareParser';

/**
 * Calculate Levenshtein distance (edit distance) between two strings.
 * This measures the minimum number of single-character edits (insertions, deletions, substitutions)
 * needed to transform one string into another.
 * 
 * @param str1 - First string
 * @param str2 - Second string
 * @returns The edit distance between the two strings
 * 
 * @example
 * levenshteinDistance("turn left", "turn left") // 0
 * levenshteinDistance("turn left", "turn lef")  // 1
 * levenshteinDistance("turn left", "turn righ") // 2
 */
export function levenshteinDistance(str1: string, str2: string): number {
  const len1 = str1.length;
  const len2 = str2.length;
  
  // Create a matrix to store distances
  const matrix: number[][] = Array(len1 + 1)
    .fill(null)
    .map(() => Array(len2 + 1).fill(0));
  
  // Initialize first row and column
  for (let i = 0; i <= len1; i++) {
    matrix[i][0] = i;
  }
  for (let j = 0; j <= len2; j++) {
    matrix[0][j] = j;
  }
  
  // Fill the matrix
  for (let i = 1; i <= len1; i++) {
    for (let j = 1; j <= len2; j++) {
      const cost = str1[i - 1] === str2[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,      // deletion
        matrix[i][j - 1] + 1,      // insertion
        matrix[i - 1][j - 1] + cost // substitution
      );
    }
  }
  
  return matrix[len1][len2];
}

/**
 * Normalize a transcript string for processing.
 * Converts to lowercase, trims whitespace, removes special characters,
 * and collapses multiple spaces into single spaces.
 * 
 * @param transcript - Raw transcript string from speech recognition
 * @returns Normalized and cleaned string
 * 
 * @example
 * normalizeTranscript("  Turn LEFT!  ") // "turn left"
 * normalizeTranscript("Speed   Up")    // "speed up"
 */
export function normalizeTranscript(transcript: string): string {
  if (!transcript || typeof transcript !== 'string') {
    return '';
  }
  
  return transcript
    .toLowerCase()
    .trim()
    .replace(/[^\w\s\u0900-\u097F]/g, '') // Remove special chars, keep alphanumeric, spaces, and Devanagari
    .replace(/\s+/g, ' ') // Replace multiple spaces with single space
    .trim();
}

/**
 * Find the best matching command from a list using enhanced fuzzy matching.
 * Uses multiple algorithms (Jaro-Winkler, Token-based, N-gram, Soundex) for better accuracy.
 * 
 * @param transcript - Normalized transcript to match
 * @param commandList - Array of valid commands to match against
 * @returns Object with matched command and confidence score, or null if ambiguous/no match
 * 
 * @example
 * findBestMatch("turn left", ["turn left", "turn right"]) 
 * // { match: "turn left", confidence: 1.0 }
 * 
 * findBestMatch("turn lef", ["turn left", "turn right"])
 * // { match: "turn left", confidence: 0.9 }
 * 
 * findBestMatch("turn", ["turn left", "turn right"])
 * // { match: null, confidence: 0 } (ambiguous)
 */
export function findBestMatch(
  transcript: string,
  commandList: string[]
): { match: string | null; confidence: number } {
  if (!transcript || commandList.length === 0) {
    return { match: null, confidence: 0 };
  }
  
  // Use enhanced fuzzy matching with multiple algorithms
  const result = enhancedFuzzyMatch(transcript, commandList, SPEECH_CONFIG.fuzzyMatchThreshold);
  
  if (!result.match) {
    return { match: null, confidence: result.confidence };
  }
  
  return { match: result.match, confidence: result.confidence };
}

/**
 * Extract parameters from a matched command based on intent type.
 * Parses the command to extract relevant parameters like direction, angle, speed delta, etc.
 * 
 * @param command - The matched command string
 * @param intent - The intent category ('steer', 'throttle', 'brake', 'lights', 'horn', 'emergency')
 * @returns Object containing extracted parameters
 * 
 * @example
 * extractParameters("turn left", "steer")
 * // { direction: 'left', angle: 30 }
 * 
 * extractParameters("sharp right", "steer")
 * // { direction: 'right', angle: 45, sharpTurn: true }
 * 
 * extractParameters("speed up", "throttle")
 * // { action: 'increase', delta: 10 }
 * 
 * extractParameters("lights on", "lights")
 * // { state: 'on' }
 */
export function extractParameters(
  command: string,
  intent: string
): Record<string, any> {
  const params: Record<string, any> = {};
  const normalized = command.toLowerCase();
  
  switch (intent) {
    case 'steer':
      // Extract direction
      if (normalized.includes('left') || normalized.includes('बाएं') || normalized.includes('bayen')) {
        params.direction = 'left';
      } else if (normalized.includes('right') || normalized.includes('दाएं') || normalized.includes('dayen')) {
        params.direction = 'right';
      } else if (normalized.includes('straight') || normalized.includes('सीधे') || normalized.includes('seedhe')) {
        params.direction = 'straight';
      }
      
      // Extract angle based on sharpness
      if (normalized.includes('sharp') || normalized.includes('तेज़') || normalized.includes('tez')) {
        params.angle = 45;
        params.sharpTurn = true;
      } else if (normalized.includes('veer')) {
        params.angle = 15;
      } else {
        params.angle = 30; // Default turn angle
      }
      break;
      
    case 'throttle':
    case 'brake':
      // Extract speed action and delta
      if (normalized.includes('speed up') || normalized.includes('faster') || 
          normalized.includes('accelerate') || normalized.includes('तेज़') || 
          normalized.includes('tez')) {
        params.action = 'increase';
        params.delta = 10;
      } else if (normalized.includes('slow down') || normalized.includes('slower') || 
                 normalized.includes('decelerate') || normalized.includes('धीमा') || 
                 normalized.includes('dheema')) {
        params.action = 'decrease';
        params.delta = -10;
      } else if (normalized.includes('stop') || normalized.includes('halt') || 
                 normalized.includes('रुको') || normalized.includes('ruko')) {
        params.action = 'full_stop';
        params.delta = -100; // Signal for full stop
      } else if (normalized.includes('brake')) {
        params.action = 'brake';
        params.delta = -20;
      }
      break;
      
    case 'lights':
      // Extract light state
      if (normalized.includes('on') || normalized.includes('enable')) {
        if (normalized.includes('high beam') || normalized.includes('high')) {
          params.state = 'high_beam';
        } else if (normalized.includes('hazard')) {
          params.state = 'hazards';
        } else {
          params.state = 'on';
        }
      } else if (normalized.includes('off') || normalized.includes('disable')) {
        if (normalized.includes('high beam') || normalized.includes('high')) {
          params.state = 'low_beam';
        } else if (normalized.includes('hazard')) {
          params.state = 'hazards_off';
        } else {
          params.state = 'off';
        }
      } else if (normalized.includes('high beam')) {
        params.state = 'high_beam';
      } else if (normalized.includes('low beam')) {
        params.state = 'low_beam';
      }
      break;
      
    case 'horn':
      params.action = 'activate';
      break;
      
    case 'emergency':
      params.action = 'emergency_stop';
      params.priority = 'critical';
      break;
  }
  
  return params;
}

/**
 * Determine which intent category a command belongs to.
 * Checks each category in COMMAND_GRAMMAR to find the best match.
 * 
 * @param normalized - Normalized transcript string
 * @param commandGrammar - Command grammar object containing all command categories
 * @returns Intent category string or null if no match found
 * 
 * @example
 * determineIntent("turn left", COMMAND_GRAMMAR) // "steer"
 * determineIntent("speed up", COMMAND_GRAMMAR)  // "throttle"
 * determineIntent("lights on", COMMAND_GRAMMAR) // "lights"
 */
export function determineIntent(
  normalized: string,
  commandGrammar: typeof COMMAND_GRAMMAR
): string | null {
  // Check each category in order of priority (emergency first)
  const categories: Array<{ name: string; commands: string[] }> = [
    { name: 'emergency', commands: commandGrammar.emergency },
    { name: 'steer', commands: commandGrammar.steering },
    { name: 'throttle', commands: commandGrammar.speed.filter(cmd => 
      !commandGrammar.emergency.includes(cmd) && 
      !cmd.includes('stop') && !cmd.includes('slow') && !cmd.includes('brake')
    )},
    { name: 'brake', commands: commandGrammar.speed.filter(cmd => 
      cmd.includes('stop') || cmd.includes('slow') || cmd.includes('brake') || 
      cmd.includes('रुको') || cmd.includes('धीमा')
    )},
    { name: 'lights', commands: commandGrammar.lights },
    { name: 'wipers', commands: commandGrammar.wipers || [] },
    { name: 'indicators', commands: commandGrammar.indicators || [] },
    { name: 'horn', commands: commandGrammar.horn },
  ];
  
  for (const category of categories) {
    const match = findBestMatch(normalized, category.commands);
    if (match.match && match.confidence >= 0.8) {
      return category.name;
    }
  }
  
  return null;
}

/**
 * Main function to parse a voice command transcript into a structured intent.
 * Handles normalization, intent detection, parameter extraction, and context-aware logic.
 * 
 * @param transcript - Raw transcript from speech recognition
 * @param confidence - Confidence score from speech recognition (0-1)
 * @param vehicleState - Current vehicle state for context-aware parsing
 * @returns ParsedIntent object with success status, intent details, and metadata
 * 
 * @example
 * // Unit test examples:
 * 
 * // Example 1: Successful steering command
 * parseCommand("turn left", 0.95, { speed: 50, direction: 'straight', ... })
 * // Returns: {
 * //   success: true,
 * //   intent: 'steer',
 * //   action: 'turn left',
 * //   parameters: { direction: 'left', angle: 30 },
 * //   confidence: 0.95,
 * //   originalTranscript: "turn left",
 * //   timestamp: <current timestamp>
 * // }
 * 
 * // Example 2: Low confidence rejection
 * parseCommand("turn left", 0.70, { speed: 50, ... })
 * // Returns: {
 * //   success: false,
 * //   confidence: 0.70,
 * //   originalTranscript: "turn left",
 * //   reason: "low_confidence",
 * //   timestamp: <current timestamp>
 * // }
 * 
 * // Example 3: Context-aware "go" command
 * parseCommand("go", 0.90, { speed: 0, ... })
 * // Returns: {
 * //   success: true,
 * //   intent: 'start',
 * //   action: 'begin_moving',
 * //   confidence: 0.90,
 * //   ...
 * // }
 * 
 * // Example 4: Ambiguous command
 * parseCommand("turn", 0.90, { speed: 50, ... })
 * // Returns: {
 * //   success: false,
 * //   reason: "ambiguous",
 * //   ...
 * // }
 * 
 * // Example 5: Not recognized
 * parseCommand("random text", 0.90, { speed: 50, ... })
 * // Returns: {
 * //   success: false,
 * //   reason: "not_recognized",
 * //   ...
 * // }
 */
export function parseCommand(
  transcript: string,
  confidence: number,
  vehicleState: VehicleState
): ParsedIntent {
  const timestamp = Date.now();
  
  // Check confidence threshold
  if (confidence < SPEECH_CONFIG.confidenceThreshold) {
    console.warn(`[IntentParser] Low confidence: ${confidence} < ${SPEECH_CONFIG.confidenceThreshold}`);
    return {
      success: false,
      confidence,
      originalTranscript: transcript,
      timestamp,
      reason: 'low_confidence',
    };
  }
  
  // Handle empty transcript
  if (!transcript || transcript.trim().length === 0) {
    console.warn('[IntentParser] Empty transcript received');
    return {
      success: false,
      confidence,
      originalTranscript: transcript,
      timestamp,
      reason: 'empty_transcript',
    };
  }
  
  // Normalize transcript
  const normalized = normalizeTranscript(transcript);
  
  if (normalized.length === 0) {
    console.warn('[IntentParser] Transcript normalized to empty string');
    return {
      success: false,
      confidence,
      originalTranscript: transcript,
      timestamp,
      reason: 'invalid_transcript',
    };
  }

  // Try pattern-based matching first (handles complex natural language)
  const patternMatch = matchCommandPattern(transcript);
  if (patternMatch.intent && patternMatch.confidence >= 0.6) { // Lowered from 0.9 to 0.6
    console.log(`[IntentParser] Pattern match: "${normalized}" → ${patternMatch.intent} (confidence: ${patternMatch.confidence})`);
    return {
      success: true,
      intent: patternMatch.intent,
      action: normalized,
      parameters: patternMatch.parameters,
      confidence: Math.min(confidence, patternMatch.confidence),
      originalTranscript: transcript,
      timestamp,
    };
  }
  
  // Context-aware handling for "go" command
  if (normalized === 'go' || normalized.includes('go ')) {
    if (vehicleState.speed === 0) {
      return {
        success: true,
        intent: 'start',
        action: 'begin_moving',
        parameters: { initialSpeed: 10 },
        confidence,
        originalTranscript: transcript,
        timestamp,
      };
    } else if (vehicleState.speed > 0 && vehicleState.speed < 20) {
      return {
        success: true,
        intent: 'throttle',
        action: 'accelerate',
        parameters: { action: 'increase', delta: 10 },
        confidence,
        originalTranscript: transcript,
        timestamp,
      };
    } else {
      return {
        success: true,
        intent: 'maintain',
        action: 'current_speed',
        parameters: { maintainSpeed: vehicleState.speed },
        confidence,
        originalTranscript: transcript,
        timestamp,
      };
    }
  }
  
  // Determine intent category
  const intentCategory = determineIntent(normalized, COMMAND_GRAMMAR);
  
  if (!intentCategory) {
    console.warn(`[IntentParser] No intent category found for: "${normalized}"`);
    return {
      success: false,
      confidence,
      originalTranscript: transcript,
      timestamp,
      reason: 'not_recognized',
    };
  }
  
  // Get command list for the intent category
  const commandList = COMMAND_GRAMMAR[intentCategory as keyof typeof COMMAND_GRAMMAR] || [];
  
  // Find best matching command
  const matchResult = findBestMatch(normalized, commandList);
  
  if (!matchResult.match) {
    if (matchResult.confidence === 0) {
      console.warn(`[IntentParser] No match found for: "${normalized}" in category: ${intentCategory}`);
      
      // Try to find similar commands for suggestions
      const allCommands = [
        ...COMMAND_GRAMMAR.steering,
        ...COMMAND_GRAMMAR.speed,
        ...COMMAND_GRAMMAR.lights,
        ...COMMAND_GRAMMAR.horn,
        ...COMMAND_GRAMMAR.wipers,
        ...COMMAND_GRAMMAR.indicators,
        ...COMMAND_GRAMMAR.emergency,
      ];
      const similarCommands = findSimilarCommands(transcript, allCommands, 0.6, 5);
      
      return {
        success: false,
        confidence,
        originalTranscript: transcript,
        timestamp,
        reason: 'not_recognized',
        // Include suggestions in parameters for error recovery
        parameters: {
          suggestions: similarCommands.map(c => c.command),
        },
      };
    } else {
      console.warn(`[IntentParser] Ambiguous command: "${normalized}"`);
      
      // For ambiguous commands, return suggestions
      const allCommands = [
        ...COMMAND_GRAMMAR.steering,
        ...COMMAND_GRAMMAR.speed,
        ...COMMAND_GRAMMAR.lights,
        ...COMMAND_GRAMMAR.horn,
        ...COMMAND_GRAMMAR.wipers,
        ...COMMAND_GRAMMAR.indicators,
        ...COMMAND_GRAMMAR.emergency,
      ];
      const similarCommands = findSimilarCommands(transcript, allCommands, 0.6, 5);
      
      return {
        success: false,
        confidence,
        originalTranscript: transcript,
        timestamp,
        reason: 'ambiguous',
        parameters: {
          suggestions: similarCommands.map(c => c.command),
        },
      };
    }
  }
  
  // Extract parameters
  const parameters = extractParameters(matchResult.match, intentCategory);
  
  // Map intent category to ParsedIntent intent type
  let intentType: ParsedIntent['intent'];
  switch (intentCategory) {
    case 'steer':
      intentType = 'steer';
      break;
    case 'throttle':
      intentType = 'throttle';
      break;
    case 'brake':
      intentType = 'brake';
      break;
    case 'lights':
      intentType = 'lights';
      break;
    case 'horn':
      intentType = 'horn';
      break;
    case 'wipers':
      intentType = 'wipers';
      break;
    case 'indicators':
      intentType = 'indicators';
      break;
    case 'emergency':
      intentType = 'emergency';
      break;
    default:
      intentType = undefined;
  }
  
  // Calculate final confidence (combine speech recognition confidence with match confidence)
  const finalConfidence = Math.min(confidence, matchResult.confidence);
  
  console.log(`[IntentParser] Successfully parsed: "${normalized}" → ${intentCategory} (confidence: ${finalConfidence})`);
  
  return {
    success: true,
    intent: intentType,
    action: matchResult.match,
    parameters,
    confidence: finalConfidence,
    originalTranscript: transcript,
    timestamp,
  };
}
