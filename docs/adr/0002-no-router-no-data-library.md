# 2. No router and no data library

Status: accepted

## Context

Version one has two screens (sign-in and the day book) and one sheet for an open entry. The website made the same call in its ADR 4: every library added is one more thing to update and to explain.

## Decision

`App` holds the session token and shows the sign-in screen or the day book. The day book keeps its state in a pure reducer: the day, the selected barber, and whether the data is loading, loaded or failed. Loading is a `useEffect` with a `current` flag, so an answer for a day the owner has already left is dropped. Translations are `tr.ts` and `en.ts`, typed so a missing key fails the type check. Dates go through `Intl` with `timeZone: "Europe/Istanbul"`.

## Consequences

The whole flow can be read in a few files, and the reducer is tested without drawing a screen. There is no cache: changing day or pulling to refresh asks the server again. An offline view is planned and will need a small cache of its own; if screens multiply past four or five, a router is worth adding then.
