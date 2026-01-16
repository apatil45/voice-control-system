/**
 * Noise cancellation and audio quality filtering for voice recognition.
 * Implements multiple strategies to improve recognition accuracy in noisy environments.
 */

/**
 * Configuration for noise cancellation
 */
export interface NoiseCancellationConfig {
  /** Minimum confidence threshold for accepting recognition results */
  minConfidence: number;
  /** Maximum transcript length to consider (filters out long noise) */
  maxTranscriptLength: number;
  /** Minimum transcript length to consider (filters out very short noise) */
  minTranscriptLength: number;
  /** Words/patterns to filter out as likely noise */
  noisePatterns: RegExp[];
  /** Enable confidence-based filtering */
  enableConfidenceFilter: boolean;
  /** Enable length-based filtering */
  enableLengthFilter: boolean;
  /** Enable pattern-based filtering */
  enablePatternFilter: boolean;
}

/**
 * Default noise cancellation configuration
 */
export const DEFAULT_NOISE_CONFIG: NoiseCancellationConfig = {
  minConfidence: 0.75, // Lower threshold for noisy environments
  maxTranscriptLength: 50, // Reject very long transcripts (likely noise)
  minTranscriptLength: 2, // Reject single characters
  noisePatterns: [
    /^[aeiou]+$/i, // Only vowels (likely noise)
    /^[bcdfghjklmnpqrstvwxyz]+$/i, // Only consonants (likely noise)
    /^\d+$/, // Only numbers (likely not a command)
    /^[^\w\s]+$/, // Only special characters
    /^(uh|um|ah|eh|oh|hmm|mmm)+$/i, // Filler words
    /^(the|a|an|is|are|was|were)+$/i, // Only articles/verbs (likely incomplete)
  ],
  enableConfidenceFilter: true,
  enableLengthFilter: true,
  enablePatternFilter: true,
};

/**
 * Result of noise cancellation check
 */
export interface NoiseCancellationResult {
  /** Whether the transcript passed noise cancellation */
  passed: boolean;
  /** Reason for rejection (if not passed) */
  reason?: string;
  /** Confidence adjustment factor (0-1) */
  confidenceAdjustment: number;
  /** Cleaned transcript */
  cleanedTranscript: string;
}

/**
 * Clean and normalize transcript for noise cancellation.
 * Removes filler words, normalizes spacing, and handles common noise patterns.
 */
export function cleanTranscript(transcript: string): string {
  if (!transcript || typeof transcript !== 'string') {
    return '';
  }

  // Remove common filler words and hesitations
  const fillerWords = /\b(uh|um|ah|eh|oh|hmm|mmm|er|erm|like|you know)\b/gi;
  let cleaned = transcript.replace(fillerWords, '');

  // Remove excessive punctuation
  cleaned = cleaned.replace(/[!?.]{2,}/g, '.');

  // Normalize whitespace
  cleaned = cleaned.replace(/\s+/g, ' ').trim();

  // Remove leading/trailing noise words
  cleaned = cleaned.replace(/^(the|a|an|is|are|was|were)\s+/i, '');
  cleaned = cleaned.replace(/\s+(the|a|an|is|are|was|were)$/i, '');

  return cleaned;
}

/**
 * Check if transcript is likely noise based on patterns.
 */
export function isNoisePattern(transcript: string, patterns: RegExp[]): boolean {
  const normalized = transcript.toLowerCase().trim();
  
  for (const pattern of patterns) {
    if (pattern.test(normalized)) {
      return true;
    }
  }
  
  return false;
}

/**
 * Calculate confidence adjustment based on transcript quality.
 * Factors considered:
 * - Transcript length (too short or too long = lower confidence)
 * - Word count (more words = potentially more reliable)
 * - Character diversity (repetitive = likely noise)
 */
export function calculateConfidenceAdjustment(
  transcript: string,
  originalConfidence: number
): number {
  const cleaned = cleanTranscript(transcript);
  const words = cleaned.split(/\s+/).filter(w => w.length > 0);
  const wordCount = words.length;
  const charCount = cleaned.length;

  let adjustment = 1.0;

  // Length-based adjustments
  if (charCount < 3) {
    adjustment *= 0.5; // Very short = likely noise
  } else if (charCount > 40) {
    adjustment *= 0.8; // Very long = might be multiple commands or noise
  }

  // Word count adjustments
  if (wordCount === 0) {
    adjustment = 0; // No words = definitely noise
  } else if (wordCount === 1) {
    adjustment *= 0.9; // Single word = less reliable
  } else if (wordCount >= 2 && wordCount <= 5) {
    adjustment *= 1.0; // Optimal word count
  } else if (wordCount > 5) {
    adjustment *= 0.85; // Too many words = might be noise or multiple commands
  }

  // Character diversity check (repetitive characters = likely noise)
  const uniqueChars = new Set(cleaned.toLowerCase().replace(/\s/g, '')).size;
  const totalChars = cleaned.replace(/\s/g, '').length;
  const diversity = totalChars > 0 ? uniqueChars / totalChars : 0;
  
  if (diversity < 0.3 && totalChars > 5) {
    adjustment *= 0.7; // Low diversity = likely repetitive noise
  }

  // Confidence-based adjustment
  if (originalConfidence < 0.7) {
    adjustment *= 0.8; // Low confidence = apply more penalty
  }

  return Math.max(0, Math.min(1, adjustment));
}

/**
 * Apply noise cancellation to a transcript.
 * Filters out noise, adjusts confidence, and validates transcript quality.
 */
export function applyNoiseCancellation(
  transcript: string,
  confidence: number,
  config: NoiseCancellationConfig = DEFAULT_NOISE_CONFIG
): NoiseCancellationResult {
  // Clean the transcript first
  const cleaned = cleanTranscript(transcript);

  // Check minimum length
  if (config.enableLengthFilter && cleaned.length < config.minTranscriptLength) {
    return {
      passed: false,
      reason: 'transcript_too_short',
      confidenceAdjustment: 0,
      cleanedTranscript: cleaned,
    };
  }

  // Check maximum length
  if (config.enableLengthFilter && cleaned.length > config.maxTranscriptLength) {
    return {
      passed: false,
      reason: 'transcript_too_long',
      confidenceAdjustment: 0,
      cleanedTranscript: cleaned,
    };
  }

  // Check for noise patterns
  if (config.enablePatternFilter && isNoisePattern(cleaned, config.noisePatterns)) {
    return {
      passed: false,
      reason: 'noise_pattern_detected',
      confidenceAdjustment: 0,
      cleanedTranscript: cleaned,
    };
  }

  // Check confidence threshold
  if (config.enableConfidenceFilter && confidence < config.minConfidence) {
    return {
      passed: false,
      reason: 'confidence_too_low',
      confidenceAdjustment: 0,
      cleanedTranscript: cleaned,
    };
  }

  // Calculate confidence adjustment
  const confidenceAdjustment = calculateConfidenceAdjustment(cleaned, confidence);

  // Final check: if adjusted confidence is too low, reject
  const adjustedConfidence = confidence * confidenceAdjustment;
  if (config.enableConfidenceFilter && adjustedConfidence < config.minConfidence) {
    return {
      passed: false,
      reason: 'adjusted_confidence_too_low',
      confidenceAdjustment,
      cleanedTranscript: cleaned,
    };
  }

  return {
    passed: true,
    confidenceAdjustment,
    cleanedTranscript: cleaned,
  };
}

/**
 * Filter out noise from multiple recognition alternatives.
 * Returns the best alternative after noise cancellation.
 */
export function filterNoiseFromAlternatives(
  alternatives: Array<{ transcript: string; confidence: number }>,
  config: NoiseCancellationConfig = DEFAULT_NOISE_CONFIG
): { transcript: string; confidence: number } | null {
  const validAlternatives: Array<{
    transcript: string;
    confidence: number;
    adjustedConfidence: number;
  }> = [];

  for (const alt of alternatives) {
    const result = applyNoiseCancellation(alt.transcript, alt.confidence, config);
    
    if (result.passed) {
      const adjustedConfidence = alt.confidence * result.confidenceAdjustment;
      validAlternatives.push({
        transcript: result.cleanedTranscript,
        confidence: alt.confidence,
        adjustedConfidence,
      });
    }
  }

  if (validAlternatives.length === 0) {
    return null;
  }

  // Return the alternative with highest adjusted confidence
  validAlternatives.sort((a, b) => b.adjustedConfidence - a.adjustedConfidence);
  const best = validAlternatives[0];

  return {
    transcript: best.transcript,
    confidence: best.adjustedConfidence, // Return adjusted confidence
  };
}

/**
 * Detect if audio input is likely noisy based on transcript characteristics.
 * Useful for adaptive noise cancellation.
 */
export function detectNoisyEnvironment(
  recentTranscripts: Array<{ transcript: string; confidence: number }>,
  threshold: number = 0.7
): boolean {
  if (recentTranscripts.length === 0) return false;

  // Calculate average confidence
  const avgConfidence =
    recentTranscripts.reduce((sum, t) => sum + t.confidence, 0) /
    recentTranscripts.length;

  // Count rejected transcripts (low confidence)
  const lowConfidenceCount = recentTranscripts.filter(
    t => t.confidence < threshold
  ).length;
  const rejectionRate = lowConfidenceCount / recentTranscripts.length;

  // Environment is noisy if:
  // - Average confidence is low, OR
  // - High rejection rate
  return avgConfidence < threshold || rejectionRate > 0.5;
}

/**
 * Adaptive noise cancellation configuration.
 * Adjusts noise cancellation parameters based on environment detection.
 */
export function getAdaptiveNoiseConfig(
  isNoisy: boolean
): NoiseCancellationConfig {
  if (isNoisy) {
    // More aggressive filtering in noisy environments
    return {
      ...DEFAULT_NOISE_CONFIG,
      minConfidence: 0.8, // Higher threshold
      minTranscriptLength: 3, // Require longer transcripts
      enableConfidenceFilter: true,
      enableLengthFilter: true,
      enablePatternFilter: true,
    };
  } else {
    // Relaxed filtering in quiet environments
    return {
      ...DEFAULT_NOISE_CONFIG,
      minConfidence: 0.7, // Lower threshold
      minTranscriptLength: 2, // Allow shorter transcripts
      enableConfidenceFilter: true,
      enableLengthFilter: true,
      enablePatternFilter: true,
    };
  }
}

