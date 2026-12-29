# daybook-ui

Web client of **Daybook**, an app to close each day: mark completed habits, plan up to three tasks for tomorrow and log what you did and learned.

Angular 22 · Angular Material (Material 3) · Signals · zoneless · runtime i18n (English / Spanish).

## Requirements

- Node.js 22+ and npm
- [daybook-service](../daybook-service) running on `http://localhost:8080`

## Run locally

```bash
npm install
npm start        # http://localhost:4200, /api is proxied to http://localhost:8080
```

## Scripts

| Command | Description |
|---|---|
| `npm start` | Dev server with API proxy (`proxy.conf.json`) |
| `npm run build` | Production build in `dist/` |
| `npm test` | Unit tests (Vitest) |

## Structure

```
src/app
├── core          auth, http interceptors, i18n, layout, profile
├── shared        API models
└── features      auth (login, register), closing, goals, habits, home, projects, settings, worklog, not-found
```

## Authentication

`AuthProvider` is a port with two planned implementations:

- `LocalAuthProvider` (current): uses the local-only endpoints of daybook-service.
- Cognito provider (pending): Amplify Auth against the Cognito user pool.

Select it with `authMode` in `src/environments`.

## Internationalisation

Texts live in `src/app/core/i18n/translations.ts`. Use the `t` pipe in templates:

```html
{{ 'home.greeting' | t: { alias: 'victor' } }}
```

The language can be changed from the user menu and is remembered in the browser.
