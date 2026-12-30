# ADR 010 - Everything runs on the user's device | 2026-12-19

- **Status:** Accepted
- **Area:** Audio

## Context

A tuner listens to the microphone, so the sound has to be processed somewhere.

## Decision

It works directly on the device of whoever uses it: the audio is captured, analyzed, and shown there, and never leaves it.

## Why

The tuner promises that the audio stays on the device, and it has to work offline.

## Alternatives considered

None. Running on the device is the premise of the tuner.

## Pros

- The audio stays private.
- Works offline.
- No server to run.

## Cons

- Detection is limited to what the browser and the device can do in real time.
