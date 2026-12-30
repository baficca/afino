# ADR 008 - Microphone starts from a button, not on page load | 2026-12-19

- **Status:** Accepted
- **Area:** UI

## Context

Browsers keep the audio context suspended until a gesture. A permission prompt before the visitor knows what the site is gets refused, and a refusal is hard to undo.

## Decision

The tuner shows a start button, with a line saying the audio never leaves the device. When permission is already granted, any tap on the tuner starts it. When it is denied, the screen says so and explains how to allow it.

## Why

The browser needs a tap before it starts audio, and a permission asked before the visitor knows what the site is tends to be refused, which is hard to undo.

## Alternatives considered

- **Ask on page load:** for the reasons above.

## Pros

- The permission prompt comes after the visitor knows what the site is.
- The tap also lets the browser start the audio.

## Cons

- The first visit takes one click before anything is heard.
