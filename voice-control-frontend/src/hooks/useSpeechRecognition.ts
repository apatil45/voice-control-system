/**
 * React hook for Web Speech Recognition API with full TypeScript support.
 * Provides speech recognition functionality with comprehensive error handling
 * and automatic restart capabilities.
 */

import { useState, useEffect, useCallback, useRef } from 'react';
import { applyNoiseCancellation, filterNoiseFromAlternatives, DEFAULT_NOISE_CONFIG } from '../services/noiseCancellation';

/**
 * Type definitions for Web Speech Recognition API
 */
interface SpeechRecognition extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  start(): void;
  stop(): void;
  abort(): void;
  onresult: ((event: SpeechRecognitionEvent) => void) | null;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onerror: ((event: SpeechRecognitionErrorEvent) => void) | null;
  onaudiostart: (() => void) | null;
  onaudioend: (() => void) | null;
}

interface SpeechRecognitionEvent {
  results: SpeechRecognitionResultList;
  resultIndex: number;
}

interface SpeechRecognitionResultList {
  length: number;
  item(index: number): SpeechRecognitionResult;
  [index: number]: SpeechRecognitionResult;
}

interface SpeechRecognitionResult {
  length: number;
  item(index: number): SpeechRecognitionAlternative;
  [index: number]: SpeechRecognitionAlternative;
  isFinal: boolean;
}

interface SpeechRecognitionAlternative {
  transcript: string;
  confidence: number;
}

interface SpeechRecognitionErrorEvent {
  error: string;
  message: string;
}

declare global {
  interface Window {
    SpeechRecognition: {
      prototype: SpeechRecognition;
      new (): SpeechRecognition;
    };
    webkitSpeechRecognition: {
      prototype: SpeechRecognition;
      new (): SpeechRecognition;
    };
  }
}

/**
 * Custom hook for speech recognition functionality.
 * 
 * @returns Object containing recognition state and control functions
 */
export default function useSpeechRecognition() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [interimTranscript, setInterimTranscript] = useState('');
  const [confidence, setConfidence] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [isSupported, setIsSupported] = useState(false);

  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const restartAttemptsRef = useRef(0);
  const restartTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const maxRestartAttempts = 3;

  /**
   * Check browser support and setup speech recognition instance
   */
  useEffect(() => {
    // More robust check - try both standard and webkit prefixes
    const SpeechRecognition =
      (window as any).SpeechRecognition || 
      (window as any).webkitSpeechRecognition ||
      (window as any).mozSpeechRecognition ||
      (window as any).msSpeechRecognition;
    
    if (!SpeechRecognition) {
      setIsSupported(false);
      console.warn('[useSpeechRecognition] Speech recognition not supported. Available:', {
        SpeechRecognition: !!(window as any).SpeechRecognition,
        webkitSpeechRecognition: !!(window as any).webkitSpeechRecognition,
        userAgent: navigator.userAgent
      });
      return;
    }
    
    // Set supported state
    setIsSupported(true);
    console.log('[useSpeechRecognition] Speech recognition is supported');
    
    // Create recognition instance (SpeechRecognition already checked above)
    const recognition = new SpeechRecognition();

    // Configure recognition
    recognition.lang = 'en-IN';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.maxAlternatives = 3;

    // Handle recognition results
    recognition.onresult = (event: SpeechRecognitionEvent) => {
      const results = event.results;
      const resultIndex = event.resultIndex;

      // Get the latest result
      const result = results[resultIndex];
      
      // Collect all alternatives for noise filtering
      const alternatives: Array<{ transcript: string; confidence: number }> = [];
      for (let i = 0; i < result.length && i < recognition.maxAlternatives; i++) {
        const alt = result[i];
        alternatives.push({
          transcript: alt.transcript,
          confidence: alt.confidence || 0,
        });
      }

      // Apply noise cancellation to find best alternative
      const filtered = filterNoiseFromAlternatives(alternatives, DEFAULT_NOISE_CONFIG);
      
      if (!filtered) {
        // All alternatives filtered out as noise
        console.warn('[useSpeechRecognition] All alternatives filtered as noise');
        return;
      }

      const transcriptText = filtered.transcript;
      const finalConfidence = filtered.confidence;

      if (result.isFinal) {
        // Apply additional noise cancellation check
        const noiseCheck = applyNoiseCancellation(transcriptText, finalConfidence, DEFAULT_NOISE_CONFIG);
        
        if (!noiseCheck.passed) {
          console.warn(`[useSpeechRecognition] Final result rejected: ${noiseCheck.reason}`);
          return;
        }

        // Final result: update transcript and confidence
        setTranscript((prev) => {
          // Append to previous transcript if continuous
          return prev ? `${prev} ${noiseCheck.cleanedTranscript}` : noiseCheck.cleanedTranscript;
        });
        setInterimTranscript('');
        setConfidence(noiseCheck.cleanedTranscript ? finalConfidence * noiseCheck.confidenceAdjustment : 0);
        console.log(
          `[useSpeechRecognition] Final result: "${noiseCheck.cleanedTranscript}" (confidence: ${finalConfidence * noiseCheck.confidenceAdjustment})`
        );
      } else {
        // Interim result: apply basic cleaning but don't filter aggressively
        const cleaned = transcriptText.trim();
        if (cleaned.length >= 2) {
          setInterimTranscript(cleaned);
          setConfidence(finalConfidence);
          console.log(
            `[useSpeechRecognition] Interim result: "${cleaned}"`
          );
        }
      }
    };

    // Handle recognition start
    recognition.onstart = () => {
      setIsListening(true);
      setError(null);
      restartAttemptsRef.current = 0; // Reset restart attempts on successful start
      console.log('[useSpeechRecognition] Recognition started');
    };

    // Handle recognition end
    recognition.onend = () => {
      setIsListening(false);
      console.log('[useSpeechRecognition] Recognition ended');

      // Auto-restart logic for continuous mode
      if (recognition.continuous && restartAttemptsRef.current < maxRestartAttempts) {
        console.log(
          `[useSpeechRecognition] Auto-restarting (attempt ${restartAttemptsRef.current + 1}/${maxRestartAttempts})`
        );
        restartAttemptsRef.current++;
        
        // Clear any existing timeout before setting a new one
        if (restartTimeoutRef.current) {
          clearTimeout(restartTimeoutRef.current);
        }
        
        restartTimeoutRef.current = setTimeout(() => {
          try {
            recognition.start();
          } catch (err) {
            console.warn('[useSpeechRecognition] Auto-restart failed:', err);
          } finally {
            restartTimeoutRef.current = null;
          }
        }, 500);
      }
    };

    // Handle recognition errors
    recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      setIsListening(false);
      restartAttemptsRef.current = 0;

      let errorMessage = 'Speech recognition error occurred';

      // Map error codes to user-friendly messages
      switch (event.error) {
        case 'not-allowed':
          errorMessage = 'Microphone permission denied. Please allow microphone access.';
          break;
        case 'no-speech':
          errorMessage = 'No speech detected. Please try again.';
          break;
        case 'network':
          errorMessage = 'Network error occurred. Please check your connection.';
          break;
        case 'aborted':
          errorMessage = 'Recognition aborted.';
          break;
        case 'audio-capture':
          errorMessage = 'No microphone found. Please connect a microphone.';
          break;
        case 'bad-grammar':
          errorMessage = 'Grammar error in recognition configuration.';
          break;
        case 'language-not-supported':
          errorMessage = 'Language not supported.';
          break;
        case 'service-not-allowed':
          errorMessage = 'Speech recognition service not allowed.';
          break;
        default:
          errorMessage = `Recognition error: ${event.error}`;
      }

      setError(errorMessage);
      console.error('[useSpeechRecognition] Error:', event.error, event.message);
    };

    // Handle audio capture events
    recognition.onaudiostart = () => {
      console.log('[useSpeechRecognition] Audio capture started');
    };

    recognition.onaudioend = () => {
      console.log('[useSpeechRecognition] Audio capture ended');
    };

    recognitionRef.current = recognition;

    // Cleanup on unmount
    return () => {
      console.log('[useSpeechRecognition] Cleaning up recognition');
      
      // Clear any pending restart timeout
      if (restartTimeoutRef.current) {
        clearTimeout(restartTimeoutRef.current);
        restartTimeoutRef.current = null;
      }
      
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
          recognitionRef.current.abort();
        } catch (err) {
          // Ignore errors during cleanup
        }
      }
    };
  }, []); // Empty deps - only run once on mount

  /**
   * Start listening for speech input
   */
  const startListening = useCallback(() => {
    if (!isSupported) {
      setError('Speech recognition is not supported in this browser');
      console.warn('[useSpeechRecognition] Cannot start: not supported');
      return;
    }

    const recognition = recognitionRef.current;
    if (!recognition) {
      setError('Speech recognition not initialized');
      return;
    }

    try {
      recognition.start();
      console.log('[useSpeechRecognition] Starting recognition...');
    } catch (err: any) {
      if (err.name === 'InvalidStateError') {
        // Already started, restart it
        console.log('[useSpeechRecognition] Already started, restarting...');
        recognition.stop();
        setTimeout(() => {
          try {
            recognition.start();
          } catch (retryErr) {
            console.error('[useSpeechRecognition] Restart failed:', retryErr);
            setError('Failed to restart recognition');
          }
        }, 100);
      } else {
        console.error('[useSpeechRecognition] Start error:', err);
        setError(`Failed to start recognition: ${err.message || err}`);
      }
    }
  }, [isSupported]);

  /**
   * Stop listening for speech input
   */
  const stopListening = useCallback(() => {
    const recognition = recognitionRef.current;
    if (recognition) {
      try {
        recognition.stop();
        restartAttemptsRef.current = 0; // Reset restart attempts
        console.log('[useSpeechRecognition] Stopping recognition...');
      } catch (err) {
        console.error('[useSpeechRecognition] Stop error:', err);
      }
    }
  }, []);

  /**
   * Reset transcript and confidence
   */
  const resetTranscript = useCallback(() => {
    setTranscript('');
    setInterimTranscript('');
    setConfidence(0);
    setError(null);
    console.log('[useSpeechRecognition] Transcript reset');
  }, []);

  return {
    isListening,
    transcript,
    interimTranscript,
    confidence,
    error,
    startListening,
    stopListening,
    resetTranscript,
    isSupported,
  };
}
