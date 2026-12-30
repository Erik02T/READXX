/** Character Error Rate helpers for PoC 0.2. */

/** Strip whitespace / newlines / fullwidth spaces before CER. */
export function normalizeOcrText(text) {
  return String(text ?? "")
    .replace(/[\s\u3000]+/g, "")
    .replace(/[|¦]/g, "");
}

/** Levenshtein distance on Unicode code points. */
export function editDistance(a, b) {
  const s = [...a];
  const t = [...b];
  const n = s.length;
  const m = t.length;
  if (n === 0) return m;
  if (m === 0) return n;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = 0; i <= n; i++) dp[i][0] = i;
  for (let j = 0; j <= m; j++) dp[0][j] = j;
  for (let i = 1; i <= n; i++) {
    for (let j = 1; j <= m; j++) {
      const cost = s[i - 1] === t[j - 1] ? 0 : 1;
      dp[i][j] = Math.min(
        dp[i - 1][j] + 1,
        dp[i][j - 1] + 1,
        dp[i - 1][j - 1] + cost,
      );
    }
  }
  return dp[n][m];
}

/**
 * CER = edit_distance / max(1, |reference|)
 * Returns { cer, distance, refLen, hypLen, reference, hypothesis }
 */
export function characterErrorRate(reference, hypothesis) {
  const ref = normalizeOcrText(reference);
  const hyp = normalizeOcrText(hypothesis);
  const distance = editDistance(ref, hyp);
  const refLen = [...ref].length;
  const cer = distance / Math.max(1, refLen);
  return {
    cer,
    distance,
    refLen,
    hypLen: [...hyp].length,
    reference: ref,
    hypothesis: hyp,
  };
}
