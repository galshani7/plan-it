export type Area = {
  id: string;
  name: string;
  color: string; // hex, e.g. "#6366F1"
  icon: "graduation-cap" | "briefcase" | "house" | "folder";
  order: number;
};

export type Priority = "low" | "medium" | "high";
export type TaskStatus = "todo" | "in_progress" | "done";

export type Task = {
  id: string;
  title: string;
  notes?: string;
  areaId?: string; // undefined = in the Inbox
  courseId?: string; // milestone 3
  examId?: string; // milestone 4
  dueDate?: string; // "yyyy-MM-dd"
  dueTime?: string; // "HH:mm"
  priority: Priority;
  urgent: boolean;
  status: TaskStatus;
  estimateMinutes?: number;
  createdAt: string; // ISO datetime
  completedAt?: string;
  // set on tasks imported from Moodle / Gmail / Google Tasks
  source?: TaskSource;
  externalId?: string;
  sourceUrl?: string; // link back to the original
  sourceAccount?: string; // e.g. "Uni", "Personal"
};

export type TaskSource = "moodle" | "gmail" | "gtasks";

/** A Google Calendar event (read-only copy). */
export type CalEvent = {
  id: string; // account + event id
  account: string;
  title: string;
  date: string; // "yyyy-MM-dd"
  startTime?: string; // "HH:mm", missing = all day
  endTime?: string;
  location?: string;
  url?: string;
};

/** The "top 3" picked for one day. */
export type DailyPlan = {
  date: string; // "yyyy-MM-dd"
  taskIds: string[]; // up to 3, in order
};

export type AppState = {
  status: "not_configured" | "loading" | "signed_out" | "ready" | "error";
  userEmail?: string;
  areas: Area[];
  tasks: Task[];
  plans: DailyPlan[]; // last ~60 days, newest last
  events: CalEvent[]; // from yesterday on
  error?: string; // last failed save/load, shown as a banner
};
