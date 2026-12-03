# Lendly Web

Version **1.0.2**.

Lendly is a peer-to-peer tool rental web application for Brno. Customers request a tool for 1–14 days and pay through Stripe; the payment is reserved and only charged at the handover, and lenders are paid out after the return. Lendly is a proof of concept.

This repository contains the web application (the client), an Angular single-page application. It needs the API from the [`lendly-api`](https://github.com/abdallahamleh/lendly-api) repository. How to use the system is described in the [user guide](USER-GUIDE.md).

**Live demo:** https://app-lendly-8e6q.azurewebsites.net (Stripe sandbox, no real money; available until about the end of January 2027).

## Contents

1. [Technologies](#technologies)
2. [Prerequisites](#prerequisites)
3. [Installation](#installation)
4. [Configuration](#configuration)
5. [Running the web application](#running-the-web-application)
6. [Tests and other scripts](#tests-and-other-scripts)
7. [Production build](#production-build)
8. [Project structure](#project-structure)
9. [License](#license)

## Technologies

- Angular 22 with standalone components, signals and lazily loaded routes
- Angular Material for the user interface components
- Angular Forms for validating the input on the client (the API validates it again)
- Vitest with jsdom for the tests, ESLint (angular-eslint) and Prettier for linting and formatting

## Prerequisites

Versions are the ones the system was developed and tested with.

| Tool | Version | Purpose |
|---|---|---|
| Node.js | 26.8.2, as pinned in `.nvmrc` | Builds and serves the web application. With nvm, `nvm use` selects it. |
| npm | 12.0.2 (bundled with Node.js) | Installs the dependencies. |
| The Lendly API | — | Must be installed and running on `http://localhost:3000`, as described in the README of `lendly-api`. |

## Installation

1. Install and start the API first, following the README of the `lendly-api` repository.
2. Clone this repository and install the dependencies:

   ```bash
   git clone https://github.com/abdallahamleh/lendly-web.git
   cd lendly-web
   nvm use
   npm ci
   ```

## Configuration

There is no `.env` file. The configuration is in `src/environments/environment.development.ts` (used by `npm start`) and `environment.ts` (used by `npm run build`); neither contains secrets. No change is needed for local use, unless Google sign-in runs with your own Google project.

| Setting | Development | Production | Description |
|---|---|---|---|
| `apiUrl` | `http://localhost:3000/api/v1` | `/api/v1` | Address of the API. In production, the API serves the web application on the same origin. |
| `googleClientId` | the author's client ID | the author's client ID | OAuth client ID for *Sign in with Google*. It must equal `GOOGLE_CLIENT_ID` in the API, and the site's address must be one of its authorized JavaScript origins. Replace it in both files when using your own Google project. |
| `packetaWidgetApiKey` | empty | empty | Packeta's widget key. Empty, as Packeta is mocked: six mock Z-BOXes are listed instead. |

## Running the web application

With the API running, start the development server:

```bash
npm start
```

The system is then available at `http://localhost:4200`. Payments also need `stripe listen` running, as described in the README of `lendly-api`.

## Tests and other scripts

| Command | Description |
|---|---|
| `npm test -- --watch=false` | Runs all tests once. Without `--watch=false`, the tests run again on every change. |
| `npm run test:coverage` | Runs the tests once with a coverage report. |
| `npm run lint` | Lints the code with ESLint. |
| `npm run format` / `npm run format:check` | Formats the code with Prettier, or only checks the formatting. |
| `npm run build` | Creates the production build in `dist/lendly-web/browser/`. |

The tests replace the API with Angular's HTTP testing utilities, so they need neither the API nor a database.

## Production build

`npm run build` creates the build in `dist/lendly-web/browser/`. It is not hosted separately: the deployment script in `lendly-api` copies it to the API's `public/` folder, and the API serves it on its own origin, which the SameSite=Lax session cookie requires.

## Project structure

```
src/
  app/
    core/       services that call the API, route guards, the HTTP interceptor, constants, enums, interfaces and utilities
    features/   one folder per feature, each with its pages and components
      admin/        flagged bookings and user management
      auth/         log-in, registration, password reset, email verification, Google sign-in
      bookings/     My bookings and the booking cards
      connect/      setting up payouts with Stripe
      home/         search
      items/        listing page, creating and editing listings, photos, My listings
      legal/        Terms & Privacy
      onboarding/   the one-time onboarding form
      settings/     profile, password, becoming a lender, payouts, return Z-BOX
    layout/     navigation bar and footer
    shared/     components used across features, such as the confirmation and review dialogs
    app.routes.ts   routes and their guards
  environments/ configuration, see above
public/         static files: the logo and the favicon
```

## License

MIT, see [LICENSE](LICENSE).
