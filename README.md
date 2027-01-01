# TRYTrack
Intelligent Battery Custody and Dispute Resolution Platform for HackSmart 2.0

## Phase 2 · Interactive frontend

Who last acknowledged the battery? What happened after that? TRYTrack lets a reviewer answer these questions separately. All people, times, stations, photos represented by illustrations and metrics in the example are fictional. Use synthetic inputs only.

### Run locally

With Node.js 24 and npm, run these commands from the repository root.

```sh
npm ci
npm run dev
```

Open the address printed by Vite. No keys or account required. Keep the demo in one tab. Use Demo profiles to change role or reset. Refreshing clears the session, including local images. The login preview provides no access control.

### Two demos to rehearse

1. **An unexplained mark.** Open [/review](./src/features/custody/Review.tsx) by typing `/review` after the local origin. Inspect B-1042 and its 14:15 handover gap. Check `/passport` to distinguish reported location from confirmed custody. Choose **Close driver allegation** and **Confirm decision**. The transport team still has a separate T024 investigation. Switch to Rahul, open case 024 and appeal. A missing receipt does not identify who caused damage.
2. **A verified return.** Start at `/driver`. Scan B-1088 using the demo control, check the ID and request approval. Switch to station in the prompt, review and confirm. Inspect the receipt and switch back to Rahul. Repeat with a mismatched ID after resetting and check that custody stays unchanged.

Explore the station queue at `/station`, technician approvals at `/repair`, and the operations overview at `/admin`. Try `/inventory`, `/cases`, `/history` and `/login`. For static hosting later, serve index.html on direct route requests.

### How to explain the code in Hinglish

- **src/demo.ts and src/seed.ts** define shared types, sample records and transition rules. Driver ne request bheji toh status pending rahega. Doosri party ke confirm karne par hi holder badlega.
- **src/Shell.tsx** keeps shared React state. Ek hi tab mein role badalne par doosre dashboard ko wahi updated record milta hai. Refresh karoge toh sample data wapas aayega.
- **src/features/custody/record.ts** checks one time-ordered example on a single day in IST. Last clear observation aur pehli baar mark dikhne ke beech ka missing confirmation highlight hota hai. Isse fault prove nahi hota.
- **src/features/custody/investigation.ts** records evidence requests, responses, decisions and appeals. Driver ka allegation close karne ke baad bhi transport ki jaanch chal sakti hai.
- **src/main.tsx** loads heavier review and analytics views on demand. Browser routes support direct links. Hash routing supports the separately packaged local HTML demo.

### Verification and limits

Run `npm run check` for Vitest, TypeScript and a production build. Then run `npx playwright install chromium` and `npm run e2e` for the browser suite against the built preview. Use an existing compatible executable via CHROMIUM_PATH if needed. The pull request workflow runs the first check only. Branch from develop and include reproduction steps for UI changes.

The frontend simulates identity, scans, confirmations and operational metrics. Hindi is partial. Reports are plain text. The example uses deterministic rules and human decisions. It does not perform image diagnosis, GPS tracking, real notifications or durable auditing. Browser memory keeps the example reproducible without a service. It cannot coordinate users on separate devices.

### Phase 3 integration order

1. Set up Supabase Auth and station memberships. Verify role and station permissions on the server. Test row-level security with two different drivers and stations. Keep service credentials out of the client and Git.
2. Model packs, custody events, transfer requests, confirmations and receipts in PostgreSQL. In one transaction verify both distinct parties, expected holder, version, expiry and request ID. Reject stale requests and return the existing receipt on a duplicate retry. Use server time and append corrections as new events.
3. Add private evidence storage with scoped access, upload validation and retention rules. Link cases, statements, reviewer decisions, appeals and follow-ups to event IDs. Keep sample data separate.
4. Integrate the camera with a manual fallback. Treat a QR as identification only. Queue drafts in IndexedDB, surface conflicts and wait for server acceptance before showing confirmed custody. Test network loss and simultaneous approvals on two devices.
5. Measure confirmation time, unresolved gaps and case resolution time on consented pilot data. Validate any future visual comparison against labelled examples and keep final decisions with a human reviewer.
