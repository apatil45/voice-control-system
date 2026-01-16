/**
 * Test setup file for Vitest
 * Configures global test environment and mocks
 */

import { expect, afterEach, vi } from 'vitest';
import { cleanup } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';

// Cleanup after each test
afterEach(() => {
  cleanup();
});

// Mock Web Speech APIs
global.SpeechRecognition = class MockSpeechRecognition {
  continuous = false;
  interimResults = false;
  lang = 'en-US';
  maxAlternatives = 1;
  serviceURI = '';
  grammars = null;
  onstart: ((event: Event) => void) | null = null;
  onend: ((event: Event) => void) | null = null;
  onerror: ((event: Event) => void) | null = null;
  onresult: ((event: SpeechRecognitionEvent) => void) | null = null;
  onaudiostart: ((event: Event) => void) | null = null;
  onaudioend: ((event: Event) => void) | null = null;
  onsoundstart: ((event: Event) => void) | null = null;
  onsoundend: ((event: Event) => void) | null = null;
  onspeechstart: ((event: Event) => void) | null = null;
  onspeechend: ((event: Event) => void) | null = null;
  onnomatch: ((event: SpeechRecognitionEvent) => void) | null = null;

  start() {
    // Mock implementation
  }
  stop() {
    // Mock implementation
  }
  abort() {
    // Mock implementation
  }
} as any;

global.SpeechRecognitionEvent = class MockSpeechRecognitionEvent {
  resultIndex = 0;
  results: SpeechRecognitionResultList;
  constructor(results: SpeechRecognitionResultList) {
    this.results = results;
  }
} as any;

global.SpeechRecognitionResultList = class MockSpeechRecognitionResultList {
  length = 0;
  item(index: number) {
    return null as any;
  }
  [index: number]: SpeechRecognitionResult;
} as any;

global.SpeechRecognitionResult = class MockSpeechRecognitionResult {
  length = 0;
  item(index: number) {
    return null as any;
  }
  isFinal = false;
  [index: number]: SpeechRecognitionAlternative;
} as any;

global.SpeechRecognitionAlternative = class MockSpeechRecognitionAlternative {
  transcript = '';
  confidence = 1.0;
} as any;

// Mock Speech Synthesis API
global.speechSynthesis = {
  speak: vi.fn(),
  cancel: vi.fn(),
  pause: vi.fn(),
  resume: vi.fn(),
  getVoices: vi.fn(() => []),
  onvoiceschanged: null,
} as any;

global.SpeechSynthesisUtterance = class MockSpeechSynthesisUtterance {
  text = '';
  lang = '';
  pitch = 1;
  rate = 1;
  volume = 1;
  voice: SpeechSynthesisVoice | null = null;
  onstart: ((event: SpeechSynthesisEvent) => void) | null = null;
  onend: ((event: SpeechSynthesisEvent) => void) | null = null;
  onerror: ((event: SpeechSynthesisErrorEvent) => void) | null = null;
  onpause: ((event: SpeechSynthesisEvent) => void) | null = null;
  onresume: ((event: SpeechSynthesisEvent) => void) | null = null;
  onmark: ((event: SpeechSynthesisEvent) => void) | null = null;
  onboundary: ((event: SpeechSynthesisEvent) => void) | null = null;
  constructor(text?: string) {
    if (text) this.text = text;
  }
} as any;

// Mock window.matchMedia
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: vi.fn().mockImplementation((query) => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: vi.fn(),
    removeListener: vi.fn(),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
    dispatchEvent: vi.fn(),
  })),
});

// Mock localStorage
const localStorageMock = {
  getItem: vi.fn(),
  setItem: vi.fn(),
  removeItem: vi.fn(),
  clear: vi.fn(),
};
global.localStorage = localStorageMock as any;

// Export test utilities
export { expect, vi };




