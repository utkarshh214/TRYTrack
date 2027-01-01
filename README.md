# TRYTrack
Intelligent Battery Custody and Dispute Resolution Platform for HackSmart 2.0

## Phase 1 • Case review preview

TRYTrack helps a reviewer trace a battery across handovers and check gaps before assigning responsibility. This version uses one fictional case. There is no login, database connection, real evidence or live tracking.

### Run locally

Use Node.js 24 and npm. From the repository root run `npm ci`, then `npm run dev`. Open the local address printed by Vite. No credentials are needed.

- **/review** shows a disputed return. A 14:15 transfer request has no receiving confirmation.
- **/passport** separates the last confirmed custodian from the last reported location.

The sample rule in `src/features/custody/record.ts` expects one chronologically ordered case. It finds the last confirmed clear observation before the first mark and highlights intervening unconfirmed transfers. It cannot determine fault. The time labels are for a single day in IST.

### Development

Create feature branches from `develop`. Run `npm run check` to execute Vitest, TypeScript and the production build before opening a pull request. Include reproduction steps and screenshots for UI changes. Use `npm run preview` to inspect the built app. Configure static hosts to serve index.html for app routes.

The UI uses React Router, Tailwind and a local badge component with shadcn configuration. Keep real credentials and personal records out of this public project. The example environment fields are reserved for future client configuration.
