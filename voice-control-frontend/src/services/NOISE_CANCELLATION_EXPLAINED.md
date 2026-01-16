# Noise Cancellation Logic Explained

## Overview

The noise cancellation system uses multiple strategies to filter out unwanted audio and improve voice command recognition accuracy in noisy environments.

## How It Works

### 1. **Transcript Cleaning**
- **Removes filler words**: "uh", "um", "ah", "er", "like", "you know"
- **Normalizes spacing**: Removes excessive whitespace
- **Removes leading/trailing articles**: "the", "a", "an" at start/end
- **Handles punctuation**: Normalizes multiple punctuation marks

**Example:**
```
Input:  "uh turn left um the"
Output: "turn left"
```

### 2. **Pattern-Based Filtering**
Detects and rejects transcripts that match noise patterns:
- Only vowels: "aaa", "eee" (likely noise)
- Only consonants: "bbb", "kkk" (likely noise)
- Only numbers: "123" (not a command)
- Only special characters: "!!!", "???"
- Filler words only: "uh um ah"
- Only articles/verbs: "the is are" (incomplete)

**Example:**
```
"aaa" → Rejected (noise pattern)
"turn left" → Accepted
```

### 3. **Length-Based Filtering**
- **Too short**: < 2 characters (likely noise or incomplete)
- **Too long**: > 50 characters (likely multiple commands or noise)
- **Optimal**: 2-50 characters

**Example:**
```
"a" → Rejected (too short)
"turn left" → Accepted (optimal length)
"this is a very long transcript that probably contains multiple commands or noise" → Rejected (too long)
```

### 4. **Confidence-Based Filtering**
- **Minimum threshold**: 0.75 (configurable)
- **Rejects low-confidence results**: Likely misrecognitions or noise
- **Adjusts confidence**: Based on transcript quality

**Example:**
```
Confidence: 0.5 → Rejected (below threshold)
Confidence: 0.85 → Accepted
```

### 5. **Quality-Based Confidence Adjustment**
Adjusts confidence based on transcript characteristics:

**Factors:**
- **Word count**: 
  - 1 word: 90% confidence
  - 2-5 words: 100% confidence (optimal)
  - 6+ words: 85% confidence
- **Character diversity**: 
  - Low diversity (repetitive): 70% penalty
  - High diversity: No penalty
- **Length**:
  - Very short (< 3 chars): 50% penalty
  - Very long (> 40 chars): 80% penalty

**Example:**
```
"turn left" (2 words, good diversity) → 100% confidence
"aaa" (repetitive) → 70% penalty applied
```

### 6. **Alternative Filtering**
When multiple recognition alternatives are available:
1. Apply noise cancellation to each alternative
2. Filter out rejected alternatives
3. Select the best alternative based on adjusted confidence

**Example:**
```
Alternatives:
1. "turn left" (confidence: 0.9) → Passed, adjusted: 0.9
2. "uh turn left" (confidence: 0.85) → Passed, adjusted: 0.85
3. "aaa" (confidence: 0.7) → Rejected (noise pattern)

Selected: "turn left" (highest adjusted confidence)
```

## Configuration

### Default Configuration
```typescript
{
  minConfidence: 0.75,
  maxTranscriptLength: 50,
  minTranscriptLength: 2,
  enableConfidenceFilter: true,
  enableLengthFilter: true,
  enablePatternFilter: true,
}
```

### Adaptive Configuration
The system can adapt to noisy environments:
- **Quiet environment**: Lower thresholds, more lenient
- **Noisy environment**: Higher thresholds, more aggressive filtering

## Processing Flow

```
1. Speech Recognition API → Raw Transcript + Confidence
2. Collect All Alternatives (if available)
3. Apply Noise Cancellation to Each Alternative
   ├─ Clean Transcript (remove fillers, normalize)
   ├─ Check Length (min/max)
   ├─ Check Patterns (noise detection)
   ├─ Check Confidence (threshold)
   └─ Calculate Quality Adjustment
4. Filter Out Rejected Alternatives
5. Select Best Alternative (highest adjusted confidence)
6. Return Cleaned Transcript + Adjusted Confidence
```

## Benefits

1. **Improved Accuracy**: Filters out noise and low-quality inputs
2. **Better User Experience**: Reduces false positives from background noise
3. **Adaptive**: Adjusts to environment conditions
4. **Multi-Algorithm**: Uses multiple strategies for robust filtering
5. **Configurable**: Can be tuned for different environments

## Limitations

1. **Browser-Dependent**: Relies on Web Speech Recognition API quality
2. **No Real-Time Audio Processing**: Filters transcripts, not raw audio
3. **Pattern-Based**: May occasionally reject valid but unusual commands
4. **Language-Specific**: Optimized for English/Hindi commands

## Future Enhancements

1. **Web Audio API Integration**: Real-time audio processing and noise reduction
2. **Machine Learning**: Learn noise patterns from user corrections
3. **Adaptive Learning**: Improve filtering based on user feedback
4. **Multi-Microphone**: Use multiple microphones for better noise cancellation
5. **Echo Cancellation**: Remove echo from voice feedback

