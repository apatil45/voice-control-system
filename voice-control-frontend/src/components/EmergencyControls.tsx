/**
 * EmergencyControls component - Minimalist emergency stop and quick actions.
 * Provides always-accessible emergency controls with clean, professional design.
 */

import { useState } from 'react';
import { AlertTriangle, Power, Shield, Phone } from 'lucide-react';
import { emergencyStop } from '../services/api';
import { cn } from '../lib/utils';

interface EmergencyControlsProps {
  onEmergencyStop?: () => void;
  onParkSafely?: () => void;
  onCallHelp?: () => void;
}

export default function EmergencyControls({
  onEmergencyStop,
  onParkSafely,
  onCallHelp,
}: EmergencyControlsProps) {
  const [showQuickActions, setShowQuickActions] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);

  const handleEmergencyStop = async () => {
    if (isProcessing) return;

    // Show confirmation for safety
    const confirmed = window.confirm(
      'Are you sure you want to execute an emergency stop?'
    );

    if (!confirmed) return;

    setIsProcessing(true);
    try {
      await emergencyStop();
      if (onEmergencyStop) {
        onEmergencyStop();
      }
    } catch (error) {
      console.error('Emergency stop failed:', error);
    } finally {
      setIsProcessing(false);
      setShowQuickActions(false);
    }
  };

  const handleParkSafely = () => {
    if (onParkSafely) {
      onParkSafely();
    }
    setShowQuickActions(false);
  };

  const handleCallHelp = () => {
    if (onCallHelp) {
      onCallHelp();
    }
    setShowQuickActions(false);
  };

  return (
    <div className="relative">
      {/* Main Emergency Stop Button */}
      <button
        onClick={handleEmergencyStop}
        disabled={isProcessing}
        className={cn(
          'inline-flex items-center justify-center gap-2 rounded-md',
          'px-4 py-2.5 text-sm font-medium',
          'bg-red-600 text-white',
          'hover:bg-red-700 active:bg-red-800',
          'shadow-sm hover:shadow-md',
          'transition-colors duration-200',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-500 focus-visible:ring-offset-2',
          'disabled:pointer-events-none disabled:opacity-50'
        )}
        aria-label="Emergency stop"
      >
        <Power className="w-4 h-4" />
        <span className="hidden sm:inline">Emergency Stop</span>
        <span className="sm:hidden">Stop</span>
      </button>

      {/* Quick Actions Toggle */}
      <button
        onClick={() => setShowQuickActions(!showQuickActions)}
        className={cn(
          'ml-2 inline-flex items-center justify-center rounded-md p-2',
          'text-gray-600 hover:text-gray-900 hover:bg-gray-100',
          'transition-colors',
          'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gray-400 focus-visible:ring-offset-2'
        )}
        aria-label="Quick actions"
        aria-expanded={showQuickActions}
      >
        <AlertTriangle className="w-4 h-4" />
      </button>

      {/* Quick Actions Panel */}
      {showQuickActions && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40"
            onClick={() => setShowQuickActions(false)}
          />

          {/* Panel */}
          <div className={cn(
            'absolute right-0 top-full mt-2 w-56 z-50',
            'bg-white rounded-md border border-gray-200 shadow-lg',
            'p-1'
          )}>
            <div className="space-y-0.5">
              <button
                onClick={handleParkSafely}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2',
                  'text-sm text-gray-700',
                  'rounded-sm hover:bg-gray-100',
                  'transition-colors',
                  'focus-visible:outline-none focus-visible:bg-gray-100'
                )}
              >
                <Shield className="w-4 h-4 text-blue-600" />
                <span>Park Safely</span>
              </button>

              <button
                onClick={handleCallHelp}
                className={cn(
                  'w-full flex items-center gap-3 px-3 py-2',
                  'text-sm text-gray-700',
                  'rounded-sm hover:bg-gray-100',
                  'transition-colors',
                  'focus-visible:outline-none focus-visible:bg-gray-100'
                )}
              >
                <Phone className="w-4 h-4 text-blue-600" />
                <span>Call Help</span>
              </button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}

