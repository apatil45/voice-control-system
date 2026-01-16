# Automated Testing Guide

## Overview

This project uses **Vitest** for unit and integration testing, with **React Testing Library** for component testing.

## Test Structure

```
voice-control-frontend/
├── src/
│   ├── services/
│   │   └── __tests__/
│   │       ├── intentParser.test.ts
│   │       ├── safetyValidator.test.ts
│   │       ├── fuzzyMatching.test.ts
│   │       ├── stateAwareValidator.test.ts
│   │       └── commandTemplates.test.ts
│   └── test/
│       ├── setup.ts          # Test configuration
│       └── utils/
│           └── testHelpers.ts # Test utilities
```

## Running Tests

### Run all tests
```bash
npm test
```

### Run tests in watch mode
```bash
npm run test:watch
```

### Run tests with UI
```bash
npm run test:ui
```

### Generate coverage report
```bash
npm run test:coverage
```

## Test Coverage

### Current Test Suites

1. **Intent Parser Tests** (`intentParser.test.ts`)
   - ✅ Transcript normalization
   - ✅ Command parsing (steering, speed, lights, wipers, indicators, horn)
   - ✅ Context-aware parsing ("go" command)
   - ✅ Error handling (low confidence, empty transcript, unrecognized)
   - ✅ Fuzzy matching

2. **Safety Validator Tests** (`safetyValidator.test.ts`)
   - ✅ Rate limiting
   - ✅ Steering validation (sharp turns at high speed)
   - ✅ Speed validation (increment limits, full stop)
   - ✅ Lights validation (context-aware warnings)
   - ✅ Wipers validation
   - ✅ Horn validation
   - ✅ Emergency command bypass
   - ✅ Redundant command detection

3. **Fuzzy Matching Tests** (`fuzzyMatching.test.ts`)
   - ✅ Levenshtein distance
   - ✅ Jaro-Winkler similarity
   - ✅ Token set ratio
   - ✅ N-gram similarity
   - ✅ Enhanced fuzzy matching
   - ✅ Similar command finding

4. **State-Aware Validator Tests** (`stateAwareValidator.test.ts`)
   - ✅ Redundant command detection (lights, wipers, indicators)
   - ✅ Context-aware feedback generation

5. **Command Templates Tests** (`commandTemplates.test.ts`)
   - ✅ Pattern matching for all command types
   - ✅ Parameter extraction
   - ✅ No match handling

## Writing New Tests

### Example: Testing a Service Function

```typescript
import { describe, it, expect } from 'vitest';
import { yourFunction } from '../yourService';
import { createMockVehicleState } from '../../test/utils/testHelpers';

describe('Your Service', () => {
  it('should do something', () => {
    const mockState = createMockVehicleState({ speed: 50 });
    const result = yourFunction('input', mockState);
    
    expect(result).toBe(expectedValue);
  });
});
```

### Example: Testing a React Component

```typescript
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import YourComponent from '../YourComponent';

describe('YourComponent', () => {
  it('should render correctly', () => {
    render(<YourComponent prop="value" />);
    expect(screen.getByText('Expected Text')).toBeInTheDocument();
  });
});
```

## Test Utilities

### `createMockVehicleState(overrides?)`
Creates a mock vehicle state for testing.

```typescript
const state = createMockVehicleState({ speed: 50, lightsOn: true });
```

### `createMockParsedIntent(overrides?)`
Creates a mock parsed intent for testing.

```typescript
const intent = createMockParsedIntent({
  intent: 'lights',
  parameters: { state: 'on' },
});
```

### `createMockCommandLog(overrides?)`
Creates a mock command log for testing.

## Mocked APIs

The test setup automatically mocks:
- ✅ Web Speech Recognition API
- ✅ Web Speech Synthesis API
- ✅ `localStorage`
- ✅ `window.matchMedia`

## Continuous Integration

### GitHub Actions Example

```yaml
name: Tests
on: [push, pull_request]
jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      - uses: actions/setup-node@v3
        with:
          node-version: '18'
      - run: npm ci
      - run: npm test
      - run: npm run test:coverage
```

## Best Practices

1. **Test Behavior, Not Implementation**
   - Focus on what the function does, not how it does it

2. **Use Descriptive Test Names**
   - `it('should reject low confidence commands')` ✅
   - `it('test 1')` ❌

3. **Arrange-Act-Assert Pattern**
   ```typescript
   it('should do something', () => {
     // Arrange
     const input = 'test';
     const expected = 'result';
     
     // Act
     const result = functionUnderTest(input);
     
     // Assert
     expect(result).toBe(expected);
   });
   ```

4. **Test Edge Cases**
   - Empty inputs
   - Null/undefined values
   - Boundary conditions
   - Error cases

5. **Keep Tests Independent**
   - Each test should work in isolation
   - Don't rely on test execution order

## Coverage Goals

- **Unit Tests**: > 80% coverage for services
- **Integration Tests**: Critical user flows
- **Component Tests**: Key UI interactions

## Next Steps

1. ✅ Add tests for `contextAwareSemiEssential.ts`
2. ✅ Add tests for `noiseCancellation.ts`
3. ✅ Add tests for `errorDetection.ts`
4. ✅ Add component tests for `CarDashboard`
5. ✅ Add integration tests for full command flow

## Running Specific Tests

```bash
# Run tests matching a pattern
npm test -- intentParser

# Run tests in a specific file
npm test -- intentParser.test.ts

# Run tests with verbose output
npm test -- --reporter=verbose
```




