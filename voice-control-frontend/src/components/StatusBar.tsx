/**
 * StatusBar component - Minimal system health and connection status indicators.
 * Displays essential system information in a clean, unobtrusive manner.
 */

import { Wifi, WifiOff, Battery, AlertCircle, CheckCircle } from 'lucide-react';

interface StatusBarProps {
  backendConnected: boolean;
  batteryLevel: number;
  systemHealth: 'healthy' | 'degraded' | 'error';
  showDetails?: boolean;
}

export default function StatusBar({
  backendConnected,
  batteryLevel,
  systemHealth,
  showDetails = false,
}: StatusBarProps) {
  const getBatteryColor = (level: number) => {
    if (level > 50) return 'text-green-600';
    if (level > 20) return 'text-amber-600';
    return 'text-red-600';
  };

  const getHealthColor = (health: string) => {
    switch (health) {
      case 'healthy':
        return 'text-green-600';
      case 'degraded':
        return 'text-amber-600';
      case 'error':
        return 'text-red-600';
      default:
        return 'text-gray-600';
    }
  };

  return (
    <div className="flex items-center gap-4 text-xs text-gray-600">
      {/* Backend Connection */}
      <div className="flex items-center gap-1.5">
        {backendConnected ? (
          <Wifi className="w-3.5 h-3.5 text-green-600" />
        ) : (
          <WifiOff className="w-3.5 h-3.5 text-gray-400" />
        )}
        {showDetails && (
          <span className="hidden sm:inline">
            {backendConnected ? 'Connected' : 'Offline'}
          </span>
        )}
      </div>

      {/* Battery Level (only show if low) */}
      {batteryLevel <= 20 && (
        <div className={`flex items-center gap-1.5 ${getBatteryColor(batteryLevel)}`}>
          <Battery className="w-3.5 h-3.5" />
          {showDetails && (
            <span className="hidden sm:inline">{batteryLevel}%</span>
          )}
        </div>
      )}

      {/* System Health (only show if not healthy) */}
      {systemHealth !== 'healthy' && (
        <div className={`flex items-center gap-1.5 ${getHealthColor(systemHealth)}`}>
          {systemHealth === 'error' ? (
            <AlertCircle className="w-3.5 h-3.5" />
          ) : (
            <CheckCircle className="w-3.5 h-3.5" />
          )}
          {showDetails && (
            <span className="hidden sm:inline capitalize">{systemHealth}</span>
          )}
        </div>
      )}
    </div>
  );
}

