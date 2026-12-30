# ADR 015 - Read the explanation with marked instead of our own parser | 2026-12-21

- **Status:** Accepted
- **Area:** Build

## Context

The explanation is a text file with links and glossary terms. It was first read by a small hand-written parser.

## Decision

The explanation is read with `marked`, at build time only. The project keeps only its own conventions: blocks, figure and drawer-link comments, and terms, which are validated.

## Why

Maintaining a Markdown parser is costly and is not the purpose of the project.

## Alternatives considered

- **Our own parser:** maintaining a Markdown parser is costly and is not the purpose of the project.
- **`markdown-it`:** more extensible, but larger.

## Pros

- The files stay ordinary Markdown.
- Nothing of `marked` reaches the browser.
- A badly marked term or an unknown link type fails the build.

## Cons

- One more dependency.
- The project's own conventions still need code and validation.
