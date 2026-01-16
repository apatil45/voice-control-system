/**
 * Command templates and pattern-based matching for natural language commands.
 * Handles complex multi-word commands and extracts parameters from patterns.
 */

import type { ParsedIntent } from '../types';

/**
 * Command pattern template with regex and parameter extraction
 */
interface CommandPattern {
  pattern: RegExp;
  intent: ParsedIntent['intent'];
  extractParams: (match: RegExpMatchArray) => Record<string, any>;
  priority: number; // Higher priority patterns are checked first
}

/**
 * Command patterns for natural language understanding.
 * These patterns can handle variations in phrasing and extract structured parameters.
 */
export const COMMAND_PATTERNS: CommandPattern[] = [
  // Steering patterns
  {
    pattern: /(?:turn|go|veer|head|take|bear|steer|move)\s+(?:to\s+)?(left|right|straight|ahead|forward)/i,
    intent: 'steer',
    extractParams: (match) => {
      const direction = match[1].toLowerCase();
      let mappedDirection: 'left' | 'right' | 'straight' = 'straight';
      
      if (direction === 'left') mappedDirection = 'left';
      else if (direction === 'right') mappedDirection = 'right';
      else if (direction === 'straight' || direction === 'ahead' || direction === 'forward') {
        mappedDirection = 'straight';
      }
      
      return {
        direction: mappedDirection,
        angle: direction.includes('sharp') ? 45 : 30,
      };
    },
    priority: 10,
  },
  {
    pattern: /(sharp|gentle|slight)\s+(?:turn\s+)?(left|right)/i,
    intent: 'steer',
    extractParams: (match) => {
      const sharpness = match[1].toLowerCase();
      const direction = match[2].toLowerCase() as 'left' | 'right';
      const angle = sharpness === 'sharp' ? 45 : sharpness === 'gentle' ? 20 : 15;
      
      return {
        direction,
        angle,
        sharpTurn: sharpness === 'sharp',
      };
    },
    priority: 9,
  },
  
  // Speed patterns
  {
    pattern: /(?:speed\s+up|go\s+faster|accelerate|pick\s+up\s+speed|increase\s+speed|add\s+speed|hurry\s+up|step\s+on\s+it)/i,
    intent: 'throttle',
    extractParams: () => ({
      action: 'increase',
      delta: 10,
    }),
    priority: 10,
  },
  {
    pattern: /(?:slow\s+down|go\s+slower|decelerate|reduce\s+speed|decrease\s+speed|ease\s+up|less\s+speed)/i,
    intent: 'brake',
    extractParams: () => ({
      action: 'decrease',
      delta: -10,
    }),
    priority: 10,
  },
  {
    pattern: /(?:stop|halt|come\s+to\s+stop|stop\s+now|stop\s+vehicle|full\s+stop|immediate\s+stop)/i,
    intent: 'brake',
    extractParams: () => ({
      action: 'full_stop',
      delta: -100,
    }),
    priority: 10,
  },
  {
    pattern: /(?:brake|apply\s+brake|hit\s+brake)/i,
    intent: 'brake',
    extractParams: () => ({
      action: 'brake',
      delta: -20,
    }),
    priority: 9,
  },
  {
    pattern: /(?:speed|go)\s+(?:to\s+)?(\d+)\s*(?:km\/h|kmh|kilometers?\s+per\s+hour|kph)?/i,
    intent: 'throttle',
    extractParams: (match) => {
      const targetSpeed = parseInt(match[1], 10);
      return {
        action: 'set_speed',
        targetSpeed: Math.min(120, Math.max(0, targetSpeed)),
      };
    },
    priority: 8,
  },
  
  // Lights patterns - handle both "turn on lights" and "lights turned on"
  {
    pattern: /(?:turn\s+on|switch\s+on|enable|activate|turned\s+on)\s+(?:the\s+)?(?:head)?lights?|lights?\s+(?:turned\s+on|are\s+on|on)/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'on',
    }),
    priority: 10,
  },
  {
    pattern: /(?:turn\s+off|switch\s+off|disable|deactivate|turned\s+off)\s+(?:the\s+)?(?:head)?lights?|lights?\s+(?:turned\s+off|are\s+off|off)/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'off',
    }),
    priority: 10,
  },
  {
    pattern: /(?:high\s+beam|high\s+beams?)(?:\s+on)?/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'high_beam',
    }),
    priority: 9,
  },
  {
    pattern: /(?:low\s+beam|low\s+beams?)(?:\s+on)?/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'low_beam',
    }),
    priority: 9,
  },
  {
    pattern: /(?:turn\s+on|enable|activate)\s+(?:the\s+)?(?:hazard\s+lights?|hazards?|flashers?|emergency\s+lights?)/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'hazards',
    }),
    priority: 9,
  },
  {
    pattern: /(?:turn\s+off|disable|deactivate)\s+(?:the\s+)?(?:hazard\s+lights?|hazards?|flashers?|emergency\s+lights?)/i,
    intent: 'lights',
    extractParams: () => ({
      state: 'hazards_off',
    }),
    priority: 9,
  },
  
  // Horn patterns
  {
    pattern: /(?:horn|beep|honk|sound\s+horn|press\s+horn|use\s+horn)/i,
    intent: 'horn',
    extractParams: () => ({
      action: 'activate',
    }),
    priority: 10,
  },
  
  // Wiper patterns
  {
    pattern: /(?:turn\s+on|enable|activate)\s+(?:the\s+)?wipers?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'low', // Default to low when just "turn on wipers"
    }),
    priority: 10,
  },
  {
    pattern: /(?:turn\s+off|disable|deactivate)\s+(?:the\s+)?wipers?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'off',
    }),
    priority: 10,
  },
  {
    pattern: /(?:wipers?\s+)?(low|slow)(?:\s+speed)?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'low',
    }),
    priority: 9,
  },
  {
    pattern: /(?:wipers?\s+)?(medium|moderate)(?:\s+speed)?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'medium',
    }),
    priority: 9,
  },
  {
    pattern: /(?:wipers?\s+)?(high|fast|maximum|max)(?:\s+speed)?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'high',
    }),
    priority: 9,
  },
  {
    pattern: /(?:increase|faster|speed\s+up)\s+wipers?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'increase', // Will be resolved to next level
    }),
    priority: 8,
  },
  {
    pattern: /(?:decrease|slower|slow\s+down)\s+wipers?/i,
    intent: 'wipers',
    extractParams: () => ({
      status: 'decrease', // Will be resolved to previous level
    }),
    priority: 8,
  },
  
  // Turn signal/indicator patterns
  {
    pattern: /(?:turn\s+signal|indicator|signal)\s+(left|right)/i,
    intent: 'indicators',
    extractParams: (match) => ({
      direction: match[1].toLowerCase(),
    }),
    priority: 10,
  },
  {
    pattern: /(left|right)\s+(?:turn\s+signal|indicator|signal)/i,
    intent: 'indicators',
    extractParams: (match) => ({
      direction: match[1].toLowerCase(),
    }),
    priority: 10,
  },
  {
    pattern: /(?:turn\s+off|cancel)\s+(?:the\s+)?(?:turn\s+signal|indicator|signal)/i,
    intent: 'indicators',
    extractParams: () => ({
      direction: null, // Turn off
    }),
    priority: 9,
  },
  
  // Emergency patterns
  {
    pattern: /(?:emergency\s+stop|emergency\s+brake|emergency|panic\s+stop)/i,
    intent: 'emergency',
    extractParams: () => ({
      action: 'emergency_stop',
      priority: 'critical',
    }),
    priority: 15, // Highest priority
  },
];

/**
 * Match a transcript against command patterns and extract intent.
 * Returns the best matching pattern with highest priority and confidence.
 */
export function matchCommandPattern(transcript: string): {
  intent: ParsedIntent['intent'] | null;
  parameters: Record<string, any>;
  confidence: number;
  matchedPattern: CommandPattern | null;
} {
  // Sort patterns by priority (highest first)
  const sortedPatterns = [...COMMAND_PATTERNS].sort((a, b) => b.priority - a.priority);
  
  for (const pattern of sortedPatterns) {
    const match = transcript.match(pattern.pattern);
    if (match) {
      try {
        const parameters = pattern.extractParams(match);
        
        // Validate parameters before returning
        if (!parameters || typeof parameters !== 'object') {
          console.warn('[CommandTemplates] Invalid parameters extracted:', parameters);
          continue;
        }
        
        // Validate intent is present
        if (!pattern.intent) {
          console.warn('[CommandTemplates] Pattern matched but intent is missing');
          continue;
        }
        
        return {
          intent: pattern.intent,
          parameters,
          confidence: 0.95, // High confidence for pattern matches
          matchedPattern: pattern,
        };
      } catch (error) {
        console.warn('[CommandTemplates] Error extracting parameters:', error);
        continue;
      }
    }
  }
  
  return {
    intent: null,
    parameters: {},
    confidence: 0,
    matchedPattern: null,
  };
}

/**
 * Extract numbers and units from transcript.
 * Useful for commands like "go 30 km/h" or "turn 45 degrees".
 */
export function extractNumbers(transcript: string): Array<{ value: number; unit?: string; context?: string }> {
  const numbers: Array<{ value: number; unit?: string; context?: string }> = [];
  
  // Match numbers with optional units
  const patterns = [
    /(\d+)\s*(?:km\/h|kmh|kilometers?\s+per\s+hour|kph)/gi, // Speed
    /(\d+)\s*(?:degrees?|deg|°)/gi, // Angle
    /(\d+)\s*(?:percent|%)/gi, // Percentage
    /(\d+)/g, // Plain numbers
  ];
  
  for (const pattern of patterns) {
    let match;
    while ((match = pattern.exec(transcript)) !== null) {
      const value = parseInt(match[1], 10);
      const unit = match[0].replace(match[1], '').trim();
      numbers.push({
        value,
        unit: unit || undefined,
        context: match[0],
      });
    }
  }
  
  return numbers;
}

