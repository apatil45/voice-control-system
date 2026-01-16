# Context-Aware Logic Opportunities

## Overview
This document identifies areas in the voice control system where context-aware logic could significantly improve functionality, safety, and user experience.

---

## 🔴 HIGH PRIORITY - Safety & Core Functionality

### 1. **Parameter Extraction in Command Templates** ⚠️ CRITICAL
**Location**: `voice-control-frontend/src/services/commandTemplates.ts`

**Current Issue**:
```typescript
// Line 65-68: Hardcoded delta values
extractParams: () => ({
  action: 'increase',
  delta: 10,  // ❌ Always 10, regardless of current speed
}),

// Line 74-77: Hardcoded brake delta
extractParams: () => ({
  action: 'decrease',
  delta: -10,  // ❌ Always -10, regardless of current speed
}),

// Line 38-40: Hardcoded angle values
angle: direction.includes('sharp') ? 45 : 30,  // ❌ Fixed angles
```

**Context-Aware Solution**:
- **Speed-based delta calculation**: 
  - At 0 km/h: delta = 15 (faster start)
  - At 20 km/h: delta = 10 (normal)
  - At 60+ km/h: delta = 5 (gradual increase)
  - At 100+ km/h: delta = 2 (minimal increase)
  
- **Speed-based brake calculation**:
  - At 100+ km/h: delta = -20 (stronger braking)
  - At 50 km/h: delta = -10 (normal)
  - At 20 km/h: delta = -5 (gentle)
  
- **Context-aware steering angles**:
  - High speed (>50 km/h): Limit to 30° max
  - Low speed (<20 km/h): Allow up to 45°
  - Emergency mode: Override all limits

**Impact**: Prevents unsafe acceleration/braking at high speeds, improves safety

---

### 2. **Confidence Threshold Adjustment** ⚠️ HIGH
**Location**: `voice-control-frontend/src/services/intentParser.ts:342`

**Current Issue**:
```typescript
// Line 342: Fixed threshold
if (confidence < SPEECH_CONFIG.confidenceThreshold) {  // Always 0.5
  return { success: false, reason: 'low_confidence' };
}
```

**Context-Aware Solution**:
- **Emergency commands**: Lower threshold to 0.3 (accept more)
- **High speed (>80 km/h)**: Raise threshold to 0.7 (be more strict)
- **Low battery (<20%)**: Lower threshold to 0.4 (accept critical commands)
- **Recent successful commands**: Lower threshold (user is in "command mode")
- **Ambient noise detected**: Adjust based on noise level

**Impact**: Better command recognition in critical situations, fewer false positives at high speed

---

### 3. **Rate Limiting - Context-Aware Intervals** ⚠️ HIGH
**Location**: `voice-control-frontend/src/services/safetyValidator.ts:30`

**Current Issue**:
```typescript
// Line 36: Fixed 2-second interval
const minInterval = SAFETY_RULES.rateLimiting.minCommandIntervalMs;  // Always 2000ms
```

**Context-Aware Solution**:
- **Emergency commands**: No rate limit (already implemented)
- **High speed (>80 km/h)**: Increase to 3 seconds (prevent rapid changes)
- **Low speed (<10 km/h)**: Decrease to 1 second (allow quick adjustments)
- **Parking mode (gear = P)**: Decrease to 0.5 seconds (allow rapid commands)
- **Recent errors**: Increase to 4 seconds (prevent error loops)

**Impact**: Prevents command spam at high speeds, allows quick adjustments when safe

---

### 4. **Fuzzy Matching Threshold Adjustment** ⚠️ MEDIUM
**Location**: `voice-control-frontend/src/services/intentParser.ts:447`

**Current Issue**:
```typescript
// Uses fixed threshold from SPEECH_CONFIG.fuzzyMatchThreshold (0.5)
const matchResult = findBestMatch(normalized, commandList);
```

**Context-Aware Solution**:
- **Emergency keywords detected**: Lower threshold to 0.3 (accept more variations)
- **High confidence speech (>0.9)**: Raise threshold to 0.7 (be more strict)
- **Recent command history**: If user just said "turn left", lower threshold for "left" variations
- **Ambiguous context**: If multiple intents possible, raise threshold

**Impact**: Better recognition of emergency commands, fewer false matches

---

## 🟡 MEDIUM PRIORITY - User Experience

### 5. **Noise Cancellation - Context-Aware Filtering** 
**Location**: `voice-control-frontend/src/services/noiseCancellation.ts:29`

**Current Issue**:
```typescript
// Line 30: Fixed confidence threshold
minConfidence: 0.75,  // Always 0.75
```

**Context-Aware Solution**:
- **High speed (>60 km/h)**: Lower threshold to 0.65 (more road noise expected)
- **Low speed (<10 km/h)**: Raise threshold to 0.85 (quieter environment)
- **Emergency mode**: Lower threshold to 0.5 (accept more in emergencies)
- **Recent successful commands**: Lower threshold (user is actively commanding)
- **Time of day**: Adjust based on typical noise levels

**Impact**: Better recognition in noisy environments, fewer false rejections

---

### 6. **Command Suggestions - Context-Aware Recommendations**
**Location**: `voice-control-frontend/src/services/contextAwareParser.ts`

**Current Issue**:
- Suggestions are generic, not based on current situation

**Context-Aware Solution**:
- **Low battery (<20%)**: Suggest "Find charging station" or "Reduce speed"
- **High speed (>80 km/h)**: Suggest "Slow down" or "Reduce speed"
- **Dark conditions (if time-based)**: Suggest "Turn on lights"
- **Rain detected (if sensor available)**: Suggest "Turn on wipers"
- **Recent errors**: Suggest simpler commands
- **Parking mode**: Suggest parking-related commands

**Impact**: Proactive assistance, better user experience

---

### 7. **UI Component Behavior - Context-Aware Display**
**Location**: `voice-control-frontend/src/components/CarDashboard.tsx`

**Current Issue**:
- UI elements are static, don't adapt to context

**Context-Aware Solution**:
- **Emergency mode**: Highlight emergency controls, dim other elements
- **Low battery**: Make battery indicator more prominent, add warning
- **High speed**: Emphasize speed display, show speed limit warnings
- **Night mode (if time-based)**: Adjust colors for better visibility
- **Recent errors**: Show helpful hints or suggestions
- **Parking mode**: Show parking-specific controls

**Impact**: Better situational awareness, improved safety

---

## 🟢 LOW PRIORITY - Optimization & Polish

### 8. **API Retry Logic - Context-Aware Retries**
**Location**: `voice-control-frontend/src/services/api.ts`

**Current Issue**:
- No retry logic, fails immediately on error

**Context-Aware Solution**:
- **Emergency commands**: Retry up to 5 times with exponential backoff
- **Critical commands (brake, stop)**: Retry 3 times
- **Non-critical commands (lights, horn)**: Retry 1 time
- **Network quality**: Adjust retry count based on connection quality
- **Recent successful API calls**: Reduce retry count (network is good)

**Impact**: Better reliability for critical commands

---

### 9. **Voice Feedback Timing - Context-Aware Delays**
**Location**: `voice-control-frontend/src/components/CarDashboard.tsx:473`

**Current Issue**:
```typescript
// Line 473: Fixed 500ms delay
setTimeout(() => startListening(), 500);
```

**Context-Aware Solution**:
- **Long messages (>3 seconds)**: Increase delay to 800ms
- **Short messages (<1 second)**: Decrease delay to 300ms
- **Emergency feedback**: No delay (immediate resume)
- **High priority errors**: No delay
- **Low priority status**: Increase delay to 1000ms

**Impact**: Better responsiveness, less interruption

---

### 10. **Command History Filtering - Context-Aware Display**
**Location**: `voice-control-frontend/src/components/CommandHistory.tsx`

**Current Issue**:
- Shows all commands, no context-based filtering

**Context-Aware Solution**:
- **Recent errors**: Highlight and show suggestions
- **Emergency commands**: Always show at top
- **Failed commands**: Group together for analysis
- **Time-based**: Show commands from last hour more prominently
- **Intent-based**: Filter by intent type based on current context

**Impact**: Better debugging, improved user understanding

---

## 📊 Summary Table

| Area | Priority | Impact | Effort | Current Rigidity |
|------|----------|--------|--------|------------------|
| Parameter Extraction | 🔴 Critical | High | Medium | Hardcoded deltas/angles |
| Confidence Thresholds | 🔴 High | High | Low | Fixed 0.5 threshold |
| Rate Limiting | 🔴 High | High | Low | Fixed 2 seconds |
| Fuzzy Matching | 🟡 Medium | Medium | Low | Fixed 0.5 threshold |
| Noise Cancellation | 🟡 Medium | Medium | Medium | Fixed 0.75 threshold |
| Command Suggestions | 🟡 Medium | Medium | High | Generic suggestions |
| UI Behavior | 🟡 Medium | Low | Medium | Static display |
| API Retries | 🟢 Low | Low | Medium | No retry logic |
| Voice Timing | 🟢 Low | Low | Low | Fixed 500ms delay |
| History Filtering | 🟢 Low | Low | Low | No filtering |

---

## 🎯 Recommended Implementation Order

1. **Parameter Extraction** (Critical for safety)
2. **Confidence Thresholds** (High impact, low effort)
3. **Rate Limiting** (High impact, low effort)
4. **Noise Cancellation** (Medium impact, medium effort)
5. **Command Suggestions** (Medium impact, high effort)
6. **Fuzzy Matching** (Medium impact, low effort)
7. **UI Behavior** (Low impact, medium effort)
8. **API Retries** (Low impact, medium effort)
9. **Voice Timing** (Low impact, low effort)
10. **History Filtering** (Low impact, low effort)

---

## 💡 Key Principles for Context-Aware Logic

1. **Safety First**: Always prioritize safety-critical adjustments
2. **User Intent**: Infer user intent from context, not just explicit commands
3. **Adaptive Thresholds**: Adjust thresholds based on situation, not fixed values
4. **Proactive Assistance**: Suggest actions based on context, not just react
5. **Graceful Degradation**: If context unavailable, fall back to defaults
6. **Performance**: Context checks should be fast (<10ms)
7. **Configurability**: Allow overrides for testing and customization

---

## 🔧 Implementation Pattern

```typescript
// Example: Context-aware parameter extraction
function extractSpeedDelta(
  command: string,
  vehicleState: VehicleState
): number {
  const baseDelta = 10;
  
  // Context-aware adjustments
  if (vehicleState.speed === 0) {
    return 15; // Faster start from stop
  } else if (vehicleState.speed > 80) {
    return 5;  // Gradual increase at high speed
  } else if (vehicleState.speed > 50) {
    return 8;  // Moderate increase
  } else if (vehicleState.emergencyMode) {
    return 20; // Emergency acceleration
  }
  
  return baseDelta;
}
```

---

## 📝 Notes

- All context-aware logic should be **backward compatible**
- Add **logging** for context decisions (for debugging)
- Make context checks **optional** (can be disabled for testing)
- Consider **performance impact** (cache context calculations)
- Document **context dependencies** clearly

