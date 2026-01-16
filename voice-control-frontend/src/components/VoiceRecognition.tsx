/**
 * Main VoiceRecognition component - the UI for voice control.
 * Handles speech recognition, intent parsing, validation, and voice feedback.
 */

import { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import { parseCommand } from '../services/intentParser';
import { validateCommand, generateUserFeedback } from '../services/safetyValidator';
import { getContextAwareFeedback, checkRedundantCommand } from '../services/stateAwareValidator';
import VoiceFeedback from '../services/voiceFeedback';
import { sendCommand as sendCommandToAPI, ApiError } from '../services/api';
import CommandVisualization from './CommandVisualization';
import { FEEDBACK_MESSAGES } from '../utils/constants';
import type { ParsedIntent, ValidationResult, VehicleState, CommandLog } from '../types';
import { Mic, MicOff, AlertCircle, CheckCircle, Loader } from 'lucide-react';
import { cn } from '../lib/utils';

interface VoiceRecognitionProps {
  onCommandParsed: (command: ParsedIntent) => void;
  onCommandValidated: (command: ParsedIntent, validation: ValidationResult) => void;
  onCommandLogged?: (log: CommandLog) => void;
  vehicleState: VehicleState;
}

export default function VoiceRecognition({
  onCommandParsed,
  onCommandValidated,
  onCommandLogged,
  vehicleState,
}: VoiceRecognitionProps) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastParsedIntent, setLastParsedIntent] = useState<ParsedIntent | null>(null);
  const [lastValidation, setLastValidation] = useState<ValidationResult | null>(null);
  const [apiError, setApiError] = useState<string | null>(null);
  const processedTranscripts = useRef<Set<string>>(new Set());

  // Initialize voice feedback
  const voiceFeedback = useMemo(
    () =>
      new VoiceFeedback({
        enabled: true,
        language: 'en-IN',
        rate: 1,
        pitch: 1,
        volume: 0.8,
      }),
    []
  );

  // Use speech recognition hook
  const {
    isListening,
    transcript,
    interimTranscript,
    confidence,
    error,
    startListening,
    stopListening,
    resetTranscript,
    isSupported,
  } = useSpeechRecognition();

  // Priority-based mic pause with emergency override
  useEffect(() => {
    voiceFeedback.setSpeakingStateCallback((isSpeaking: boolean, priority?: 'low' | 'medium' | 'high') => {
      if (isSpeaking) {
        // Only pause mic for LOW priority messages (redundant commands, status updates)
        // Keep mic active for HIGH and MEDIUM priority (errors, confirmations) to allow emergency override
        if (priority === 'low' && isListening) {
          console.log('[VoiceRecognition] Pausing mic for low-priority message');
          stopListening();
        }
        // For high/medium priority, keep mic active so driver can interrupt with emergency commands
      } else if (!isSpeaking && !isListening) {
        // Resume listening after system finishes speaking
        setTimeout(() => {
          console.log('[VoiceRecognition] Resuming listening after system speech');
          startListening();
        }, 500); // 500ms delay to ensure speech has fully ended
      }
    });
  }, [voiceFeedback, isListening, startListening, stopListening]);

  // Add command to history (notify parent only)
  const addToHistory = useCallback((log: CommandLog) => {
    // Notify parent component to add to history
    if (onCommandLogged) {
      onCommandLogged(log);
    }
  }, [onCommandLogged]);

  // Process transcript when it changes
  useEffect(() => {
    if (!transcript || transcript.trim() === '') return;
    
    // Prevent duplicate processing of the same transcript
    if (processedTranscripts.current.has(transcript.trim())) {
      console.log('[VoiceRecognition] Skipping duplicate transcript:', transcript);
      return;
    }
    processedTranscripts.current.add(transcript.trim());
    
    // Clean up old transcripts (keep only last 10)
    if (processedTranscripts.current.size > 10) {
      const first = Array.from(processedTranscripts.current)[0];
      processedTranscripts.current.delete(first);
    }

    setIsProcessing(true);

    // Parse the command
    const parsed = parseCommand(transcript, confidence, vehicleState);
    setLastParsedIntent(parsed);
    onCommandParsed(parsed);

    // Check for emergency commands - interrupt speech immediately
    const isEmergency = parsed.intent === 'emergency' || 
                        parsed.originalTranscript.toLowerCase().includes('emergency') ||
                        parsed.originalTranscript.toLowerCase().includes('stop') ||
                        parsed.originalTranscript.toLowerCase().includes('brake');
    
    if (isEmergency) {
      // Emergency interrupt - stop all current speech immediately
      voiceFeedback.emergencyInterrupt();
      console.log('[VoiceRecognition] Emergency command detected - interrupting speech');
    }

    let validation: ValidationResult | null = null;
    
    if (parsed.success) {
      // Validate the command
      validation = validateCommand(parsed, vehicleState);
      setLastValidation(validation);
      onCommandValidated(parsed, validation);

      if (validation.valid) {
        // Check if command was redundant from validation result (avoids race condition)
        // Validation already checked redundancy, so use that result instead of recalculating
        const wasRedundant = validation.reason?.startsWith('already_') ?? false;
        
        // IMMEDIATE FEEDBACK (optimistic) - don't wait for API
        // Use fresh vehicleState from parent (will be updated by handleCommandValidated)
        const contextMessage = getContextAwareFeedback(parsed, vehicleState, wasRedundant);
        
        // Give immediate feedback with appropriate priority
        if (isEmergency) {
          voiceFeedback.confirmCommand(parsed.intent || 'unknown', parsed.action, contextMessage, false);
        } else {
          voiceFeedback.confirmCommand(parsed.intent || 'unknown', parsed.action, contextMessage, wasRedundant);
        }
        
        // Send to backend asynchronously (don't block feedback)
        const sendToBackend = async () => {
          try {
            setApiError(null);
            
            const apiResponse = await sendCommandToAPI({
              transcript,
              intent: parsed.intent || 'unknown',
              parameters: parsed.parameters || {},
              confidence,
              timestamp: Date.now(),
            });

            // If backend fails, alert error (but don't override optimistic feedback)
            if (!apiResponse.success) {
              voiceFeedback.alertError(apiResponse.message || "Command couldn't be executed on device.", {
                vehicleState,
                originalTranscript: transcript,
                confidence,
              });
            }

            // Create log with backend response
            const log: CommandLog = {
              id: apiResponse.command_id || crypto.randomUUID(),
              timestamp: Date.now(),
              transcript,
              intent: parsed.intent || 'unknown',
              parameters: parsed.parameters || {},
              confidence,
              success: apiResponse.success,
              latencyMs: apiResponse.latency_ms || (Date.now() - parsed.timestamp),
              errorMessage: apiResponse.success ? undefined : apiResponse.message,
            };
            addToHistory(log);
            
            if (onCommandLogged) {
              onCommandLogged(log);
            }
          } catch (error) {
            // Network error - alert but don't override optimistic feedback
            const errorMessage = error instanceof ApiError 
              ? error.message 
              : 'Failed to connect to backend';
            setApiError(errorMessage);
            console.error('[VoiceRecognition] Backend error:', error);
            
            // Only alert if it's a critical error (optimistic feedback already given)
            voiceFeedback.alertError('Connection issue. Command executed locally.', {
              vehicleState,
              originalTranscript: transcript,
              confidence,
            });
            
            const log: CommandLog = {
              id: crypto.randomUUID(),
              timestamp: Date.now(),
              transcript,
              intent: parsed.intent || 'unknown',
              parameters: parsed.parameters || {},
              confidence,
              success: false, // Mark as failed due to API error
              latencyMs: Date.now() - parsed.timestamp,
              errorMessage: `API Error: ${errorMessage}`,
            };
            addToHistory(log);
            
            if (onCommandLogged) {
              onCommandLogged(log);
            }
          }
        };

        // Send to backend asynchronously (don't block UI)
        sendToBackend();
      } else {
        // Validation failed - don't send to backend
        // Check if it's a redundant command (already in desired state)
        const redundantCheck = checkRedundantCommand(parsed, vehicleState);
        if (redundantCheck && redundantCheck.reason?.startsWith('already_')) {
          // For redundant commands, use low priority and context-aware message
          // Pass redundantCheck to avoid recalculating
          const contextMessage = getContextAwareFeedback(parsed, vehicleState, true, redundantCheck);
          voiceFeedback.confirmCommand(
            parsed.intent || 'unknown',
            parsed.action,
            contextMessage,
            true
          );
        } else {
          // Real validation error
          const userFriendlyMessage = generateUserFeedback(validation);
          voiceFeedback.alertError(userFriendlyMessage, {
            vehicleState,
            originalTranscript: transcript,
            confidence,
          });
        }
        
        const log: CommandLog = {
          id: crypto.randomUUID(),
          timestamp: Date.now(),
          transcript,
          intent: parsed.intent || 'unknown',
          parameters: parsed.parameters || {},
          confidence,
          success: false,
          latencyMs: Date.now() - parsed.timestamp,
          errorMessage: validation.reason,
        };
        addToHistory(log);
        
        if (onCommandLogged) {
          onCommandLogged(log);
        }
      }
    } else {
      // Parsing failed - don't send to backend
      // Generate user-friendly error message
      const errorMessage = parsed.reason === 'not_recognized' 
        ? "I'm not sure what you mean. Try saying 'turn left', 'speed up', or 'lights on'."
        : parsed.reason === 'low_confidence'
        ? "I didn't catch that clearly. Could you say it again?"
        : parsed.reason === 'ambiguous'
        ? "I'm not sure what you meant. Could you be more specific?"
        : FEEDBACK_MESSAGES.errors[parsed.reason || 'not_recognized'] || 
          "I'm not sure what happened. Let's try again.";
      voiceFeedback.alertError(errorMessage, {
        vehicleState,
        originalTranscript: transcript,
        confidence,
      });
      
      const log: CommandLog = {
        id: crypto.randomUUID(),
        timestamp: Date.now(),
        transcript,
        intent: 'unknown',
        parameters: {},
        confidence,
        success: false,
        latencyMs: Date.now() - parsed.timestamp,
        errorMessage: parsed.reason,
      };
      addToHistory(log);
      
      if (onCommandLogged) {
        onCommandLogged(log);
      }
    }

    setIsProcessing(false);
    resetTranscript();
  }, [transcript, confidence, vehicleState, onCommandParsed, onCommandValidated, onCommandLogged, voiceFeedback, addToHistory, resetTranscript]);

  // Handle mic button click
  const handleMicToggle = useCallback(() => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  }, [isListening, startListening, stopListening]);

  return (
    <div className={cn(
      'flex flex-col items-center gap-8 p-8',
      'max-w-2xl mx-auto',
      'bg-white rounded-lg border border-gray-200'
    )}>
      {/* Browser support check */}
      {!isSupported && (
        <div className="w-full bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-5 w-5 text-red-600 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="font-semibold text-red-800">Not Supported</h3>
              <p className="text-sm text-red-700 mt-1">
                Speech recognition is not supported in this browser. Please use Chrome, Edge, or Safari.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Microphone button - clean, professional */}
      <button
        onClick={handleMicToggle}
        disabled={!isSupported || isProcessing}
        aria-label={isListening ? 'Stop listening' : 'Start listening'}
        className={cn(
          'relative w-24 h-24 rounded-full',
          'inline-flex items-center justify-center',
          'transition-colors duration-200',
          'shadow-sm hover:shadow-md',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
          isListening
            ? 'bg-red-600 hover:bg-red-700 focus-visible:ring-red-500'
            : 'bg-blue-600 hover:bg-blue-700 focus-visible:ring-blue-500',
          'disabled:pointer-events-none disabled:opacity-50'
        )}
      >
        {isProcessing ? (
          <Loader className="w-8 h-8 text-white animate-spin" />
        ) : isListening ? (
          <MicOff className="w-8 h-8 text-white" />
        ) : (
          <Mic className="w-8 h-8 text-white" />
        )}

        {/* Subtle listening indicator */}
        {isListening && (
          <span className="absolute inset-0 rounded-full border-2 border-red-400 opacity-50" />
        )}
      </button>

      {/* Status text */}
      <div className="text-center">
        <p className="text-base font-medium text-gray-900">
          {isListening ? 'Listening...' : isProcessing ? 'Processing...' : 'Tap to speak'}
        </p>
        {isListening && (
          <p className="text-sm text-gray-500 mt-1.5">
            Speak your command clearly
          </p>
        )}
      </div>

      {/* Transcription display */}
      <div className="w-full bg-gray-50 rounded-lg p-5 min-h-[120px] border border-gray-200">
        {interimTranscript && (
          <p className="text-gray-600 text-sm italic mb-3">{interimTranscript}</p>
        )}
        {lastParsedIntent && (
          <div className="space-y-2">
            <p className="font-medium text-gray-900">
              &quot;{lastParsedIntent.originalTranscript}&quot;
            </p>
            <div className="flex items-center gap-2 text-sm text-gray-600">
              <span className="font-medium">{lastParsedIntent.intent}</span>
              <span className="text-gray-400">•</span>
              <span>{(lastParsedIntent.confidence * 100).toFixed(0)}% confidence</span>
            </div>
          </div>
        )}
      </div>

      {/* Confidence meter */}
      {confidence > 0 && (
        <div className="w-full">
          <div className="flex justify-between text-xs text-gray-600 mb-2">
            <span>Confidence</span>
            <span className="font-medium">{(confidence * 100).toFixed(0)}%</span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-1.5">
            <div
              className={`h-1.5 rounded-full transition-all ${
                confidence > 0.85
                  ? 'bg-green-600'
                  : confidence > 0.7
                  ? 'bg-amber-600'
                  : 'bg-red-600'
              }`}
              style={{ width: `${confidence * 100}%` }}
            />
          </div>
        </div>
      )}

      {/* Validation result */}
      {lastValidation && (
        <div
          className={`w-full p-4 rounded-lg border ${
            lastValidation.valid
              ? 'bg-green-50 border-green-200'
              : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-start gap-3">
            {lastValidation.valid ? (
              <CheckCircle className="w-5 h-5 text-green-600 flex-shrink-0 mt-0.5" />
            ) : (
              <AlertCircle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
            )}
            <div className="flex-1">
              <p
                className={`text-sm font-medium ${
                  lastValidation.valid ? 'text-green-900' : 'text-red-900'
                }`}
              >
                {lastValidation.valid ? 'Command Accepted' : 'Command Rejected'}
              </p>
              {!lastValidation.valid && lastValidation.reason && (
                <p className="text-sm text-red-700 mt-1.5">
                  {generateUserFeedback(lastValidation)}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* API Error display */}
      {apiError && (
        <div className="w-full bg-amber-50 border border-amber-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-amber-600 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-amber-900">Connection Issue</p>
              <p className="text-xs text-amber-700 mt-1">{apiError}</p>
            </div>
          </div>
        </div>
      )}

      {/* Speech recognition error display */}
      {error && (
        <div className="w-full bg-red-50 border border-red-200 rounded-lg p-4">
          <div className="flex items-start gap-3">
            <AlertCircle className="h-4 w-4 text-red-600 flex-shrink-0 mt-0.5" />
            <p className="text-sm text-red-700">{error}</p>
          </div>
        </div>
      )}

      {/* Command Visualization - shows visual feedback for executed commands */}
      <CommandVisualization 
        command={lastParsedIntent} 
        isActive={lastValidation?.valid ?? false} 
      />
    </div>
  );
}
