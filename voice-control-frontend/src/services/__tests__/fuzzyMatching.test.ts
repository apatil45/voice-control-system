/**
 * Tests for fuzzy matching algorithms
 */

import { describe, it, expect } from 'vitest';
import {
  jaroWinklerDistance,
  tokenSetRatio,
  nGramSimilarity,
  enhancedFuzzyMatch,
  findSimilarCommands,
} from '../fuzzyMatching';
import { levenshteinDistance } from '../intentParser';

describe('Fuzzy Matching', () => {
  describe('levenshteinDistance', () => {
    it('should return 0 for identical strings', () => {
      expect(levenshteinDistance('turn left', 'turn left')).toBe(0);
    });

    it('should calculate edit distance correctly', () => {
      expect(levenshteinDistance('turn left', 'turn lefft')).toBe(1);
      expect(levenshteinDistance('turn left', 'turn right')).toBe(5);
    });

    it('should handle empty strings', () => {
      expect(levenshteinDistance('', '')).toBe(0);
      expect(levenshteinDistance('test', '')).toBe(4);
    });
  });

  describe('jaroWinklerDistance', () => {
    it('should return 1.0 for identical strings', () => {
      expect(jaroWinklerDistance('turn left', 'turn left')).toBe(1.0);
    });

    it('should return high similarity for similar strings', () => {
      const similarity = jaroWinklerDistance('turn left', 'turn lefft');
      expect(similarity).toBeGreaterThan(0.8);
    });

    it('should return low similarity for different strings', () => {
      const similarity = jaroWinklerDistance('turn left', 'speed up');
      expect(similarity).toBeLessThan(0.5);
    });
  });

  describe('tokenSetRatio', () => {
    it('should return high ratio for similar token sets', () => {
      const ratio = tokenSetRatio('turn left', 'left turn');
      expect(ratio).toBeGreaterThan(0.8);
    });

    it('should handle word order differences', () => {
      const ratio = tokenSetRatio('speed up', 'up speed');
      expect(ratio).toBeGreaterThan(0.7);
    });
  });

  describe('nGramSimilarity', () => {
    it('should return high similarity for similar strings', () => {
      const similarity = nGramSimilarity('turn left', 'turn lefft', 2);
      expect(similarity).toBeGreaterThan(0.7);
    });

    it('should handle different n-gram sizes', () => {
      const similarity2 = nGramSimilarity('test', 'test', 2);
      const similarity3 = nGramSimilarity('test', 'test', 3);
      
      expect(similarity2).toBe(1.0);
      expect(similarity3).toBe(1.0);
    });
  });

  describe('enhancedFuzzyMatch', () => {
    it('should find exact match', () => {
      const commands = ['turn left', 'turn right', 'speed up'];
      const result = enhancedFuzzyMatch('turn left', commands, 0.5);
      
      expect(result.match).toBe('turn left');
      expect(result.confidence).toBeGreaterThan(0.9);
    });

    it('should find fuzzy match for typos', () => {
      const commands = ['turn left', 'turn right', 'speed up'];
      const result = enhancedFuzzyMatch('turn lefft', commands, 0.5);
      
      expect(result.match).toBe('turn left');
      expect(result.confidence).toBeGreaterThan(0.5);
    });

    it('should return null for no match', () => {
      const commands = ['turn left', 'turn right'];
      const result = enhancedFuzzyMatch('completely different', commands, 0.5);
      
      expect(result.match).toBeNull();
    });
  });

  describe('findSimilarCommands', () => {
    it('should find similar commands', () => {
      const commands = ['turn left', 'turn right', 'speed up', 'slow down'];
      const result = findSimilarCommands('turn lefft', commands, 0.5);
      
      expect(result.length).toBeGreaterThan(0);
      expect(result[0].command).toContain('turn');
    });

    it('should return empty array for no matches', () => {
      const commands = ['turn left', 'speed up'];
      const result = findSimilarCommands('xyz abc', commands, 0.5);
      
      expect(result.length).toBe(0);
    });
  });
});

