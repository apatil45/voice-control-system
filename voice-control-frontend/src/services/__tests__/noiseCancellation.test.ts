/**
 * Tests for noise cancellation service
 */

import { describe, it, expect } from 'vitest';
import {
  cleanTranscript,
  applyNoiseCancellation,
  filterNoiseFromAlternatives,
  DEFAULT_NOISE_CONFIG,
} from '../noiseCancellation';

describe('Noise Cancellation', () => {
  describe('cleanTranscript', () => {
    it('should remove filler words', () => {
      const result = cleanTranscript('uh turn left um');
      
      expect(result).toBe('turn left');
    });

    it('should normalize whitespace', () => {
      const result = cleanTranscript('turn    left');
      
      expect(result).toBe('turn left');
    });

    it('should handle empty strings', () => {
      const result = cleanTranscript('');
      
      expect(result).toBe('');
    });
  });

  describe('applyNoiseCancellation', () => {
    it('should pass valid commands', () => {
      const result = applyNoiseCancellation('turn left', 0.9);
      
      expect(result.passed).toBe(true);
      expect(result.cleanedTranscript).toBe('turn left');
    });

    it('should reject noise patterns', () => {
      const result = applyNoiseCancellation('uh um ah', 0.9);
      
      expect(result.passed).toBe(false);
      expect(result.reason).toBeTruthy();
    });

    it('should reject low confidence transcripts', () => {
      const result = applyNoiseCancellation('turn left', 0.3);
      
      expect(result.passed).toBe(false);
      expect(result.reason).toContain('confidence');
    });

    it('should reject very short transcripts', () => {
      const result = applyNoiseCancellation('a', 0.9);
      
      expect(result.passed).toBe(false);
    });

    it('should reject very long transcripts', () => {
      const longTranscript = 'a'.repeat(100);
      const result = applyNoiseCancellation(longTranscript, 0.9);
      
      expect(result.passed).toBe(false);
    });
  });

  describe('filterNoiseFromAlternatives', () => {
    it('should select best alternative', () => {
      const alternatives = [
        { transcript: 'turn left', confidence: 0.9 },
        { transcript: 'uh um', confidence: 0.8 },
        { transcript: 'turn lefft', confidence: 0.7 },
      ];

      const result = filterNoiseFromAlternatives(alternatives, DEFAULT_NOISE_CONFIG);

      expect(result).toBeTruthy();
      expect(result?.transcript).toBe('turn left');
    });

    it('should filter out noise alternatives', () => {
      const alternatives = [
        { transcript: 'uh um', confidence: 0.9 },
        { transcript: 'turn left', confidence: 0.8 },
      ];

      const result = filterNoiseFromAlternatives(alternatives, DEFAULT_NOISE_CONFIG);

      expect(result?.transcript).toBe('turn left');
    });
  });
});




