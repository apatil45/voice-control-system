/**
 * Tests for safety validator service
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { validateCommand, checkRateLimit, validateSteeringCommand, validateSpeedCommand } from '../safetyValidator';
import { createMockVehicleState, createMockParsedIntent } from '../../test/utils/testHelpers';

describe('Safety Validator', () => {
  let mockVehicleState: ReturnType<typeof createMockVehicleState>;

  beforeEach(() => {
    mockVehicleState = createMockVehicleState();
  });

  describe('checkRateLimit', () => {
    it('should allow commands after minimum interval', () => {
      const lastCommandTime = Date.now() - 3000; // 3 seconds ago
      const result = checkRateLimit(lastCommandTime, false);
      
      expect(result.allowed).toBe(true);
    });

    it('should block commands within minimum interval', () => {
      const lastCommandTime = Date.now() - 500; // 0.5 seconds ago
      const result = checkRateLimit(lastCommandTime, false);
      
      expect(result.allowed).toBe(false);
      expect(result.waitTimeMs).toBeGreaterThan(0);
    });

    it('should allow emergency commands to bypass rate limit', () => {
      const lastCommandTime = Date.now() - 100; // 0.1 seconds ago
      const result = checkRateLimit(lastCommandTime, true);
      
      expect(result.allowed).toBe(true);
    });
  });

  describe('validateSteeringCommand', () => {
    it('should allow normal steering commands', () => {
      const result = validateSteeringCommand(
        { direction: 'left', angle: 30 },
        mockVehicleState
      );
      
      expect(result.valid).toBe(true);
    });

    it('should reject sharp turns at high speed', () => {
      const highSpeedState = createMockVehicleState({ speed: 50 });
      const result = validateSteeringCommand(
        { direction: 'left', angle: 45, sharpTurn: true },
        highSpeedState
      );
      
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('too_fast');
    });

    it('should allow sharp turns at low speed', () => {
      const lowSpeedState = createMockVehicleState({ speed: 20 });
      const result = validateSteeringCommand(
        { direction: 'left', angle: 45, sharpTurn: true },
        lowSpeedState
      );
      
      expect(result.valid).toBe(true);
    });
  });

  describe('validateSpeedCommand', () => {
    it('should allow normal speed increases', () => {
      const result = validateSpeedCommand(
        { action: 'increase', delta: 10 },
        mockVehicleState
      );
      
      expect(result.valid).toBe(true);
    });

    it('should reject excessive speed increases', () => {
      const highSpeedState = createMockVehicleState({ speed: 100 });
      const result = validateSpeedCommand(
        { action: 'increase', delta: 30 }, // 30% increase
        highSpeedState
      );
      
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('increment_too_large');
    });

    it('should allow speed increase from stop', () => {
      const stoppedState = createMockVehicleState({ speed: 0 });
      const result = validateSpeedCommand(
        { action: 'increase', delta: 20 },
        stoppedState
      );
      
      expect(result.valid).toBe(true);
    });

    it('should allow full stop commands', () => {
      const result = validateSpeedCommand(
        { action: 'full_stop' },
        mockVehicleState
      );
      
      expect(result.valid).toBe(true);
    });
  });

  describe('validateCommand - Lights', () => {
    it('should validate lights on command', () => {
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      
      const result = validateCommand(intent, mockVehicleState);
      
      expect(result.valid).toBe(true);
    });

    it('should warn when turning off lights at high speed', () => {
      const highSpeedState = createMockVehicleState({ speed: 70, lightsOn: true });
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'off' },
      });
      
      const result = validateCommand(intent, highSpeedState);
      
      expect(result.valid).toBe(true);
      expect(result.warningMessage).toContain('high speed');
    });
  });

  describe('validateCommand - Wipers', () => {
    it('should validate wiper commands', () => {
      const intent = createMockParsedIntent({
        intent: 'wipers',
        parameters: { status: 'high' },
      });
      
      const result = validateCommand(intent, mockVehicleState);
      
      expect(result.valid).toBe(true);
    });
  });

  describe('validateCommand - Horn', () => {
    it('should always allow horn commands', () => {
      const intent = createMockParsedIntent({
        intent: 'horn',
        parameters: { action: 'activate' },
      });
      
      const result = validateCommand(intent, mockVehicleState);
      
      expect(result.valid).toBe(true);
    });
  });

  describe('validateCommand - Emergency', () => {
    it('should bypass all checks for emergency commands', () => {
      const intent = createMockParsedIntent({
        intent: 'emergency',
        parameters: { action: 'emergency_stop' },
      });
      
      const result = validateCommand(intent, mockVehicleState);
      
      expect(result.valid).toBe(true);
    });
  });

  describe('validateCommand - Redundant Commands', () => {
    it('should detect redundant lights on command', () => {
      const lightsOnState = createMockVehicleState({ lightsOn: true });
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      
      const result = validateCommand(intent, lightsOnState);
      
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('already');
    });
  });
});




