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
  areaId: string;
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
};

export type AppState = {
  status: "not_configured" | "loading" | "signed_out" | "ready" | "error";
  userEmail?: string;
  areas: Area[];
  tasks: Task[];
  error?: string; // last failed save/load, shown as a banner
};
