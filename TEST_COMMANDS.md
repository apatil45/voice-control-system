# Voice Control System - Test Commands

## Quick Test Checklist

### ✅ Basic Steering Commands
- "turn left"
- "turn right"
- "go straight"
- "veer left"
- "head right"
- "take left"
- "bear right"
- "move left"
- "steer right"
- "sharp left"
- "sharp right"

### ✅ Speed Control Commands
- "speed up"
- "go faster"
- "accelerate"
- "increase speed"
- "slow down"
- "go slower"
- "decelerate"
- "reduce speed"
- "brake"
- "stop"
- "halt"
- "full stop"

### ✅ Lights Commands
- "lights on"
- "turn on lights"
- "lights off"
- "turn off lights"
- "high beam"
- "high beam on"
- "low beam"
- "hazards on"
- "hazard lights on"
- "hazards off"
- "turn off hazards"

### ✅ Horn & Emergency
- "horn"
- "beep"
- "honk"
- "sound horn"
- "emergency stop"
- "emergency"
- "brake now"

### ✅ Hindi Commands (Bilingual Support)
- "बाएं मुड़ो" (turn left)
- "दाएं मुड़ो" (turn right)
- "सीधे जाओ" (go straight)
- "तेज़ करो" (speed up)
- "धीमा करो" (slow down)
- "रुको" (stop)
- "बाएं" (left)
- "दाएं" (right)

### ✅ Context-Aware Commands
- "go" (when stopped → starts moving)
- "go" (when moving slowly → accelerates)
- "go" (when at speed → maintains)

### ✅ Natural Language Variations
- "I want to turn left"
- "please turn right"
- "can you speed up"
- "slow down please"
- "turn the lights on"
- "make it faster"
- "bring it to a stop"

### ✅ Edge Cases & Error Testing

**Low Confidence (speak quietly/unclearly):**
- Whisper "turn left"
- Mumble "speed up"
- Speak with background noise

**Ambiguous Commands:**
- "turn" (missing direction)
- "speed" (missing action)
- "lights" (missing state)

**Invalid Commands (should give helpful error):**
- "fly up"
- "jump"
- "open door"
- "play music"
- "what's the weather"

**Rate Limiting Test:**
- Say multiple commands rapidly (within 2 seconds)
- Should get: "Hold on, wait a moment before the next command."

**Safety Validation Tests:**
- "sharp left" while speed > 30 km/h → Should suggest slowing down first
- "turn left" while stopped → Should say "The vehicle needs to be moving to turn"
- "speed up" at max speed → Should say "We're already at top speed"

### ✅ Complex Commands (Pattern Matching)
- "turn the vehicle to the left"
- "increase the speed gradually"
- "activate the high beam lights"
- "turn on the hazard lights now"
- "apply the brakes immediately"

## Testing Workflow

### Phase 1: Basic Recognition
1. Start with simple commands: "turn left", "speed up", "lights on"
2. Verify visualization appears in bottom-right corner
3. Check voice feedback confirms the command

### Phase 2: Variations
1. Test different phrasings for same intent
2. Test Hindi commands
3. Test natural language variations

### Phase 3: Error Handling
1. Test invalid commands → Should get helpful error message
2. Test ambiguous commands → Should ask for clarification
3. Test rate limiting → Should wait between commands

### Phase 4: Safety & Validation
1. Test unsafe commands → Should be rejected with explanation
2. Test context-aware commands → Should adapt based on vehicle state
3. Test emergency commands → Should bypass all checks

### Phase 5: Edge Cases
1. Test with low confidence speech
2. Test rapid commands
3. Test commands while vehicle is in different states

## Expected Behaviors

### ✅ Successful Command
- ✅ Visualization appears (bottom-right, 2 seconds)
- ✅ Voice confirms: "Turning left" / "Speeding up" / etc.
- ✅ Command accepted
- ✅ Vehicle state updates (if backend connected)
- ✅ Command logged to history

### ❌ Failed Command
- ❌ No visualization
- ❌ Voice error: Natural, helpful message
- ❌ Error shown in UI with explanation
- ❌ Command logged as failed

### ⚠️ Validation Failed
- ⚠️ No visualization
- ⚠️ Voice warning: "You're going too fast for that turn..."
- ⚠️ Validation message shown
- ⚠️ Command logged as failed

## Test Scenarios

### Scenario 1: Normal Driving
```
1. "go" → Starts moving
2. "speed up" → Accelerates
3. "turn left" → Turns left
4. "lights on" → Lights turn on
5. "slow down" → Decelerates
6. "stop" → Stops
```

### Scenario 2: Emergency
```
1. "speed up" → Accelerating
2. "emergency stop" → Immediate stop, bypasses all checks
3. Emergency mode activated
```

### Scenario 3: Safety Validation
```
1. "speed up" → Accelerates to 50 km/h
2. "sharp left" → Rejected: "You're going too fast for that turn..."
3. "slow down" → Decelerates
4. "sharp left" → Accepted
```

### Scenario 4: Error Recovery
```
1. "fly away" → "I'm not sure what you mean. Try saying 'turn left'..."
2. "turn left" → Accepted
3. "make it fasterer" → "I didn't catch that clearly. Could you say it again?"
4. "speed up" → Accepted
```

## Performance Benchmarks

- **Recognition Time**: < 500ms
- **Processing Time**: < 200ms
- **Total Latency**: < 1000ms
- **Visualization Delay**: < 100ms

## Notes

- Speak clearly and at normal volume
- Wait for confirmation before next command
- Check browser console for detailed logs
- Visualization auto-hides after 2 seconds
- All commands are logged to history

