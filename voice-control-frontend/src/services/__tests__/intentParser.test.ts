/**
 * Tests for intent parser service
 */

import { describe, it, expect, beforeEach } from 'vitest';
import { parseCommand, normalizeTranscript, findBestMatch, levenshteinDistance } from '../intentParser';
import { COMMAND_GRAMMAR } from '../../utils/constants';
import { createMockVehicleState } from '../../test/utils/testHelpers';

describe('Intent Parser', () => {
  let mockVehicleState: ReturnType<typeof createMockVehicleState>;

  beforeEach(() => {
    mockVehicleState = createMockVehicleState();
  });

  describe('normalizeTranscript', () => {
    it('should convert to lowercase', () => {
      expect(normalizeTranscript('TURN LEFT')).toBe('turn left');
    });

    it('should trim whitespace', () => {
      expect(normalizeTranscript('  turn left  ')).toBe('turn left');
    });

    it('should remove special characters', () => {
      expect(normalizeTranscript('turn left!')).toBe('turn left');
    });

    it('should handle multiple spaces', () => {
      expect(normalizeTranscript('turn    left')).toBe('turn left');
    });
  });

  describe('parseCommand - Steering', () => {
    it('should parse "turn left" command', () => {
      const result = parseCommand('turn left', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('steer');
      expect(result.parameters?.direction).toBe('left');
      expect(result.confidence).toBeGreaterThan(0.8);
    });

    it('should parse "turn right" command', () => {
      const result = parseCommand('turn right', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('steer');
      expect(result.parameters?.direction).toBe('right');
    });

    it('should parse "go straight" command', () => {
      const result = parseCommand('go straight', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('steer');
      expect(result.parameters?.direction).toBe('straight');
    });

    it('should parse Hindi steering commands', () => {
      const result = parseCommand('बाएं मुड़ो', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('steer');
    });
  });

  describe('parseCommand - Speed', () => {
    it('should parse "speed up" command', () => {
      const result = parseCommand('speed up', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('throttle');
      expect(result.parameters?.action).toBe('increase');
    });

    it('should parse "slow down" command', () => {
      const result = parseCommand('slow down', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('brake');
      expect(result.parameters?.action).toBe('decrease');
    });

    it('should parse "stop" command', () => {
      const result = parseCommand('stop', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('brake');
    });
  });

  describe('parseCommand - Lights', () => {
    it('should parse "lights on" command', () => {
      const result = parseCommand('lights on', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('lights');
      expect(result.parameters?.state).toBe('on');
    });

    it('should parse "high beam" command', () => {
      const result = parseCommand('high beam', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('lights');
      expect(result.parameters?.state).toBe('high_beam');
    });

    it('should parse "hazards on" command', () => {
      const result = parseCommand('hazards on', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('lights');
      expect(result.parameters?.state).toBe('hazards');
    });
  });

  describe('parseCommand - Wipers', () => {
    it('should parse "wipers on" command', () => {
      const result = parseCommand('wipers on', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('wipers');
      expect(result.parameters?.status).toBe('low');
    });

    it('should parse "wipers high" command', () => {
      const result = parseCommand('wipers high', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('wipers');
      expect(result.parameters?.status).toBe('high');
    });

    it('should parse "increase wipers" command', () => {
      const result = parseCommand('increase wipers', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('wipers');
      expect(result.parameters?.status).toBe('increase');
    });
  });

  describe('parseCommand - Indicators', () => {
    it('should parse "indicator left" command', () => {
      const result = parseCommand('indicator left', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('indicators');
      expect(result.parameters?.direction).toBe('left');
    });

    it('should parse "turn signal right" command', () => {
      const result = parseCommand('turn signal right', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('indicators');
      expect(result.parameters?.direction).toBe('right');
    });
  });

  describe('parseCommand - Horn', () => {
    it('should parse "horn" command', () => {
      const result = parseCommand('horn', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('horn');
      expect(result.parameters?.action).toBe('activate');
    });

    it('should parse "beep" command', () => {
      const result = parseCommand('beep', 0.95, mockVehicleState);
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('horn');
    });
  });

  describe('parseCommand - Context-Aware', () => {
    it('should interpret "go" as start when speed is 0', () => {
      const result = parseCommand('go', 0.95, createMockVehicleState({ speed: 0 }));
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('start');
    });

    it('should interpret "go" as throttle when speed is low', () => {
      const result = parseCommand('go', 0.95, createMockVehicleState({ speed: 10 }));
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('throttle');
    });

    it('should interpret "go" as maintain when speed is high', () => {
      const result = parseCommand('go', 0.95, createMockVehicleState({ speed: 50 }));
      
      expect(result.success).toBe(true);
      expect(result.intent).toBe('maintain');
    });
  });

  describe('parseCommand - Error Cases', () => {
    it('should reject low confidence commands', () => {
      const result = parseCommand('turn left', 0.3, mockVehicleState);
      
      expect(result.success).toBe(false);
      expect(result.reason).toBe('low_confidence');
    });

    it('should reject empty transcript', () => {
      const result = parseCommand('', 0.95, mockVehicleState);
      
      expect(result.success).toBe(false);
      expect(result.reason).toBe('empty_transcript');
    });

    it('should reject unrecognized commands', () => {
      const result = parseCommand('random gibberish', 0.95, mockVehicleState);
      
      expect(result.success).toBe(false);
      expect(result.reason).toBe('not_recognized');
    });
  });

  describe('findBestMatch', () => {
    it('should find exact match', () => {
      const result = findBestMatch('turn left', COMMAND_GRAMMAR.steering);
      
      expect(result.match).toBe('turn left');
      expect(result.confidence).toBeGreaterThanOrEqual(0.8);
    });

    it('should find fuzzy match for typos', () => {
      const result = findBestMatch('turn lefft', COMMAND_GRAMMAR.steering);
      
      expect(result.match).toBeTruthy();
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should return null for no match', () => {
      const result = findBestMatch('completely unrelated', COMMAND_GRAMMAR.steering);
      
      expect(result.match).toBeNull();
    });
  });
});

