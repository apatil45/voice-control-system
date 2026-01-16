/**
 * Comprehensive TypeScript types for the voice control system
 */

/**
 * Represents the current state of the vehicle, including movement, lighting, and system status.
 * This interface tracks all physical and operational parameters of the vehicle.
 */
export interface VehicleState {
  /** Current speed of the vehicle in km/h (range: 0-120) */
  speed: number;
  
  /** Current direction of movement */
  direction: 'straight' | 'left' | 'right';
  
  /** Steering angle in degrees (range: -45 to 45, where negative is left, positive is right) */
  angle: number;
  
  /** Whether the vehicle's headlights are currently on */
  lightsOn: boolean;
  
  /** Whether the high beam lights are currently on */
  highBeamOn: boolean;
  
  /** Whether the hazard lights are currently on */
  hazardsOn: boolean;
  
  /** Turn signal indicator: 'left', 'right', or null if off */
  turnSignal: 'left' | 'right' | null;
  
  /** Wiper status: 'off', 'low', 'medium', 'high' */
  wiperStatus: 'off' | 'low' | 'medium' | 'high';
  
  /** Current gear: 'P' (Park), 'R' (Reverse), 'N' (Neutral), 'D' (Drive) */
  gear: 'P' | 'R' | 'N' | 'D';
  
  /** Odometer reading in kilometers */
  odometer: number;
  
  /** Trip meter in kilometers */
  tripMeter: number;
  
  /** Battery level as a percentage (range: 0-100) */
  batteryLevel: number;
  
  /** Whether the vehicle is currently in motion */
  isMoving: boolean;
  
  /** Timestamp (in milliseconds) of when the last command was executed */
  lastCommandTime: number;
  
  /** Whether the vehicle is currently in emergency mode */
  emergencyMode: boolean;
}

/**
 * Represents a parsed intent extracted from voice input.
 * This interface contains the structured interpretation of a voice command,
 * including the detected intent type, action, parameters, and confidence level.
 */
export interface ParsedIntent {
  /** Whether the intent was successfully parsed from the voice input */
  success: boolean;
  
  /** The type of intent detected from the voice command */
  intent?: 'steer' | 'throttle' | 'brake' | 'lights' | 'horn' | 'wipers' | 'indicators' | 'emergency';
  
  /** Specific action to be performed (e.g., "turn left", "increase speed") */
  action?: string;
  
  /** Additional parameters extracted from the command (e.g., speed value, angle) */
  parameters?: Record<string, any>;
  
  /** Confidence score of the intent parsing (range: 0-1, where 1 is highest confidence) */
  confidence: number;
  
  /** The original transcript text from the speech recognition */
  originalTranscript: string;
  
  /** Timestamp (in milliseconds) when the intent was parsed */
  timestamp: number;
  
  /** Reason for parsing failure, if success is false */
  reason?: string;
}

/**
 * Represents the result of validating a parsed intent against safety rules and constraints.
 * This interface provides feedback on whether a command is safe to execute and any warnings
 * or alternatives that should be considered.
 */
export interface ValidationResult {
  /** Whether the command is valid and safe to execute */
  valid: boolean;
  
  /** Explanation of why the command is invalid, if applicable */
  reason?: string;
  
  /** Whether this command requires user confirmation before execution */
  requiresConfirmation?: boolean;
  
  /** A safer alternative intent that could be executed instead */
  safeAlternative?: ParsedIntent;
  
  /** Warning message to display to the user even if the command is valid */
  warningMessage?: string;
}

/**
 * Represents a logged command entry in the system's command history.
 * This interface tracks all voice commands with their execution details,
 * performance metrics, and outcomes for analytics and debugging purposes.
 */
export interface CommandLog {
  /** Unique identifier for this command log entry */
  id: string;
  
  /** Timestamp (in milliseconds) when the command was received */
  timestamp: number;
  
  /** The original transcript text from speech recognition */
  transcript: string;
  
  /** The detected intent type */
  intent: string;
  
  /** Parameters extracted from the command */
  parameters: Record<string, any>;
  
  /** Confidence score of the intent parsing (range: 0-1) */
  confidence: number;
  
  /** Whether the command was successfully executed */
  success: boolean;
  
  /** Processing latency in milliseconds (time from recognition to execution) */
  latencyMs: number;
  
  /** Error message if the command failed to execute */
  errorMessage?: string;
}

/**
 * Configuration options for the speech recognition service.
 * This interface allows customization of the speech recognition behavior,
 * including language settings, recognition mode, and quality thresholds.
 */
export interface SpeechRecognitionConfig {
  /** Language code for speech recognition */
  language: 'en-IN' | 'hi-IN' | 'en-US';
  
  /** Whether to continuously listen for speech (true) or stop after one result (false) */
  continuous: boolean;
  
  /** Whether to return interim results (partial transcripts) as the user speaks */
  interimResults: boolean;
  
  /** Maximum number of alternative transcriptions to consider */
  maxAlternatives: number;
  
  /** Minimum confidence threshold (0-1) for accepting a recognition result */
  confidenceThreshold: number;
}

/**
 * Configuration options for the voice feedback (text-to-speech) service.
 * This interface allows customization of how the system provides audio feedback
 * to the user, including language, voice characteristics, and output settings.
 */
export interface VoiceFeedbackConfig {
  /** Whether voice feedback is enabled */
  enabled: boolean;
  
  /** Language code for text-to-speech output */
  language: 'en-IN' | 'hi-IN';
  
  /** Speech rate multiplier (range: 0.1-10, default: 1.0) */
  rate: number;
  
  /** Voice pitch (range: 0-2, default: 1.0) */
  pitch: number;
  
  /** Volume level (range: 0-1, default: 1.0) */
  volume: number;
}

// Legacy types (kept for backward compatibility)
/**
 * @deprecated Use VehicleState instead. Legacy interface for vehicle status.
 */
export interface VehicleStatus {
  speed: number;
  direction: string;
  location: {
    lat: number;
    lng: number;
  };
  fuelLevel: number;
  engineStatus: 'on' | 'off';
}

/**
 * @deprecated Use ParsedIntent instead. Legacy interface for intent representation.
 */
export interface Intent {
  action: string;
  target: string;
  parameters?: Record<string, any>;
}

/**
 * @deprecated Use CommandLog instead. Legacy interface for voice commands.
 */
export interface VoiceCommand {
  id: string;
  text: string;
  intent: string;
  timestamp: Date;
  status: 'pending' | 'executed' | 'rejected';
}
