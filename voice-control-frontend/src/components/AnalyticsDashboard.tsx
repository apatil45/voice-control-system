/**
 * Analytics Dashboard component with charts showing command usage statistics.
 * Provides comprehensive analytics including metrics, charts, and data export.
 */

import React, { useMemo } from 'react';
import type { CommandLog } from '../types';
import {
  LineChart,
  BarChart,
  PieChart,
  Line,
  Bar,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { format, subHours } from 'date-fns';
import { Download, TrendingUp, CheckCircle, XCircle } from 'lucide-react';

interface AnalyticsDashboardProps {
  commands: CommandLog[];
}

export default function AnalyticsDashboard({ commands }: AnalyticsDashboardProps) {
  // Calculate metrics using useMemo
  const metrics = useMemo(() => {
    const total = commands.length;
    const successful = commands.filter((c) => c.success).length;
    const successRate = total > 0 ? (successful / total) * 100 : 0;
    const avgConfidence =
      total > 0
        ? commands.reduce((sum, c) => sum + c.confidence, 0) / total
        : 0;
    const avgLatency =
      total > 0
        ? commands.reduce((sum, c) => sum + c.latencyMs, 0) / total
        : 0;

    return { total, successful, successRate, avgConfidence, avgLatency };
  }, [commands]);

  // Commands per hour (line chart)
  const commandsPerHour = useMemo(() => {
    const now = new Date();
    const last24Hours = Array.from({ length: 24 }, (_, i) => {
      const hourStart = subHours(now, 23 - i);
      const hourEnd = subHours(now, 22 - i);

      return {
        hour: format(hourStart, 'HH:00'),
        count: commands.filter(
          (c) =>
            c.timestamp >= hourStart.getTime() &&
            c.timestamp < hourEnd.getTime()
        ).length,
      };
    });
    return last24Hours;
  }, [commands]);

  // Top 10 commands (bar chart)
  const topCommands = useMemo(() => {
    const intentCounts = commands.reduce(
      (acc, cmd) => {
        acc[cmd.intent] = (acc[cmd.intent] || 0) + 1;
        return acc;
      },
      {} as Record<string, number>
    );

    return Object.entries(intentCounts)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10)
      .map(([intent, count]) => ({ intent, count }));
  }, [commands]);

  // Command type distribution (pie chart)
  const commandDistribution = useMemo(() => {
    const categories = {
      steering: ['steer', 'turn_left', 'turn_right', 'left', 'right'],
      speed: ['throttle', 'accelerate', 'brake', 'stop', 'speed'],
      lights: ['lights', 'high_beam', 'hazards', 'light'],
      other: [],
    };

    const distribution = {
      steering: 0,
      speed: 0,
      lights: 0,
      other: 0,
    };

    commands.forEach((cmd) => {
      const intentLower = cmd.intent.toLowerCase();
      if (categories.steering.some((c) => intentLower.includes(c))) {
        distribution.steering++;
      } else if (categories.speed.some((c) => intentLower.includes(c))) {
        distribution.speed++;
      } else if (categories.lights.some((c) => intentLower.includes(c))) {
        distribution.lights++;
      } else {
        distribution.other++;
      }
    });

    return Object.entries(distribution)
      .map(([name, value]) => ({ name, value }))
      .filter((d) => d.value > 0);
  }, [commands]);

  // Export to CSV function
  const exportToCSV = () => {
    const headers = [
      'Timestamp',
      'Transcript',
      'Intent',
      'Confidence',
      'Success',
      'Latency (ms)',
    ];
    const rows = commands.map((cmd) => [
      new Date(cmd.timestamp).toISOString(),
      `"${cmd.transcript.replace(/"/g, '""')}"`, // Escape quotes in CSV
      cmd.intent,
      (cmd.confidence * 100).toFixed(2),
      cmd.success ? 'Yes' : 'No',
      cmd.latencyMs,
    ]);

    const csv = [headers.join(','), ...rows.map((row) => row.join(','))].join(
      '\n'
    );

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `voice-commands-${Date.now()}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Color palette for pie chart
  const COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'];

  // Loading/empty state
  if (commands.length === 0) {
    return (
      <div className="w-full max-w-7xl mx-auto bg-white rounded-lg shadow-md p-6">
        <h2 className="text-2xl font-bold mb-4">Analytics Dashboard</h2>
        <div className="text-center py-12 text-gray-500">
          <p className="text-lg">No command data available yet.</p>
          <p className="text-sm mt-2">
            Start using voice commands to see analytics here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full max-w-7xl mx-auto space-y-8">
      {/* Header with Export Button */}
      <div className="flex items-center justify-between">
        <h2 className="text-2xl font-bold">Analytics Dashboard</h2>
        <button
          onClick={exportToCSV}
          className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition shadow-md hover:shadow-lg"
          aria-label="Export data to CSV"
        >
          <Download className="w-4 h-4" />
          Export CSV
        </button>
      </div>

      {/* Metric Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Commands */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">
              Total Commands
            </span>
            <TrendingUp className="w-5 h-5 text-blue-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">{metrics.total}</p>
        </div>

        {/* Success Rate */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">
              Success Rate
            </span>
            <CheckCircle className="w-5 h-5 text-green-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {metrics.successRate.toFixed(1)}%
          </p>
          <p className="text-sm text-gray-600 mt-1">
            {metrics.successful} / {metrics.total} succeeded
          </p>
        </div>

        {/* Avg Confidence */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">
              Avg Confidence
            </span>
            <TrendingUp className="w-5 h-5 text-purple-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {(metrics.avgConfidence * 100).toFixed(0)}%
          </p>
        </div>

        {/* Avg Latency */}
        <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm hover:shadow-md transition-shadow">
          <div className="flex items-center justify-between mb-2">
            <span className="text-sm font-medium text-gray-600">
              Avg Latency
            </span>
            <TrendingUp className="w-5 h-5 text-orange-500" />
          </div>
          <p className="text-3xl font-bold text-gray-900">
            {metrics.avgLatency.toFixed(0)}ms
          </p>
        </div>
      </div>

      {/* Commands Per Hour (Line Chart) */}
      <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
        <h3 className="text-lg font-bold mb-4">
          Commands Per Hour (Last 24 Hours)
        </h3>
        <ResponsiveContainer width="100%" height={300}>
          <LineChart data={commandsPerHour}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="hour" />
            <YAxis />
            <Tooltip />
            <Legend />
            <Line
              type="monotone"
              dataKey="count"
              stroke="#3b82f6"
              strokeWidth={2}
              dot={{ r: 4 }}
              name="Commands"
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Top Commands (Bar Chart) */}
      <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
        <h3 className="text-lg font-bold mb-4">Top 10 Commands</h3>
        {topCommands.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <BarChart data={topCommands}>
              <CartesianGrid strokeDasharray="3 3" />
              <XAxis
                dataKey="intent"
                angle={-45}
                textAnchor="end"
                height={100}
              />
              <YAxis />
              <Tooltip />
              <Legend />
              <Bar dataKey="count" fill="#10b981" name="Count" />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-gray-500">
            No command data available
          </div>
        )}
      </div>

      {/* Command Distribution (Pie Chart) */}
      <div className="bg-white rounded-lg p-6 border border-gray-200 shadow-sm">
        <h3 className="text-lg font-bold mb-4">Command Type Distribution</h3>
        {commandDistribution.length > 0 ? (
          <ResponsiveContainer width="100%" height={300}>
            <PieChart>
              <Pie
                data={commandDistribution}
                cx="50%"
                cy="50%"
                labelLine={false}
                label={({ name, percent }) =>
                  `${name}: ${(percent * 100).toFixed(0)}%`
                }
                outerRadius={100}
                fill="#8884d8"
                dataKey="value"
              >
                {commandDistribution.map((entry, index) => (
                  <Cell
                    key={`cell-${index}`}
                    fill={COLORS[index % COLORS.length]}
                  />
                ))}
              </Pie>
              <Tooltip />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[300px] flex items-center justify-center text-gray-500">
            No command data available
          </div>
        )}
      </div>
    </div>
  );
}
