import { getAuthHeaders, getJsonAuthHeaders, responseError } from './authHeaders';
import type {
  ExerciseWeightMeasurementCreate,
  ExerciseWeightMeasurementPublic,
  ExerciseWeightMeasurementUpdate,
  ListResponse,
  MeasurementHistory,
  MeasurementOverviewItem,
  PersonalMetricKind,
  PersonalMetricMeasurementCreate,
  PersonalMetricMeasurementPublic,
  PersonalMetricMeasurementUpdate,
  ValueDirection,
} from '../types/api';

const base = `${import.meta.env.VITE_API_BASE_URL}/measurements`;

async function jsonRequest<T>(
  url: string,
  method: 'GET' | 'POST' | 'PATCH',
  body?: object
): Promise<T> {
  const response = await fetch(url, {
    method,
    headers: body === undefined ? getAuthHeaders() : getJsonAuthHeaders(),
    ...(body === undefined ? {} : { body: JSON.stringify(body) }),
  });
  if (!response.ok) throw await responseError(response, 'Measurement request failed.');
  const data: T = await response.json();
  return data;
}

async function emptyRequest(url: string, method: 'PATCH' | 'DELETE'): Promise<void> {
  const response = await fetch(url, { method, headers: getAuthHeaders() });
  if (!response.ok) throw await responseError(response, 'Measurement request failed.');
}

export function fetchMeasurementsOverview(): Promise<ListResponse<MeasurementOverviewItem>> {
  return jsonRequest(`${base}/overview`, 'GET');
}

export function fetchPersonalMetricHistory(kind: PersonalMetricKind): Promise<MeasurementHistory> {
  return jsonRequest(`${base}/personal_metrics/${encodeURIComponent(kind)}/history`, 'GET');
}

export function fetchExerciseWeightHistory(exerciseId: string): Promise<MeasurementHistory> {
  return jsonRequest(`${base}/exercise_weights/${encodeURIComponent(exerciseId)}/history`, 'GET');
}

export function createPersonalMetricMeasurement(
  payload: PersonalMetricMeasurementCreate
): Promise<PersonalMetricMeasurementPublic> {
  return jsonRequest(`${base}/personal_metrics`, 'POST', payload);
}

export function updatePersonalMetricMeasurement(
  id: string,
  payload: PersonalMetricMeasurementUpdate
): Promise<PersonalMetricMeasurementPublic> {
  return jsonRequest(`${base}/personal_metrics/${encodeURIComponent(id)}`, 'PATCH', payload);
}

export function deletePersonalMetricMeasurement(id: string): Promise<void> {
  return emptyRequest(`${base}/personal_metrics/${encodeURIComponent(id)}`, 'DELETE');
}

export function createExerciseWeightMeasurement(
  payload: ExerciseWeightMeasurementCreate
): Promise<ExerciseWeightMeasurementPublic> {
  return jsonRequest(`${base}/exercise_weights`, 'POST', payload);
}

export function updateExerciseWeightMeasurement(
  id: string,
  payload: ExerciseWeightMeasurementUpdate
): Promise<ExerciseWeightMeasurementPublic> {
  return jsonRequest(`${base}/exercise_weights/${encodeURIComponent(id)}`, 'PATCH', payload);
}

export function deleteExerciseWeightMeasurement(id: string): Promise<void> {
  return emptyRequest(`${base}/exercise_weights/${encodeURIComponent(id)}`, 'DELETE');
}

export function updatePersonalMetricDirection(
  kind: PersonalMetricKind,
  direction: ValueDirection
): Promise<void> {
  const params = new URLSearchParams({ direction });
  return emptyRequest(
    `${base}/personal_metrics/${encodeURIComponent(kind)}/direction?${params}`,
    'PATCH'
  );
}
