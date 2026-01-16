/**
 * Enhanced fuzzy matching algorithms for voice command recognition.
 * Implements multiple matching strategies to improve accuracy and handle variations.
 */

/**
 * Jaro-Winkler similarity score between two strings.
 * Better than Levenshtein for similar strings with common prefixes.
 * Returns a value between 0 (no similarity) and 1 (identical).
 */
export function jaroWinklerDistance(str1: string, str2: string): number {
  if (str1 === str2) return 1.0;
  if (str1.length === 0 || str2.length === 0) return 0.0;

  // Jaro distance
  const matchWindow = Math.floor(Math.max(str1.length, str2.length) / 2) - 1;
  const str1Matches = new Array(str1.length).fill(false);
  const str2Matches = new Array(str2.length).fill(false);

  let matches = 0;
  let transpositions = 0;

  // Find matches
  for (let i = 0; i < str1.length; i++) {
    const start = Math.max(0, i - matchWindow);
    const end = Math.min(i + matchWindow + 1, str2.length);

    for (let j = start; j < end; j++) {
      if (str2Matches[j] || str1[i] !== str2[j]) continue;
      str1Matches[i] = true;
      str2Matches[j] = true;
      matches++;
      break;
    }
  }

  if (matches === 0) return 0.0;

  // Count transpositions
  let k = 0;
  for (let i = 0; i < str1.length; i++) {
    if (!str1Matches[i]) continue;
    while (!str2Matches[k]) k++;
    if (str1[i] !== str2[k]) transpositions++;
    k++;
  }

  const jaro = (matches / str1.length + matches / str2.length + (matches - transpositions / 2) / matches) / 3.0;

  // Winkler modification
  let prefix = 0;
  const maxPrefix = Math.min(4, Math.min(str1.length, str2.length));
  for (let i = 0; i < maxPrefix; i++) {
    if (str1[i] === str2[i]) prefix++;
    else break;
  }

  return jaro + (0.1 * prefix * (1 - jaro));
}

/**
 * Soundex phonetic algorithm for matching words that sound similar.
 * Useful for handling pronunciation variations and accents.
 */
export function soundex(str: string): string {
  const s = str.toUpperCase().replace(/[^A-Z]/g, '');
  if (s.length === 0) return '';

  let result = s[0];
  const mapping: Record<string, string> = {
    B: '1', F: '1', P: '1', V: '1',
    C: '2', G: '2', J: '2', K: '2', Q: '2', S: '2', X: '2', Z: '2',
    D: '3', T: '3',
    L: '4',
    M: '5', N: '5',
    R: '6',
  };

  let prevCode = mapping[s[0]] || '';
  for (let i = 1; i < s.length && result.length < 4; i++) {
    const code = mapping[s[i]] || '';
    if (code && code !== prevCode) {
      result += code;
    }
    prevCode = code;
  }

  return (result + '0000').substring(0, 4);
}

/**
 * Token-based matching - compares words individually.
 * Better for multi-word commands where word order might vary.
 */
export function tokenBasedSimilarity(str1: string, str2: string): number {
  const tokens1 = new Set(str1.toLowerCase().split(/\s+/));
  const tokens2 = new Set(str2.toLowerCase().split(/\s+/));

  if (tokens1.size === 0 && tokens2.size === 0) return 1.0;
  if (tokens1.size === 0 || tokens2.size === 0) return 0.0;

  const intersection = new Set([...tokens1].filter(x => tokens2.has(x)));
  const union = new Set([...tokens1, ...tokens2]);

  return intersection.size / union.size; // Jaccard similarity
}

/**
 * N-gram similarity - compares character sequences.
 * Good for handling typos and partial matches.
 */
export function ngramSimilarity(str1: string, str2: string, n: number = 2): number {
  if (str1 === str2) return 1.0;
  if (str1.length < n || str2.length < n) return 0.0;

  const getNgrams = (str: string): Set<string> => {
    const ngrams = new Set<string>();
    for (let i = 0; i <= str.length - n; i++) {
      ngrams.add(str.substring(i, i + n));
    }
    return ngrams;
  };

  const ngrams1 = getNgrams(str1.toLowerCase());
  const ngrams2 = getNgrams(str2.toLowerCase());

  if (ngrams1.size === 0 && ngrams2.size === 0) return 1.0;
  if (ngrams1.size === 0 || ngrams2.size === 0) return 0.0;

  const intersection = new Set([...ngrams1].filter(x => ngrams2.has(x)));
  const union = new Set([...ngrams1, ...ngrams2]);

  return intersection.size / union.size;
}

/**
 * Result from a fuzzy matching algorithm
 */
export interface FuzzyMatchResult {
  match: string | null;
  confidence: number;
  algorithm: string;
  distance?: number;
}

/**
 * Enhanced fuzzy matching using multiple algorithms.
 * Combines results from different algorithms for better accuracy.
 */
export function enhancedFuzzyMatch(
  transcript: string,
  commandList: string[],
  threshold: number = 0.5 // Lowered from 0.7 to 0.5 for better recognition
): FuzzyMatchResult {
  if (!transcript || commandList.length === 0) {
    return { match: null, confidence: 0, algorithm: 'none' };
  }

  // Try exact match first
  const exactMatch = commandList.find(cmd => cmd.toLowerCase() === transcript.toLowerCase());
  if (exactMatch) {
    return { match: exactMatch, confidence: 1.0, algorithm: 'exact' };
  }

  const results: Array<FuzzyMatchResult & { command: string }> = [];

  for (const command of commandList) {
    const normalizedCmd = command.toLowerCase();
    const normalizedTranscript = transcript.toLowerCase();

    // Calculate scores from different algorithms
    const jaroWinkler = jaroWinklerDistance(normalizedTranscript, normalizedCmd);
    const tokenSimilarity = tokenBasedSimilarity(normalizedTranscript, normalizedCmd);
    const ngramSim = ngramSimilarity(normalizedTranscript, normalizedCmd, 2);
    
    // Soundex matching (exact match on soundex code)
    const transcriptSoundex = soundex(normalizedTranscript);
    const commandSoundex = soundex(normalizedCmd);
    const soundexMatch = transcriptSoundex === commandSoundex && transcriptSoundex !== '';

    // Weighted combination of algorithms
    const combinedScore = (
      jaroWinkler * 0.4 +      // 40% weight - good for similar strings
      tokenSimilarity * 0.3 +   // 30% weight - good for word order variations
      ngramSim * 0.2 +          // 20% weight - good for typos
      (soundexMatch ? 0.1 : 0)  // 10% weight - phonetic matching
    );

    if (combinedScore >= threshold) {
      results.push({
        match: command,
        command,
        confidence: combinedScore,
        algorithm: 'enhanced',
      });
    }
  }

  if (results.length === 0) {
    return { match: null, confidence: 0, algorithm: 'enhanced' };
  }

  // Sort by confidence and return best match
  results.sort((a, b) => b.confidence - a.confidence);
  const bestMatch = results[0];

  // If multiple matches with similar confidence, it might be ambiguous
  if (results.length > 1 && results[1].confidence > bestMatch.confidence * 0.95) {
    // Very close scores - might be ambiguous
    return { match: null, confidence: bestMatch.confidence, algorithm: 'enhanced' };
  }

  return bestMatch;
}

/**
 * Find all similar commands above a threshold.
 * Useful for suggesting alternatives when a command is not recognized.
 */
export function findSimilarCommands(
  transcript: string,
  commandList: string[],
  threshold: number = 0.6,
  maxResults: number = 5
): Array<{ command: string; confidence: number }> {
  const results: Array<{ command: string; confidence: number }> = [];

  for (const command of commandList) {
    const match = enhancedFuzzyMatch(transcript, [command], threshold);
    if (match.match && match.confidence >= threshold) {
      results.push({ command: match.match, confidence: match.confidence });
    }
  }

  // Sort by confidence and return top results
  return results
    .sort((a, b) => b.confidence - a.confidence)
    .slice(0, maxResults);
}

