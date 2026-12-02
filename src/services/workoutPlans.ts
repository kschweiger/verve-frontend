import type { ActivityPublic, ListResponse, SupportedLocale } from '@/types/api';
import { getAuthHeaders, getJsonAuthHeaders, responseError } from './authHeaders';

type ExerciseMuscleRole = 'primary' | 'secondary';

export interface ExerciseMuscle {
  code: string;
  id: string;
  name: string;
  role: ExerciseMuscleRole;
  muscle_groups: { code: string; id: string; name: string }[];
}
export interface Exercise {
  code: string;
  id: string;
  name: string;
  is_active: boolean;
  muscles: ExerciseMuscle[];
}
export interface PlanEntryInput {
  exercise_id: string;
  weight?: number | null;
  sets?: number | null;
  repetitions?: number | null;
}
export interface PlanEntry extends PlanEntryInput {
  id: number;
}
export interface WorkoutPlan {
  id: string;
  name: string;
  entries: PlanEntry[];
}
export interface PlanUpdate {
  name?: string;
  entries?: PlanEntryInput[];
}
const base = `${import.meta.env.VITE_API_BASE_URL}/strength_training`;
async function request<T>(path: string, init: RequestInit, message: string): Promise<T> {
  const response = await fetch(`${base}${path}`, init);
  if (!response.ok) throw await responseError(response, message);
  return response.json() as Promise<T>;
}
export async function fetchWorkoutPlans(): Promise<WorkoutPlan[]> {
  const result = await request<ListResponse<WorkoutPlan>>(
    '/exercise_plans',
    { headers: getAuthHeaders() },
    'Failed to load workout plans.'
  );
  return result.data.sort((a, b) => a.name.localeCompare(b.name));
}
export function fetchWorkoutPlan(id: string): Promise<WorkoutPlan> {
  return request(
    `/exercise_plans/${encodeURIComponent(id)}`,
    { headers: getAuthHeaders() },
    'Failed to load workout plan.'
  );
}

function fractionalSeconds(timestamp: string): string {
  return (/\.(\d+)(?:Z|[+-]\d{2}:\d{2})$/i.exec(timestamp)?.[1] ?? '').replace(/0+$/, '');
}

export async function fetchWorkoutPlanActivities(id: string): Promise<ActivityPublic[]> {
  const result = await request<ListResponse<ActivityPublic>>(
    `/exercise_plans/${encodeURIComponent(id)}/activities`,
    { headers: getAuthHeaders() },
    'Failed to load linked activities.'
  );
  return result.data.sort(
    (a, b) =>
      Date.parse(b.start) - Date.parse(a.start) ||
      fractionalSeconds(b.start).localeCompare(fractionalSeconds(a.start))
  );
}
export async function fetchExercises(locale?: SupportedLocale): Promise<Exercise[]> {
  const result = await request<ListResponse<Exercise>>(
    `/exercises${locale ? `?${new URLSearchParams({ locale })}` : ''}`,
    { headers: getAuthHeaders() },
    'Failed to load exercises.'
  );
  return result.data;
}
export function fetchExercise(id: string, locale?: SupportedLocale): Promise<Exercise> {
  return request(
    `/exercises/${encodeURIComponent(id)}${locale ? `?${new URLSearchParams({ locale })}` : ''}`,
    { headers: getAuthHeaders() },
    'Failed to load exercise.'
  );
}
export function createWorkoutPlan(payload: {
  name: string;
  entries: PlanEntryInput[];
}): Promise<WorkoutPlan> {
  return request(
    '/exercise_plans',
    { method: 'POST', headers: getJsonAuthHeaders(), body: JSON.stringify(payload) },
    'Failed to create workout plan.'
  );
}
export function updateWorkoutPlan(id: string, payload: PlanUpdate): Promise<WorkoutPlan> {
  return request(
    `/exercise_plans/${encodeURIComponent(id)}`,
    { method: 'PATCH', headers: getJsonAuthHeaders(), body: JSON.stringify(payload) },
    'Failed to save workout plan.'
  );
}
export function duplicateWorkoutPlan(id: string, name: string): Promise<WorkoutPlan> {
  const query = new URLSearchParams({ name });
  return request(
    `/exercise_plans/${encodeURIComponent(id)}?${query}`,
    { method: 'POST', headers: getAuthHeaders() },
    'Failed to duplicate workout plan.'
  );
}
export async function deleteWorkoutPlan(id: string): Promise<void> {
  const response = await fetch(`${base}/exercise_plans/${encodeURIComponent(id)}`, {
    method: 'DELETE',
    headers: getAuthHeaders(),
  });
  if (response.status !== 204)
    throw await responseError(response, 'Failed to delete workout plan.');
}

export interface ActivityExercisePlan {
  id: string;
  activity_id: string;
  source_plan_id?: string | null;
  entries: PlanEntry[];
}

export interface ActivityMuscleGroup {
  id: string;
  code: string;
  name: string;
  role: ExerciseMuscleRole;
  exercise_count: number;
  exercise_ids: string[];
}

export function fetchActivityExercisePlan(activityId: string): Promise<ActivityExercisePlan> {
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}`,
    { headers: getAuthHeaders() },
    'Failed to load workout.'
  );
}

export async function deleteActivityExercisePlan(activityId: string): Promise<void> {
  const response = await fetch(
    `${base}/activity_exercise_plans/${encodeURIComponent(activityId)}`,
    {
      method: 'DELETE',
      headers: getAuthHeaders(),
    }
  );
  if (response.status !== 204) throw await responseError(response, 'Failed to delete workout.');
}

export async function fetchActivityMuscleGroups(
  activityId: string
): Promise<ActivityMuscleGroup[]> {
  const result = await request<ListResponse<ActivityMuscleGroup>>(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}/muscle_groups`,
    { headers: getAuthHeaders() },
    'Failed to load muscle groups.'
  );
  return result.data;
}

export function applyWorkoutPlan(
  activityId: string,
  planId: string
): Promise<ActivityExercisePlan> {
  const query = new URLSearchParams({ plan_id: planId });
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}?${query}`,
    { method: 'POST', headers: getAuthHeaders() },
    'Failed to apply workout plan.'
  );
}

export function addActivityExercise(
  activityId: string,
  entry: PlanEntryInput
): Promise<ActivityExercisePlan> {
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}/exercises`,
    { method: 'POST', headers: getJsonAuthHeaders(), body: JSON.stringify(entry) },
    'Failed to save workout.'
  );
}

export function updateLinkedWorkoutPlan(activityId: string): Promise<WorkoutPlan> {
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}/update_template`,
    { method: 'POST', headers: getAuthHeaders() },
    'Failed to update linked plan.'
  );
}

export function saveActivityAsWorkoutPlan(activityId: string, name: string): Promise<WorkoutPlan> {
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}/save_as_template`,
    { method: 'POST', headers: getJsonAuthHeaders(), body: JSON.stringify({ name }) },
    'Failed to save workout as a plan.'
  );
}

export function updateActivityExercisePlan(
  activityId: string,
  entries: PlanEntryInput[]
): Promise<ActivityExercisePlan> {
  return request(
    `/activity_exercise_plans/${encodeURIComponent(activityId)}`,
    { method: 'PATCH', headers: getJsonAuthHeaders(), body: JSON.stringify({ entries }) },
    'Failed to save workout.'
  );
}

export async function deleteActivityExerciseEntry(
  activityId: string,
  entryId: number
): Promise<void> {
  const query = new URLSearchParams({ entry_id: String(entryId) });
  const response = await fetch(
    `${base}/activity_exercise_plans/${encodeURIComponent(activityId)}/entry?${query}`,
    { method: 'DELETE', headers: getAuthHeaders() }
  );
  if (response.status !== 204) throw await responseError(response, 'Failed to delete exercise.');
}
