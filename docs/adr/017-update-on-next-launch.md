# ADR 017 - A new version takes over on the next launch | 2026-12-22

- **Status:** Accepted
- **Area:** PWA

## Context

A deploy must reach installed apps without interrupting someone who is tuning.

## Decision

The new service worker installs in the background and waits: no `skipWaiting`, no `clientsClaim`.

## Why

A deploy must not interrupt someone who is tuning. Reloading would also delete the AudioWorklet file the open page still uses.

## Alternatives considered

- **A "new version available" prompt:** the app holds no data that could be lost, so it isn't worth interrupting.
- **The plugin's automatic reload (`autoUpdate`):** would reload mid-tuning and delete the old AudioWorklet file the open page still uses.

## Pros

- Nobody is interrupted or reloaded while tuning.
- The open page keeps the files it was loaded with.

## Cons

- After a deploy, an open app keeps the old version until all its windows are closed.
