# 🐪 TripSplit — Collaborative Group Trip Planner & Smart Expense Settlement Engine

**TripSplit** is a feature-rich, collaborative group trip planner designed for complex multi-stop routes, flexible multi-interval participation (late joiners, early exits, and re-joining), and automated debt-simplified expense settlement.

---

## ✨ Key Features & Capabilities

### 1. 🗺️ Multi-Stop Route Planning
- Support for origin, destination, and **unlimited intermediate stops** (e.g., Delhi ➔ Jaipur ➔ Ajmer ➔ Pushkar ➔ Udaipur).
- Easily add, remove, edit, and reorder stops mid-trip.
- **Travel Mode Selector**: Choose between **Train, Bus, Flight, Cab/Car, Bike, and Walking** for every consecutive leg of the journey.
- Detailed stay duration, arrival/departure timestamps, and stop notes.

### 2. 👥 Collaborative Group & Multi-Interval Presence
- **Multi-Join / Leave Intervals**: Unlike rigid systems where a guest joins once and leaves once, **TripSplit allows guests to join and leave multiple times** over the course of a trip.
- **Roles**: Trip Admins (manage members and route/settings) vs. Members.
- **Smart Expense Auto-Suggestion**: When recording an expense, the app automatically detects who was present on that date using their intervals.
- **Manual Override**: Admins can explicitly include or exclude any member (e.g. charging a left member for a pre-booked hotel or fixed upfront cost).

### 3. 💸 Smart Expense Tracking & Settlement
- Categories: Hotel & Stay, Food & Dining, Transport, Activities, Shopping, and Other.
- **Split Types**: Equal split among selected participants and Exact amounts per person.
- **Zero-Loss Rounding**: Automatic cent/paise distribution ensures split amounts add up **exactly** to the expense total.
- **Debt Simplification (Greedy Algorithm)**: Automatically calculates net running balances and generates a minimized transaction settlement plan (eliminating circular debts like $A \to B \to C \to A$).
- **Interactive Settlement**: "Mark Settled" toggles with festive celebratory confetti and WhatsApp summary export.

---

## 🛠️ Tech Stack

- **Frontend**: React.js (Vite template for ultra-fast performance)
- **Styling**: Tailwind CSS & Lucide Icons
- **Realtime Database**: Firebase Firestore (`onSnapshot` real-time sync listeners) + LocalStorage offline fallback
- **Authentication**: Firebase Auth (Email / Password)
- **Data Visualization**: Recharts (Pie/Donut charts & Bar charts)
- **Celebration**: Canvas Confetti

---

## ⚙️ Setup & Installation Guide

1. **Clone Repository & Install Dependencies**:
   ```bash
   git clone https://github.com/your-username/tripsplit.git
   cd "TripWars Travel Planning Website"
   npm install
   ```

2. **Configure Environment Variables**:
   Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
   Fill in your Firebase project credentials in `.env`:
   ```env
   VITE_FIREBASE_API_KEY=your_firebase_api_key_here
   VITE_FIREBASE_AUTH_DOMAIN=your_project_id.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project_id.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_messaging_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
   *(Note: If Firebase keys are not provided, the app automatically runs on a robust LocalStorage simulation mode so evaluators can test instantly without any setup friction).*

3. **Run Development Server**:
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000` in your browser.

4. **Build for Production**:
   ```bash
   npm run build
   ```

---

## 🐪 Quick Evaluation: Sample Rajasthan Trip Scenario

To test all core requirements instantly:
1. Click the orange **"Load Demo Trip"** button in the top navigation bar.
2. This instantly loads the **"Rajasthan Heritage Road Trip"** demo scenario (Delhi ➔ Jaipur ➔ Ajmer ➔ Pushkar ➔ Udaipur) with 4 members (Aman, Riya, Karan, and Neha who joins late on Day 4), fixed hotel bookings, scooter rentals, and category breakdown.
3. Explore the **Route & Stops**, **Expenses & Split**, **Members & Intervals**, and **Balances & Settlement** tabs.

---

## ⚖️ License
MIT License. Built for PromptWars Hackathon.
