/**
 * Advanced Error Detection System
 * Provides flexible, context-aware error detection with severity levels and configurable patterns
 */

import type { VehicleState } from '../types';

/**
 * Error severity levels
 */
export type ErrorSeverity = 'critical' | 'high' | 'medium' | 'low';

/**
 * Error categories
 */
export type ErrorCategory = 
  | 'safety'      // Safety-critical errors (emergency, battery, speed limits)
  | 'system'      // System errors (parsing, validation, internal)
  | 'network'     // Network/connection errors
  | 'user_input'  // User input errors (not recognized, ambiguous, low confidence)
  | 'hardware'    // Hardware/device errors
  | 'rate_limit'; // Rate limiting errors

/**
 * Error detection pattern
 */
export interface ErrorPattern {
  /** Pattern to match (string, regex, or function) */
  pattern: string | RegExp | ((errorReason: string, context?: ErrorContext) => boolean);
  /** Error category */
  category: ErrorCategory;
  /** Error severity */
  severity: ErrorSeverity;
  /** Whether this error requires immediate action */
  requiresAction: boolean;
  /** Custom priority override (if different from severity-based) */
  priorityOverride?: 'low' | 'medium' | 'high';
  /** Context conditions (optional) */
  contextConditions?: {
    minSpeed?: number;
    maxSpeed?: number;
    minBattery?: number;
    maxBattery?: number;
    isMoving?: boolean;
    emergencyMode?: boolean;
  };
}

/**
 * Error context for context-aware detection
 */
export interface ErrorContext {
  vehicleState?: VehicleState;
  errorReason: string;
  originalTranscript?: string;
  confidence?: number;
  timestamp?: number;
}

/**
 * Error detection result
 */
export interface ErrorDetectionResult {
  /** Detected error category */
  category: ErrorCategory;
  /** Error severity */
  severity: ErrorSeverity;
  /** Priority for voice feedback */
  priority: 'low' | 'medium' | 'high';
  /** Whether immediate action is required */
  requiresAction: boolean;
  /** Matched pattern (if any) */
  matchedPattern?: ErrorPattern;
  /** Additional metadata */
  metadata?: {
    isCritical: boolean;
    shouldInterrupt: boolean;
    repeatCount?: number;
  };
}

/**
 * Configurable error detection patterns
 * Can be extended or overridden per deployment
 */
export const ERROR_PATTERNS: ErrorPattern[] = [
  // CRITICAL - Safety errors
  {
    pattern: /emergency|urgent|stop.*immediately|halt.*now/i,
    category: 'safety',
    severity: 'critical',
    requiresAction: true,
    priorityOverride: 'high',
  },
  {
    pattern: (reason, context) => {
      return reason.includes('battery_too_low') || 
             (context?.vehicleState?.batteryLevel !== undefined && 
              context.vehicleState.batteryLevel < 10);
    },
    category: 'safety',
    severity: 'critical',
    requiresAction: true,
    priorityOverride: 'high',
    contextConditions: {
      maxBattery: 10,
    },
  },
  {
    pattern: /connection.*error|network.*error|backend.*unavailable|api.*error/i,
    category: 'network',
    severity: 'critical',
    requiresAction: true,
    priorityOverride: 'high',
  },
  
  // HIGH - Important errors
  {
    pattern: /too_fast|speed.*limit|unsafe.*speed/i,
    category: 'safety',
    severity: 'high',
    requiresAction: true,
    contextConditions: {
      minSpeed: 50, // More critical at higher speeds
    },
  },
  {
    pattern: /angle_too_large|turn.*too.*sharp/i,
    category: 'safety',
    severity: 'high',
    requiresAction: true,
  },
  {
    pattern: /increment_too_large|speed.*increase.*too.*much/i,
    category: 'safety',
    severity: 'high',
    requiresAction: false,
  },
  {
    pattern: /hardware.*error|device.*error|sensor.*error/i,
    category: 'hardware',
    severity: 'high',
    requiresAction: true,
  },
  
  // MEDIUM - Standard errors
  {
    pattern: /not_recognized|unrecognized|don't.*know|not.*sure/i,
    category: 'user_input',
    severity: 'medium',
    requiresAction: false,
  },
  {
    pattern: /ambiguous|unclear|not.*specific/i,
    category: 'user_input',
    severity: 'medium',
    requiresAction: false,
  },
  {
    pattern: /parsing.*failed|couldn't.*process|process.*error/i,
    category: 'system',
    severity: 'medium',
    requiresAction: false,
  },
  {
    pattern: /validation.*failed|invalid.*command/i,
    category: 'system',
    severity: 'medium',
    requiresAction: false,
  },
  
  // LOW - Minor errors
  {
    pattern: /rate_limited|too.*fast|wait.*moment/i,
    category: 'rate_limit',
    severity: 'low',
    requiresAction: false,
  },
  {
    pattern: /low_confidence|didn't.*catch|say.*again/i,
    category: 'user_input',
    severity: 'low',
    requiresAction: false,
  },
  {
    pattern: /already_.*|redundant/i,
    category: 'system',
    severity: 'low',
    requiresAction: false,
  },
];

/**
 * Default error detection configuration
 */
export const DEFAULT_ERROR_CONFIG = {
  /** Enable context-aware detection */
  enableContextAware: true,
  /** Enable severity-based priority */
  enableSeverityPriority: true,
  /** Fallback severity if no pattern matches */
  fallbackSeverity: 'medium' as ErrorSeverity,
  /** Fallback category if no pattern matches */
  fallbackCategory: 'system' as ErrorCategory,
};

/**
 * Detect error characteristics from error reason and context
 * 
 * @param errorReason - Error reason string or key
 * @param context - Optional error context (vehicle state, transcript, etc.)
 * @param customPatterns - Optional custom error patterns to use instead of defaults
 * @returns ErrorDetectionResult with category, severity, and priority
 */
export function detectError(
  errorReason: string,
  context?: ErrorContext,
  customPatterns?: ErrorPattern[]
): ErrorDetectionResult {
  const patterns = customPatterns || ERROR_PATTERNS;
  const normalizedReason = errorReason.toLowerCase().trim();
  
  // Try to match against patterns (in order of priority)
  for (const pattern of patterns) {
    let matches = false;
    
    // Check pattern type and match
    if (typeof pattern.pattern === 'string') {
      matches = normalizedReason.includes(pattern.pattern.toLowerCase());
    } else if (pattern.pattern instanceof RegExp) {
      matches = pattern.pattern.test(normalizedReason);
    } else if (typeof pattern.pattern === 'function') {
      matches = pattern.pattern(errorReason, context);
    }
    
    if (matches) {
      // Check context conditions if provided
      if (pattern.contextConditions && context?.vehicleState) {
        const state = context.vehicleState;
        const conditions = pattern.contextConditions;
        
        // Check speed conditions
        if (conditions.minSpeed !== undefined && (state.speed || 0) < conditions.minSpeed) {
          continue; // Pattern doesn't match context
        }
        if (conditions.maxSpeed !== undefined && (state.speed || 0) > conditions.maxSpeed) {
          continue;
        }
        
        // Check battery conditions
        if (conditions.minBattery !== undefined && (state.batteryLevel || 100) < conditions.minBattery) {
          continue;
        }
        if (conditions.maxBattery !== undefined && (state.batteryLevel || 100) > conditions.maxBattery) {
          continue;
        }
        
        // Check movement status
        if (conditions.isMoving !== undefined && state.isMoving !== conditions.isMoving) {
          continue;
        }
        
        // Check emergency mode
        if (conditions.emergencyMode !== undefined && state.emergencyMode !== conditions.emergencyMode) {
          continue;
        }
      }
      
      // Determine priority
      const priority = pattern.priorityOverride || 
                      severityToPriority(pattern.severity);
      
      return {
        category: pattern.category,
        severity: pattern.severity,
        priority,
        requiresAction: pattern.requiresAction,
        matchedPattern: pattern,
        metadata: {
          isCritical: pattern.severity === 'critical',
          shouldInterrupt: pattern.severity === 'critical' || pattern.severity === 'high',
          repeatCount: 0,
        },
      };
    }
  }
  
  // No pattern matched - use fallback
  return {
    category: DEFAULT_ERROR_CONFIG.fallbackCategory,
    severity: DEFAULT_ERROR_CONFIG.fallbackSeverity,
    priority: severityToPriority(DEFAULT_ERROR_CONFIG.fallbackSeverity),
    requiresAction: false,
    metadata: {
      isCritical: false,
      shouldInterrupt: false,
    },
  };
}

/**
 * Convert error severity to voice feedback priority
 * 
 * @param severity - Error severity level
 * @returns Voice feedback priority
 */
function severityToPriority(severity: ErrorSeverity): 'low' | 'medium' | 'high' {
  switch (severity) {
    case 'critical':
      return 'high';
    case 'high':
      return 'high';
    case 'medium':
      return 'medium';
    case 'low':
      return 'low';
    default:
      return 'medium';
  }
}

/**
 * Get error message with severity prefix if needed
 * 
 * @param errorMessage - Base error message
 * @param detectionResult - Error detection result
 * @returns Formatted error message
 */
export function formatErrorMessage(
  errorMessage: string,
  detectionResult: ErrorDetectionResult
): string {
  if (detectionResult.severity === 'critical') {
    return `Urgent: ${errorMessage}`;
  }
  
  if (detectionResult.severity === 'high' && detectionResult.requiresAction) {
    return `Important: ${errorMessage}`;
  }
  
  return errorMessage;
}

/**
 * Check if error should interrupt current speech
 * 
 * @param detectionResult - Error detection result
 * @returns True if should interrupt
 */
export function shouldInterruptSpeech(detectionResult: ErrorDetectionResult): boolean {
  return detectionResult.metadata?.shouldInterrupt ?? 
         (detectionResult.severity === 'critical' || detectionResult.severity === 'high');
}

/**
 * Get recommended repeat count for error message
 * 
 * @param detectionResult - Error detection result
 * @returns Recommended repeat count
 */
export function getErrorRepeatCount(detectionResult: ErrorDetectionResult): number {
  switch (detectionResult.severity) {
    case 'critical':
      return 2; // Repeat 2 times (3 total)
    case 'high':
      return 1; // Repeat 1 time (2 total)
    case 'medium':
      return 0; // No repeat (1 total)
    case 'low':
      return 0; // No repeat (1 total)
    default:
      return 0;
  }
}

