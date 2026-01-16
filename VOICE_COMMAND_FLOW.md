# Voice Command Processing Flow

## Complete Flow Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                    USER SPEAKS INTO MICROPHONE                   │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 1: Audio Capture (Web Speech Recognition API)            │
│  Location: useSpeechRecognition.ts                              │
│                                                                  │
│  - Browser captures audio from microphone                       │
│  - Speech Recognition API processes audio                       │
│  - Returns multiple alternatives (maxAlternatives: 3)          │
│  - Provides confidence scores for each alternative             │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 2: Noise Cancellation                                     │
│  Location: noiseCancellation.ts                                 │
│                                                                  │
│  For each alternative:                                          │
│  ├─ Clean transcript (remove fillers: "uh", "um")              │
│  ├─ Check length (min: 2, max: 50 chars)                      │
│  ├─ Check noise patterns (reject "aaa", "123", etc.)           │
│  ├─ Check confidence threshold (min: 0.75)                      │
│  └─ Calculate quality adjustment                                │
│                                                                  │
│  Result: Best alternative with adjusted confidence              │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 3: Transcript Received                                    │
│  Location: VoiceRecognition.ts (useEffect on transcript)        │
│                                                                  │
│  - Final transcript with cleaned text                          │
│  - Adjusted confidence score                                    │
│  - Triggers processing pipeline                                 │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 4: Intent Parsing                                         │
│  Location: intentParser.ts → parseCommand()                     │
│                                                                  │
│  Flow:                                                          │
│  ├─ Check confidence threshold (0.85)                          │
│  ├─ Normalize transcript (lowercase, trim, clean)               │
│  │                                                              │
│  ├─ Try Pattern Matching (commandTemplates.ts)                 │
│  │  └─ Regex patterns for natural language                     │
│  │  └─ Extract parameters from patterns                        │
│  │                                                              │
│  ├─ Context-Aware Handling                                      │
│  │  └─ "go" command → depends on vehicle speed                  │
│  │                                                              │
│  ├─ Determine Intent Category                                   │
│  │  └─ Check COMMAND_GRAMMAR (steering, speed, lights, etc.)  │
│  │                                                              │
│  ├─ Enhanced Fuzzy Matching (fuzzyMatching.ts)                  │
│  │  ├─ Jaro-Winkler distance                                   │
│  │  ├─ Token-based similarity                                  │
│  │  ├─ N-gram similarity                                       │
│  │  └─ Soundex phonetic matching                               │
│  │                                                              │
│  └─ Extract Parameters                                         │
│     └─ Direction, angle, speed delta, light state, etc.         │
│                                                                  │
│  Returns: ParsedIntent {                                        │
│    success: boolean,                                           │
│    intent: 'steer' | 'throttle' | 'brake' | ...,              │
│    parameters: {...},                                          │
│    confidence: number,                                         │
│    originalTranscript: string                                  │
│  }                                                              │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
                    ┌──────────┴──────────┐
                    │                     │
            ┌───────▼───────┐   ┌────────▼────────┐
            │  Parsing      │   │  Parsing        │
            │  SUCCESS      │   │  FAILED          │
            └───────┬───────┘   └────────┬────────┘
                    │                     │
                    │                     ▼
                    │            ┌──────────────────────┐
                    │            │ Log Error            │
                    │            │ Voice Feedback Error │
                    │            │ Show Error Message   │
                    │            └──────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 5: Safety Validation                                      │
│  Location: safetyValidator.ts → validateCommand()               │
│                                                                  │
│  Validation Checks (in order):                                  │
│  ├─ Emergency Check                                             │
│  │  └─ Emergency commands bypass all checks                     │
│  │                                                              │
│  ├─ Rate Limiting                                              │
│  │  └─ Minimum 2 seconds between commands                      │
│  │  └─ Emergency commands can override                         │
│  │                                                              │
│  ├─ Physical Possibility                                       │
│  │  ├─ Can't turn if speed = 0                                 │
│  │  ├─ Can't accelerate if at max speed (120 km/h)             │
│  │  └─ Can't decelerate if already stopped                     │
│  │                                                              │
│  └─ Intent-Specific Validation                                 │
│     ├─ Steering: Check angle limits, speed for sharp turns     │
│     ├─ Speed: Check increment limits, battery level           │
│     └─ Lights: Always valid (non-critical)                    │
│                                                                  │
│  Returns: ValidationResult {                                    │
│    valid: boolean,                                             │
│    reason?: string,                                            │
│    requiresConfirmation?: boolean,                            │
│    safeAlternative?: ParsedIntent                              │
│  }                                                              │
└────────────────────────────┬────────────────────────────────────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
            ┌───────▼───────┐   ┌────────▼────────┐
            │  Validation   │   │  Validation      │
            │  PASSED      │   │  FAILED          │
            └───────┬───────┘   └────────┬────────┘
                    │                     │
                    │                     ▼
                    │            ┌──────────────────────┐
                    │            │ Log Error            │
                    │            │ Voice Feedback Error │
                    │            │ Show Validation Error │
                    │            └──────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 6: Send to Backend API                                    │
│  Location: api.ts → sendCommand()                                │
│                                                                  │
│  HTTP POST to /api/command                                      │
│  Payload: {                                                     │
│    transcript: string,                                          │
│    intent: string,                                              │
│    parameters: {...},                                           │
│    confidence: number,                                          │
│    timestamp: number                                            │
│  }                                                               │
│                                                                  │
│  Timeout: 5 seconds                                              │
└────────────────────────────┬────────────────────────────────────┘
                               │
                    ┌──────────┴──────────┐
                    │                     │
            ┌───────▼───────┐   ┌────────▼────────┐
            │  API Success  │   │  API Error       │
            └───────┬───────┘   └────────┬────────┘
                    │                     │
                    │                     ▼
                    │            ┌──────────────────────┐
                    │            │ Log Locally         │
                    │            │ Show Connection Err │
                    │            │ Voice Feedback       │
                    │            └──────────────────────┘
                    │
                    ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 7: Backend Processing (FastAPI)                           │
│  Location: backend/main.py → process_command()                  │
│                                                                  │
│  ├─ Receive command request                                     │
│  ├─ Send to hardware interface                                  │
│  │  └─ MockHardwareInterface (for testing)                     │
│  │  └─ SerialHardwareInterface (for real device)               │
│  │  └─ HTTPHardwareInterface (for HTTP device)                  │
│  ├─ Get hardware response                                       │
│  ├─ Save to database (background task)                          │
│  └─ Return response with command_id and latency                 │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 8: Frontend Response Handling                             │
│  Location: VoiceRecognition.ts                                   │
│                                                                  │
│  ├─ Receive API response                                        │
│  ├─ Voice Feedback (confirmCommand)                             │
│  ├─ Create CommandLog                                           │
│  ├─ Add to command history                                      │
│  └─ Update UI with success/failure                              │
└────────────────────────────┬────────────────────────────────────┘
                               │
                               ▼
┌─────────────────────────────────────────────────────────────────┐
│  STEP 9: State Update                                           │
│  Location: App.tsx                                              │
│                                                                  │
│  ├─ Update vehicleState (if backend connected)                  │
│  ├─ Update commandHistory                                       │
│  ├─ Persist to localStorage                                     │
│  └─ Refresh UI components                                      │
└─────────────────────────────────────────────────────────────────┘
```

## Detailed Step-by-Step Flow

### Step 1: Audio Capture
**File**: `useSpeechRecognition.ts`
- User clicks microphone button
- `startListening()` called
- Web Speech Recognition API initialized
- Audio stream captured from microphone
- Recognition configured:
  - Language: `en-IN`
  - Continuous: `true`
  - Interim results: `true`
  - Max alternatives: `3`

### Step 2: Noise Cancellation
**File**: `noiseCancellation.ts`
- Multiple alternatives received from API
- Each alternative processed:
  1. **Clean transcript**: Remove "uh", "um", normalize spacing
  2. **Length check**: Reject if < 2 or > 50 characters
  3. **Pattern check**: Reject noise patterns ("aaa", "123", etc.)
  4. **Confidence check**: Reject if < 0.75
  5. **Quality adjustment**: Adjust confidence based on word count, diversity
- Best alternative selected (highest adjusted confidence)
- If all alternatives rejected → Command ignored

### Step 3: Transcript Processing Trigger
**File**: `VoiceRecognition.tsx` (useEffect on transcript)
- Final transcript received (cleaned, noise-filtered)
- Confidence score (adjusted)
- Processing pipeline triggered

### Step 4: Intent Parsing
**File**: `intentParser.ts` → `parseCommand()`

**Sub-steps**:

1. **Confidence Threshold Check**
   - Reject if confidence < 0.85
   - Return: `{ success: false, reason: 'low_confidence' }`

2. **Normalization**
   - Convert to lowercase
   - Remove special characters
   - Normalize whitespace
   - Handle Hindi characters

3. **Pattern Matching** (First attempt)
   - Try regex patterns from `commandTemplates.ts`
   - Handles: "turn on lights", "speed up", "go 30 km/h"
   - If match found (confidence >= 0.9) → Return immediately

4. **Context-Aware Handling**
   - "go" command → Different intent based on speed:
     - Speed = 0 → `intent: 'start'`
     - Speed < 20 → `intent: 'throttle'`
     - Speed >= 20 → `intent: 'maintain'`

5. **Intent Category Determination**
   - Check each category in COMMAND_GRAMMAR:
     - Emergency (highest priority)
     - Steering
     - Throttle
     - Brake
     - Lights
     - Horn
   - Use `determineIntent()` with fuzzy matching

6. **Enhanced Fuzzy Matching**
   - If category found → Match against command list
   - Algorithms used:
     - Jaro-Winkler (40% weight)
     - Token-based (30% weight)
     - N-gram (20% weight)
     - Soundex (10% weight)
   - Combined score >= 0.7 → Match found

7. **Parameter Extraction**
   - Extract from matched command:
     - Steering: `{ direction: 'left', angle: 30 }`
     - Speed: `{ action: 'increase', delta: 10 }`
     - Lights: `{ state: 'on' }`

**Returns**: `ParsedIntent` object

### Step 5: Safety Validation
**File**: `safetyValidator.ts` → `validateCommand()`

**Validation Order**:

1. **Emergency Check**
   - If emergency command → Bypass all checks
   - Return: `{ valid: true }`

2. **Rate Limiting**
   - Check time since last command
   - Minimum: 2 seconds
   - If too soon → Return: `{ valid: false, reason: 'rate_limited' }`

3. **Physical Possibility**
   - Can't turn if speed = 0
   - Can't accelerate if at max speed
   - Can't decelerate if stopped
   - If impossible → Return: `{ valid: false, reason: '...' }`

4. **Intent-Specific Validation**
   - **Steering**: 
     - Check angle limits (max 45°)
     - Check speed for sharp turns (max 30 km/h)
   - **Speed**:
     - Check increment limits (max 20%)
     - Check battery level (min 10% to start)
   - **Lights**: Always valid

**Returns**: `ValidationResult` object

### Step 6: Backend API Call
**File**: `api.ts` → `sendCommand()`

- HTTP POST to `/api/command`
- Payload includes transcript, intent, parameters, confidence
- Timeout: 5 seconds
- Error handling for network issues

### Step 7: Backend Processing
**File**: `backend/main.py` → `process_command()`

1. Receive command request
2. Send to hardware interface:
   - `MockHardwareInterface` (testing)
   - `SerialHardwareInterface` (real device)
   - `HTTPHardwareInterface` (HTTP device)
3. Get hardware response
4. Save to database (background task)
5. Return response with:
   - `success`: boolean
   - `command_id`: UUID
   - `latency_ms`: number
   - `message`: string

### Step 8: Frontend Response Handling
**File**: `VoiceRecognition.tsx`

- Receive API response
- Voice feedback: `voiceFeedback.confirmCommand()`
- Create `CommandLog`:
  - ID, timestamp, transcript
  - Intent, parameters, confidence
  - Success status, latency, error message
- Add to history
- Update UI

### Step 9: State Update
**File**: `App.tsx`

- Update `vehicleState` (if backend connected)
- Update `commandHistory`
- Persist to `localStorage`
- UI components refresh

## Error Handling Flow

### Parsing Failure
```
Transcript → parseCommand() → success: false
    ↓
VoiceFeedback.alertError()
    ↓
Log to history (success: false)
    ↓
Show error message in UI
```

### Validation Failure
```
ParsedIntent → validateCommand() → valid: false
    ↓
VoiceFeedback.alertError()
    ↓
Log to history (success: false)
    ↓
Show validation error in UI
    ↓
Suggest safe alternative (if available)
```

### API Failure
```
sendCommand() → Network/Server Error
    ↓
Catch error
    ↓
Log locally (success: false)
    ↓
Show connection error in UI
    ↓
Voice feedback still given (local mode)
```

## Key Components

1. **useSpeechRecognition** - Audio capture and recognition
2. **noiseCancellation** - Filter noise and low-quality inputs
3. **intentParser** - Parse natural language to structured intent
4. **commandTemplates** - Pattern-based matching for complex commands
5. **fuzzyMatching** - Multi-algorithm fuzzy matching
6. **contextAwareParser** - Context-based command expansion
7. **safetyValidator** - Safety checks and validation
8. **api** - Backend communication
9. **voiceFeedback** - Audio confirmations and errors
10. **App.tsx** - State management and coordination

## Performance Metrics

- **Audio Capture**: ~100-200ms (browser dependent)
- **Noise Cancellation**: < 10ms
- **Intent Parsing**: < 50ms
- **Safety Validation**: < 10ms
- **API Call**: 100-500ms (network dependent)
- **Total End-to-End**: ~300-800ms

## Data Flow

```
User Speech
    ↓
Audio Stream (Web Speech API)
    ↓
Raw Transcript + Confidence
    ↓
Noise Cancellation
    ↓
Cleaned Transcript + Adjusted Confidence
    ↓
Intent Parsing
    ↓
ParsedIntent { intent, parameters, confidence }
    ↓
Safety Validation
    ↓
ValidationResult { valid, reason }
    ↓
API Request (if valid)
    ↓
Backend Processing
    ↓
Hardware Interface
    ↓
API Response
    ↓
CommandLog
    ↓
UI Update + Voice Feedback
```

