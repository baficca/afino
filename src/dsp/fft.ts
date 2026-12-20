// Fast Fourier Transform, radix-2, written by hand.
//
// A Fourier transform rewrites a signal as a sum of sine waves: entry k of
// the result says how much of the wave that completes k cycles across the
// window is present (its amplitude and phase, as a complex number). The
// "fast" version gets there in N·log₂(N) steps instead of N², by splitting
// the window into even and odd samples over and over until only pairs are
// left, then combining the pairs back up ("butterflies").
//
// Complex numbers are kept as two parallel arrays, one for the real parts
// and one for the imaginary parts. Everything happens in place, and the
// tables are computed once per size, so the audio thread never allocates.

export interface Fft {
  readonly size: number;
  /** Replaces the signal in `real`/`imaginary` with its spectrum. */
  forward(real: Float64Array, imaginary: Float64Array): void;
  /** Replaces a spectrum in `real`/`imaginary` with the signal it came from. */
  inverse(real: Float64Array, imaginary: Float64Array): void;
}

export function isPowerOfTwo(value: number): boolean {
  return Number.isInteger(value) && value > 0 && (value & (value - 1)) === 0;
}

export function createFft(size: number): Fft {
  if (!isPowerOfTwo(size)) throw new Error(`FFT size must be a power of two, got ${size}`);

  const bitReversedIndices = computeBitReversedIndices(size);

  // The butterflies rotate values by fractions of a full turn. The angles
  // needed are k/size of a turn for k < size/2, so the cosines and sines are
  // tabulated once.
  const halfSize = size / 2;
  const cosineTable = new Float64Array(halfSize);
  const sineTable = new Float64Array(halfSize);
  for (let step = 0; step < halfSize; step++) {
    const angle = (2 * Math.PI * step) / size;
    cosineTable[step] = Math.cos(angle);
    sineTable[step] = Math.sin(angle);
  }

  /** `direction` is −1 for the forward transform and +1 for the inverse. */
  function transform(real: Float64Array, imaginary: Float64Array, direction: number) {
    if (real.length !== size || imaginary.length !== size) {
      throw new Error(`FFT expects arrays of length ${size}`);
    }
    reorderByBitReversal(real, imaginary, bitReversedIndices);

    // Combine pairs into blocks of 4, then 8, and so on up to the full size.
    for (let blockSize = 2; blockSize <= size; blockSize *= 2) {
      const halfBlock = blockSize / 2;
      const tableStride = size / blockSize;
      for (let blockStart = 0; blockStart < size; blockStart += blockSize) {
        for (let offset = 0; offset < halfBlock; offset++) {
          const tableIndex = offset * tableStride;
          const rotationReal = cosineTable[tableIndex] as number;
          const rotationImaginary = direction * (sineTable[tableIndex] as number);

          const evenIndex = blockStart + offset;
          const oddIndex = evenIndex + halfBlock;
          const oddReal = real[oddIndex] as number;
          const oddImaginary = imaginary[oddIndex] as number;
          // The odd half is rotated before being added to and subtracted from the even half.
          const rotatedOddReal = oddReal * rotationReal - oddImaginary * rotationImaginary;
          const rotatedOddImaginary = oddReal * rotationImaginary + oddImaginary * rotationReal;
          const evenReal = real[evenIndex] as number;
          const evenImaginary = imaginary[evenIndex] as number;

          real[evenIndex] = evenReal + rotatedOddReal;
          imaginary[evenIndex] = evenImaginary + rotatedOddImaginary;
          real[oddIndex] = evenReal - rotatedOddReal;
          imaginary[oddIndex] = evenImaginary - rotatedOddImaginary;
        }
      }
    }
  }

  return {
    size,
    forward(real, imaginary) {
      transform(real, imaginary, -1);
    },
    inverse(real, imaginary) {
      transform(real, imaginary, 1);
      // The round trip multiplies everything by the size; undo it here.
      for (let index = 0; index < size; index++) {
        real[index] = (real[index] as number) / size;
        imaginary[index] = (imaginary[index] as number) / size;
      }
    },
  };
}

/**
 * Splitting into even and odd samples repeatedly ends with the samples in
 * "bit-reversed" order: index 1 (001) goes to 4 (100), 3 (011) to 6 (110).
 * Reordering first lets the butterflies work on neighbouring blocks.
 */
function computeBitReversedIndices(size: number): Uint32Array {
  const bitCount = Math.log2(size);
  const indices = new Uint32Array(size);
  for (let index = 0; index < size; index++) {
    let reversed = 0;
    for (let bit = 0; bit < bitCount; bit++) {
      const bitValue = (index >> bit) & 1;
      reversed |= bitValue << (bitCount - 1 - bit);
    }
    indices[index] = reversed;
  }
  return indices;
}

function reorderByBitReversal(real: Float64Array, imaginary: Float64Array, bitReversedIndices: Uint32Array) {
  for (let index = 0; index < bitReversedIndices.length; index++) {
    const partner = bitReversedIndices[index] as number;
    // Each pair is swapped once, from its lower index.
    if (partner <= index) continue;
    swap(real, index, partner);
    swap(imaginary, index, partner);
  }
}

function swap(values: Float64Array, firstIndex: number, secondIndex: number) {
  const first = values[firstIndex] as number;
  values[firstIndex] = values[secondIndex] as number;
  values[secondIndex] = first;
}
