<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="logo-dark.png">
  <img src="logo-light.png" alt="Afino logo" width="96">
</picture>

# Afino

A simple-to-use tuner that works offline and shows, live, how it finds the note.

**[afino.thebarba.dev](https://afino.thebarba.dev)**

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/tuner-dark.png">
  <img src="docs/images/tuner-light.png" alt="Afino showing an A2 string in tune, at 110.00 Hz and 0.0 cents" width="800">
</picture>

</div>

## ✨ What it does

- 🎯 **Tunes classical and electric guitar, cavaquinho, ukulele, and 4- or 5-string bass**, plus a chromatic mode for any other instrument.
- 👂 **Figures out the string on its own.** Just play, no need to pick anything on screen.
- 🎼 **Shows the note as a letter and in solfège** (E₂ and Mi), along with the frequency in Hz and how many cents off it is.
- 🎚️ **Lets you calibrate the reference A** between 415 and 466 Hz, for orchestras (442) or other tunings.
- 🔬 **Shows the algorithm at work**, with live charts and a side-by-side with the "obvious" approach (FFT), which gets the octave wrong on low strings.
- 📖 **Explains how it all works** in eight short steps, with animated illustrations and no formulas.
- 📴 **Works offline** and can be installed as an app (PWA).
- 🔒 **Your audio never leaves your device.** All processing happens in the browser.
- 🌗 **Light and dark themes**, following your system.
- 🇧🇷 🇬🇧 **In Portuguese and English.**

## 💡 Why

I've always been deeply into music, and I even made a living from it for a while. I've played and tried a lot of instruments, some to widen my range and others out of plain curiosity, but I never stopped to learn how to tune one by ear. I always reached for a digital tuner.

Fun fact: in all those years I never bought one of those clip-on tuners. It was always apps, and every one of them came with ads, subscriptions, or trials. Some were good, some were awful, until I got tired of the ads and the whole scene and thought: why not build a tuner? (Maybe I should've just trained my ear, haha.)

That's how Afino started. First, so I could tune without ever seeing another ad, subscription prompt, or whatever else. Second, because I caught myself asking: how does a tuner actually work?

## 🧠 How it works

Afino uses **YIN**, a pitch detection algorithm created by **Alain de Cheveigné** and **Hideki Kawahara** and published in 2002 in [*YIN, a fundamental frequency estimator for speech and music*](https://doi.org/10.1121/1.1458024). It's implemented here by hand, with no libraries.

Picking the loudest frequency in the sound often lands an octave too high on a guitar, because the second harmonic is frequently louder than the note itself. YIN instead measures how often the wave repeats. It compares the wave with shifted copies of itself, keeps the first match that's good enough, and refines the result to a precision finer than the gap between two microphone samples.

The full explanation, with illustrations, lives on the site itself, in the "How it works" section.

## 🛠️ Stack

- **TypeScript** and **Vite**, no UI framework
- **AudioWorklet** for pitch detection
- **Canvas 2D** for charts and illustrations
- **vite-plugin-pwa** for offline use
- **Vitest** for tests
- **Bun** and **Biome** for tooling

## 🚀 Running it

You need [Bun](https://bun.sh).

```sh
bun install
bun run dev
```

To build the site, set its address: `SITE_URL=https://example.com bun run build`. The other commands, and how to try it on a phone, are in [architecture](docs/architecture.md).

## 📚 Docs

- [Pitch detection](docs/pitch-detection.md): from the microphone to the note on screen.
- [Architecture](docs/architecture.md): how the code is organized and how the pages are built.
- [Technical decisions](docs/technical-decisions.md): what was chosen, and why.

## 🤝 Contributing

Found a bug? [Open an issue](https://github.com/baficca/afino/issues) with your device, browser, and instrument, and I'll fix it when I can.

Afino is a personal project, so I'm not accepting code contributions. Pull requests will be closed, but feel free to fork it and make it your own, with your own name and logo.

## 📄 License

The code is under the [MIT License](LICENSE). The fonts used on the Afino website have [their own licenses](src/assets/fonts), so be sure to read them before using the fonts.

## 🚫 Name and logo

The Afino name and logo are **not open for use** and are **not covered by the MIT License**. All rights to them are reserved. Please don't use, copy, modify, or redistribute the logo, in this or any other form, including the app icons and the copies drawn inside the code, and don't use the name for your own project or product.

If you publish something built from this code, remove the logo and give it your own name and logo. Mentioning Afino to talk about it or link to it is fine.
