/**
 * Voice feedback service using Web Speech Synthesis API for audio confirmations.
 * Provides bilingual support (English and Hindi) with priority-based queuing.
 */

import type { VoiceFeedbackConfig, VehicleState } from '../types';
import { FEEDBACK_MESSAGES } from '../utils/constants';
import { 
  detectError, 
  formatErrorMessage, 
  shouldInterruptSpeech,
  type ErrorContext
} from './errorDetection';

/**
 * Bilingual message mappings for voice feedback.
 * Maps intent/action combinations to appropriate messages in both languages.
 */
const BILINGUAL_MESSAGES: Record<string, { en: string; hi: string }> = {
  steer_left: {
    en: 'Turning left now',
    hi: 'अब बाएं मुड़ रहे हैं', // ab bayen mud rahe hain
  },
  steer_right: {
    en: 'Turning right now',
    hi: 'अब दाएं मुड़ रहे हैं', // ab dayen mud rahe hain
  },
  steer_straight: {
    en: 'Going straight',
    hi: 'सीधे जा रहे हैं', // seedhe ja rahe hain
  },
  accelerate: {
    en: 'Speeding up',
    hi: 'गति बढ़ा रहे हैं', // gati badha rahe hain
  },
  decelerate: {
    en: 'Slowing down',
    hi: 'गति कम कर रहे हैं', // gati kam kar rahe hain
  },
  brake: {
    en: 'Stopping now',
    hi: 'अब रुक रहे हैं', // ab ruk rahe hain
  },
  emergency: {
    en: 'Emergency stop activated',
    hi: 'आपातकालीन रोक सक्रिय', // aapatkaaleen rok sakriya
  },
};

/**
 * Voice feedback service class for text-to-speech functionality.
 * Handles voice selection, priority queuing, and bilingual support.
 */
export default class VoiceFeedback {
  private synth: SpeechSynthesis;
  private voice: SpeechSynthesisVoice | null = null;
  private config: VoiceFeedbackConfig;
  private isSpeaking: boolean = false;
  private queue: Array<{ message: string; priority: 'low' | 'medium' | 'high' }> = [];
  private voicesLoaded: boolean = false;
  private lastSpokenMessage: string = '';
  private lastSpokenTime: number = 0;
  private messageRepeatCount: Map<string, number> = new Map();
  private readonly DEDUP_WINDOW_MS = 2000; // Don't repeat same message within 2 seconds
  private readonly REPEAT_ALLOW_DELAY_MS = 5000; // Allow repeats after 5 seconds (for road noise scenarios)
  private onSpeakingStateChange?: (isSpeaking: boolean, priority?: 'low' | 'medium' | 'high') => void;
  private currentPriority: 'low' | 'medium' | 'high' | null = null;
  private queueProcessingIterations: number = 0;
  private readonly MAX_QUEUE_ITERATIONS = 10; // Prevent infinite loops

  /**
   * Initialize the voice feedback service.
   * 
   * @param config - Voice feedback configuration
   */
  constructor(config: VoiceFeedbackConfig) {
    // Check browser support
    if (!('speechSynthesis' in window)) {
      console.warn('[VoiceFeedback] Speech synthesis not supported in this browser');
      // Create a dummy config to prevent errors
      this.config = { ...config, enabled: false };
      this.synth = {} as SpeechSynthesis;
      return;
    }

    this.synth = window.speechSynthesis;
    this.config = { ...config };

    // Load voices (may be async)
    this.loadVoices();

    // Listen for voices loaded event (some browsers load voices asynchronously)
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = () => {
        this.loadVoices();
      };
    }

    // Set up speech end handler for queue processing
    this.setupQueueProcessor();
  }

  /**
   * Load available voices and select the best voice for the configured language.
   * Prefers Google voices over system voices for better quality.
   */
  private loadVoices(): void {
    try {
      const voices = this.synth.getVoices();
      
      if (voices.length === 0) {
        console.warn('[VoiceFeedback] No voices available yet, will retry');
        this.voicesLoaded = false;
        return;
      }

      this.voicesLoaded = true;

      // Filter voices by language
      const langCode = this.config.language === 'hi-IN' ? 'hi' : 'en';
      const matchingVoices = voices.filter(voice => {
        const voiceLang = voice.lang.toLowerCase();
        return voiceLang.includes(langCode) || voiceLang.includes('in');
      });

      if (matchingVoices.length === 0) {
        console.warn(`[VoiceFeedback] No voices found for language ${this.config.language}`);
        // Fallback to any available voice
        this.voice = voices[0] || null;
        return;
      }

      // Prefer Google voices (usually better quality)
      const googleVoice = matchingVoices.find(voice =>
        voice.name.toLowerCase().includes('google')
      );

      if (googleVoice) {
        this.voice = googleVoice;
        console.log(`[VoiceFeedback] Selected Google voice: ${googleVoice.name}`);
      } else {
        // Fallback to first matching voice
        this.voice = matchingVoices[0];
        console.log(`[VoiceFeedback] Selected voice: ${matchingVoices[0].name}`);
      }
    } catch (error) {
      console.error('[VoiceFeedback] Error loading voices:', error);
      this.voicesLoaded = false;
    }
  }

  /**
   * Create a speech synthesis utterance with configured settings.
   * 
   * @param message - Text message to speak
   * @returns Configured SpeechSynthesisUtterance
   */
  private createUtterance(message: string): SpeechSynthesisUtterance {
    const utterance = new SpeechSynthesisUtterance(message);

    // Set voice if available
    if (this.voice) {
      utterance.voice = this.voice;
    }

    // Apply configuration
    utterance.rate = Math.max(0.1, Math.min(10, this.config.rate));
    utterance.pitch = Math.max(0, Math.min(2, this.config.pitch));
    utterance.volume = Math.max(0, Math.min(1, this.config.volume));

    // Set language
    utterance.lang = this.config.language;

    return utterance;
  }

  /**
   * Set up queue processor to handle speech end events.
   */
  private setupQueueProcessor(): void {
    // This will be called when speech ends
    const processQueue = () => {
      if (this.queue.length > 0 && !this.isSpeaking) {
        const next = this.queue.shift();
        if (next) {
          this.speakImmediate(next.message);
        }
      }
    };

    // We'll attach this to utterance.onend in speakImmediate
    this.processQueue = processQueue;
  }

  private processQueue: (() => void) | null = null;

  /**
   * Internal method to speak immediately without queuing.
   * 
   * @param message - Message to speak
   */
  private speakImmediate(message: string): void {
    if (!this.config.enabled) {
      console.log('[VoiceFeedback] Speech disabled, skipping:', message);
      return;
    }

    if (!('speechSynthesis' in window)) {
      console.warn('[VoiceFeedback] Speech synthesis not supported');
      return;
    }

    if (!this.voicesLoaded) {
      // Retry loading voices
      this.loadVoices();
      if (!this.voicesLoaded) {
        console.warn('[VoiceFeedback] Voices not loaded, skipping speech');
        return;
      }
    }

    // Debug: Log speech attempt
    console.log(`[VoiceFeedback] Attempting to speak: "${message}"`);
    console.log(`[VoiceFeedback] Current state - isSpeaking: ${this.isSpeaking}, queue length: ${this.queue.length}`);

    try {
      const utterance = this.createUtterance(message);
      
      // Debug: Log utterance configuration
      console.log(`[VoiceFeedback] Utterance config - rate: ${utterance.rate}, pitch: ${utterance.pitch}, volume: ${utterance.volume}, lang: ${utterance.lang}`);

      utterance.onstart = () => {
        this.isSpeaking = true;
        this.lastSpokenMessage = message;
        this.lastSpokenTime = Date.now();
        console.log(`[VoiceFeedback] ✓ Speech started: "${message}"`);
        console.log(`[VoiceFeedback] Timestamp: ${new Date().toISOString()}`);
        // Notify that we're speaking with priority (so mic can decide whether to pause)
        if (this.onSpeakingStateChange) {
          this.onSpeakingStateChange(true, this.currentPriority || undefined);
        }
      };

      utterance.onend = () => {
        this.isSpeaking = false;
        this.currentPriority = null;
        const duration = Date.now() - this.lastSpokenTime;
        console.log(`[VoiceFeedback] ✓ Speech ended: "${message}" (duration: ${duration}ms)`);
        console.log(`[VoiceFeedback] Queue status - remaining items: ${this.queue.length}`);
        // Notify that we're done speaking (so mic can resume)
        if (this.onSpeakingStateChange) {
          this.onSpeakingStateChange(false);
        }
        // Process next item in queue (non-recursive, bounded)
        this.processNextInQueue();
      };

      utterance.onerror = (event) => {
        console.error(`[VoiceFeedback] ✗ Speech error for "${message}":`, event.error);
        console.error(`[VoiceFeedback] Error details:`, {
          error: event.error,
          type: event.type,
          charIndex: (event as any).charIndex,
          utterance: message,
        });
        this.isSpeaking = false;
        this.currentPriority = null;
        // Notify that we're done speaking (even on error)
        if (this.onSpeakingStateChange) {
          this.onSpeakingStateChange(false);
        }
        // Process next item in queue even on error (non-recursive, bounded)
        this.processNextInQueue();
      };
      
      // Debug: Log before speaking
      console.log(`[VoiceFeedback] Calling synth.speak() for: "${message}"`);
      console.log(`[VoiceFeedback] Speech synthesis state - pending: ${this.synth.pending}, speaking: ${this.synth.speaking}`);

      this.synth.speak(utterance);
    } catch (error) {
      console.error('[VoiceFeedback] Error speaking:', error);
      this.isSpeaking = false;
    }
  }

  /**
   * Speak a message with priority-based queuing and deduplication.
   * 
   * @param message - Text message to speak
   * @param priority - Priority level ('high', 'medium', 'low')
   */
  speak(message: string, priority: 'low' | 'medium' | 'high' = 'medium'): void {
    if (!this.config.enabled) {
      return;
    }

    if (!('speechSynthesis' in window)) {
      console.warn('[VoiceFeedback] Speech synthesis not supported');
      return;
    }

    // Store current priority for callback
    this.currentPriority = priority;

    // Deduplication: Smarter logic - allow repeats after longer delay (for road noise scenarios)
    const now = Date.now();
    const timeSinceLastSpoken = now - this.lastSpokenTime;
    
    if (message === this.lastSpokenMessage) {
      // Same message - check if we should allow repeat
      if (timeSinceLastSpoken < this.DEDUP_WINDOW_MS) {
        // Very recent (within 2s) - check repeat count
        const repeatCount = this.messageRepeatCount.get(message) || 0;
        const maxRepeats = priority === 'high' ? 2 : priority === 'medium' ? 1 : 0; // high=3 total (1 initial + 2 repeats), medium=2 total, low=1 total
        
        if (repeatCount >= maxRepeats) {
          console.log(`[VoiceFeedback] Skipping duplicate message (already spoken ${repeatCount + 1} times): "${message}"`);
          return;
        }
        
        // Increment repeat count
        this.messageRepeatCount.set(message, repeatCount + 1);
      } else if (timeSinceLastSpoken < this.REPEAT_ALLOW_DELAY_MS) {
        // Between 2s and 5s - might be legitimate repeat (driver didn't hear)
        // Allow it but log for debugging
        console.log(`[VoiceFeedback] Allowing repeat after ${timeSinceLastSpoken}ms (driver may not have heard): "${message}"`);
        this.messageRepeatCount.set(message, 0); // Reset count for this repeat
      } else {
        // After 5s - definitely a new command, reset everything
        this.messageRepeatCount.clear();
        this.messageRepeatCount.set(message, 0);
      }
    } else {
      // New message, reset repeat count
      this.messageRepeatCount.clear();
      this.messageRepeatCount.set(message, 0);
    }

    // High priority: interrupt current speech (max 3 times total: 1 initial + 2 repeats)
    if (priority === 'high') {
      this.synth.cancel();
      this.queue = []; // Clear queue
      this.isSpeaking = false;
      this.speakImmediate(message);
      return;
    }

    // Medium priority: wait for current speech to finish (max 2 times total: 1 initial + 1 repeat)
    if (priority === 'medium') {
      if (this.isSpeaking) {
        // Wait for current speech to end (handled by onend callback)
        this.queue.push({ message, priority });
      } else {
        this.speakImmediate(message);
      }
      return;
    }

    // Low priority: add to queue (max 1 time - no repeats)
    if (priority === 'low') {
      this.queue.push({ message, priority });
      // Start processing if not already speaking
      if (!this.isSpeaking) {
        this.speakImmediate(message);
      }
    }
  }

  /**
   * Confirm a command execution with context-aware feedback message.
   * 
   * @param intent - Intent type (e.g., 'steer', 'throttle')
   * @param action - Optional action details (e.g., 'left', 'right')
   * @param contextMessage - Optional context-aware message (overrides default)
   * @param wasRedundant - Whether the command was redundant (already in desired state)
   */
  confirmCommand(
    intent: string, 
    action?: string, 
    contextMessage?: string,
    wasRedundant: boolean = false
  ): void {
    // If context message provided, use it (for state-aware feedback)
    if (contextMessage) {
      this.speak(contextMessage, wasRedundant ? 'low' : 'medium');
      return;
    }

    // Build message key
    let messageKey = intent;
    if (action) {
      messageKey = `${intent}_${action}`;
    }

    // Try to get bilingual message
    const bilingualMsg = BILINGUAL_MESSAGES[messageKey];
    let message: string;

    if (bilingualMsg) {
      // Use appropriate language
      message = this.config.language === 'hi-IN' ? bilingualMsg.hi : bilingualMsg.en;
    } else {
      // Fallback to FEEDBACK_MESSAGES
      const confirmationKey = Object.keys(FEEDBACK_MESSAGES.confirmations).find(key =>
        key.includes(intent) || (action && key.includes(action))
      );

      if (confirmationKey) {
        message = FEEDBACK_MESSAGES.confirmations[confirmationKey];
      } else {
        message = 'Command received';
      }
    }

    this.speak(message, wasRedundant ? 'low' : 'medium');
  }

  /**
   * Alert an error with intelligent priority based on error detection.
   * Uses advanced error detection system to determine severity and priority.
   * 
   * @param errorReason - Error reason key from FEEDBACK_MESSAGES.errors, or a user-friendly message
   * @param context - Optional context for error detection (vehicle state, transcript, etc.)
   */
  alertError(errorReason: string, context?: { vehicleState?: VehicleState; originalTranscript?: string; confidence?: number }): void {
    // Check if it's already a user-friendly message (contains common words)
    const isUserFriendlyMessage = errorReason.includes("I'm") || 
                                   errorReason.includes("I didn't") ||
                                   errorReason.includes("Could you") ||
                                   errorReason.includes("Try saying");
    
    let errorMessage: string;
    if (isUserFriendlyMessage) {
      // Already a user-friendly message, use it directly
      errorMessage = errorReason;
    } else {
      // Look up in FEEDBACK_MESSAGES
      errorMessage = FEEDBACK_MESSAGES.errors[errorReason] || 
                    FEEDBACK_MESSAGES.errors.system_error ||
                    "I'm not sure what happened. Let's try again.";
    }

    // Use advanced error detection system
    const errorContext: ErrorContext = {
      errorReason,
      vehicleState: context?.vehicleState,
      originalTranscript: context?.originalTranscript,
      confidence: context?.confidence,
      timestamp: Date.now(),
    };
    
    const detectionResult = detectError(errorReason, errorContext);
    
    // Format message with severity prefix if needed
    const formattedMessage = formatErrorMessage(errorMessage, detectionResult);
    
    // Determine priority from detection result
    const priority = detectionResult.priority;
    
    // If critical error, interrupt current speech
    if (shouldInterruptSpeech(detectionResult)) {
      this.synth.cancel();
      this.queue = [];
      this.isSpeaking = false;
    }
    
    // Speak with appropriate priority
    this.speak(formattedMessage, priority);
    
    // Log error detection for debugging
    console.log(`[VoiceFeedback] Error detected:`, {
      reason: errorReason,
      category: detectionResult.category,
      severity: detectionResult.severity,
      priority,
      requiresAction: detectionResult.requiresAction,
    });
  }

  /**
   * Announce a warning with high priority.
   * 
   * @param warningType - Warning type key from FEEDBACK_MESSAGES.warnings
   * @param details - Optional details to replace placeholders (e.g., {command})
   */
  announceWarning(warningType: string, details?: string): void {
    let message = FEEDBACK_MESSAGES.warnings[warningType] || 
                 'Warning: Please be careful.';

    // Replace placeholders
    if (details) {
      message = message.replace(/{command}/g, details);
      message = message.replace(/{speed}/g, details);
    }

    this.speak(message, 'high');
  }

  /**
   * Announce a status update with low priority (non-interrupting).
   * 
   * @param status - Status message to announce
   */
  announceStatus(status: string): void {
    this.speak(status, 'low');
  }

  /**
   * Process next item in queue (non-recursive, bounded).
   * Prevents infinite loops by limiting iterations.
   */
  private processNextInQueue(): void {
    // Reset iteration counter if queue is empty or we're speaking
    if (this.queue.length === 0 || this.isSpeaking) {
      this.queueProcessingIterations = 0;
      return;
    }
    
    // Prevent infinite loops
    if (this.queueProcessingIterations >= this.MAX_QUEUE_ITERATIONS) {
      console.warn(`[VoiceFeedback] Queue processing limit reached (${this.MAX_QUEUE_ITERATIONS}). Clearing queue.`);
      this.queue = [];
      this.queueProcessingIterations = 0;
      return;
    }
    
    this.queueProcessingIterations++;
    
    // Process next item - let onend callback handle subsequent items (non-recursive)
    if (this.processQueue) {
      this.processQueue();
    }
  }

  /**
   * Stop all current and queued speech.
   * Used for emergency interrupts.
   */
  stop(): void {
    this.synth.cancel();
    this.queue = [];
    this.isSpeaking = false;
    this.currentPriority = null;
    this.queueProcessingIterations = 0;
    console.log('[VoiceFeedback] All speech stopped and queue cleared');
  }

  /**
   * Emergency interrupt - immediately stop all speech and clear queue.
   * Used when emergency command is detected.
   */
  emergencyInterrupt(): void {
    this.stop();
    console.log('[VoiceFeedback] Emergency interrupt - all speech cancelled');
  }

  /**
   * Update the language and reload voices.
   * 
   * @param language - New language code ('en-IN' or 'hi-IN')
   */
  setLanguage(language: 'en-IN' | 'hi-IN'): void {
    this.config.language = language;
    this.loadVoices();
    console.log(`[VoiceFeedback] Language changed to ${language}`);
  }

  /**
   * Enable or disable voice feedback.
   * 
   * @param enabled - Whether to enable voice feedback
   */
  setEnabled(enabled: boolean): void {
    this.config.enabled = enabled;
    
    if (!enabled) {
      this.stop();
    }
    
    console.log(`[VoiceFeedback] Voice feedback ${enabled ? 'enabled' : 'disabled'}`);
  }

  /**
   * Get current configuration.
   * 
   * @returns Current voice feedback configuration
   */
  getConfig(): VoiceFeedbackConfig {
    return { ...this.config };
  }

  /**
   * Check if speech synthesis is available.
   * 
   * @returns True if speech synthesis is supported
   */
  isAvailable(): boolean {
    return 'speechSynthesis' in window && this.voicesLoaded;
  }

  /**
   * Set callback for speaking state changes.
   * Called when speaking starts (true) or ends (false).
   * 
   * @param callback - Callback function that receives isSpeaking boolean and optional priority
   */
  setSpeakingStateCallback(
    callback: (isSpeaking: boolean, priority?: 'low' | 'medium' | 'high') => void
  ): void {
    this.onSpeakingStateChange = callback;
  }
}
