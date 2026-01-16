/**
 * Tests for state-aware validator
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { checkRedundantCommand, getContextAwareFeedback } from '../stateAwareValidator';
import { createMockVehicleState, createMockParsedIntent } from '../../test/utils/testHelpers';

describe('State-Aware Validator', () => {
  let mockVehicleState: ReturnType<typeof createMockVehicleState>;

  beforeEach(() => {
    mockVehicleState = createMockVehicleState();
  });

  describe('checkRedundantCommand', () => {
    it('should detect redundant lights on command', () => {
      const lightsOnState = createMockVehicleState({ lightsOn: true });
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      
      const result = checkRedundantCommand(intent, lightsOnState);
      
      expect(result).not.toBeNull();
      expect(result?.valid).toBe(false);
      expect(result?.reason).toContain('already');
    });

    it('should detect redundant lights off command', () => {
      const lightsOffState = createMockVehicleState({ lightsOn: false });
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'off' },
      });
      
      const result = checkRedundantCommand(intent, lightsOffState);
      
      expect(result).not.toBeNull();
      expect(result?.valid).toBe(false);
    });

    it('should detect redundant high beam command', () => {
      const highBeamState = createMockVehicleState({ highBeamOn: true });
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'high_beam' },
      });
      
      const result = checkRedundantCommand(intent, highBeamState);
      
      expect(result).not.toBeNull();
      expect(result?.valid).toBe(false);
    });

    it('should detect redundant wiper command', () => {
      const wiperState = createMockVehicleState({ wiperStatus: 'high' });
      const intent = createMockParsedIntent({
        intent: 'wipers',
        parameters: { status: 'high' },
      });
      
      const result = checkRedundantCommand(intent, wiperState);
      
      expect(result).not.toBeNull();
      expect(result?.valid).toBe(false);
    });

    it('should detect redundant turn signal command', () => {
      const signalState = createMockVehicleState({ turnSignal: 'left' });
      const intent = createMockParsedIntent({
        intent: 'indicators',
        parameters: { direction: 'left' },
      });
      
      const result = checkRedundantCommand(intent, signalState);
      
      expect(result).not.toBeNull();
      expect(result?.valid).toBe(false);
    });

    it('should return null for non-redundant commands', () => {
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      
      const result = checkRedundantCommand(intent, mockVehicleState);
      
      expect(result).toBeNull();
    });
  });

  describe('getContextAwareFeedback', () => {
    it('should provide context-aware feedback for lights', () => {
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      
      const feedback = getContextAwareFeedback(intent, mockVehicleState, false);
      
      expect(feedback).toContain('lights');
    });

    it('should provide context-aware feedback for wipers', () => {
      const intent = createMockParsedIntent({
        intent: 'wipers',
        parameters: { status: 'high' },
      });
      
      const feedback = getContextAwareFeedback(intent, mockVehicleState, false);
      
      expect(feedback).toContain('wipers');
    });

    it('should provide context-aware feedback for indicators', () => {
      const intent = createMockParsedIntent({
        intent: 'indicators',
        parameters: { direction: 'left' },
      });
      
      const feedback = getContextAwareFeedback(intent, mockVehicleState, false);
      
      expect(feedback).toContain('signal');
    });

    it('should use redundant result if provided', () => {
      const intent = createMockParsedIntent({
        intent: 'lights',
        parameters: { state: 'on' },
      });
      const lightsOnState = createMockVehicleState({ lightsOn: true });
      const redundantResult = checkRedundantCommand(intent, lightsOnState);
      
      const feedback = getContextAwareFeedback(intent, lightsOnState, true, redundantResult);
      
      expect(feedback).toContain('already');
    });
  });
});




