export type Role = "admin" | "manager" | "member";

export type Profile = {
  id: string;
  email: string;
  username: string;
  full_name: string;
  job_title: string | null;
  role: Role;
  manager_id: string | null;
  active: boolean;
  created_at: string;
};

export type Activity = {
  id: string;
  member_id: string;
  title: string;
  activity_date: string;
  category: string;
  related_project: string | null;
  description: string;
  impact: string;
  evidence_url: string | null;
  status: "submitted" | "reviewed";
  is_highlight: boolean;
  highlight_summary: string | null;
  manager_comment: string | null;
  created_by: string | null;
  created_at: string;
};

export type OneOnOne = {
  id: string;
  member_id: string;
  manager_id: string | null;
  meeting_date: string;
  topics: string;
  projects: string | null;
  action_items: string | null;
  member_comment: string | null;
  created_at: string;
};

export type Recommendation = {
  id: string;
  member_id: string;
  manager_id: string | null;
  kind: "training" | "recommendation";
  topic: string;
  reason: string | null;
  resource: string | null;
  target_date: string | null;
  status: "suggested" | "in_progress" | "completed" | "not_needed";
  completion_note: string | null;
  completed_at: string | null;
  created_at: string;
};

export type Rating = {
  id: string;
  member_id: string;
  year: number;
  period: string;
  rating: number | null;
  comments: string | null;
  updated_at: string;
};
