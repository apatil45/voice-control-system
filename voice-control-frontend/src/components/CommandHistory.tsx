/**
 * CommandHistory component to display recent voice commands.
 * Shows command details, success/failure status, and performance metrics.
 */

import React from 'react';
import type { CommandLog } from '../types';
import { formatDistanceToNow } from 'date-fns';
import { CheckCircle, XCircle, Clock } from 'lucide-react';

interface CommandHistoryProps {
  commands: CommandLog[];
  maxItems?: number; // default 10
}

export default function CommandHistory({
  commands,
  maxItems = 10,
}: CommandHistoryProps) {
  return (
    <div className="w-full max-w-2xl mx-auto bg-white rounded-lg shadow-md p-6">
      <h2 className="text-xl font-bold mb-4">Command History</h2>

      {commands.length === 0 ? (
        <div className="text-center text-gray-500 py-8">
          <Clock className="w-12 h-12 mx-auto mb-2 opacity-50" />
          <p>No commands yet. Start speaking to see history.</p>
        </div>
      ) : (
        <div className="space-y-2">
          {commands.slice(0, maxItems).map((cmd, index) => (
            <div
              key={cmd.id || `${cmd.timestamp}-${index}`}
              className={`p-4 rounded-lg border transition-all animate-in slide-in-from-top duration-300 ${
                cmd.success
                  ? 'bg-white border-gray-200 hover:border-green-300'
                  : 'bg-red-50 border-red-200'
              }`}
              style={{ animationDelay: `${index * 50}ms` }}
            >
              {/* Header: timestamp and status */}
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs text-gray-500">
                  {formatDistanceToNow(cmd.timestamp, { addSuffix: true })}
                </span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-gray-500">{cmd.latencyMs}ms</span>
                  {cmd.success ? (
                    <CheckCircle className="w-4 h-4 text-green-600" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-600" />
                  )}
                </div>
              </div>

              {/* Transcript */}
              <p className="font-medium text-gray-900 mb-1">&quot;{cmd.transcript}&quot;</p>

              {/* Intent details */}
              <div className="flex items-center gap-4 text-sm flex-wrap">
                <span className="text-gray-600">
                  Intent: <span className="font-medium capitalize">{cmd.intent}</span>
                </span>

                {/* Confidence badge */}
                <span
                  className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                    cmd.confidence > 0.85
                      ? 'bg-green-100 text-green-800'
                      : cmd.confidence > 0.7
                      ? 'bg-yellow-100 text-yellow-800'
                      : 'bg-red-100 text-red-800'
                  }`}
                >
                  {(cmd.confidence * 100).toFixed(0)}% confident
                </span>
              </div>

              {/* Parameters (if any) */}
              {Object.keys(cmd.parameters).length > 0 && (
                <div className="mt-2 text-xs text-gray-600">
                  <span className="font-medium">Parameters:</span>{' '}
                  {JSON.stringify(cmd.parameters)}
                </div>
              )}

              {/* Error message (if failed) */}
              {!cmd.success && cmd.errorMessage && (
                <p className="mt-2 text-sm text-red-700">⚠️ {cmd.errorMessage}</p>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Show total count if limited */}
      {commands.length > maxItems && (
        <p className="text-center text-sm text-gray-500 mt-4">
          Showing {maxItems} of {commands.length} commands
        </p>
      )}
    </div>
  );
}
