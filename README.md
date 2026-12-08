# TripSplit

> **Plan routes • Split fairly • Settle simply**

**TripSplit** is a responsive, real-time collaborative group trip planner, presence tracker, and smart expense settlement engine built with React, Vite, Tailwind CSS, and Firebase.

- **Live Deployed App:** [https://tripsplit-rachit.web.app](https://tripsplit-rachit.web.app)
- **Chosen Vertical:** **Collaborative Group Travel Planning & Smart Expense Settlement** *(Built for the GDG IIT Patna × Hack2Skill **TripSplit** Problem Statement)*

---

## Table of Contents

- [Overview & Why TripSplit](#overview--why-tripsplit)
- [Chosen Vertical & Problem Statement Alignment](#chosen-vertical--problem-statement-alignment)
- [Approach & Core Logic](#approach--core-logic)
  - [1. Bounded Presence, Late Joiner & Early Exit Logic](#1-bounded-presence-late-joiner--early-exit-logic)
  - [2. Exact Cent/Paise Expense Splitting & Debt Simplification](#2-exact-centpaise-expense-splitting--debt-simplification)
  - [3. Collaborative Multi-Stop Routing & Stay Duration Math](#3-collaborative-multi-stop-routing--stay-duration-math)
  - [4. Pre-Invited Email Profile Sync & Duplicate-Name Disambiguation](#4-pre-invited-email-profile-sync--duplicate-name-disambiguation)
- [How the Solution Works](#how-the-solution-works)
- [Feature Inventory (Core + Extra Differentiators)](#feature-inventory-core--extra-differentiators)
- [Evaluation Criteria Alignment](#evaluation-criteria-alignment)
  - [Code Quality](#code-quality--structure-readability-maintainability)
  - [Security](#security--safe-and-responsible-implementation)
  - [Efficiency](#efficiency--optimal-use-of-resources)
  - [Testing](#testing--validation-of-functionality)
  - [Accessibility](#accessibility--inclusive-and-usable-design)
  - [Problem Statement Alignment](#problem-statement-alignment)
- [Assumptions & Known Limitations](#assumptions--known-limitations)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Getting Started & Environment Variables](#getting-started--environment-variables)
- [Available Scripts & Deployment](#available-scripts--deployment)

---

## Overview & Why TripSplit

Group trips break down around two friction points: **changing itineraries** and **unfair shared expenses** when members join late, leave early, or share expenses across sub-groups. Generic expense trackers assume everyone attended every moment of the trip, while generic itinerary apps ignore money.

**TripSplit unifies route planning and financial settlement into a single real-time model**:

1. **Time-Bounded Presence:** Expense eligibility is anchored dynamically to the route's actual start (`first stop arrivalTime`) and end (`last stop departureTime || arrivalTime`).
2. **Fair, Zero-Drift Math:** All expense splits run in integer minor units (cents/paise) to avoid floating-point rounding drift, then run through a greedy 2-pointer debt simplifier to minimize payouts.
3. **Zero-Friction Collaboration:** Invited members added manually by email automatically bind their Firebase Auth profile when they join with a `TRIPxxxx` code, while a zero-config LocalStorage simulation fallback lets evaluators test the full workflow locally without Firebase credentials.

---

## Chosen Vertical & Problem Statement Alignment

- **Chosen Vertical:** **Collaborative Group Travel Planning & Smart Expense Settlement**
- **Hackathon Specification:** GDG IIT Patna × Hack2Skill — *TripSplit: Build and Deploy a Collaborative Group Trip Planner with Multi-Stop Routes and Smart Expense Settlement* (Core Requirements 4.1–4.7, Edge Cases Section 5, Extra Features Section 6, Technical Guidelines Section 7, Deliverables Section 8).

| Hackathon Requirement / Edge Case | TripSplit Implementation |
| --- | --- |
| **Trip Creation, Currency & Codes** | Generates `TRIPxxxx` join codes, supports `₹`, `$`, `€`, `£`, seeds a 3-stop round trip (`Origin → Destination → Origin (Return)`), and remembers each user's active trip per UID in `localStorage`. |
| **Late Joiner & Early Exit** | Records `joinedAt` and optional `leftAt` within route bounds; auto-filters eligible participants on expenses recorded at timestamp $t$ via `isMemberPresentAt`. |
| **All-Members-Leave Auto-End** | Detects when all participating account UIDs have left (`areAllMembersLeft`) and automatically transitions the trip to `status: 'ended'`. |
| **Edit Trip Dates Shifting** | Editing trip details updates stop dates (`shiftDateTimeByDays` / `setDatePartPreservingTime`) and re-anchors member presence while preserving offsets (`clampMemberDatesToBounds`). |
| **Reordering Stops & Stay Duration** | Supports multi-stop insertion, up/down reordering (`recalculateReorderedStops`), `departureTime`, and live `Stay Duration` (`formatDuration`). |
| **Duplicate Member Names** | Disambiguates matching display names with `(You)` / `(<email>)` via `formatMemberDisplayName` & `buildMemberDisplayNameMap` in UI, CSV, and WhatsApp summaries. |
| **Tiny Pie Slice Visibility** | Category spending chart sets `minAngle={8}` on Recharts `<Pie>` and renders a closed `360°` borderless ring when all spend falls in one category. |
| **Safe Trip Deletion Rules** | Regular non-admin members can **Leave** early (`Left` badge preserved in **My Trips**); only trip admins can permanently **Delete** a trip, and only after trip end (`hasTripEnded`) and full settlement (`areAllSettlementsDone`). |

---

## Approach & Core Logic

### 1. Bounded Presence, Late Joiner & Early Exit Logic

Implemented cleanly in [`src/utils/presence.js`](src/utils/presence.js):

- **Trip Time Bounds (`getTripTimeBounds`):** Computes `minEntryMs` from the first stop's `arrivalTime` and `maxExitMs` from the last stop's `departureTime || arrivalTime` (falling back safely to trip metadata dates when needed). Whenever stops are added, edited, reordered, or deleted, every member's `joinedAt` and `leftAt` timestamps are validated and clamped cleanly within `[minEntryMs, maxExitMs]` using `clampTimestampToBounds` and offset-preserving `clampMemberDatesToBounds`.
- **Entry & Exit Windows (`getMemberEntryExit`):** Resolves each member's active attendance window (keeping `leftAt` bounded within `[minEntryMs, maxExitMs]`) while retaining read fallback support for legacy `intervals` records.
- **Timestamp Attendance Check (`isMemberPresentAt`):** When logging or editing an expense at a given timestamp, `isMemberPresentAt` checks which members fall inside their active presence interval. Matching members are pre-checked automatically, with manual override checkboxes so payers can always include or exclude specific individuals.
- **Member Lifecycle Badges (`getMemberLifecycleStatus`):** Evaluates member state against current time and trip completion:
  - Displays `Yet to Start`, `Active`, or `Left` during upcoming/active trips.
  - Automatically hides individual active badges once `hasTripEnded` or `status === 'ended'` applies, preventing visual noise on completed trips.
  - Triggers automatic trip completion (`status: 'ended'`) when `areAllMembersLeft` confirms every participating account UID has left.

### 2. Exact Cent/Paise Expense Splitting & Debt Simplification

Implemented cleanly in [`src/utils/settlement.js`](src/utils/settlement.js):

- **Exact Integer Arithmetic (`calculateSplits`):**
  - Eliminates IEEE-754 floating-point penny drift by converting amounts into integer minor units (cents/paise).
  - Divides into equal base minor-unit shares and assigns remainder units deterministically across participants so the sum of split shares always equals the exact expense total to the cent/paise.
- **Net Balance Aggregation (`computeTripSummary`):**
  - Iterates over trip expenses, aggregating total paid, total share owed, signed net balance per member, and category spending totals.
- **Greedy 2-Pointer Debt Simplification:**
  - Separates members with net negative balances (**debtors**) from net positive balances (**creditors**), sorts both lists descending by minor-unit magnitude, and greedily matches the largest debtor with the largest creditor (`min(|debt|, credit)`).
  - Reduces an $N$-member graph of bilateral IOUs down to at most $N - 1$ minimal settlement transfers.
- **Deterministic Settlement Tracking (`getTransactionKey` & `areAllSettlementsDone`):**
  - Generates deterministic keys from each paired debtor, creditor, and transfer amount so settlement toggles survive recomputations cleanly and allow trip admins to confirm all transfers are resolved (`areAllSettlementsDone`) before permitting permanent trip deletion.

### 3. Collaborative Multi-Stop Routing & Stay Duration Math

Implemented in [`src/utils/date.js`](src/utils/date.js) and [`src/components/RouteManager.jsx`](src/components/RouteManager.jsx):

- **Shared Itinerary Ownership:** Any trip member can add stops at arbitrary positions, edit stop details, record both `arrivalTime` and `departureTime`, and reorder stops—ensuring groups aren't bottlenecked on a single admin while on the road.
- **Travel Modes:** Supports `Train`, `Bus`, `Flight`, `Cab / Car`, `Bike`, `Walking`, and `Other`.
- **Live Stay Duration (`formatDuration`):** Automatically computes and renders how long the group spends at each intermediate stop between `arrivalTime` and `departureTime`.
- **Sequential Recalculation (`recalculateReorderedStops`):** When stops are reordered (`↑` / `↓`), preserves each stop's stay duration and shifts sequential arrival/departure timestamps along the new sequence, then clamps affected member windows accordingly.

### 4. Pre-Invited Email Profile Sync & Duplicate-Name Disambiguation

Implemented across [`src/App.jsx`](src/App.jsx), [`src/components/MemberManager.jsx`](src/components/MemberManager.jsx), and [`src/utils/presence.js`](src/utils/presence.js):

- **Mandatory Email & Duplicate Prevention:** Adding a member manually requires an email address and blocks duplicate emails within the same trip, guaranteeing an unambiguous identity anchor.
- **Automatic Join-Code Account Binding (`handleJoinTripWithCode`):** When an invited friend joins later using the `TRIPxxxx` code, TripSplit checks existing manually added, unlinked member documents matching by normalized email. On match, it atomically syncs the user's Firebase Auth `uid`, `name`, `email`, and `photoURL` onto that existing member record while preserving their original `id`, `role`, and pre-configured `joinedAt` date.
- **Duplicate Display Name Disambiguation (`formatMemberDisplayName` & `buildMemberDisplayNameMap`):**
  - If two trip members share the same name (e.g., two `"Rachit"`s), UI selectors and cards render `Name (You)` for the signed-in user and `Name (<email>)` for colliding peers.
  - Exported CSV reports and WhatsApp settlement messages consistently preserve `Name (<email>)` so external recipients can always distinguish identically named members.

---

## How the Solution Works

```
┌──────────────────────────────────────────────────────────────────────┐
│                        React 18 + Tailwind UI                        │
│  LandingPage ─ My Trips Sidebar ─ RouteManager ─ ExpenseTracker      │
│  SettlementView (React.lazy) ─ MemberManager ─ Account / Join Modals │
└───────────────────────────────┬──────────────────────────────────────┘
                                │
                 ┌──────────────┴──────────────┐
                 ▼                             ▼
┌─────────────────────────────────┐  ┌─────────────────────────────────┐
│ Pure Domain Logic (src/utils/)  │  │ Unified Persistence Service     │
│ • presence.js (windows & roles) │  │ (src/services/db.js)            │
│ • settlement.js (cents & 2-ptr) │  ├─────────────────────────────────┤
│ • date.js (routing & durations) │  │ Mode A: Firebase Auth + Cloud   │
│ • clipboard.js (execCommand)    │  │         Firestore (onSnapshot)  │
│ • useModalFocusTrap.js (a11y)   │  │ Mode B: LocalStorage Demo Engine│
└─────────────────────────────────┘  └─────────────────────────────────┘
```

1. **Initialization & Active Session Persistence:**
   - Upon load, [`src/App.jsx`](src/App.jsx) attaches Firebase Auth state listeners (or restores the LocalStorage demo profile if Firebase configuration keys are not supplied).
   - Dual trip listeners (`creatorReady` and `memberReady`) synchronize trips where the user is either the creator or a participant via `onSnapshot`, waiting until both queries resolve before hydrating the active dashboard to eliminate partial-state UI flickers.
   - Each authenticated UID remembers its last active trip across browser reloads via `localStorage` (`tripsplit_active_trip_<uid>`).
2. **Document Schema (Firestore & LocalStorage):**
   - Root trip records (`trips`) store trip metadata (`creatorUid`, dates, currency, join code, and completion `status`).
   - Four nested subcollections isolate domain writes:
     - `members` — participant identity (`uid`, `name`, `email`, `photoURL`), `role` (`'admin'` | `'member'`), and attendance timestamps (`joinedAt`, `leftAt`).
     - `stops` — sequential route stops with `arrivalTime`, `departureTime`, and selected travel mode.
     - `expenses` — amount, category, timestamp, payer, participant selections, and creator attribution (`createdByUid`, `createdByName`).
     - `settlements` — payment completion flags keyed deterministically by `getTransactionKey`.
3. **Interactive Workflows & Real-Time Updates:**
   - Any collaborator updating stops, adding/editing expenses, or toggling settled payments immediately triggers live snapshot updates across all open tabs and devices.
   - Trip admins (`isUserTripAdmin`) can delete a trip only after the trip has ended (`hasTripEnded`) and every settlement item is cleared (`areAllSettlementsDone`), executing a batched delete across `members`, `stops`, `expenses`, and `settlements` before removing the parent trip document.

---

## Feature Inventory (Core + Extra Differentiators)

### Core Features (Required Specification)

- **Trip Lifecycle Management:** Create, edit (syncing stop dates & member windows), join via `TRIPxxxx` code, leave early (`leftAt`), and post-settlement admin delete.
- **Multi-Stop Itinerary & Travel Modes:** Sequential timeline with stop insertion, up/down reordering, `arrivalTime` + `departureTime`, stay duration calculation, and 7 travel modes (`Train`, `Bus`, `Flight`, `Cab / Car`, `Bike`, `Walking`, `Other`).
- **Presence-Aware Expense Tracking:** Timestamp-driven auto-selection of present members with manual overrides, multi-currency formatting (`formatCurrencyAmount`), and edit/delete support.
- **Smart Debt Simplification:** Exact minor-unit splits + greedy 2-pointer minimal transfer set + interactive mark-settled tracking (`canvas-confetti` celebration on 100% settlement).
- **Analytics & Sharing:** Interactive Recharts spending breakdown by category, CSV ledger download, and formatted WhatsApp share message.

### Extra Value-Add Features Implemented

1. **Zero-Config LocalStorage Demo Mode & One-Click Sample Trip ([`src/utils/demoData.js`](src/utils/demoData.js)):** Automatic fallback when Firebase env vars aren't configured plus a one-click **Rajasthan Heritage Road Trip** scenario populated with realistic stops, members, late joiner/early exit timestamps, and sample expenses.
2. **Pre-Invited Email Profile Auto-Linking:** Manually invited members created with an email automatically merge into their real Firebase Auth profile (`uid`, `name`, `photoURL`) the moment they join via `TRIPxxxx`, preserving pre-assigned dates and role.
3. **Expense Ownership & Audited Permissions:** Expenses persist `createdByUid` and `createdByName`, default **Paid By** to the signed-in user, display an `Added by` indicator alongside `Paid by`, and restrict edit/delete actions strictly to the expense creator or a trip admin.
4. **Member Lifecycle Status Badges & All-Left Auto-End:** Dynamic `Yet to Start` / `Active` / `Left` badges (automatically hidden after trip end) plus automatic trip ending when every participant leaves (`areAllMembersLeft`).
5. **Duplicate-Name Disambiguation Everywhere:** Consistent `Name (You)` / `Name (<email>)` labels across dropdowns, member cards, settlements, CSV exports, and WhatsApp shares.
6. **Accessible Mobile-Safe Copy Feedback ([`src/utils/clipboard.js`](src/utils/clipboard.js)):** Primary `navigator.clipboard.writeText` with an automatic off-screen `<textarea>` + `document.execCommand('copy')` fallback for restricted mobile WebViews or non-HTTPS local origins.
7. **Borderless Recharts Donut Chart Tuning:** Custom `minAngle={8}` ensures tiny expense categories stay visible/interactive alongside huge categories, and single-category ledgers close cleanly into a full `360°` ring.
8. **Skeleton Hydration & Custom Dialog Architecture:** `BootSkeleton` and `TripContentSkeleton` eliminate layout pop-in, while [`ConfirmContext.jsx`](src/context/ConfirmContext.jsx) and [`ToastContext.jsx`](src/context/ToastContext.jsx) replace intrusive native browser alerts.

---

## Evaluation Criteria Alignment

### Code Quality — Structure, Readability, Maintainability

- **Strict Separation of Concerns:** All math, date manipulation, and presence rules are isolated into pure, side-effect-free modules inside [`src/utils/`](src/utils/) (`settlement.js`, `presence.js`, `date.js`, `clipboard.js`, `useModalFocusTrap.js`), completely decoupled from UI rendering (`src/components/`) and Firebase I/O (`src/services/db.js`).
- **Maintainable Component Boundaries:** Each workspace workflow (`RouteManager`, `ExpenseTracker`, `MemberManager`, `SettlementView`, `JoinTripModal`, `AccountModal`, `Navbar`, `LandingPage`) owns focused view logic while sharing centralized modal confirmation (`ConfirmContext`) and feedback (`ToastContext`) providers.
- **Deterministic Helpers:** Reused utility helpers (`formatCurrencyAmount`, `formatMemberDisplayName`, `clampTimestampToBounds`, `getTripTimeBounds`) prevent duplicated arithmetic across UI cards, CSV exporters, and summary banners.

### Security — Safe and Responsible Implementation

- **Zero Exposed Secrets:** Firebase client config keys are injected strictly at build/runtime via Vite `import.meta.env` from `.env` (gitignored via `.gitignore`), with a safe template in [`.env.example`](.env.example). Live deployment pairs public Firebase config with Firebase Console security policies and Google Cloud API HTTP-referrer restrictions.
- **Role & Ownership Guards:**
  - `isUserTripAdmin` gates trip deletion, metadata editing, and member management to authenticated admins (`creatorUid` or promoted `'admin'`).
  - Expense editing and deletion are gated strictly to the expense creator (`createdByUid`) or a trip admin (`isUserTripAdmin`), blocking unauthorized edits or deletions by non-creator peers.
  - Permanent trip deletion is blocked until **both** `hasTripEnded` and `areAllSettlementsDone` evaluate true, preventing premature destruction of active ledgers.
- **Identity & Data Hygiene:** Duplicate emails are blocked when adding members; leaving a trip preserves unsettled ledger history rather than stripping financial attribution; joining via code validates existing email records cleanly before profile merge.
- **Honesty Caveat:** A `firestore.rules` file is not committed directly in this repository; server-side Firestore security rules are configured directly in the Firebase Console (see [Assumptions & Known Limitations](#assumptions--known-limitations)).

### Efficiency — Optimal Use of Resources

- **Route-Based Code Splitting (`React.lazy`):** Heavy data-visualization dependencies (`recharts` and `canvas-confetti` inside [`SettlementView.jsx`](src/components/SettlementView.jsx)) are lazy-loaded only when users switch to the Settlements tab—keeping the initial app download fast.
- **Manual Vendor Chunking ([`vite.config.js`](vite.config.js)):** Separates long-lived third-party dependencies (`vendor-react`, `vendor-firebase`) from fast-changing application code for optimal browser caching.
- **Verified Production Build Output (`npm run build`):** Built cleanly across **2,135 modules** in **11.75s**:
  - `dist/index.html` — `1.02 kB` (`0.59 kB` gzip)
  - `dist/assets/index-*.css` — `44.98 kB` (`7.71 kB` gzip)
  - `dist/assets/vendor-react-*.js` — `141.96 kB` (`45.49 kB` gzip)
  - `dist/assets/index-*.js` (main entry) — `173.39 kB` (`42.02 kB` gzip)
  - `dist/assets/SettlementView-*.js` (lazy chunk) — `440.65 kB` (`120.40 kB` gzip)
  - `dist/assets/vendor-firebase-*.js` — `457.29 kB` (`106.96 kB` gzip)
- **Snapshot Gating & Batch Writes:** Synchronizes `creatorReady && memberReady` snapshot readiness to prevent wasted double-renders, persists active trip IDs per user in `localStorage`, and deletes subcollections using batched writes.

### Testing — Validation of Functionality

- **Production Bundle Verification:** Executed `npm run build` (`vite build`) after the final application source edits—passing cleanly with exit code `0` (`✓ 2135 modules transformed` in `11.75s`).
- **Interactive Two-Account End-to-End QA (Pre-Final Polish):** Conducted live interactive browser QA across both **Desktop (`1280×800`)** and **Mobile (`375×812`)** viewports alongside algorithmic checks during feature development, verifying:
  - Creating trips, editing dates & clamping member windows, loading demo data, adding/reordering stops with stay durations, pre-inviting members by email, joining via `TRIPxxxx` code with automatic email profile sync across two accounts, logging presence-filtered expenses, verifying greedy 2-pointer settlements + mark-settled persistence + CSV/WhatsApp exports, leaving early, auto-ending when all leave, and admin-only post-settlement trip deletion.
- **Transparency Note on Automated Suites:** While `package.json` includes a `"lint"` script entry, `eslint` and automated test frameworks (such as Vitest or Jest) are not installed in `devDependencies`; verification relies on the post-edit Vite production build plus the interactive browser QA and calculation checks performed during feature implementation.

### Accessibility — Inclusive and Usable Design

- **Modal Keyboard Focus Trapping ([`src/utils/useModalFocusTrap.js`](src/utils/useModalFocusTrap.js)):** Reusable React hook places initial focus inside the open dialog, traps `Tab` / `Shift+Tab` keyboard cycling within the container, and restores focus to the triggering element upon close (integrated with modals including [`AccountModal.jsx`](src/components/AccountModal.jsx), [`JoinTripModal.jsx`](src/components/JoinTripModal.jsx), and [`ConfirmContext.jsx`](src/context/ConfirmContext.jsx)).
- **Explicit Semantic Form Controls:** Input fields pair explicit `<label htmlFor>` / `id` bindings; expense participant selection uses native `<label>`-wrapped `<input type="checkbox">` controls for reliable screen-reader and keyboard toggling.
- **Visual Contrast & Focus Visibility:** Updated subtle helper and metadata text (`gray-500` / `gray-600`) to improve text contrast, with clear `focus:ring-2` keyboard focus rings on interactive buttons, inputs, tabs, and navigation controls across desktop and mobile viewports.

### Problem Statement Alignment

- Directly addresses all core sections of the TripSplit prompt without scope bloat: multi-stop routing (`RouteManager`), dynamic late-joiner/early-exit attendance (`presence.js`), zero-drift integer splitting & debt minimization (`settlement.js`), real-time multi-user sync (`db.js`), email-linked invite onboarding (`App.jsx`), and live deployment on Firebase Hosting (`https://tripsplit-rachit.web.app`).

---

## Assumptions & Known Limitations

1. **Single Continuous Entry/Exit Window per Member:** Each member currently uses one continuous `[joinedAt, leftAt]` presence interval per trip (though `presence.js` preserves a read fallback for legacy multi-interval `intervals` arrays).
2. **Collaborative Route Editing Trust Model:** All active members can add, edit, and reorder stops in `RouteManager.jsx` so groups can adapt plans dynamically; expense mutations remain ownership-gated (`createdByUid` or trip admin), and destructive trip deletion remains strictly admin-only after end + settlement.
3. **Sequential Batch Updates on Route Reordering:** Reordering stops writes recalculated positions via client-computed batched writes (`writeBatch`) rather than an atomic Firestore `runTransaction`; near-simultaneous route reorders by two users could observe last-write-wins ordering, whereas adding new expenses creates independent `addDoc` documents safely.
4. **Firebase Console Rules & Legacy Join Code Lookup:** Firestore Security Rules live in the Firebase Console rather than a committed `firestore.rules` file, and `findTripByJoinCode` in `src/services/db.js` retains a collection-read fallback path for compatibility with legacy join codes.
5. **LocalStorage Demo Mode Scope:** Running the app locally without `.env` Firebase credentials runs identically in UI and math logic via LocalStorage simulation (`src/services/db.js`), scoped to the local browser instance rather than cross-device cloud sync.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| **Frontend Framework** | React `^18.3.1`, Vite |
| **Styling & Icons** | Tailwind CSS, `clsx`, `tailwind-merge`, `lucide-react ^0.395.0` |
| **Data Visualization & FX** | `recharts ^2.12.7`, `canvas-confetti ^1.9.3` |
| **Backend & Hosting** | Firebase (`^10.12.2` — Auth, Cloud Firestore), Firebase Hosting |
| **Offline / No-Key Demo** | Built-in `localStorage` simulation engine in `src/services/db.js` |

---

## Project Structure

```text
├── .env.example                     # Firebase environment variable template
├── .firebaserc                      # Firebase project alias configuration
├── firebase.json                    # Firebase Hosting build output & SPA rewrites
├── index.html                       # Document shell & title
├── package.json                     # Dependencies and npm scripts
├── tailwind.config.js               # Tailwind theme extensions (brand palette)
├── vite.config.js                   # Dev server (port 3000) & vendor manualChunks
└── src/
    ├── App.jsx                      # App shell, Auth hydration, sync gating & modals
    ├── main.jsx                     # React root mount
    ├── index.css                    # Tailwind directives & base styles
    ├── firebase/
    │   └── config.js                # Firebase app, Auth & Firestore init
    ├── services/
    │   └── db.js                    # Dual-mode Firestore (onSnapshot) + LocalStorage engine
    ├── context/
    │   ├── ConfirmContext.jsx       # Accessible confirmation dialog provider
    │   └── ToastContext.jsx         # Non-blocking toast notification provider
    ├── components/
    │   ├── LandingPage.jsx          # Hero onboarding, demo loader & walkthrough
    │   ├── Navbar.jsx               # Responsive nav, My Trips switcher & share trigger
    │   ├── AccountModal.jsx         # Authentication, profile & sign-out modal
    │   ├── JoinTripModal.jsx        # TRIPxxxx code join flow & profile onboarding
    │   ├── RouteManager.jsx         # Collaborative itinerary timeline & stay durations
    │   ├── ExpenseTracker.jsx       # Expense form, timestamp attendance filter & ledger
    │   ├── MemberManager.jsx        # Member roster, email invites, lifecycle & leave/delete
    │   └── SettlementView.jsx       # Lazy-loaded settlements, Recharts pie, CSV & WhatsApp
    └── utils/
        ├── settlement.js            # Integer cent/paise splits & 2-pointer debt simplification
        ├── presence.js              # Bounded windows, attendance filter, roles & name disambig.
        ├── date.js                  # Chronological stop math, stay duration & formatters
        ├── demoData.js              # Rajasthan Heritage Road Trip seed data
        ├── clipboard.js             # Clipboard API + execCommand mobile fallback
        └── useModalFocusTrap.js     # Reusable WCAG modal focus trap & restore hook
```

---

## Getting Started & Environment Variables

### Prerequisites

- **Node.js** `18+` and **npm**

### Local Setup

1. **Install dependencies:**
   ```bash
   npm install
   ```
2. **Configure environment variables (optional):**
   - Copy `.env.example` to `.env` and populate your Firebase Web App credentials (read by `src/firebase/config.js` via Vite `import.meta.env`).
   - **Running without `.env`:** If Firebase environment variables are omitted, TripSplit automatically switches to its built-in **LocalStorage Simulation Mode** so every core UI and expense-splitting flow runs locally in the browser.
3. **Start the development server:**
   ```bash
   npm run dev
   ```
   Opens at `http://localhost:3000` (configured in `vite.config.js`).

---

## Available Scripts & Deployment

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite development server on port `3000`. |
| `npm run build` | Creates an optimized production bundle in `dist/` with vendor & lazy route splitting. |
| `npm run preview` | Serves the production `dist/` build locally for verification. |
| `npm run lint` | Configured lint script entry in `package.json` (`eslint` must be installed separately to execute). |

### Firebase Hosting Deployment

```bash
npm run build
npx firebase-tools deploy --only hosting
```
