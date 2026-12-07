export const defaultDemoTrip = {
  name: "Rajasthan Heritage Road Trip 🐪",
  origin: "Delhi",
  destination: "Udaipur",
  startDate: "2026-03-01",
  endDate: "2026-03-06",
  baseCurrency: "₹",
  joinCode: "RAJ2026",
  status: "active"
};

export const defaultDemoMembers = [
  {
    id: "user_aman",
    name: "Aman (Admin)",
    email: "aman@example.com",
    role: "admin",
    avatarColor: "#2563eb",
    intervals: [
      { intervalId: "int_1", joinedAt: "2026-03-01T08:00:00Z", leftAt: null }
    ]
  },
  {
    id: "user_riya",
    name: "Riya",
    email: "riya@example.com",
    role: "member",
    avatarColor: "#db2777",
    intervals: [
      { intervalId: "int_1", joinedAt: "2026-03-01T08:00:00Z", leftAt: null }
    ]
  },
  {
    id: "user_karan",
    name: "Karan",
    email: "karan@example.com",
    role: "member",
    avatarColor: "#16a34a",
    intervals: [
      { intervalId: "int_1", joinedAt: "2026-03-01T08:00:00Z", leftAt: null }
    ]
  },
  {
    id: "user_neha",
    name: "Neha (Late Joiner)",
    email: "neha@example.com",
    role: "member",
    avatarColor: "#9333ea",
    intervals: [
      { intervalId: "int_1", joinedAt: "2026-03-04T10:00:00Z", leftAt: null } // joined on Day 4
    ]
  }
];

export const defaultDemoStops = [
  {
    id: "stop_1",
    name: "Delhi (Origin)",
    order: 0,
    arrivalTime: "2026-03-01T08:00",
    departureTime: "2026-03-01T10:00",
    durationStay: "2 Hours",
    travelModeToNext: "train",
    notes: "Gathering at New Delhi Railway Station."
  },
  {
    id: "stop_2",
    name: "Jaipur",
    order: 1,
    arrivalTime: "2026-03-01T14:00",
    departureTime: "2026-03-03T09:00",
    durationStay: "2 Days",
    travelModeToNext: "cab",
    notes: "Amber Fort, Hawa Mahal, and local bazaars."
  },
  {
    id: "stop_3",
    name: "Ajmer",
    order: 2,
    arrivalTime: "2026-03-03T11:00",
    departureTime: "2026-03-03T15:00",
    durationStay: "4 Hours",
    travelModeToNext: "bus",
    notes: "Added mid-trip by group vote! Visiting Ajmer Sharif Dargah."
  },
  {
    id: "stop_4",
    name: "Pushkar",
    order: 3,
    arrivalTime: "2026-03-03T16:00",
    departureTime: "2026-03-05T10:00",
    durationStay: "2 Days",
    travelModeToNext: "bus",
    notes: "Pushkar Lake sunset and Brahma Temple."
  },
  {
    id: "stop_5",
    name: "Udaipur (Destination)",
    order: 4,
    arrivalTime: "2026-03-05T15:00",
    departureTime: "2026-03-06T18:00",
    durationStay: "1 Day",
    travelModeToNext: null,
    notes: "City Palace boat ride and farewell dinner."
  }
];

export const defaultDemoExpenses = [
  {
    id: "exp_1",
    title: "Jaipur Heritage Hotel Booking",
    totalAmount: 9000,
    category: "stay",
    dateTimestamp: "2026-03-01T15:00:00Z",
    paidById: "user_aman",
    splitType: "equal",
    participantIds: ["user_aman", "user_riya", "user_karan"], // Neha wasn't joined yet
    exactAmounts: {},
    manuallyIncludedMemberIds: [],
    isFixedCost: true
  },
  {
    id: "exp_2",
    title: "Dinner at Laxmi Misthan Bhandar",
    totalAmount: 2400,
    category: "food",
    dateTimestamp: "2026-03-02T21:00:00Z",
    paidById: "user_riya",
    splitType: "equal",
    participantIds: ["user_aman", "user_riya", "user_karan"], // Neha wasn't joined yet
    exactAmounts: {},
    manuallyIncludedMemberIds: [],
    isFixedCost: false
  },
  {
    id: "exp_3",
    title: "Scooter Rental in Pushkar",
    totalAmount: 1200,
    category: "transport",
    dateTimestamp: "2026-03-04T11:00:00Z", // Day 4, Neha is now present
    paidById: "user_karan",
    splitType: "equal",
    participantIds: ["user_aman", "user_riya", "user_karan", "user_neha"],
    exactAmounts: {},
    manuallyIncludedMemberIds: [],
    isFixedCost: false
  },
  {
    id: "exp_4",
    title: "Udaipur Boat Ride Tickets",
    totalAmount: 2000,
    category: "activities",
    dateTimestamp: "2026-03-05T16:00:00Z",
    paidById: "user_aman",
    splitType: "equal",
    participantIds: ["user_aman", "user_riya", "user_karan", "user_neha"],
    exactAmounts: {},
    manuallyIncludedMemberIds: [],
    isFixedCost: false
  }
];
