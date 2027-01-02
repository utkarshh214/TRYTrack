# TRYTrack
Intelligent Battery Custody and Dispute Resolution Platform for HackSmart 2.0

## Phase 3.2 · Authenticated workspaces

Open **Supabase pilot** or visit `/pilot`. This is a private, database-backed pilot using synthetic inventory. The sample demo lives on separate routes, has role switching and resets on reload. Its cases, photos and charts do not populate Supabase. The pilot never substitutes sample records when the server fails.

### Run locally

Use Node.js 24. Copy .env.example to .env.local and enter the project URL and publishable key. Keep all secret keys outside the browser. No database password is needed.

```sh
npm ci
npm run dev
```

Open http://localhost:5173/pilot if Vite uses its default port. Configure the Supabase Auth site URL and allow the exact redirect URL for this origin and path. For other devices, use a trusted HTTPS origin. The standalone HTML is for preview and existing account sign-in. Email registration and password recovery require HTTP localhost or HTTPS. Open email links in the same browser that requested them to retain the PKCE verifier.

### Database and onboarding

The original Mumbai project already has the three SQL migrations. Do not replay them there. A fresh project requires the files under supabase/migrations in filename order. The first defines custody and receipts. The second adds five synthetic stations, membership, 155 associated packs including the original three, incidents, repairs, activity and stock audits. The third adds the scoped workspace API and replaces the pilot dispatcher. Hosted migration timestamps were assigned separately by Supabase. Compare migration names and contents before using CLI migration history tools.

Public signup collects a display name. Supabase Auth stores credentials. After email verification the first authenticated read creates a pending profile. Only an administrator can grant operational access. A display name is user-controlled, so check the verified email and account ID independently before approval. Never grant access based only on a name.

**Initial administrator only.** When ready, register and verify a trusted owner and open the pilot until the pending screen appears. The database owner must check the UUID and verified email in Auth. In the private SQL editor replace the placeholder below with that verified UUID. Expect exactly one returned code. This bootstrap is for an empty administrator roster. Do not add real identities to this repository.

```sql
with promoted as (
  update tt.people p set kind='admin',status='active',enabled=true
  from auth.users u
  where p.account=u.id and u.email_confirmed_at is not null
    and u.id='<verified-owner-uuid>'::uuid and p.status='pending'
    and not exists (select from tt.people where kind='admin' and enabled and account is not null)
  returning p.code
)
insert into tt.activity(ref,actor,action,note)
select code,code,'assignment','Owner-verified first administrator' from promoted returning actor;
```

After that, use the administrator workspace to approve the other registered account codes. Use a separate browser profile for each participant. Start with a station operator and repair technician assigned to S02 and one driver. Use the driver's **actual** code to issue B-1200, then have that driver confirm and return it. To test a different station, approve a second operator at S03. D01 and the other preset unassigned identities are test fixtures. Never share logins.

### What each role can do

| Role | Access |
|---|---|
| Driver | See assigned packs and personal receipts, accept issuance, request return, report damage or loss, submit a statement and appeal a decision |
| Station | Review its own inventory, issue or accept packs, submit audits, confirm recovery, request an exception and transfer packs for repair |
| Repair | Receive assigned station jobs, classify and record inspections and request return |
| Admin | Review network activity, decide cases, consent to returns and recoveries, and manage other profiles and assignments |

Every operation passes through public.trytrack. The database verifies the authenticated account, active role, station and permitted action. Private tt tables have no direct client grants or permissive RLS policies. The dispatcher has a fixed search path. Only the dispatcher and its public invoker are callable by authenticated clients. The activity log is append-only through the API, not immutable against a database owner. The security advisor's private-table RLS-without-policy notices are expected. Index usage needs reevaluation after actual traffic.

### Demo story and limits

Return a pack with a visible mark. The station confirms the transfer. The driver gets a receipt, the station sees an inspection hold and an incident opens. Station staff send the pack for maintenance. The technician confirms receipt, adds an inspection and requests a return. An administrator must approve before the station accepts it into charging. Evidence completeness counts visible records and cannot prove liability. Emergency approval records a decision, with custody still requiring confirmation.

The pilot polls every five seconds while visible. No offline writes. The snapshot limits receipts to 250 and activity to 500. Other lists are sized for the pilot and paginated or filtered in the client. A physical count needs at least one known serial. Unknown or foreign IDs require manual review. Evidence is text and references only. Real QR verification, file access, automatic penalties, live GPS, cost estimates and actual business outcomes are outside this implementation. Hindi control coverage is partial.

**Hinglish for judges.** Login se identity milti hai. Role aur station database decide karta hai. Driver ki request par holder change nahi hota. Receiver confirm kare tab database pack ko lock karke holder aur receipt ek transaction mein save karta hai. Agar request repeat ho, duplicate receipt nahi banti. Missing evidence ka matlab kisi ki galti prove hona nahi hai.

**Next milestone.** Use one transaction to return the discharged pack and issue its replacement. Add authorized change notifications with a polling fallback, then measure synchronization on two devices.

### Checks

Run `npm run check`, `npm run test:db`, `npx playwright install chromium` and `npm run e2e`. The browser suite requires a configured build. The CI workflow supplies dummy public settings, intercepts Auth and runs the migrations in isolated PostgreSQL via PGlite. It does not send email or create hosted accounts. Actual email delivery, recovery redirects and physical two-device operation still need real-account acceptance tests.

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

Run `npm run check` for Vitest, TypeScript and a production build. Then run `npx playwright install chromium` and `npm run e2e` for the browser suite against the built preview. Use an existing compatible executable via CHROMIUM_PATH if needed. The pull request workflow includes database and browser tests. Branch from develop and include reproduction steps for UI changes.

The frontend simulates identity, scans, confirmations and operational metrics. Hindi is partial. Reports are plain text. The example uses deterministic rules and human decisions. It does not perform image diagnosis, GPS tracking, real notifications or durable auditing. Browser memory keeps the example reproducible without a service. It cannot coordinate users on separate devices.

### Historical Phase 2 implementation plan

1. Set up Supabase Auth and station memberships. Verify role and station permissions on the server. Test row-level security with two different drivers and stations. Keep service credentials out of the client and Git.
2. Model packs, custody events, transfer requests, confirmations and receipts in PostgreSQL. In one transaction verify both distinct parties, expected holder, version, expiry and request ID. Reject stale requests and return the existing receipt on a duplicate retry. Use server time and append corrections as new events.
3. Add private evidence storage with scoped access, upload validation and retention rules. Link cases, statements, reviewer decisions, appeals and follow-ups to event IDs. Keep sample data separate.
4. Integrate the camera with a manual fallback. Treat a QR as identification only. Queue drafts in IndexedDB, surface conflicts and wait for server acceptance before showing confirmed custody. Test network loss and simultaneous approvals on two devices.
5. Measure confirmation time, unresolved gaps and case resolution time on consented pilot data. Validate any future visual comparison against labelled examples and keep final decisions with a human reviewer.

### Phase 2.5 local preview

From Admin → Simulation centre, choose the disputed handover. Replay the journey or tap 14:15. The percentage counts available checklist items with equal weight. It does not determine liability. Slide between the two illustrations to inspect the mark.

For a stock check, choose Audit station inventory. Expected IDs match both the recorded holder and location at Ballabhgarh 02. Simulate one missing scan, review the count and open a discrepancy case. Existing open cases are reused. An audit never changes custody. Scans are simulated and closing an audit clears the temporary count on the next start.

### Phase 2.6 · Local operations walkthrough

Use one tab. All examples are simulated. The two-minute confirmation window is a demo choice. The browser checks expiry at approval. Production must enforce expiry, uniqueness, role and version checks together in PostgreSQL.

- **Investigation** — Open case 024. The 100 minutes from the last clear observation to the reported mark describe the observation interval. The transfer request at 14:15 lacks confirmation. A completeness percentage counts supporting records and cannot assign blame. Use Print / Save PDF for the browser print dialog.
- **Custody conflict** — In Station choose Issue battery, enter B-1088 and check the ID. The existing holder is retained. Repeating the same conflict reuses its open verification case.
- **Recovery** — Open case 023 from Admin. Select Start recovery, then Switch to station. Open #023 from the operations queue. Enter B-1111, select condition and verify the serial. Return to Admin through the case and reopen #023. Clear packs enter charging. Damaged ones enter inspection. The downloadable report includes activity. An inventory discrepancy can start the same process after a human review.
- **Emergency return** — In a fresh demo, open Station → Emergency return. Enter B-1088 and RT-0242, document the reason and a fictional witness, and confirm the simulated paper check. No internet creates a draft. Reconnect through the station queue, switch to Admin and review the record. Approval moves the pack into inspection. A rejection leaves custody unchanged. These manual safeguards are UI attestations only.
- **Operator tools** — Press / to focus the station search. Slot numbers are illustrative, assigned by display order. Admin station counts use reported locations. Financial exposure uses the entered hypothetical replacement cost, not verified loss data.

Reload clears session records, including simulated offline drafts. No real alerts, authentication, durable records, external tracking, camera verification or cross-device locking are provided.
