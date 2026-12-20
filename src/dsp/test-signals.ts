// Synthetic signals for the DSP tests.

/** Largest sample of a generated wave, leaving headroom below full scale (±1). */
const DEFAULT_AMPLITUDE = 0.5;
/** Starting phase, so the window doesn't always begin at a zero crossing. */
const DEFAULT_STARTING_PHASE = 0.7;

/**
 * A periodic wave made of the given harmonics (strengths of harmonics 1, 2,
 * 3…), scaled so it never exceeds `amplitude`.
 */
export function harmonicWave(
  frequency: number,
  harmonicStrengths: number[],
  sampleRate: number,
  length: number,
  amplitude = DEFAULT_AMPLITUDE,
  startingPhase = DEFAULT_STARTING_PHASE,
): Float32Array {
  const samples = new Float32Array(length);
  const strengthsTotal = harmonicStrengths.reduce((sum, strength) => sum + strength, 0);
  for (let index = 0; index < length; index++) {
    const phase = startingPhase + (2 * Math.PI * frequency * index) / sampleRate;
    let tone = 0;
    harmonicStrengths.forEach((strength, harmonicIndex) => {
      const harmonicNumber = harmonicIndex + 1;
      tone += strength * Math.sin(harmonicNumber * phase);
    });
    samples[index] = (tone / strengthsTotal) * amplitude;
  }
  return samples;
}

/** Adds signals sample by sample. */
export function mix(...signals: Float32Array[]): Float32Array {
  const length = signals[0]?.length ?? 0;
  const sum = new Float32Array(length);
  for (const signal of signals) {
    for (let index = 0; index < length; index++) sum[index] = (sum[index] as number) + (signal[index] as number);
  }
  return sum;
}

/** Deterministic noise in −amplitude…amplitude, so failures are reproducible. */
export function pseudoRandomNoise(amplitude: number, length: number): Float32Array {
  // Constants of a classic linear congruential generator.
  const MULTIPLIER = 1103515245;
  const INCREMENT = 12345;
  const MODULUS = 2 ** 31;
  const samples = new Float32Array(length);
  let state = 1;
  for (let index = 0; index < length; index++) {
    state = (state * MULTIPLIER + INCREMENT) % MODULUS;
    samples[index] = ((state / MODULUS) * 2 - 1) * amplitude;
  }
  return samples;
}
