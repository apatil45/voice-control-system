/**
 * Tests for context-aware semi-essential services
 */

import { describe, it, expect, beforeEach } from 'vitest';
import {
  validateLightsContext,
  validateWipersContext,
  validateHornContext,
  validateTurnSignalContext,
  getContextualSuggestions,
} from '../contextAwareSemiEssential';
import type { SemiEssentialContext } from '../contextAwareSemiEssential';
import { createMockVehicleState, createMockParsedIntent } from '../../test/utils/testHelpers';

describe('Context-Aware Semi-Essential Services', () => {
  let mockContext: SemiEssentialContext;

  beforeEach(() => {
    mockContext = {
      vehicleState: createMockVehicleState(),
      currentHour: 12, // Noon
      isDark: false,
    };
  });

  describe('validateLightsContext', () => {
    it('should warn when turning off lights at high speed', () => {
      const highSpeedState = createMockVehicleState({ speed: 70, lightsOn: true });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: highSpeedState,
      };
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'off' },
      });

      const result = validateLightsContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.warning).toContain('high speed');
    });

    it('should warn when turning off lights in dark conditions', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        isDark: true,
        currentHour: 20, // 8 PM
      };
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'off' },
      });

      const result = validateLightsContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.warning).toContain('dark');
    });

    it('should suggest high beam in dark conditions at high speed', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: createMockVehicleState({ speed: 60, lightsOn: true, highBeamOn: false }),
        isDark: true,
        currentHour: 20,
      };
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });

      const result = validateLightsContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.suggestion?.intent).toBe('lights');
      expect(result.suggestion?.parameters.state).toBe('high_beam');
    });

    it('should warn about battery usage for high beam', () => {
      const lowBatteryState = createMockVehicleState({ batteryLevel: 25 });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: lowBatteryState,
      };
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'high_beam' },
      });

      const result = validateLightsContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.warning).toContain('battery');
    });

    it('should warn about high beam in traffic', () => {
      const trafficState = createMockVehicleState({ speed: 30 });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: trafficState,
      };
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'high_beam' },
      });

      const result = validateLightsContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.warning).toContain('traffic');
    });
  });

  describe('validateWipersContext', () => {
    it('should suggest higher wiper speed at high vehicle speed', () => {
      const highSpeedState = createMockVehicleState({ speed: 70, wiperStatus: 'low' });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: highSpeedState,
      };
      const intent = createMockParsedIntent({
        intent: 'wipers',
        parameters: { status: 'low' },
      });

      const result = validateWipersContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.suggestion?.parameters.status).toBe('medium');
    });

    it('should warn about battery usage for high wiper speed', () => {
      const lowBatteryState = createMockVehicleState({ batteryLevel: 20 });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: lowBatteryState,
      };
      const intent = createMockParsedIntent({
        intent: 'wipers',
        parameters: { status: 'high' },
      });

      const result = validateWipersContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.warning).toContain('battery');
    });
  });

  describe('validateHornContext', () => {
    it('should allow horn commands', () => {
      const intent = createMockParsedIntent({
        intent: 'horn',
        parameters: { action: 'activate' },
      });

      const result = validateHornContext(intent, mockContext);

      expect(result.allowed).toBe(true);
    });

    it('should rate limit horn spam', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        recentCommands: [
          { intent: 'horn', timestamp: Date.now() - 1000 },
          { intent: 'horn', timestamp: Date.now() - 2000 },
          { intent: 'horn', timestamp: Date.now() - 3000 },
        ],
      };
      const intent = createMockParsedIntent({
        intent: 'horn',
        parameters: { action: 'activate' },
      });

      const result = validateHornContext(intent, context);

      expect(result.allowed).toBe(false);
      expect(result.warning).toContain('frequently');
    });

    it('should provide context-aware feedback for high speed', () => {
      const highSpeedState = createMockVehicleState({ speed: 90 });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: highSpeedState,
      };
      const intent = createMockParsedIntent({
        intent: 'horn',
        parameters: { action: 'activate' },
      });

      const result = validateHornContext(intent, context);

      expect(result.allowed).toBe(true);
      expect(result.feedbackMessage).toContain('High speed');
    });
  });

  describe('validateTurnSignalContext', () => {
    it('should detect redundant left signal', () => {
      const signalState = createMockVehicleState({ turnSignal: 'left' });
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: signalState,
      };
      const intent = createMockParsedIntent({
        intent: 'indicators',
        parameters: { direction: 'left' },
      });

      const result = validateTurnSignalContext(intent, context);

      expect(result.allowed).toBe(false);
      expect(result.warning).toContain('already');
    });

    it('should allow new turn signal', () => {
      const intent = createMockParsedIntent({
        intent: 'indicators',
        parameters: { direction: 'left' },
      });

      const result = validateTurnSignalContext(intent, mockContext);

      expect(result.allowed).toBe(true);
    });
  });

  describe('getContextualSuggestions', () => {
    it('should suggest lights in dark conditions', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: createMockVehicleState({ speed: 30, lightsOn: false }),
        isDark: true,
        currentHour: 20,
      };

      const suggestions = getContextualSuggestions(context);

      expect(suggestions.length).toBeGreaterThan(0);
      expect(suggestions.some(s => s.intent === 'lights')).toBe(true);
    });

    it('should suggest high beam in dark at high speed', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: createMockVehicleState({ speed: 60, lightsOn: true, highBeamOn: false }),
        isDark: true,
        currentHour: 20,
      };

      const suggestions = getContextualSuggestions(context);

      expect(suggestions.some(s => s.message.includes('high beam'))).toBe(true);
    });

    it('should suggest low beam in city driving', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: createMockVehicleState({ speed: 30, highBeamOn: true }),
      };

      const suggestions = getContextualSuggestions(context);

      expect(suggestions.some(s => s.message.includes('low beam'))).toBe(true);
    });

    it('should suggest battery conservation when low', () => {
      const context: SemiEssentialContext = {
        ...mockContext,
        vehicleState: createMockVehicleState({ batteryLevel: 15, highBeamOn: true }),
      };

      const suggestions = getContextualSuggestions(context);

      expect(suggestions.some(s => s.message.includes('battery'))).toBe(true);
    });
  });
});




