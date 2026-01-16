/**
 * Main App component that ties everything together.
 * Manages vehicle state, command history, and coordinates all components.
 */

import React, { useState, useEffect, useCallback } from 'react';
import VoiceRecognition from './components/VoiceRecognition';
import CommandHistory from './components/CommandHistory';
import VehicleStatus from './components/VehicleStatus';
import CarDashboard from './components/CarDashboard';
import AnalyticsDashboard from './components/AnalyticsDashboard';
import EmergencyControls from './components/EmergencyControls';
import StatusBar from './components/StatusBar';
import { getVehicleStatus as fetchVehicleStatus, isBackendAvailable } from './services/api';
import type { VehicleState, ParsedIntent, ValidationResult, CommandLog } from './types';
import { Menu, X, Settings, BarChart } from 'lucide-react';
import { cn } from './lib/utils';

type TabType = 'control' | 'history' | 'analytics' | 'settings';

function App() {
  const [vehicleState, setVehicleState] = useState<VehicleState>({
    speed: 0,
    direction: 'straight',
    angle: 0,
    lightsOn: false,
    highBeamOn: false,
    hazardsOn: false,
    turnSignal: null,
    wiperStatus: 'off',
    gear: 'P',
    odometer: 12345,
    tripMeter: 0,
    batteryLevel: 85,
    isMoving: false,
    lastCommandTime: 0,
    emergencyMode: false,
  });

  const [commandHistory, setCommandHistory] = useState<CommandLog[]>([]);
  const [activeTab, setActiveTab] = useState<TabType>('control');
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const [backendConnected, setBackendConnected] = useState<boolean>(false);

  // Continuous odometer update when moving
  useEffect(() => {
    if (!vehicleState.isMoving || vehicleState.speed === 0) return;

    const interval = setInterval(() => {
      setVehicleState((prev) => {
        if (!prev.isMoving || prev.speed === 0) return prev;
        
        // Increment odometer and trip meter based on speed
        // Speed is in km/h, so per second: speed / 3600 km
        const distancePerSecond = prev.speed / 3600;
        
        return {
          ...prev,
          odometer: prev.odometer + distancePerSecond,
          tripMeter: prev.tripMeter + distancePerSecond,
        };
      });
    }, 1000); // Update every second

    return () => clearInterval(interval);
  }, [vehicleState.isMoving, vehicleState.speed]);

  const [systemHealth, setSystemHealth] = useState<'healthy' | 'degraded' | 'error'>('healthy');

  // Check backend availability on mount
  useEffect(() => {
    const checkBackend = async () => {
      const available = await isBackendAvailable();
      setBackendConnected(available);
      if (available) {
        console.log('[App] Backend connected');
      } else {
        console.warn('[App] Backend not available - using local mode');
      }
    };
    checkBackend();
  }, []);

  // Fetch vehicle status from backend periodically
  useEffect(() => {
    const fetchStatus = async () => {
      if (!backendConnected) return;
      
      try {
        const status = await fetchVehicleStatus();
        setVehicleState((prev) => ({
          ...status,
          // Keep local state for things backend doesn't track
          lastCommandTime: prev.lastCommandTime,
        }));
      } catch (error) {
        console.warn('[App] Failed to fetch vehicle status:', error);
        setBackendConnected(false);
      }
    };

    // Fetch immediately
    fetchStatus();

    // Then fetch every 2 seconds
    const interval = setInterval(fetchStatus, 2000);
    return () => clearInterval(interval);
  }, [backendConnected]);

  // Load command history from localStorage on mount
  useEffect(() => {
    const saved = localStorage.getItem('commandHistory');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        setCommandHistory(parsed);
      } catch (error) {
        console.error('Failed to load command history:', error);
      }
    }
  }, []);

  // Save command history to localStorage whenever it changes
  useEffect(() => {
    if (commandHistory.length > 0) {
      localStorage.setItem('commandHistory', JSON.stringify(commandHistory));
    }
  }, [commandHistory]);

  // Battery drain simulation (optional for demo)
  useEffect(() => {
    if (vehicleState.isMoving && vehicleState.batteryLevel > 0) {
      const interval = setInterval(() => {
        setVehicleState((prev) => ({
          ...prev,
          batteryLevel: Math.max(0, prev.batteryLevel - 0.1),
        }));
      }, 1000); // Drain 0.1% per second when moving
      return () => clearInterval(interval);
    }
  }, [vehicleState.isMoving, vehicleState.batteryLevel]);

  // Handler for when command is parsed
  const handleCommandParsed = (command: ParsedIntent) => {
    console.log('[App] Command parsed:', command);
    setVehicleState((prev) => ({
      ...prev,
      lastCommandTime: Date.now(),
    }));
  };

  // Handler for when command is validated
  const handleCommandValidated = useCallback((command: ParsedIntent, validation: ValidationResult) => {
    console.log('[App] Command validated:', command, validation);

    // Always update locally first (optimistic update) for immediate UI feedback
    // Backend will sync state via polling, but local update ensures responsiveness
    if (validation.valid && command.success) {
      // Update vehicle state locally (optimistic update)
      setVehicleState((prev) => {
        const newState = { ...prev };
        newState.lastCommandTime = Date.now();

        switch (command.intent) {
          case 'steer':
            if (command.parameters?.direction) {
              newState.direction = command.parameters.direction;
              // Update turn signal based on steering direction
              if (command.parameters.direction === 'left') {
                newState.turnSignal = 'left';
              } else if (command.parameters.direction === 'right') {
                newState.turnSignal = 'right';
              } else if (command.parameters.direction === 'straight') {
                newState.turnSignal = null; // Turn off signal when going straight
              }
            }
            if (command.parameters?.angle !== undefined) {
              newState.angle = command.parameters.angle;
            }
            break;

          case 'throttle':
            if (command.parameters?.action === 'increase' && command.parameters?.delta) {
              newState.speed = Math.min(120, prev.speed + command.parameters.delta);
              newState.isMoving = newState.speed > 0;
              // Auto shift to Drive when accelerating
              if (newState.speed > 0 && newState.gear === 'P') {
                newState.gear = 'D';
              }
              // Update trip meter (simulate movement)
              if (newState.isMoving) {
                newState.tripMeter = prev.tripMeter + (command.parameters.delta / 1000); // Convert to km
                newState.odometer = prev.odometer + (command.parameters.delta / 1000);
              }
            } else if (command.parameters?.action === 'decrease' && command.parameters?.delta) {
              newState.speed = Math.max(0, prev.speed + command.parameters.delta);
              newState.isMoving = newState.speed > 0;
            }
            break;

          case 'brake':
            if (command.parameters?.action === 'full_stop') {
              newState.speed = 0;
              newState.isMoving = false;
              // Auto shift to Park when fully stopped
              if (newState.speed === 0) {
                newState.gear = 'P';
              }
            } else if (command.parameters?.delta) {
              newState.speed = Math.max(0, prev.speed + command.parameters.delta);
              newState.isMoving = newState.speed > 0;
              // Shift to Park if speed reaches 0
              if (newState.speed === 0) {
                newState.gear = 'P';
              }
            }
            break;

          case 'lights':
            if (command.parameters?.state === 'on') {
              newState.lightsOn = true;
            } else if (command.parameters?.state === 'off') {
              newState.lightsOn = false;
              newState.highBeamOn = false;
            } else if (command.parameters?.state === 'high_beam') {
              newState.lightsOn = true;
              newState.highBeamOn = true;
            } else if (command.parameters?.state === 'low_beam') {
              newState.highBeamOn = false;
            } else if (command.parameters?.state === 'hazards') {
              newState.hazardsOn = true;
            } else if (command.parameters?.state === 'hazards_off') {
              newState.hazardsOn = false;
            }
            break;

          case 'wipers':
            if (command.parameters?.status) {
              const status = command.parameters.status;
              // Handle increase/decrease commands
              if (status === 'increase') {
                if (prev.wiperStatus === 'off') {
                  newState.wiperStatus = 'low';
                } else if (prev.wiperStatus === 'low') {
                  newState.wiperStatus = 'medium';
                } else if (prev.wiperStatus === 'medium') {
                  newState.wiperStatus = 'high';
                }
                // If already high, stay high (handled by redundant check)
              } else if (status === 'decrease') {
                if (prev.wiperStatus === 'high') {
                  newState.wiperStatus = 'medium';
                } else if (prev.wiperStatus === 'medium') {
                  newState.wiperStatus = 'low';
                } else if (prev.wiperStatus === 'low') {
                  newState.wiperStatus = 'off';
                }
                // If already off, stay off (handled by redundant check)
              } else {
                newState.wiperStatus = status;
              }
            }
            break;

          case 'indicators':
            if (command.parameters?.direction !== undefined) {
              newState.turnSignal = command.parameters.direction;
            }
            break;

          case 'horn':
            // Horn is a momentary action, no state change needed
            // Visual feedback is handled in CarDashboard component
            break;

          case 'emergency':
            newState.emergencyMode = true;
            newState.speed = 0;
            newState.isMoving = false;
            break;
        }

        return newState;
      });
    }
  }, [backendConnected]);

  // Add command to history
  const addCommandToHistory = useCallback((log: CommandLog) => {
    setCommandHistory((prev) => {
      // Check if command already exists (prevent duplicates)
      const exists = prev.some(cmd => cmd.id === log.id && cmd.timestamp === log.timestamp);
      if (exists) {
        return prev; // Don't add duplicate
      }
      const updated = [log, ...prev];
      return updated.slice(0, 50); // Keep only last 50 commands
    });
  }, []);

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <div className="flex-1">
              <h1 className="text-xl font-semibold text-gray-900">Voice Control System</h1>
              <div className="flex items-center gap-4 mt-1">
                <p className="text-xs text-gray-500">Assistive Driving Technology</p>
                <StatusBar
                  backendConnected={backendConnected}
                  batteryLevel={vehicleState.batteryLevel}
                  systemHealth={systemHealth}
                />
              </div>
            </div>

            {/* Desktop Navigation */}
            <nav className="hidden md:flex items-center gap-1 ml-6">
              <button
                onClick={() => setActiveTab('control')}
                className={cn(
                  'inline-flex items-center justify-center rounded-md px-3 py-2',
                  'text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  activeTab === 'control'
                    ? 'bg-blue-600 text-white focus-visible:ring-blue-500'
                    : 'text-gray-700 hover:bg-gray-100 focus-visible:ring-gray-400'
                )}
              >
                Control
              </button>
              <button
                onClick={() => setActiveTab('history')}
                className={cn(
                  'inline-flex items-center justify-center rounded-md px-3 py-2',
                  'text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  activeTab === 'history'
                    ? 'bg-blue-600 text-white focus-visible:ring-blue-500'
                    : 'text-gray-700 hover:bg-gray-100 focus-visible:ring-gray-400'
                )}
              >
                History
              </button>
              <button
                onClick={() => setActiveTab('analytics')}
                className={cn(
                  'inline-flex items-center justify-center rounded-md px-3 py-2',
                  'text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  activeTab === 'analytics'
                    ? 'bg-blue-600 text-white focus-visible:ring-blue-500'
                    : 'text-gray-700 hover:bg-gray-100 focus-visible:ring-gray-400'
                )}
              >
                <BarChart className="w-4 h-4 mr-1.5" />
                Analytics
              </button>
              <button
                onClick={() => setActiveTab('settings')}
                className={cn(
                  'inline-flex items-center justify-center rounded-md px-3 py-2',
                  'text-sm font-medium transition-colors',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2',
                  activeTab === 'settings'
                    ? 'bg-blue-600 text-white focus-visible:ring-blue-500'
                    : 'text-gray-700 hover:bg-gray-100 focus-visible:ring-gray-400'
                )}
              >
                <Settings className="w-4 h-4 mr-1.5" />
                Settings
              </button>
            </nav>

            {/* Emergency Controls */}
            <div className="hidden md:flex items-center ml-4">
              <EmergencyControls
                onEmergencyStop={() => {
                  setVehicleState(prev => ({
                    ...prev,
                    speed: 0,
                    isMoving: false,
                    emergencyMode: true,
                  }));
                }}
              />
            </div>

            {/* Mobile Menu Button */}
            <button
              className="md:hidden p-2"
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              aria-label="Toggle menu"
            >
              {showMobileMenu ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>

          {/* Mobile Navigation */}
          {showMobileMenu && (
            <nav className="md:hidden mt-4 flex flex-col gap-2 border-t border-gray-200 pt-4">
              <button
                onClick={() => {
                  setActiveTab('control');
                  setShowMobileMenu(false);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-medium text-left transition-colors ${
                  activeTab === 'control'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                Control
              </button>
              <button
                onClick={() => {
                  setActiveTab('history');
                  setShowMobileMenu(false);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-medium text-left transition-colors ${
                  activeTab === 'history'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                History
              </button>
              <button
                onClick={() => {
                  setActiveTab('analytics');
                  setShowMobileMenu(false);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-medium text-left transition-colors ${
                  activeTab === 'analytics'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <BarChart className="w-4 h-4 inline mr-2" />
                Analytics
              </button>
              <button
                onClick={() => {
                  setActiveTab('settings');
                  setShowMobileMenu(false);
                }}
                className={`px-4 py-2.5 rounded-md text-sm font-medium text-left transition-colors ${
                  activeTab === 'settings'
                    ? 'bg-blue-600 text-white'
                    : 'text-gray-700 hover:bg-gray-100'
                }`}
              >
                <Settings className="w-4 h-4 inline mr-2" />
                Settings
              </button>
              
              {/* Mobile Emergency Controls */}
              <div className="mt-4 pt-4 border-t border-gray-200">
                <EmergencyControls
                  onEmergencyStop={() => {
                    setVehicleState(prev => ({
                      ...prev,
                      speed: 0,
                      isMoving: false,
                      emergencyMode: true,
                    }));
                    setShowMobileMenu(false);
                  }}
                />
              </div>
            </nav>
          )}
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-6xl mx-auto px-6 py-8">
        {activeTab === 'control' && (
          <CarDashboard
            vehicleState={vehicleState}
            onCommandParsed={handleCommandParsed}
            onCommandValidated={handleCommandValidated}
            onCommandLogged={addCommandToHistory}
            onEmergencyStop={() => {
              setVehicleState((prev) => ({
                ...prev,
                emergencyMode: true,
                speed: 0,
                isMoving: false,
              }));
            }}
            recentCommands={commandHistory.slice(0, 5).map((cmd) => ({
              transcript: cmd.transcript,
              intent: cmd.intent,
              success: cmd.success,
              timestamp: cmd.timestamp,
            }))}
          />
        )}

        {activeTab === 'history' && (
          <CommandHistory commands={commandHistory} maxItems={20} />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsDashboard commands={commandHistory} />
        )}

        {activeTab === 'settings' && (
          <div className="max-w-2xl mx-auto bg-white rounded-lg border border-gray-200 p-8">
            <h2 className="text-lg font-semibold text-gray-900 mb-6">Settings</h2>
            <p className="text-sm text-gray-600">Settings panel - to be implemented</p>
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-gray-200 mt-16">
        <div className="max-w-6xl mx-auto px-6 py-6 text-center">
          <p className="text-xs text-gray-500">Voice Control System for Assistive Mobility</p>
          <p className="text-xs text-gray-400 mt-1">Built with React, TypeScript, and Web Speech API</p>
        </div>
      </footer>
    </div>
  );
}

export default App;
