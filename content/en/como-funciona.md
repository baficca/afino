# How Afino finds the note

<!-- Each block: "## title", a fig: comment naming the illustration and, when
     there is one, a live: comment with the drawer tab and the link text.
     A term: comment defines a word the text marks as [word](term:key), the
     first time it appears. -->

## When you pluck a string, what happens?

<!-- fig: string -->
<!-- term: frequency | How many times a second the wave repeats. The more repeats, the higher the note. -->
<!-- term: hertz | The unit of frequency. 1 Hz is one repeat per second. -->

When a string is plucked, it swings quickly back and forth, and that pushes the air at exactly the same pace. If we follow the middle of the string over time, it draws a wave as the string swings, and how many of those swings fit in one second is the [frequency](term:frequency), measured in [hertz (Hz)](term:hertz), and each note has its own. The open A string on a guitar, for example, does 110 a second.

## The tuner measures the sound wave

<!-- fig: samples -->
<!-- term: measurement | One reading of the air pressure, taken at a single instant. Many of them together draw the wave. -->

The microphone picks up and measures the pressure of the air reaching it at fixed intervals. We're talking, usually, about 44 or 48 thousand times a second. In the end, the only information the tuner gets is that list of [measurements](term:measurement), which here would be the dots in the drawing below.

## Did you know a single string plays several notes at once?

<!-- fig: harmonics -->
<!-- term: fundamental | The lowest frequency in the sound, the one that gives the note its name. -->
<!-- term: harmonics | Frequencies above the fundamental that sound along with it, at exact multiples of it: twice, three times, and so on. -->

Back to the open A string, for example: when plucked, the whole string vibrates at A, the [fundamental](term:fundamental), but at the same time, smaller sections of it vibrate at twice, three times, four times its frequency, and so on. These are the famous [harmonics](term:harmonics). Their mix is what makes a guitar sound different from a piano playing the exact same note. On a nylon-string guitar, for example, the second harmonic is often stronger than the fundamental.

## Why do the most common, simple tuners fail?

<!-- fig: fft -->
<!-- live: fft | See it happen live ↑ -->
<!-- term: fft | Fast Fourier transform. A method that splits a sound into its frequencies and tells how strong each one is. -->
<!-- term: octave | The jump from a note to the next one with the same name. Going up an octave doubles the frequency. -->

The best-known and simplest way to analyze an incoming sound is the [FFT](term:fft). This algorithm splits the signal into the frequencies it's made of. In a simpler tuner with an FFT behind it, the chosen note is the strongest one, and that's where the problem comes from: when the second harmonic is the strongest, the tuner ends up pointing at a note an [octave](term:octave) too high. On a guitar's low strings, that happens all the time.

## The algorithm chosen for Afino

<!-- fig: slide -->
<!-- term: cycle | One full repeat of the wave. -->
<!-- term: period | How long one cycle takes. The shorter the period, the higher the note. -->

The algorithm Afino uses under the hood is called YIN. It was created by Alain de Cheveigné and Hideki Kawahara and published in 2002 ([original paper](https://doi.org/10.1121/1.1458024)). The difference from the FFT is that it doesn't look for the strongest note: it measures how long the wave takes to repeat. It slides a copy of the wave over the original and, at each step, checks how much the two differ. When the copy lines up, the difference left is almost zero, and how far the copy slid is the length of one [cycle](term:cycle), in other words, the [period](term:period).

## So which one is the right choice?

<!-- fig: dips -->
<!-- live: yin | See this curve live ↑ -->
<!-- term: dip | A point where the curve falls close to zero, meaning the copy lines up with the wave. -->
<!-- term: threshold | The cutoff value. Only dips that go below it count. -->

If we plot the difference for every shift, we get a curve with several [dips](term:dip), because the wave also lines up after two cycles, after three, and so on. YIN takes the first dip that goes below a [threshold](term:threshold). That way, it can skip the shallow dips that come before it and the two- and three-cycle matches that come after it, which would give the wrong octave.

## What if the answer falls between two measurements?

<!-- fig: parabola -->
<!-- term: cents | A unit for tiny distances between notes. 100 cents make a semitone. -->

The perfect match almost never lands exactly on a measurement; it falls between two. YIN takes the lowest measurement in the dip and its two neighbors, fits a smooth curve through those three points, and uses the bottom of it. Without this step, the error on the high strings would reach a few [cents](term:cents).

## Okay, but how does the tuner turn that into a note?

<!-- fig: ruler -->
<!-- term: semitone | The smallest step between two notes on a piano, like from E to F. -->

Once you know how long a cycle lasts, the frequency is a division: how many cycles fit in one second. What Afino does is find the nearest note to that frequency and measure the distance to it in cents (a cent is a hundredth of a [semitone](term:semitone)). That distance is exactly what the ring up top shows.
