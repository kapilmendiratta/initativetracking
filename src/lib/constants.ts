// Edit these lists to match how your team works.

export const CATEGORIES = [
  "Project delivery",
  "Process improvement",
  "Mentoring",
  "Training",
  "Recognition",
] as const;

export const RATINGS: { value: number; label: string }[] = [
  { value: 5, label: "5 · Outstanding" },
  { value: 4, label: "4 · Exceeds expectations" },
  { value: 3, label: "3 · Meets expectations" },
  { value: 2, label: "2 · Partially meets" },
  { value: 1, label: "1 · Needs improvement" },
];

export const RATING_PERIODS = [
  { value: "year", label: "Full year" },
  { value: "Q1", label: "Q1 (Jan–Mar)" },
  { value: "Q2", label: "Q2 (Apr–Jun)" },
  { value: "Q3", label: "Q3 (Jul–Sep)" },
  { value: "Q4", label: "Q4 (Oct–Dec)" },
];

export const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
export const MONTHS_LONG = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

export const REC_STATUS_LABEL: Record<string, string> = {
  suggested: "Suggested",
  in_progress: "In progress",
  completed: "Completed",
  not_needed: "No longer needed",
};

export const ROLE_LABEL: Record<string, string> = {
  admin: "Admin",
  manager: "Manager",
  member: "Team member",
};

/** People without a real email get a hidden placeholder address on this domain (Supabase logins need an email). */
export const NO_EMAIL_DOMAIN = "no-email.invalid";
export const USERNAME_RULE = /^[a-z0-9._-]{3,40}$/;
