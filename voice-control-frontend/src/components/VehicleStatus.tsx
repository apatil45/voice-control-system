/**
 * VehicleStatus component to display real-time vehicle state.
 * Shows speed, direction, battery, lights, and movement status in a dashboard layout.
 */

import React from 'react';
import type { VehicleState } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { Car, Zap, Lightbulb, AlertTriangle, Gauge } from 'lucide-react';

interface VehicleStatusProps {
  vehicleState: VehicleState;
}

export default function VehicleStatus({ vehicleState }: VehicleStatusProps) {
  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-lg border border-gray-200 p-6">
      <h2 className="text-lg font-semibold text-gray-900 mb-6">Vehicle Status</h2>

      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {/* Speed Card */}
        <div className="col-span-2 md:col-span-1 bg-blue-600 rounded-lg p-6 text-white">
          <div className="flex items-center gap-2 mb-3">
            <Gauge className="w-4 h-4" />
            <span className="text-xs font-medium uppercase tracking-wide opacity-90">Speed</span>
          </div>
          <div className="text-4xl font-semibold">{vehicleState.speed}</div>
          <div className="text-xs opacity-80 mt-1">km/h</div>
        </div>

        {/* Battery Card */}
        <div
          className={`rounded-lg p-4 border ${
            vehicleState.batteryLevel > 50
              ? 'bg-green-50 border-green-200'
              : vehicleState.batteryLevel > 20
              ? 'bg-amber-50 border-amber-200'
              : 'bg-red-50 border-red-200'
          }`}
        >
          <div className="flex items-center gap-2 mb-2">
            <Zap
              className={`w-4 h-4 ${
                vehicleState.batteryLevel > 50
                  ? 'text-green-600'
                  : vehicleState.batteryLevel > 20
                  ? 'text-yellow-600'
                  : 'text-red-600'
              }`}
            />
            <span className="text-xs font-medium uppercase tracking-wide">Battery</span>
          </div>
          <div
            className={`text-2xl font-semibold ${
              vehicleState.batteryLevel > 50
                ? 'text-green-700'
                : vehicleState.batteryLevel > 20
                ? 'text-amber-700'
                : 'text-red-700'
            }`}
          >
            {vehicleState.batteryLevel}%
          </div>
          {/* Battery bar */}
          <div className="mt-2 w-full bg-gray-200 rounded-full h-1.5">
            <div
              className={`h-1.5 rounded-full transition-all ${
                vehicleState.batteryLevel > 50
                  ? 'bg-green-600'
                  : vehicleState.batteryLevel > 20
                  ? 'bg-amber-600'
                  : 'bg-red-600'
              }`}
              style={{ width: `${vehicleState.batteryLevel}%` }}
            />
          </div>
        </div>

        {/* Direction Card */}
        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-3">
            <Car className="w-4 h-4 text-gray-500" />
            <span className="text-xs font-medium uppercase tracking-wide text-gray-600">Direction</span>
          </div>
          <div className="text-xl font-semibold text-gray-900 capitalize">
            {vehicleState.direction}
          </div>
          <div className="text-xs text-gray-500 mt-1">{vehicleState.angle}°</div>
          {/* Direction indicator */}
          <div className="mt-3 flex justify-center">
            <div
              className="w-6 h-6 flex items-center justify-center"
              style={{
                transform: `rotate(${
                  vehicleState.direction === 'left'
                    ? -45
                    : vehicleState.direction === 'right'
                    ? 45
                    : 0
                }deg)`,
              }}
            >
              <div className="w-0 h-0 border-l-6 border-l-transparent border-r-6 border-r-transparent border-b-6 border-b-blue-600" />
            </div>
          </div>
        </div>

        {/* Lights Status Card */}
        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-3">
            <Lightbulb className="w-4 h-4 text-gray-500" />
            <span className="text-xs font-medium uppercase tracking-wide text-gray-600">Lights</span>
          </div>
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Main</span>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${
                  vehicleState.lightsOn
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {vehicleState.lightsOn ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">High Beam</span>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${
                  vehicleState.highBeamOn
                    ? 'bg-amber-100 text-amber-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {vehicleState.highBeamOn ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-gray-700">Hazards</span>
              <span
                className={`px-2 py-1 rounded text-xs font-medium ${
                  vehicleState.hazardsOn
                    ? 'bg-red-100 text-red-800'
                    : 'bg-gray-100 text-gray-600'
                }`}
              >
                {vehicleState.hazardsOn ? 'ON' : 'OFF'}
              </span>
            </div>
          </div>
        </div>

        {/* Movement Status Card */}
        <div className="bg-white rounded-lg p-4 border border-gray-200">
          <div className="flex items-center gap-2 mb-3">
            <Car className="w-4 h-4 text-gray-500" />
            <span className="text-xs font-medium uppercase tracking-wide text-gray-600">Status</span>
          </div>
          <div
            className={`text-base font-semibold ${
              vehicleState.isMoving ? 'text-green-600' : 'text-gray-600'
            }`}
          >
            {vehicleState.isMoving ? 'Moving' : 'Stopped'}
          </div>
          {vehicleState.lastCommandTime > 0 && (
            <div className="text-xs text-gray-500 mt-2">
              {formatDistanceToNow(vehicleState.lastCommandTime, { addSuffix: true })}
            </div>
          )}
        </div>

        {/* Emergency Mode Indicator (full width if active) */}
        {vehicleState.emergencyMode && (
          <div className="col-span-2 md:col-span-3 bg-red-600 rounded-lg p-4 text-white">
            <div className="flex items-center justify-center gap-3">
              <AlertTriangle className="w-5 h-5" />
              <span className="text-sm font-semibold uppercase tracking-wide">
                Emergency Mode Active
              </span>
              <AlertTriangle className="w-5 h-5" />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
