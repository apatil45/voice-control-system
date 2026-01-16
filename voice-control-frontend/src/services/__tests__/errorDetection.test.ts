/**
 * Tests for error detection service
 */

import { describe, it, expect } from 'vitest';
import {
  detectError,
  formatErrorMessage,
  shouldInterruptSpeech,
} from '../errorDetection';
import type { ErrorContext } from '../errorDetection';
import { createMockVehicleState } from '../../test/utils/testHelpers';

describe('Error Detection', () => {
  describe('detectError', () => {
    it('should detect critical emergency stop failure', () => {
      const context: ErrorContext = {
        errorReason: 'emergency_stop_failed',
        vehicleState: createMockVehicleState({ emergencyMode: false }),
        timestamp: Date.now(),
      };

      const result = detectError('emergency_stop_failed', context);

      expect(result.severity).toBe('critical');
      expect(result.priority).toBe('high');
      expect(result.requiresAction).toBe(true);
    });

    it('should detect connection errors', () => {
      const context: ErrorContext = {
        errorReason: 'connection_error',
        timestamp: Date.now(),
      };

      const result = detectError('connection_error', context);

      expect(result.category).toBe('api');
      expect(result.severity).toBe('high');
      expect(result.priority).toBe('high');
    });

    it('should detect low battery errors', () => {
      const context: ErrorContext = {
        errorReason: 'battery_too_low',
        vehicleState: createMockVehicleState({ batteryLevel: 5 }),
        timestamp: Date.now(),
      };

      const result = detectError('battery_too_low', context);

      expect(result.category).toBe('safety');
      expect(result.severity).toBe('high');
      expect(result.priority).toBe('high');
    });

    it('should detect unsafe command errors', () => {
      const result = detectError('unsafe', {
        errorReason: 'unsafe',
        timestamp: Date.now(),
      });

      expect(result.category).toBe('safety');
      expect(result.severity).toBe('medium');
    });

    it('should detect rate limiting', () => {
      const result = detectError('rate_limited', {
        errorReason: 'rate_limited',
        timestamp: Date.now(),
      });

      expect(result.category).toBe('validation');
      expect(result.severity).toBe('low');
      expect(result.priority).toBe('medium');
    });

    it('should detect not recognized errors', () => {
      const result = detectError('not_recognized', {
        errorReason: 'not_recognized',
        timestamp: Date.now(),
      });

      expect(result.category).toBe('user_input');
      expect(result.severity).toBe('medium');
    });
  });

  describe('formatErrorMessage', () => {
    it('should add severity prefix for critical errors', () => {
      const result = detectError('emergency_stop_failed', {
        errorReason: 'emergency_stop_failed',
        timestamp: Date.now(),
      });
      const message = formatErrorMessage('Emergency stop failed', result);

      expect(message).toContain('Critical:');
    });

    it('should add severity prefix for urgent errors', () => {
      const result = detectError('connection_error', {
        errorReason: 'connection_error',
        timestamp: Date.now(),
      });
      const message = formatErrorMessage('Connection failed', result);

      expect(message).toContain('Urgent:');
    });

    it('should not modify message for low severity', () => {
      const result = detectError('rate_limited', {
        errorReason: 'rate_limited',
        timestamp: Date.now(),
      });
      const message = formatErrorMessage('Rate limited', result);

      expect(message).toBe('Rate limited');
    });
  });

  describe('shouldInterruptSpeech', () => {
    it('should interrupt for critical errors', () => {
      const result = detectError('emergency_stop_failed', {
        errorReason: 'emergency_stop_failed',
        timestamp: Date.now(),
      });

      expect(shouldInterruptSpeech(result)).toBe(true);
    });

    it('should interrupt for high severity errors', () => {
      const result = detectError('connection_error', {
        errorReason: 'connection_error',
        timestamp: Date.now(),
      });

      expect(shouldInterruptSpeech(result)).toBe(true);
    });

    it('should not interrupt for low severity errors', () => {
      const result = detectError('rate_limited', {
        errorReason: 'rate_limited',
        timestamp: Date.now(),
      });

      expect(shouldInterruptSpeech(result)).toBe(false);
    });
  });
});




