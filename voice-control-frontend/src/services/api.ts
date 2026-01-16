/**
 * API service layer for communicating with the backend.
 * Provides typed functions for all backend endpoints with error handling.
 */

import { API_CONFIG } from '../utils/constants';
import type { ParsedIntent, CommandLog, VehicleState } from '../types';

/**
 * Response from the backend command endpoint
 */
export interface CommandResponse {
  success: boolean;
  message: string;
  command_id?: string;
  latency_ms?: number;
  device_response?: Partial<VehicleState>;
}

/**
 * Response from the backend health endpoint
 */
export interface HealthResponse {
  status: string;
  timestamp: string;
  database: string;
  version: string;
}

/**
 * Response from the backend history endpoint
 */
export interface HistoryResponse {
  total: number;
  commands: CommandLog[];
}

/**
 * Error class for API errors
 */
export class ApiError extends Error {
  constructor(
    message: string,
    public statusCode?: number,
    public response?: any
  ) {
    super(message);
    this.name = 'ApiError';
  }
}

/**
 * Make an HTTP request with error handling
 */
async function request<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const url = `${API_CONFIG.baseUrl}${endpoint}`;
  
  const controller = new AbortController();
  const timeoutId = setTimeout(() => controller.abort(), API_CONFIG.timeout);

  try {
    const response = await fetch(url, {
      ...options,
      signal: controller.signal,
      headers: {
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    clearTimeout(timeoutId);

    if (!response.ok) {
      let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
      try {
        const errorData = await response.json();
        errorMessage = errorData.detail || errorData.message || errorMessage;
      } catch {
        // If response is not JSON, use status text
      }

      throw new ApiError(errorMessage, response.status);
    }

    // Handle empty or non-JSON responses
    const contentType = response.headers.get('content-type');
    if (!contentType || !contentType.includes('application/json')) {
      // If we expected JSON but got something else, throw an error
      // Some endpoints might legitimately return empty responses (204 No Content)
      if (response.status === 204) {
        return {} as T;
      }
      // Otherwise, it's unexpected
      throw new ApiError(
        `Expected JSON response, got ${contentType || 'unknown content type'}`,
        response.status
      );
    }

    return await response.json();
  } catch (error) {
    clearTimeout(timeoutId);
    
    if (error instanceof ApiError) {
      throw error;
    }
    
    if (error instanceof Error && error.name === 'AbortError') {
      throw new ApiError('Request timeout - server did not respond in time');
    }
    
    throw new ApiError(
      error instanceof Error ? error.message : 'Network error occurred'
    );
  }
}

/**
 * Send a voice command to the backend for processing
 */
export async function sendCommand(
  command: {
    transcript: string;
    intent: string;
    parameters: Record<string, any>;
    confidence: number;
    timestamp: number;
  }
): Promise<CommandResponse> {
  return request<CommandResponse>(API_CONFIG.endpoints.command, {
    method: 'POST',
    body: JSON.stringify(command),
  });
}

/**
 * Get current vehicle status from the backend
 */
export async function getVehicleStatus(): Promise<VehicleState> {
  const response = await request<VehicleState & { last_updated: string }>(
    API_CONFIG.endpoints.status
  );
  
  // Convert backend response to frontend VehicleState format
  return {
    speed: response.speed || 0,
    direction: (response.direction as 'straight' | 'left' | 'right') || 'straight',
    angle: response.angle || 0,
    lightsOn: response.lights_on || false,
    highBeamOn: response.high_beam_on || false,
    hazardsOn: response.hazards_on || false,
    turnSignal: (response.turn_signal as 'left' | 'right' | null) || null,
    wiperStatus: (response.wiper_status as 'off' | 'low' | 'medium' | 'high') || 'off',
    gear: (response.gear as 'P' | 'R' | 'N' | 'D') || 'P',
    odometer: response.odometer || 0,
    tripMeter: response.trip_meter || 0,
    batteryLevel: response.battery_level || 0,
    isMoving: response.is_moving || false,
    lastCommandTime: response.last_updated 
      ? new Date(response.last_updated).getTime() 
      : Date.now(),
    emergencyMode: response.emergency_mode || false,
  };
}

/**
 * Get command history from the backend
 */
export async function getCommandHistory(
  limit: number = 50,
  offset: number = 0,
  intentFilter?: string,
  successOnly?: boolean
): Promise<HistoryResponse> {
  const params = new URLSearchParams({
    limit: limit.toString(),
    offset: offset.toString(),
  });
  
  if (intentFilter) {
    params.append('intent_filter', intentFilter);
  }
  
  if (successOnly !== undefined) {
    params.append('success_only', successOnly.toString());
  }

  return request<HistoryResponse>(
    `${API_CONFIG.endpoints.history}?${params.toString()}`
  );
}

/**
 * Execute emergency stop command
 */
export async function emergencyStop(): Promise<CommandResponse> {
  return request<CommandResponse>(API_CONFIG.endpoints.emergencyStop, {
    method: 'POST',
  });
}

/**
 * Check backend health status
 */
export async function checkHealth(): Promise<HealthResponse> {
  return request<HealthResponse>('/health');
}

/**
 * Check if backend is available
 */
export async function isBackendAvailable(): Promise<boolean> {
  try {
    await checkHealth();
    return true;
  } catch {
    return false;
  }
}

