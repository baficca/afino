# ADR 011 - Install button where available, home screen hint after use | 2026-12-19

- **Status:** Accepted
- **Area:** PWA

## Context

Installing is what makes offline use practical. Some browsers let a page offer it; iOS has no such API.

## Decision

- Where the browser offers installation, a discreet install button appears.
- On phones and tablets without that, the two "add to home screen" steps appear only after about a minute of tuning in total.
- Neither appears once the app is installed or the offer is dismissed.

## Why

Installing is what makes offline use practical, and the hint should reach people who actually use the tuner.

## Alternatives considered

- **Nothing:** few people would install, especially on iOS.
- **The button only:** nothing for iOS.
- **Inviting after the first full tuning or on the second visit:** replaced by time of real use.

## Pros

- Installing is offered where it can be done, including iOS through the steps.
- The hint only reaches someone who has been using the tuner.

## Cons

- On iOS and other browsers without the API, installing is still manual.
- Tuning time has to be added up and saved in `localStorage`.
