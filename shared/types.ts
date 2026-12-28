export type WeightMode = 'total' | 'pair' | 'barbell';

export type GroupType = 'obwod' | 'superseria';

export type ViewMode = 'simple' | 'log';

export type ThemeMode = 'dark' | 'light';

export interface PlanExercise {
  id: string;
  code: string;
  name: string;
  section: string;
  sectionRir: string;
  groupId: string | null;
  groupType: GroupType | null;
  groupRestAfter: string | null;
  groupRestSeconds: number;
  setsCount: number;
  setsLabel: string;
  repRange: string;
  restText: string;
  restSeconds: number;
  notes: string;
  videoUrl: string;
  trackWeight: boolean;
  weightMode: WeightMode;
  barWeight: number;
}

export interface WorkoutDay {
  id: string;
  name: string;
  exercises: PlanExercise[];
}

export interface TrainingPlan {
  version: number;
  warmupNote: string;
  workouts: WorkoutDay[];
}

export interface SetRecord {
  weight: number | null;
  multiplier: number;
  barWeight: number;
  totalWeight: number | null;
  reps: string;
  done: boolean;
}

export interface SessionExerciseLog {
  exerciseId: string;
  code: string;
  name: string;
  sets: SetRecord[];
  note: string;
}

export interface WorkoutSession {
  id: string;
  workoutId: string;
  workoutName: string;
  date: string;
  durationMinutes: number | null;
  note: string;
  quickMode?: boolean;
  exercises: SessionExerciseLog[];
}

export interface DraftExercise {
  sets: SetRecord[];
  note: string;
}

export interface WorkoutDraft {
  startedAt: string | null;
  note: string;
  exercises: Record<string, DraftExercise>;
}

export interface AppSettings {
  theme: ThemeMode;
  weightStep: number;
  autoStartTimer: boolean;
  soundEnabled: boolean;
  viewMode: ViewMode;
}

export interface ExportPayloadV2 {
  app: 'ciezary';
  schemaVersion: 2;
  exportedAt: string;
  plan: TrainingPlan;
  history: WorkoutSession[];
  settings: AppSettings;
}

export interface ImportResult {
  plan: TrainingPlan;
  history: WorkoutSession[];
  settings: AppSettings;
  mode: 'full' | 'plan-only';
}

export interface LastExerciseLog {
  date: string;
  workoutId: string;
  sets: SetRecord[];
  note: string;
}

export interface ExerciseHistoryEntry {
  sessionId: string;
  date: string;
  workoutId: string;
  workoutName: string;
  sets: SetRecord[];
  note: string;
}

export interface SectionSingleItem {
  kind: 'single';
  exercise: PlanExercise;
}

export interface SectionGroupItem {
  kind: 'group';
  groupId: string;
  groupType: GroupType;
  groupRestAfter: string;
  groupRestSeconds: number;
  exercises: PlanExercise[];
}

export type SectionBlock = SectionSingleItem | SectionGroupItem;

export interface SectionGroup {
  name: string;
  rir: string;
  items: SectionBlock[];
}

export interface AppStateData {
  plan: TrainingPlan;
  history: WorkoutSession[];
  drafts: Record<string, WorkoutDraft>;
  settings: AppSettings;
}
