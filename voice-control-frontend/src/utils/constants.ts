/**
 * Comprehensive constants for the voice control system
 * This file contains all configuration values, command grammars, safety rules,
 * and system messages used throughout the application.
 */

/**
 * Command grammar definitions for voice recognition.
 * Contains arrays of supported voice commands in English and Hindi for each command category.
 * The system will recognize commands in any of these formats.
 */
/**
 * Expanded command variations database.
 * Includes common phrasings, regional dialects, abbreviations, and common mistakes.
 */
export const COMMAND_VARIATIONS: Record<string, string[]> = {
  'turn left': [
    'turn left', 'go left', 'veer left', 'head left', 'take left', 'bear left',
    'left turn', 'turn to left', 'move left', 'steer left', 'go to left',
    'बाएं मुड़ो', 'बाएं', 'बायीं ओर', 'बाएं जाओ',
  ],
  'turn right': [
    'turn right', 'go right', 'veer right', 'head right', 'take right', 'bear right',
    'right turn', 'turn to right', 'move right', 'steer right', 'go to right',
    'दाएं मुड़ो', 'दाएं', 'दायीं ओर', 'दाएं जाओ',
  ],
  'go straight': [
    'go straight', 'straight ahead', 'go forward', 'move forward', 'continue straight',
    'keep going', 'straight', 'ahead', 'forward',
    'सीधे जाओ', 'सीधे', 'आगे जाओ', 'सामने जाओ',
  ],
  'speed up': [
    'speed up', 'go faster', 'accelerate', 'increase speed', 'faster', 'speed',
    'pick up speed', 'hurry up', 'more speed', 'add speed',
    'तेज़ करो', 'तेज़', 'गति बढ़ाओ', 'तेज़ी से',
  ],
  'slow down': [
    'slow down', 'go slower', 'decelerate', 'reduce speed', 'slow', 'slower',
    'ease up', 'less speed', 'decrease speed', 'brake',
    'धीमा करो', 'धीमा', 'गति कम करो', 'रफ़्तार कम करो',
  ],
  'stop': [
    'stop', 'halt', 'full stop', 'come to stop', 'stop now', 'stop vehicle',
    'रुको', 'पूरी तरह रुको', 'रोको', 'ठहरो',
  ],
};

export const COMMAND_GRAMMAR: {
  steering: string[];
  speed: string[];
  lights: string[];
  horn: string[];
  wipers: string[];
  indicators: string[];
  emergency: string[];
} = {
  steering: [
    // English commands - expanded variations
    'turn left', 'go left', 'veer left', 'head left', 'take left', 'bear left',
    'turn right', 'go right', 'veer right', 'head right', 'take right', 'bear right',
    'go straight', 'straight ahead', 'go forward', 'move forward', 'continue straight',
    'sharp left', 'sharp right', 'left turn', 'right turn',
    'steer left', 'steer right', 'move left', 'move right',
    // Hindi translations
    'बाएं मुड़ो', 'बाएं', 'बायीं ओर', 'बाएं जाओ',
    'दाएं मुड़ो', 'दाएं', 'दायीं ओर', 'दाएं जाओ',
    'सीधे जाओ', 'सीधे', 'आगे जाओ', 'सामने जाओ',
    'तेज़ बाएं', 'तेज़ दाएं',
  ],
  speed: [
    // English commands - expanded variations
    'speed up', 'go faster', 'accelerate', 'increase speed', 'faster', 'speed',
    'pick up speed', 'hurry up', 'more speed', 'add speed', 'step on it',
    'slow down', 'go slower', 'decelerate', 'reduce speed', 'slow', 'slower',
    'ease up', 'less speed', 'decrease speed', 'brake', 'apply brake',
    'stop', 'halt', 'full stop', 'come to stop', 'stop now', 'stop vehicle',
    'immediate stop', 'emergency stop',
    // Hindi translations
    'तेज़ करो', 'तेज़', 'गति बढ़ाओ', 'तेज़ी से',
    'धीमा करो', 'धीमा', 'गति कम करो', 'रफ़्तार कम करो',
    'रुको', 'पूरी तरह रुको', 'रोको', 'ठहरो',
  ],
  lights: [
    // English commands - expanded variations
    'lights on', 'turn on lights', 'switch on lights', 'enable lights', 'light on',
    'lights off', 'turn off lights', 'switch off lights', 'disable lights', 'light off',
    'high beam', 'high beam on', 'turn on high beam', 'enable high beam', 'high beams',
    'low beam', 'low beam on', 'turn on low beam', 'enable low beam', 'low beams',
    'hazards on', 'turn on hazards', 'hazard lights on', 'enable hazards', 'hazards',
    'hazards off', 'turn off hazards', 'hazard lights off', 'disable hazards',
    'flashers on', 'flashers off', 'emergency lights on', 'emergency lights off',
  ],
  horn: [
    // English commands
    'horn',
    'beep',
    'honk',
    'sound horn',
    'press horn',
  ],
  wipers: [
    // English commands
    'wipers on', 'turn on wipers', 'enable wipers', 'activate wipers',
    'wipers off', 'turn off wipers', 'disable wipers', 'deactivate wipers',
    'wipers low', 'slow wipers', 'low speed wipers',
    'wipers medium', 'medium wipers', 'medium speed wipers',
    'wipers high', 'fast wipers', 'high speed wipers', 'maximum wipers',
    'increase wipers', 'faster wipers', 'speed up wipers',
    'decrease wipers', 'slower wipers', 'slow down wipers',
  ],
  indicators: [
    // English commands
    'indicator left', 'turn signal left', 'left signal', 'left indicator',
    'indicator right', 'turn signal right', 'right signal', 'right indicator',
    'turn off indicator', 'turn off signal', 'cancel indicator', 'signal off',
    'left turn', 'right turn', 'signal left', 'signal right',
  ],
  emergency: [
    // English commands
    'stop',
    'emergency',
    'brake',
    'halt',
    'emergency stop',
    'emergency brake',
    'full stop',
    'immediate stop',
    // Hindi translations
    'रुको', // ruko (stop)
    'आपातकाल', // aapatkaal (emergency)
    'आपातकालीन रोक', // aapatkaaleen rok (emergency stop)
  ],
};

/**
 * Safety rules and constraints for command execution.
 * Defines limits, thresholds, and requirements for safe vehicle operation.
 */
export const SAFETY_RULES: {
  steering: {
    maxAngle: number;
    speedLimitForSharpTurns: number;
    confirmationRequired: string[];
  };
  speed: {
    maxIncrementPercent: number;
    minDecrementPercent: number;
    emergencyStopAlways: boolean;
  };
  rateLimiting: {
    minCommandIntervalMs: number;
    emergencyOverride: boolean;
  };
  criticalCommands: string[];
} = {
  steering: {
    /** Maximum steering angle in degrees (range: -45 to 45) */
    maxAngle: 45,
    /** Maximum speed in km/h allowed when performing sharp turns */
    speedLimitForSharpTurns: 30,
    /** Commands that require explicit user confirmation before execution */
    confirmationRequired: ['sharp left', 'sharp right', 'तेज़ बाएं', 'तेज़ दाएं'],
  },
  speed: {
    /** Maximum percentage increase in speed per command (prevents sudden acceleration) */
    maxIncrementPercent: 20,
    /** Minimum percentage decrease in speed per command (ensures gradual braking) */
    minDecrementPercent: 5,
    /** Whether emergency stop commands should always be executed regardless of other constraints */
    emergencyStopAlways: true,
  },
  rateLimiting: {
    /** Minimum time interval in milliseconds between consecutive commands (prevents command spam) */
    minCommandIntervalMs: 2000,
    /** Whether emergency commands can override rate limiting */
    emergencyOverride: true,
  },
  /** List of critical commands that have highest priority and safety checks */
  criticalCommands: ['stop', 'emergency', 'brake', 'halt', 'रुको', 'आपातकाल'],
};

/**
 * Default configuration for speech recognition service.
 * These settings control how the system listens to and processes voice input.
 */
export const SPEECH_CONFIG: {
  language: 'en-IN' | 'hi-IN' | 'en-US';
  continuous: boolean;
  interimResults: boolean;
  maxAlternatives: number;
  confidenceThreshold: number;
  fuzzyMatchThreshold: number;
} = {
  /** Primary language for speech recognition (en-IN supports both English and Hindi) */
  language: 'en-IN',
  /** Whether to continuously listen for speech or stop after one recognition */
  continuous: true,
  /** Whether to return partial results as the user speaks (provides real-time feedback) */
  interimResults: true,
  /** Maximum number of alternative transcriptions to consider */
  maxAlternatives: 3,
  /** Minimum confidence score (0-1) required to accept a recognition result */
  confidenceThreshold: 0.5, // Lowered from 0.85 to accept more commands
  /** Threshold for fuzzy matching algorithms (0-1) - lower values accept more variations */
  fuzzyMatchThreshold: 0.5, // Threshold for enhanced fuzzy matching
};

/**
 * Voice feedback messages for user interaction.
 * Contains templates for confirmations, errors, and warnings that the system
 * will speak back to the user via text-to-speech.
 */
export const FEEDBACK_MESSAGES: {
  confirmations: Record<string, string>;
  errors: Record<string, string>;
  warnings: Record<string, string>;
} = {
  confirmations: {
    steer_left: 'Turning left',
    steer_right: 'Turning right',
    steer_straight: 'Going straight',
    accelerate: 'Speeding up',
    decelerate: 'Slowing down',
    brake: 'Stopping now',
    lights_on: 'Lights turned on',
    lights_off: 'Lights turned off',
    high_beam_on: 'High beam activated',
    high_beam_off: 'High beam deactivated',
    hazards_on: 'Hazard lights activated',
    hazards_off: 'Hazard lights deactivated',
    horn: 'Horn activated',
    emergency: 'Emergency stop activated',
  },
  errors: {
    low_confidence: "I didn't catch that clearly. Could you say it again?",
    rate_limited: "Hold on a moment, please wait before the next command.",
    unsafe: "That's not safe right now. Let me suggest a safer option.",
    not_recognized: "I'm not sure what you mean. Try saying 'turn left', 'speed up', or 'lights on'.",
    system_error: "Something went wrong. Let me try again.",
    connection_error: "I'm having trouble connecting. Please check your internet.",
  },
  warnings: {
    too_fast_for_turn: 'Speed too high. Slow down first.',
    needs_confirmation: 'Please confirm: {command}',
    low_battery: 'Battery level is low.',
    approaching_limit: 'Approaching speed limit.',
  },
};

/**
 * Backend API configuration.
 * Defines endpoints and settings for communicating with the vehicle control backend.
 */
export const API_CONFIG: {
  baseUrl: string;
  endpoints: {
    command: string;
    status: string;
    history: string;
    emergencyStop: string;
  };
  timeout: number;
} = {
  /** Base URL for the backend API (can be overridden via environment variable) */
  baseUrl: import.meta.env.VITE_API_URL || 'http://localhost:8000',
  endpoints: {
    /** Endpoint for sending voice commands to the vehicle */
    command: '/api/command',
    /** Endpoint for fetching current vehicle status */
    status: '/api/status',
    /** Endpoint for retrieving command history */
    history: '/api/history',
    /** Endpoint for emergency stop functionality */
    emergencyStop: '/api/emergency-stop',
  },
  /** Request timeout in milliseconds */
  timeout: 5000,
};

// Legacy constants (kept for backward compatibility)
/**
 * @deprecated Use COMMAND_GRAMMAR instead. Legacy command pattern matching.
 */
export const COMMAND_PATTERNS = {
  START_ENGINE: /start|turn on|ignite/i,
  STOP_ENGINE: /stop|turn off|shut down/i,
  ACCELERATE: /accelerate|speed up|go faster/i,
  BRAKE: /brake|slow down|decelerate/i,
  TURN_LEFT: /turn left|go left/i,
  TURN_RIGHT: /turn right|go right/i,
  NAVIGATE: /navigate to|go to|drive to/i,
};

/**
 * @deprecated Use SAFETY_RULES instead. Legacy safety thresholds.
 */
export const SAFETY_THRESHOLDS = {
  MAX_SPEED: 120,
  MIN_FUEL_LEVEL: 10,
  EMERGENCY_STOP_KEYWORDS: ['stop', 'emergency', 'help', 'danger'],
};
