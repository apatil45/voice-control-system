/**
 * Tests for command templates and pattern matching
 */

import { describe, it, expect } from 'vitest';
import { matchCommandPattern } from '../commandTemplates';

describe('Command Templates', () => {
  describe('matchCommandPattern - Steering', () => {
    it('should match "turn left" pattern', () => {
      const result = matchCommandPattern('turn left');
      
      expect(result.intent).toBe('steer');
      expect(result.parameters.direction).toBe('left');
      expect(result.confidence).toBeGreaterThan(0.6);
    });

    it('should match "turn right" pattern', () => {
      const result = matchCommandPattern('turn right');
      
      expect(result.intent).toBe('steer');
      expect(result.parameters.direction).toBe('right');
    });

    it('should match "go straight" pattern', () => {
      const result = matchCommandPattern('go straight');
      
      expect(result.intent).toBe('steer');
      expect(result.parameters.direction).toBe('straight');
    });

    it('should match "sharp left" pattern', () => {
      const result = matchCommandPattern('sharp left');
      
      expect(result.intent).toBe('steer');
      expect(result.parameters.direction).toBe('left');
      expect(result.parameters.angle).toBe(45);
    });
  });

  describe('matchCommandPattern - Speed', () => {
    it('should match "speed up" pattern', () => {
      const result = matchCommandPattern('speed up');
      
      expect(result.intent).toBe('throttle');
      expect(result.parameters.action).toBe('increase');
    });

    it('should match "slow down" pattern', () => {
      const result = matchCommandPattern('slow down');
      
      expect(result.intent).toBe('brake');
      expect(result.parameters.action).toBe('decrease');
    });

    it('should match "stop" pattern', () => {
      const result = matchCommandPattern('stop');
      
      expect(result.intent).toBe('brake');
      expect(result.parameters.action).toBe('full_stop');
    });

    it('should match speed target pattern', () => {
      const result = matchCommandPattern('go 60 km/h');
      
      expect(result.intent).toBe('throttle');
      expect(result.parameters.action).toBe('set_speed');
      expect(result.parameters.targetSpeed).toBe(60);
    });
  });

  describe('matchCommandPattern - Lights', () => {
    it('should match "turn on lights" pattern', () => {
      const result = matchCommandPattern('turn on lights');
      
      expect(result.intent).toBe('lights');
      expect(result.parameters.state).toBe('on');
    });

    it('should match "lights turned on" pattern', () => {
      const result = matchCommandPattern('lights turned on');
      
      expect(result.intent).toBe('lights');
      expect(result.parameters.state).toBe('on');
    });

    it('should match "high beam" pattern', () => {
      const result = matchCommandPattern('high beam');
      
      expect(result.intent).toBe('lights');
      expect(result.parameters.state).toBe('high_beam');
    });

    it('should match "hazards on" pattern', () => {
      const result = matchCommandPattern('hazards on');
      
      expect(result.intent).toBe('lights');
      expect(result.parameters.state).toBe('hazards');
    });
  });

  describe('matchCommandPattern - Wipers', () => {
    it('should match "wipers on" pattern', () => {
      const result = matchCommandPattern('wipers on');
      
      expect(result.intent).toBe('wipers');
      expect(result.parameters.status).toBe('low');
    });

    it('should match "wipers high" pattern', () => {
      const result = matchCommandPattern('wipers high');
      
      expect(result.intent).toBe('wipers');
      expect(result.parameters.status).toBe('high');
    });

    it('should match "increase wipers" pattern', () => {
      const result = matchCommandPattern('increase wipers');
      
      expect(result.intent).toBe('wipers');
      expect(result.parameters.status).toBe('increase');
    });
  });

  describe('matchCommandPattern - Indicators', () => {
    it('should match "indicator left" pattern', () => {
      const result = matchCommandPattern('indicator left');
      
      expect(result.intent).toBe('indicators');
      expect(result.parameters.direction).toBe('left');
    });

    it('should match "turn signal right" pattern', () => {
      const result = matchCommandPattern('turn signal right');
      
      expect(result.intent).toBe('indicators');
      expect(result.parameters.direction).toBe('right');
    });
  });

  describe('matchCommandPattern - Horn', () => {
    it('should match "horn" pattern', () => {
      const result = matchCommandPattern('horn');
      
      expect(result.intent).toBe('horn');
      expect(result.parameters.action).toBe('activate');
    });

    it('should match "beep" pattern', () => {
      const result = matchCommandPattern('beep');
      
      expect(result.intent).toBe('horn');
    });
  });

  describe('matchCommandPattern - No Match', () => {
    it('should return null intent for unmatched patterns', () => {
      const result = matchCommandPattern('random gibberish');
      
      expect(result.intent).toBeNull();
      expect(result.confidence).toBe(0);
    });
  });
});




