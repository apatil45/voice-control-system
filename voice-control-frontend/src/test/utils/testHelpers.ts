/**
 * Test helper utilities for voice control system tests
 */

import type { VehicleState, ParsedIntent } from '../../types';

/**
 * Create a mock vehicle state for testing
 */
export function createMockVehicleState(overrides?: Partial<VehicleState>): VehicleState {
  return {
    speed: 0,
    direction: 'straight',
    angle: 0,
    lightsOn: false,
    highBeamOn: false,
    hazardsOn: false,
    turnSignal: null,
    wiperStatus: 'off',
    gear: 'P',
    odometer: 0,
    tripMeter: 0,
    batteryLevel: 100,
    isMoving: false,
    lastCommandTime: Date.now(),
    emergencyMode: false,
    ...overrides,
  };
}

/**
 * Create a mock parsed intent for testing
 */
export function createMockParsedIntent(overrides?: Partial<ParsedIntent>): ParsedIntent {
  return {
    success: true,
    intent: 'steer',
    action: 'turn left',
    parameters: { direction: 'left', angle: 30 },
    confidence: 0.95,
    originalTranscript: 'turn left',
    timestamp: Date.now(),
    ...overrides,
  };
}

/**
 * Wait for async operations to complete
 */
export function waitFor(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Mock fetch responses
 */
export function createMockFetchResponse(data: any, ok: boolean = true): Response {
  return {
    ok,
    status: ok ? 200 : 400,
    statusText: ok ? 'OK' : 'Bad Request',
    json: async () => data,
    text: async () => JSON.stringify(data),
    headers: new Headers(),
    body: null,
    bodyUsed: false,
    redirected: false,
    type: 'default',
    url: '',
    clone: function() { return this; },
    arrayBuffer: async () => new ArrayBuffer(0),
    blob: async () => new Blob(),
    formData: async () => new FormData(),
  } as Response;
}

/**
 * Create mock command log
 */
export function createMockCommandLog(overrides?: any) {
  return {
    id: crypto.randomUUID(),
    timestamp: Date.now(),
    transcript: 'test command',
    intent: 'steer',
    parameters: {},
    confidence: 0.95,
    success: true,
    latencyMs: 100,
    ...overrides,
  };
}




