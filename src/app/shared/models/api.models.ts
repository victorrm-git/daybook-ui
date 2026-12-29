// Types of the daybook-service API (v1). To be generated from OpenAPI later.

export interface UserSettings {
  timezone: string;
  cutoffTime: string; // HH:mm
  correctionWindowDays: number;
  recommendedTasks: number;
  worklogEnabled: boolean;
}

export interface UserProfile {
  id: string;
  email: string;
  givenName: string;
  familyName: string;
  alias: string;
  settings: UserSettings;
  today: string; // YYYY-MM-DD, logical day computed by the server
  version: number;
  createdAt: string;
}

export type DayStatus = 'OPEN' | 'CLOSED_MANUAL' | 'CLOSED_AUTO' | 'CORRECTED';

export type MissingToClose = 'HABITS' | 'TOMORROW_TASKS';

export type DayWarning = 'PREVIOUS_DAY_NOT_CLOSED' | 'BELOW_RECOMMENDED_TASKS';

export interface DayHabit {
  habitId: string;
  name: string;
  icon: string | null;
  done: boolean | null;
  currentStreak: number;
}

export interface DayTask {
  position: number;
  title: string;
  completed: boolean;
  lateDefined: boolean;
}

export interface Worklog {
  done: string;
  learned: string;
}

export interface DayView {
  date: string;
  status: DayStatus;
  closesAt: string;
  editable: boolean;
  editableUntil: string;
  habits: DayHabit[];
  worklog: Worklog | null;
  tasks: DayTask[];
  tomorrowTasks: DayTask[];
  canClose: boolean;
  missingToClose: MissingToClose[];
  warnings: DayWarning[];
}

export interface PendingDay {
  date: string;
  editableUntil: string;
}

export interface ItemsResponse<T> {
  items: T[];
}

export type ScheduleType = 'DAILY' | 'WEEKDAYS' | 'CUSTOM';

export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export const WEEKDAYS: readonly Weekday[] = [
  'MONDAY',
  'TUESDAY',
  'WEDNESDAY',
  'THURSDAY',
  'FRIDAY',
  'SATURDAY',
  'SUNDAY',
];

export interface HabitSchedule {
  type: ScheduleType;
  days: Weekday[];
}

export type HabitStatus = 'ACTIVE' | 'ARCHIVED';

export interface Habit {
  id: string;
  name: string;
  icon: string | null;
  color: string | null;
  schedule: HabitSchedule;
  status: HabitStatus;
  stats: { currentStreak: number; bestStreak: number; lastDoneOn: string | null };
  version: number;
  createdAt: string;
}

export interface HabitRequest {
  name: string;
  icon: string | null;
  color: string | null;
  schedule: HabitSchedule;
  version?: number;
}

export interface HabitEntry {
  habitId: string;
  done: boolean;
}

export interface TasksResult {
  date: string;
  items: DayTask[];
  warnings: DayWarning[];
}

export type ReviewUnit = 'WEEK' | 'MONTH';

export interface ReviewEvery {
  unit: ReviewUnit;
  amount: number;
}

export interface Horizon {
  id: string;
  name: string;
  reviewEvery: ReviewEvery;
  color: string | null;
  order: number;
  nextReviewOn: string;
  goalCount: number;
  version: number;
}

export interface HorizonRequest {
  name: string;
  reviewEvery: ReviewEvery;
  color: string | null;
}

export type GoalStatus = 'ACTIVE' | 'COMPLETED' | 'ABANDONED';

export interface GoalMetric {
  unit: string;
  target: number;
  current: number;
}

export interface Goal {
  id: string;
  title: string;
  description: string | null;
  horizonId: string;
  targetDate: string | null;
  status: GoalStatus;
  metric: GoalMetric | null;
  progress: number;
  lastReview: { date: string; progress: number; rating: number | null } | null;
  version: number;
  createdAt: string;
}

export interface GoalRequest {
  title: string;
  description: string | null;
  horizonId: string;
  targetDate: string | null;
  metric: GoalMetric | null;
  version?: number;
}

export interface Review {
  goalId: string;
  date: string;
  progress: number;
  metricValue: number | null;
  rating: number | null;
  note: string | null;
}

export interface ReviewRequest {
  progress: number | null;
  metricValue: number | null;
  rating: number | null;
  note: string | null;
}

export interface PendingReview {
  horizonId: string;
  horizonName: string;
  dueOn: string;
  goals: { id: string; title: string; progress: number }[];
}

export type ProjectStatus = 'TODO' | 'IN_PROGRESS' | 'DONE';

export interface ProjectTask {
  id: string;
  title: string;
  done: boolean;
}

export interface Project {
  id: string;
  title: string;
  description: string | null;
  status: ProjectStatus;
  dueDate: string | null;
  tasks: ProjectTask[];
  commentCount: number;
  version: number;
  createdAt: string;
}

export interface ProjectDetailsRequest {
  title: string;
  description: string | null;
  dueDate: string | null;
}

export interface ProjectComment {
  id: string;
  text: string;
  createdAt: string;
}

export interface WorklogEntry {
  date: string;
  done: string;
  learned: string;
  editable: boolean;
}
