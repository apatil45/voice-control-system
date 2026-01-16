/**
 * Car Dashboard Component
 * Visual dashboard showing real-time vehicle state with gauges and indicators
 */

import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import { Gauge, Battery, Lightbulb, AlertTriangle, Zap, ArrowLeft, ArrowRight, ArrowUp, Droplets, Mic, MicOff, Power, Shield, Phone, Clock, CheckCircle, XCircle, Volume2 } from 'lucide-react';
import type { VehicleState, ParsedIntent, ValidationResult, CommandLog } from '../types';
import { cn } from '../lib/utils';
import useSpeechRecognition from '../hooks/useSpeechRecognition';
import { parseCommand } from '../services/intentParser';
import { validateCommand, generateUserFeedback } from '../services/safetyValidator';
import { getContextAwareFeedback, checkRedundantCommand } from '../services/stateAwareValidator';
import VoiceFeedback from '../services/voiceFeedback';
import { sendCommand as sendCommandToAPI, emergencyStop, ApiError } from '../services/api';
import CommandVisualization from './CommandVisualization';
import { FEEDBACK_MESSAGES } from '../utils/constants';

interface CarDashboardProps {
  vehicleState: VehicleState;
  // Voice recognition props
  onCommandParsed?: (command: ParsedIntent) => void;
  onCommandValidated?: (command: ParsedIntent, validation: ValidationResult) => void;
  onCommandLogged?: (log: CommandLog) => void;
  // Emergency controls props
  onEmergencyStop?: () => void;
  onParkSafely?: () => void;
  onCallHelp?: () => void;
  // Recent commands for display
  recentCommands?: Array<{ transcript: string; intent: string; success: boolean; timestamp: number }>;
}

/**
 * Circular Speedometer Component
 */
function Speedometer({ speed, maxSpeed = 120 }: { speed: number; maxSpeed?: number }) {
  const percentage = Math.min((speed / maxSpeed) * 100, 100);
  const angle = (percentage / 100) * 180 - 90; // -90 to 90 degrees
  const radius = 80;
  const centerX = 100;
  const centerY = 100;

  // Calculate needle position
  const needleX = centerX + radius * Math.cos((angle * Math.PI) / 180);
  const needleY = centerY + radius * Math.sin((angle * Math.PI) / 180);

  return (
    <div className="relative w-48 h-48 mx-auto">
      <svg viewBox="0 0 200 120" className="w-full h-full">
        {/* Speedometer arc */}
        <path
          d="M 20 100 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#374151"
          strokeWidth="8"
          strokeLinecap="round"
        />
        
        {/* Colored segments */}
        <path
          d="M 20 100 A 80 80 0 0 1 100 20"
          fill="none"
          stroke="#10b981"
          strokeWidth="8"
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        <path
          d="M 100 20 A 80 80 0 0 1 180 100"
          fill="none"
          stroke="#f59e0b"
          strokeWidth="8"
          strokeLinecap="round"
          className="transition-all duration-500"
        />
        
        {/* Speed marks */}
        {[0, 30, 60, 90, 120].map((mark, i) => {
          const markAngle = ((mark / maxSpeed) * 180 - 90) * (Math.PI / 180);
          const markX1 = centerX + (radius - 10) * Math.cos(markAngle);
          const markY1 = centerY + (radius - 10) * Math.sin(markAngle);
          const markX2 = centerX + radius * Math.cos(markAngle);
          const markY2 = centerY + radius * Math.sin(markAngle);
          
          return (
            <g key={mark}>
              <line
                x1={markX1}
                y1={markY1}
                x2={markX2}
                y2={markY2}
                stroke="#6b7280"
                strokeWidth="2"
              />
              <text
                x={centerX + (radius - 25) * Math.cos(markAngle)}
                y={centerY + (radius - 25) * Math.sin(markAngle)}
                textAnchor="middle"
                dominantBaseline="middle"
                className="text-xs fill-gray-400 font-medium"
              >
                {mark}
              </text>
            </g>
          );
        })}
        
        {/* Needle */}
        <line
          x1={centerX}
          y1={centerY}
          x2={needleX}
          y2={needleY}
          stroke="#ef4444"
          strokeWidth="3"
          strokeLinecap="round"
          className="transition-all duration-500 ease-out"
          style={{ transformOrigin: `${centerX}px ${centerY}px` }}
        />
        
        {/* Center dot */}
        <circle cx={centerX} cy={centerY} r="6" fill="#ef4444" />
      </svg>
      
      {/* Speed display */}
      <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
        <div className="text-4xl font-bold text-gray-900 mb-1 transition-all duration-300">
          {Math.round(speed)}
        </div>
        <div className="text-xs text-gray-500 font-medium">km/h</div>
      </div>
    </div>
  );
}

/**
 * Battery Indicator Component
 */
function BatteryIndicator({ level }: { level: number }) {
  const getBatteryColor = () => {
    if (level > 50) return 'text-green-600';
    if (level > 20) return 'text-amber-600';
    return 'text-red-600';
  };

  const getBatteryBgColor = () => {
    if (level > 50) return 'bg-green-50 border-green-200';
    if (level > 20) return 'bg-amber-50 border-amber-200';
    return 'bg-red-50 border-red-200';
  };

  return (
    <div className={cn('rounded-lg p-4 border-2 transition-all duration-300', getBatteryBgColor())}>
      <div className="flex items-center gap-3">
        <Battery className={cn('w-6 h-6', getBatteryColor())} />
        <div className="flex-1">
          <div className="flex items-center justify-between mb-1">
            <span className="text-sm font-medium text-gray-700">Battery</span>
            <span className={cn('text-lg font-bold', getBatteryColor())}>
              {Math.round(level)}%
            </span>
          </div>
          <div className="w-full bg-gray-200 rounded-full h-2 overflow-hidden">
            <div
              className={cn(
                'h-2 rounded-full transition-all duration-500 ease-out',
                level > 50 ? 'bg-green-500' : level > 20 ? 'bg-amber-500' : 'bg-red-500'
              )}
              style={{ width: `${level}%` }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Direction Indicator Component
 */
function DirectionIndicator({ direction, angle }: { direction: string; angle: number }) {
  const getDirectionIcon = () => {
    switch (direction) {
      case 'left':
        return <ArrowLeft className="w-8 h-8 text-blue-600" />;
      case 'right':
        return <ArrowRight className="w-8 h-8 text-blue-600" />;
      default:
        return <ArrowUp className="w-8 h-8 text-blue-600" />;
    }
  };

  return (
    <div className="bg-white rounded-lg p-6 border-2 border-gray-200">
      <div className="text-center">
        <div className="text-xs font-medium text-gray-600 mb-3 uppercase tracking-wide">
          Direction
        </div>
        <div className="flex items-center justify-center mb-2">
          <div
            className="transition-transform duration-500 ease-out"
            style={{ transform: `rotate(${angle}deg)` }}
          >
            {getDirectionIcon()}
          </div>
        </div>
        <div className="text-sm font-semibold text-gray-900 capitalize">{direction}</div>
        <div className="text-xs text-gray-500 mt-1">{angle}°</div>
      </div>
    </div>
  );
}

/**
 * Turn Signal Indicator Component
 * Shows animated blinking arrows for left/right turn signals
 */
function TurnSignalIndicator({ turnSignal }: { turnSignal: 'left' | 'right' | null }) {
  const [isBlinking, setIsBlinking] = useState(false);

  useEffect(() => {
    if (!turnSignal) {
      setIsBlinking(false);
      return;
    }

    const interval = setInterval(() => {
      setIsBlinking((prev) => !prev);
    }, 500); // Blink every 500ms

    return () => clearInterval(interval);
  }, [turnSignal]);

  if (!turnSignal) return null;

  return (
    <div className="absolute top-4 left-4 right-4 flex justify-between pointer-events-none z-10">
      {/* Left Signal */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200',
          turnSignal === 'left' && isBlinking
            ? 'bg-amber-500 shadow-lg shadow-amber-500/50'
            : 'bg-transparent'
        )}
      >
        <ArrowLeft
          className={cn(
            'w-6 h-6 transition-opacity duration-200',
            turnSignal === 'left' && isBlinking ? 'text-white opacity-100' : 'text-amber-500 opacity-30'
          )}
        />
      </div>

      {/* Right Signal */}
      <div
        className={cn(
          'flex items-center gap-2 px-3 py-2 rounded-lg transition-all duration-200',
          turnSignal === 'right' && isBlinking
            ? 'bg-amber-500 shadow-lg shadow-amber-500/50'
            : 'bg-transparent'
        )}
      >
        <ArrowRight
          className={cn(
            'w-6 h-6 transition-opacity duration-200',
            turnSignal === 'right' && isBlinking ? 'text-white opacity-100' : 'text-amber-500 opacity-30'
          )}
        />
      </div>
    </div>
  );
}

/**
 * Lights Status Component with enhanced visualization
 */
function LightsStatus({ lightsOn, highBeamOn, hazardsOn }: { lightsOn: boolean; highBeamOn: boolean; hazardsOn: boolean }) {
  return (
    <div className="bg-white rounded-lg p-4 border-2 border-gray-200">
      <div className="flex items-center gap-2 mb-3">
        <Lightbulb className="w-5 h-5 text-gray-600" />
        <span className="text-xs font-medium text-gray-600 uppercase tracking-wide">Lights</span>
      </div>
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-700">Headlights</span>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-2.5 h-2.5 rounded-full transition-all duration-300',
                lightsOn ? 'bg-amber-400 shadow-md shadow-amber-400/50' : 'bg-gray-300'
              )}
            />
            <span className="text-xs text-gray-500 w-8 text-right">{lightsOn ? 'ON' : 'OFF'}</span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-700">High Beam</span>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-2.5 h-2.5 rounded-full transition-all duration-300',
                highBeamOn ? 'bg-amber-500 shadow-md shadow-amber-500/50 animate-pulse' : 'bg-gray-300'
              )}
            />
            <span className="text-xs text-gray-500 w-8 text-right">{highBeamOn ? 'ON' : 'OFF'}</span>
          </div>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-sm text-gray-700">Hazards</span>
          <div className="flex items-center gap-2">
            <div
              className={cn(
                'w-2.5 h-2.5 rounded-full transition-all duration-300',
                hazardsOn ? 'bg-red-500 shadow-md shadow-red-500/50 animate-pulse' : 'bg-gray-300'
              )}
            />
            <span className="text-xs text-gray-500 w-8 text-right">{hazardsOn ? 'ON' : 'OFF'}</span>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Wiper Status Component
 */
function WiperStatus({ status }: { status: 'off' | 'low' | 'medium' | 'high' }) {
  const getWiperColor = () => {
    switch (status) {
      case 'high':
        return 'text-blue-600';
      case 'medium':
        return 'text-blue-500';
      case 'low':
        return 'text-blue-400';
      default:
        return 'text-gray-400';
    }
  };

  const getWiperBgColor = () => {
    switch (status) {
      case 'high':
        return 'bg-blue-50 border-blue-200';
      case 'medium':
        return 'bg-blue-50 border-blue-200';
      case 'low':
        return 'bg-blue-50 border-blue-200';
      default:
        return 'bg-white border-gray-200';
    }
  };

  const getWiperSpeed = () => {
    switch (status) {
      case 'high':
        return 'Fast';
      case 'medium':
        return 'Medium';
      case 'low':
        return 'Slow';
      default:
        return 'Off';
    }
  };

  const isActive = status !== 'off';

  return (
    <div className={cn('rounded-lg p-4 border-2 transition-all duration-300', getWiperBgColor())}>
      <div className="flex items-center gap-3">
        <Droplets className={cn('w-5 h-5', getWiperColor())} />
        <div className="flex-1">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-700">Wipers</span>
            <span className={cn('text-sm font-semibold capitalize', getWiperColor())}>
              {getWiperSpeed()}
            </span>
          </div>
          {/* Wiper animation indicator */}
          <div className="flex items-center gap-1">
            <div className="flex-1 h-1 bg-gray-200 rounded-full overflow-hidden relative">
              {isActive && (
                <div
                  className={cn(
                    'absolute top-0 left-0 h-full rounded-full',
                    status === 'high' ? 'bg-blue-500' : status === 'medium' ? 'bg-blue-400' : 'bg-blue-300'
                  )}
                  style={{
                    width: '30%',
                    animation: isActive 
                      ? `wipe ${status === 'high' ? '0.5s' : status === 'medium' ? '1s' : '1.5s'} ease-in-out infinite` 
                      : 'none',
                  }}
                />
              )}
            </div>
            {isActive && (
              <div 
                className={cn(
                  'w-1.5 h-1.5 rounded-full transition-opacity duration-300',
                  status === 'high' ? 'bg-blue-500' : status === 'medium' ? 'bg-blue-400' : 'bg-blue-300'
                )}
                style={{
                  animation: isActive ? 'pulse 1s ease-in-out infinite' : 'none',
                }}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Compact Voice Control Component
 */
function CompactVoiceControl({
  vehicleState,
  onCommandParsed,
  onCommandValidated,
  onCommandLogged,
}: {
  vehicleState: VehicleState;
  onCommandParsed?: (command: ParsedIntent) => void;
  onCommandValidated?: (command: ParsedIntent, validation: ValidationResult) => void;
  onCommandLogged?: (log: CommandLog) => void;
}) {
  const [isProcessing, setIsProcessing] = useState(false);
  const [lastTranscript, setLastTranscript] = useState<string>('');
  const processedTranscripts = useRef<Set<string>>(new Set());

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

  const {
    isListening,
    transcript,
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
          console.log('[CompactVoiceControl] Pausing mic for low-priority message');
          stopListening();
        }
        // For high/medium priority, keep mic active so driver can interrupt with emergency commands
      } else if (!isSpeaking && !isListening) {
        // Resume listening after system finishes speaking
        setTimeout(() => {
          console.log('[CompactVoiceControl] Resuming listening after system speech');
          startListening();
        }, 500);
      }
    });
  }, [voiceFeedback, isListening, startListening, stopListening]);

  useEffect(() => {
    if (!transcript || transcript.trim() === '') return;
    
    if (processedTranscripts.current.has(transcript.trim())) {
      return;
    }
    processedTranscripts.current.add(transcript.trim());
    
    if (processedTranscripts.current.size > 10) {
      const first = Array.from(processedTranscripts.current)[0];
      processedTranscripts.current.delete(first);
    }

    setIsProcessing(true);
    setLastTranscript(transcript);

    const parsed = parseCommand(transcript, confidence, vehicleState);
    if (onCommandParsed) onCommandParsed(parsed);

    // Check for emergency commands - interrupt speech immediately
    const isEmergency = parsed.intent === 'emergency' || 
                        parsed.originalTranscript.toLowerCase().includes('emergency') ||
                        parsed.originalTranscript.toLowerCase().includes('stop') ||
                        parsed.originalTranscript.toLowerCase().includes('brake');
    
    if (isEmergency) {
      // Emergency interrupt - stop all current speech immediately
      voiceFeedback.emergencyInterrupt();
      console.log('[CompactVoiceControl] Emergency command detected - interrupting speech');
    }

    if (parsed.success) {
      const validation = validateCommand(parsed, vehicleState);
      if (onCommandValidated) onCommandValidated(parsed, validation);

      if (validation.valid) {
        const wasRedundant = validation.reason?.startsWith('already_') ?? false;
        
        // IMMEDIATE FEEDBACK (optimistic) - don't wait for API
        // Use fresh vehicleState from parent (will be updated by handleCommandValidated)
        // Get current state snapshot for context-aware feedback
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

            if (onCommandLogged) {
              onCommandLogged({
                id: crypto.randomUUID(),
                timestamp: Date.now(),
                transcript,
                intent: parsed.intent || 'unknown',
                parameters: parsed.parameters || {},
                confidence,
                success: apiResponse.success,
                latencyMs: Date.now() - parsed.timestamp,
              });
            }
          } catch (error) {
            // Network error - alert but don't override optimistic feedback
            console.error('[CompactVoiceControl] Backend error:', error);
            voiceFeedback.alertError('Connection issue. Command executed locally.', {
              vehicleState,
              originalTranscript: transcript,
              confidence,
            });
            
            if (onCommandLogged) {
              onCommandLogged({
                id: crypto.randomUUID(),
                timestamp: Date.now(),
                transcript,
                intent: parsed.intent || 'unknown',
                parameters: parsed.parameters || {},
                confidence,
                success: false,
                latencyMs: Date.now() - parsed.timestamp,
                errorMessage: error instanceof ApiError ? error.message : 'Network error',
              });
            }
          }
        };

        sendToBackend();
      } else {
        const redundantCheck = checkRedundantCommand(parsed, vehicleState);
        if (redundantCheck && redundantCheck.reason?.startsWith('already_')) {
          const contextMessage = getContextAwareFeedback(parsed, vehicleState, true, redundantCheck);
          voiceFeedback.confirmCommand(parsed.intent || 'unknown', parsed.action, contextMessage, true);
        } else {
          const userFriendlyMessage = generateUserFeedback(validation);
          voiceFeedback.alertError(userFriendlyMessage, {
            vehicleState,
            originalTranscript: transcript,
            confidence,
          });
        }
      }
    } else {
      voiceFeedback.alertError(parsed.reason || 'not_recognized', {
        vehicleState,
        originalTranscript: transcript,
        confidence,
      });
    }

    setIsProcessing(false);
    resetTranscript();
  }, [transcript, confidence, vehicleState, onCommandParsed, onCommandValidated, onCommandLogged, voiceFeedback, resetTranscript]);

  const handleMicToggle = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  if (!isSupported) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-3 text-center">
        <p className="text-xs text-red-700">Speech recognition not supported</p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs text-gray-400">Status</span>
        {confidence > 0 && (
          <div className="flex items-center gap-1">
            <div className={cn(
              'w-2 h-2 rounded-full',
              confidence > 0.85 ? 'bg-green-500' : confidence > 0.7 ? 'bg-yellow-500' : 'bg-red-500'
            )} />
            <span className="text-xs text-gray-400">{(confidence * 100).toFixed(0)}%</span>
          </div>
        )}
      </div>
      <button
        onClick={handleMicToggle}
        disabled={isProcessing}
        className={cn(
          'w-full flex items-center justify-center gap-2 py-2.5 rounded-lg transition-all duration-200',
          isListening
            ? 'bg-red-500/90 hover:bg-red-500 text-white border border-red-400'
            : 'bg-blue-500/90 hover:bg-blue-500 text-white border border-blue-400',
          isProcessing && 'opacity-50 cursor-not-allowed'
        )}
      >
        {isProcessing ? (
          <Clock className="w-4 h-4 animate-spin" />
        ) : isListening ? (
          <MicOff className="w-4 h-4" />
        ) : (
          <Mic className="w-4 h-4" />
        )}
        <span className="text-sm font-medium">
          {isProcessing ? 'Processing...' : isListening ? 'Listening...' : 'Tap to Speak'}
        </span>
      </button>

      {lastTranscript && (
        <div className="mt-2 text-xs text-gray-300 text-center truncate">
          "{lastTranscript}"
        </div>
      )}

      {error && (
        <div className="mt-2 text-xs text-red-400 text-center">
          {error}
        </div>
      )}
    </div>
  );
}

/**
 * Compact Emergency Controls
 */
function CompactEmergencyControls({
  onEmergencyStop,
  onParkSafely,
  onCallHelp,
}: {
  onEmergencyStop?: () => void;
  onParkSafely?: () => void;
  onCallHelp?: () => void;
}) {
  const [isProcessing, setIsProcessing] = useState(false);

  const handleEmergencyStop = async () => {
    if (isProcessing) return;
    const confirmed = window.confirm('Are you sure you want to execute an emergency stop?');
    if (!confirmed) return;

    setIsProcessing(true);
    try {
      await emergencyStop();
      if (onEmergencyStop) onEmergencyStop();
    } catch (error) {
      console.error('Emergency stop failed:', error);
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="space-y-2">
      <button
        onClick={handleEmergencyStop}
        disabled={isProcessing}
        className={cn(
          'w-full flex items-center justify-center gap-2 py-2.5 rounded-lg',
          'bg-red-600/90 hover:bg-red-600 text-white text-sm font-medium border border-red-500',
          'transition-colors duration-200',
          'disabled:opacity-50 disabled:cursor-not-allowed'
        )}
      >
        <Power className="w-4 h-4" />
        <span>Emergency Stop</span>
      </button>
      <div className="grid grid-cols-2 gap-2">
        <button
          onClick={onParkSafely}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs text-gray-300 hover:bg-gray-700/50 bg-gray-800/50 border border-gray-600 transition-colors"
        >
          <Shield className="w-3 h-3" />
          <span>Park</span>
        </button>
        <button
          onClick={onCallHelp}
          className="flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg text-xs text-gray-300 hover:bg-gray-700/50 bg-gray-800/50 border border-gray-600 transition-colors"
        >
          <Phone className="w-3 h-3" />
          <span>Help</span>
        </button>
      </div>
    </div>
  );
}

/**
 * Recent Commands Display
 */
function RecentCommands({ commands }: { commands?: Array<{ transcript: string; intent: string; success: boolean; timestamp: number }> }) {
  if (!commands || commands.length === 0) return null;

  const recent = commands.slice(0, 3);

  return (
    <div className="space-y-2">
      {recent.map((cmd, idx) => (
        <div key={idx} className="flex items-center justify-between text-xs bg-gray-800/30 rounded-lg p-2 border border-gray-700/50">
          <div className="flex items-center gap-2 flex-1 min-w-0">
            {cmd.success ? (
              <CheckCircle className="w-3 h-3 text-green-400 flex-shrink-0" />
            ) : (
              <XCircle className="w-3 h-3 text-red-400 flex-shrink-0" />
            )}
            <span className="text-gray-300 truncate">"{cmd.transcript}"</span>
          </div>
          <span className="text-gray-500 text-xs flex-shrink-0 ml-2">
            {new Date(cmd.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
          </span>
        </div>
      ))}
    </div>
  );
}

/**
 * Main Car Dashboard Component
 */
export default function CarDashboard({
  vehicleState,
  onCommandParsed,
  onCommandValidated,
  onCommandLogged,
  onEmergencyStop,
  onParkSafely,
  onCallHelp,
  recentCommands,
}: CarDashboardProps) {
  const [prevSpeed, setPrevSpeed] = useState(vehicleState.speed);
  const [speedChange, setSpeedChange] = useState<'up' | 'down' | null>(null);
  const [hornActive, setHornActive] = useState(false);

  // Detect speed changes for animation
  useEffect(() => {
    if (vehicleState.speed > prevSpeed) {
      setSpeedChange('up');
      setTimeout(() => setSpeedChange(null), 500);
    } else if (vehicleState.speed < prevSpeed) {
      setSpeedChange('down');
      setTimeout(() => setSpeedChange(null), 500);
    }
    setPrevSpeed(vehicleState.speed);
  }, [vehicleState.speed, prevSpeed]);

  // Detect horn activation from recent commands
  useEffect(() => {
    if (recentCommands && recentCommands.length > 0) {
      const latestCommand = recentCommands[0];
      if (latestCommand.intent === 'horn' && latestCommand.success) {
        // Show horn flash for 500ms
        setHornActive(true);
        const timer = setTimeout(() => setHornActive(false), 500);
        return () => clearTimeout(timer);
      }
    }
  }, [recentCommands]);

  return (
    <div className="w-full max-w-5xl mx-auto">
      {/* Car Dashboard - Circular Instrument Cluster Style */}
      <div className="relative bg-black rounded-3xl p-8 shadow-2xl border-4 border-gray-900">
        {/* Top Indicators Row */}
        <div className="flex items-center justify-between mb-4 px-4">
          {/* Left Turn Signal */}
          <div className={cn(
            'flex items-center gap-2 transition-opacity duration-200',
            vehicleState.turnSignal === 'left' ? 'opacity-100' : 'opacity-20'
          )}>
            <ArrowLeft className={cn(
              'w-6 h-6 transition-all duration-200',
              vehicleState.turnSignal === 'left' ? 'text-green-400 animate-pulse' : 'text-gray-600'
            )} />
          </div>

          {/* Headlight Indicators */}
          <div className="flex items-center gap-3">
            {/* Low Beam */}
            <div className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center border-2 transition-all',
              vehicleState.lightsOn && !vehicleState.highBeamOn
                ? 'bg-green-500/20 border-green-400 text-green-400'
                : 'bg-gray-800 border-gray-700 text-gray-600'
            )}>
              <Lightbulb className="w-4 h-4" />
            </div>
            
            {/* High Beam */}
            <div className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center border-2 transition-all',
              vehicleState.highBeamOn
                ? 'bg-green-500/20 border-green-400 text-green-400'
                : 'bg-gray-800 border-gray-700 text-gray-600'
            )}>
              <Zap className="w-4 h-4" />
            </div>

            {/* Hazards */}
            <div className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center border-2 transition-all',
              vehicleState.hazardsOn
                ? 'bg-red-500/20 border-red-400 text-red-400 animate-pulse'
                : 'bg-gray-800 border-gray-700 text-gray-600'
            )}>
              <AlertTriangle className="w-4 h-4" />
            </div>

            {/* Horn Indicator */}
            <div className={cn(
              'w-8 h-8 rounded-lg flex items-center justify-center border-2 transition-all duration-200',
              hornActive
                ? 'bg-amber-500/30 border-amber-400 text-amber-400 scale-110 shadow-lg shadow-amber-400/50'
                : 'bg-gray-800 border-gray-700 text-gray-600'
            )}>
              <Volume2 className="w-4 h-4" />
            </div>
          </div>

          {/* Right Turn Signal */}
          <div className={cn(
            'flex items-center gap-2 transition-opacity duration-200',
            vehicleState.turnSignal === 'right' ? 'opacity-100' : 'opacity-20'
          )}>
            <ArrowRight className={cn(
              'w-6 h-6 transition-all duration-200',
              vehicleState.turnSignal === 'right' ? 'text-green-400 animate-pulse' : 'text-gray-600'
            )} />
          </div>
        </div>

        {/* Warning Indicators Row (if any warnings) */}
        {(vehicleState.batteryLevel < 20 || vehicleState.emergencyMode) && (
          <div className="flex items-center justify-center gap-4 mb-4 px-4">
            {vehicleState.batteryLevel < 20 && (
              <div className="flex items-center gap-2 px-3 py-1 bg-amber-500/20 border border-amber-400 rounded-lg">
                <Battery className="w-4 h-4 text-amber-400" />
                <span className="text-xs text-amber-400 font-medium">LOW BATTERY</span>
              </div>
            )}
            {vehicleState.emergencyMode && (
              <div className="flex items-center gap-2 px-3 py-1 bg-red-500/20 border border-red-400 rounded-lg animate-pulse">
                <AlertTriangle className="w-4 h-4 text-red-400" />
                <span className="text-xs text-red-400 font-medium">EMERGENCY MODE</span>
              </div>
            )}
          </div>
        )}

        {/* Main Instrument Cluster - Circular Design */}
        <div className="relative bg-gradient-to-br from-gray-950 to-black rounded-2xl p-8 border-2 border-gray-800">
          {/* Central Speedometer */}
          <div className="flex flex-col items-center justify-center py-8">
            {/* Large Speed Display */}
            <div className="text-8xl font-bold text-white mb-2 drop-shadow-lg">
              {Math.round(vehicleState.speed)}
            </div>
            <div className="text-xl text-gray-400 font-medium mb-6">km/h</div>
            
            {/* Speedometer Arc */}
            <div className="w-full max-w-md">
              <Speedometer speed={vehicleState.speed} maxSpeed={120} />
            </div>

            {/* Speed Change Indicator */}
            {speedChange && (
              <div
                className={cn(
                  'mt-4 text-sm font-medium transition-opacity duration-300',
                  speedChange === 'up' ? 'text-green-400' : 'text-red-400'
                )}
              >
                {speedChange === 'up' ? '↑ ACCELERATING' : '↓ DECELERATING'}
              </div>
            )}
          </div>

          {/* Gear Selector - Like Reference Image */}
          <div className="flex items-center justify-center gap-4 mt-6 mb-4">
            {(['P', 'R', 'N', 'D'] as const).map((gear) => (
              <div
                key={gear}
                className={cn(
                  'w-12 h-12 rounded-lg flex items-center justify-center text-lg font-bold transition-all duration-300',
                  vehicleState.gear === gear
                    ? 'bg-green-500/20 border-2 border-green-400 text-green-400 shadow-lg shadow-green-400/30'
                    : 'bg-gray-800/50 border-2 border-gray-700 text-gray-500'
                )}
              >
                {gear}
              </div>
            ))}
          </div>

          {/* Bottom Status Indicators Row */}
          <div className="grid grid-cols-5 gap-3 mt-4">
            {/* Battery */}
            <div className="flex flex-col items-center bg-gray-900/50 rounded-lg p-2 border border-gray-800">
              <Battery className={cn(
                'w-5 h-5 mb-1',
                vehicleState.batteryLevel > 50 ? 'text-green-400' : vehicleState.batteryLevel > 20 ? 'text-amber-400' : 'text-red-400'
              )} />
              <span className={cn(
                'text-xs font-semibold',
                vehicleState.batteryLevel > 50 ? 'text-green-400' : vehicleState.batteryLevel > 20 ? 'text-amber-400' : 'text-red-400'
              )}>
                {Math.round(vehicleState.batteryLevel)}%
              </span>
            </div>

            {/* Direction */}
            <div className="flex flex-col items-center bg-gray-900/50 rounded-lg p-2 border border-gray-800">
              <div
                className="transition-transform duration-500 ease-out mb-1"
                style={{ transform: `rotate(${vehicleState.angle}deg)` }}
              >
                {vehicleState.direction === 'left' ? (
                  <ArrowLeft className="w-5 h-5 text-blue-400" />
                ) : vehicleState.direction === 'right' ? (
                  <ArrowRight className="w-5 h-5 text-blue-400" />
                ) : (
                  <ArrowUp className="w-5 h-5 text-blue-400" />
                )}
              </div>
              <span className="text-xs text-gray-400 capitalize">{vehicleState.direction}</span>
            </div>

            {/* Wiper */}
            <div className="flex flex-col items-center bg-gray-900/50 rounded-lg p-2 border border-gray-800">
              <Droplets className={cn(
                'w-5 h-5 mb-1',
                vehicleState.wiperStatus !== 'off' ? 'text-blue-400' : 'text-gray-600'
              )} />
              <span className={cn(
                'text-xs font-semibold',
                vehicleState.wiperStatus !== 'off' ? 'text-blue-400' : 'text-gray-500'
              )}>
                {vehicleState.wiperStatus === 'high' ? 'Fast' : vehicleState.wiperStatus === 'medium' ? 'Med' : vehicleState.wiperStatus === 'low' ? 'Slow' : 'Off'}
              </span>
            </div>

            {/* Odometer */}
            <div className="flex flex-col items-center bg-gray-900/50 rounded-lg p-2 border border-gray-800">
              <div className="text-xs text-gray-400 mb-1">ODO</div>
              <span className="text-sm font-bold text-white">
                {Math.round(vehicleState.odometer).toLocaleString()}
              </span>
            </div>

            {/* Trip Meter */}
            <div className="flex flex-col items-center bg-gray-900/50 rounded-lg p-2 border border-gray-800">
              <div className="text-xs text-gray-400 mb-1">TRIP</div>
              <span className="text-sm font-bold text-white">
                {vehicleState.tripMeter.toFixed(1)}
              </span>
            </div>
          </div>
        </div>

        {/* Bottom Control Panel - Integrated Horizontal Layout */}
        <div className="mt-6 grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Voice Control */}
          <div className="bg-gray-900/80 rounded-xl p-4 border border-gray-800">
            <div className="flex items-center gap-2 mb-3">
              <Mic className="w-4 h-4 text-blue-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wide">Voice Control</span>
            </div>
            <CompactVoiceControl
              vehicleState={vehicleState}
              onCommandParsed={onCommandParsed}
              onCommandValidated={onCommandValidated}
              onCommandLogged={onCommandLogged}
            />
          </div>

          {/* Emergency Controls */}
          <div className="bg-gray-900/80 rounded-xl p-4 border border-red-500/30">
            <div className="flex items-center gap-2 mb-3">
              <AlertTriangle className="w-4 h-4 text-red-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wide">Emergency</span>
            </div>
            <CompactEmergencyControls
              onEmergencyStop={onEmergencyStop}
              onParkSafely={onParkSafely}
              onCallHelp={onCallHelp}
            />
          </div>

          {/* Recent Commands */}
          <div className="bg-gray-900/80 rounded-xl p-4 border border-gray-800">
            <div className="flex items-center gap-2 mb-3">
              <Clock className="w-4 h-4 text-gray-400" />
              <span className="text-xs text-gray-400 uppercase tracking-wide">Recent</span>
            </div>
            <RecentCommands commands={recentCommands} />
          </div>
        </div>

        {/* Emergency Mode Banner - Integrated */}
        {vehicleState.emergencyMode && (
          <div className="mt-4 bg-red-600/90 rounded-lg p-4 border border-red-500 animate-pulse">
            <div className="flex items-center justify-center gap-3">
              <AlertTriangle className="w-5 h-5 text-white" />
              <span className="text-base font-bold text-white uppercase tracking-wide">
                Emergency Mode Active
              </span>
              <AlertTriangle className="w-5 h-5 text-white" />
            </div>
          </div>
        )}
      </div>

      {/* Command Visualization Overlay */}
      <CommandVisualization />
    </div>
  );
}

