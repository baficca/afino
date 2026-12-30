# ADR 009 - Static site, address set at build time | 2026-12-19

- **Status:** Accepted
- **Area:** Infra

## Context

The tuner needs no server of its own. Its canonical links and hreflang links need the absolute address of the site.

## Decision

Afino is a static site. The address isn't hardcoded: the build reads it from `SITE_URL`.

## Why

The site works wherever it is served from, without changing the code.

## Alternatives considered

- **Hardcoding the address** in the code.

## Pros

- No server to write or run.
- The address is set by one variable.

## Cons

- The build fails without `SITE_URL`.
