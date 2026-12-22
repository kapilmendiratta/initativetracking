// Types and choices for the Known bugs and Critical issues pages.

/** Choices for Issue Type. Edit freely: the database accepts any text. */
export const ISSUE_TYPES = [
  "Network",
  "Security",
  "Hardware",
  "Software",
  "Carrier or service provider",
  "Power or facility",
  "Other",
];

type Entry = {
  id: string;
  title: string;
  related_incidents: string | null;
  description: string;
  created_by_name: string | null;
  updated_by_name: string | null;
  created_at: string;
  updated_at: string;
};

export type KnownBug = Entry & {
  permanent_fix: string | null;
  next_action: string;
  notes: string | null;
};

export type CriticalIssue = Entry & {
  issue_type: string;
  comments: string | null;
};
