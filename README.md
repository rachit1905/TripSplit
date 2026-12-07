# TripSplit

**TripSplit** is a responsive, real-time collaborative group trip planner and expense settlement web application built with React, Vite, Tailwind CSS, and Firebase.

Live Demo: [tripsplit-rachit.web.app](https://tripsplit-rachit.web.app)

---

## Key Features

### 1. Authentication & Invite Links
- **Email/Password & Google Sign-In**: Account creation, sign-in, and Google OAuth via Firebase Authentication (`src/components/AccountModal.jsx`).
- **Email Verification Gate**: Creating or joining trips requires a verified email (Google accounts are verified automatically; email/password users receive a verification email with resend support).
- **Shareable Invite Links (`?join=CODE`)**: Copyable join codes and invite URLs work for both signed-in and logged-out visitors—pending invite codes persist in `localStorage` across authentication and auto-open the Join modal once verified.
- **Smooth Boot Loading**: Waits for Firebase Auth, user trip list, and initial trip data before rendering the dashboard so there are no intermediate landing or empty-state flashes.

### 2. Trip Lifecycle & Access Rules
- **Create, Edit & Demo Trips**: Create trips with name, origin, destination, start/end dates, and base currency (`₹`, `$`, `€`, `£`), generating a unique `TRIPxxxx` join code and seeding 3 default round-trip stops (`Origin → Destination → Origin (Return)`). Creators can edit trip metadata anytime, or load a pre-populated **Rajasthan Heritage Road Trip** sample scenario.
- **My Trips Switcher**: Lists all trips a user created or joined (`creatorUid` / `memberUids`).
- **Leave Early & Safe Group Deletion**:
  - Any active member—including the creator/admin—can leave a trip early, recording their exit timestamp while keeping the trip in **My Trips** until all balances are settled.
  - Non-creators who have left can remove the trip from their **My Trips** list only once all settlements are complete.
  - Only the trip creator can delete a group, and only after the trip has ended (past the last stop's arrival time) and all dues are settled (batch-deleting `members`, `stops`, `expenses`, and `settlements` subcollections).

### 3. Multi-Stop Route Planning (Admin-Controlled)
- **Ordered Timeline**: Manage origin, destination, return stop, and unlimited intermediate stops (`src/components/RouteManager.jsx`).
- **Position Insertion & Travel Modes**: Insert stops at any position in the route (defaulting arrival time 1 hour after the preceding stop's arrival) and choose travel modes (`Train`, `Bus`, `Flight`, `Cab / Car`, `Bike`, `Walking`, or `None`).
- **Automatic Time Recalculation**: Reordering stops (`↑` / `↓`) recalculates sequential arrival times and clamps affected member entry/exit timestamps automatically.
- **Admin-Only Modifications**: Only trip admins (`role === 'admin'` or `creatorUid`) can add, edit, reorder, or delete stops.

### 4. Group Management & Bounded Entry/Exit Presence
- **Single Entry & Exit Window**: Each member has one entry time (`joinedAt`) and an optional exit time (`leftAt`), clamped between the first stop's arrival time and the last stop's arrival time (`src/utils/presence.js`). Active members without an early exit automatically remain present until the last stop's arrival.
- **Roles & Member Actions**: Admins can toggle `Admin` / `Member` roles (enforcing at least one admin) and remove members who are not referenced in existing expenses (`src/components/MemberManager.jsx`).

### 5. Smart Expense Splitting
- **Categories & Search**: Categorize expenses under Hotel & Stay, Food & Dining, Transport, Activities & Tickets, Shopping, or Other, with category filter pills and search by title or payer (`src/components/ExpenseTracker.jsx`).
- **Presence-Aware Participant Selection**: New expenses default to the current local time and auto-select members present at that timestamp, with manual check/uncheck overrides and a `Fixed Upfront Cost` flag.
- **Equal & Exact Splits**: Equal splits distribute remainder cents/paise deterministically so shares always sum to the total; Exact splits validate within `0.01`, display the remaining balance live, and offer a one-tap `Fill` button.
- **Double-Submit Protection**: All add/edit modals lock synchronously during submission to prevent duplicate writes on slow connections.

### 6. Settlement Engine, Analytics & Exports
- **Greedy Debt Simplification**: Computes net balances (`Paid - Consumed`) and generates the minimum number of transfers (`src/utils/settlement.js`).
- **Admin-Only Settlement Tracking**: Trip admins can toggle `Mark Settled` (with `canvas-confetti` feedback), persisted per transaction in the database; non-admins see read-only `Settled ✔` / `Pending` status (`src/components/SettlementView.jsx`).
- **Visual Analytics**: Interactive Recharts Donut Chart (spending by category) and Bar Chart (day-wise spending trend), plus a responsive **Who Paid vs Who Consumed** ledger.
- **Export Options**: Share formatted **WhatsApp** summaries or **Export CSV** containing Trip Summary, chronological Detailed Expenses (with per-member split breakdowns), Member Balances, and Settlement Transfers.

---

## Tech Stack

- **Frontend**: React 18, Vite 5
- **Styling & Icons**: Tailwind CSS 3, Lucide React, `clsx`, `tailwind-merge`
- **Backend & Hosting**: Firebase v10 (Authentication, Cloud Firestore with `onSnapshot` real-time sync, Firebase Hosting)
- **Offline Simulation**: Automatic `LocalStorage` fallback (`tripsplit_app_*`) when Firebase env keys are omitted or set to dummy values
- **Charts & Feedback**: Recharts, Canvas Confetti

---

## Project Structure

```text
├── index.html                  # App entry HTML
├── firebase.json               # Firebase Hosting config (serves dist/)
├── .firebaserc                 # Default Firebase project alias
├── .env.example                # Environment variable template
├── vite.config.js              # Vite config (dev port 3000)
└── src/
    ├── App.jsx                 # Root state, auth/boot flow, trip & member sync
    ├── firebase/config.js      # Firebase init & demo-mode detection
    ├── services/db.js          # Unified Firestore & LocalStorage service layer
    ├── context/
    │   ├── ConfirmContext.jsx  # Accessible confirmation modal provider
    │   └── ToastContext.jsx    # Toast notification provider
    ├── utils/
    │   ├── date.js             # Local datetime formatting & stop reordering math
    │   ├── presence.js         # Trip bounds, clamping & member presence checks
    │   ├── settlement.js       # Split calculation & greedy debt simplification
    │   └── demoData.js         # Sample Rajasthan trip seed data
    └── components/
        ├── LandingPage.jsx     # Public landing page & logged-out invite banner
        ├── Navbar.jsx          # Responsive header, My Trips menu & tab bar
        ├── AccountModal.jsx    # Sign-up, sign-in, Google OAuth & verification
        ├── JoinTripModal.jsx   # Join by code, Create trip & Edit trip modal
        ├── RouteManager.jsx    # Multi-stop itinerary timeline & admin controls
        ├── ExpenseTracker.jsx  # Expense ledger, filters, search & split modal
        ├── MemberManager.jsx   # Member cards, role controls & entry/exit editor
        └── SettlementView.jsx  # Settlement plan, charts, WhatsApp & CSV export
```

---

## Firestore Data Model

- `trips/{tripId}`: Trip metadata (`name`, `origin`, `destination`, `startDate`, `endDate`, `baseCurrency`, `joinCode`, `creatorUid`, `memberUids`, `leftUids`, `status`, `createdAt`, `updatedAt`)
  - `members/{memberId}`: Member profile & single presence window (`name`, `email`, `uid`, `role`, `photoURL`, `avatarColor`, `joinedAt`, `leftAt`)
  - `stops/{stopId}`: Ordered route stops (`name`, `order`, `arrivalTime`, `travelModeToNext`, `notes`, `isReturn`)
  - `expenses/{expenseId}`: Expense entries (`title`, `totalAmount`, `category`, `dateTimestamp`, `paidById`, `splitType`, `participantIds`, `exactAmounts`, `isFixedCost`)
  - `settlements/{txKey}`: Settled transfer records (`fromId`, `fromName`, `toId`, `toName`, `amount`, `markedByUid`, `settledAt`)

---

## Getting Started

### 1. Clone & Install

```bash
git clone https://github.com/rachit1905/TripSplit.git
cd TripSplit
npm install
```

### 2. Configure Firebase (Optional)

Copy `.env.example` to `.env` and fill in your Firebase Web App credentials:

```env
VITE_FIREBASE_API_KEY=your_firebase_api_key_here
VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
VITE_FIREBASE_APP_ID=your_app_id
```

> If `VITE_FIREBASE_API_KEY` is omitted or contains `Dummy`, TripSplit runs in **LocalStorage demo mode** automatically without requiring Firebase setup.

### 3. Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Starts the Vite dev server on `http://localhost:3000` |
| `npm run build` | Builds the production bundle into `dist/` |
| `npm run preview` | Previews the production build locally |

### 4. Deploy to Firebase Hosting

```bash
npm run build
npx firebase-tools deploy --only hosting
```
