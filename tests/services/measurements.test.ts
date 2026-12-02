import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import { createPinia, setActivePinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import { stubFetch } from '../helpers/fetch';
import type {
  ListResponse,
  MeasurementHistory,
  MeasurementOverviewItem,
} from '../../src/types/api';
import {
  fetchMeasurementsOverview,
  fetchPersonalMetricHistory,
  fetchExerciseWeightHistory,
  createPersonalMetricMeasurement,
  updatePersonalMetricMeasurement,
  deletePersonalMetricMeasurement,
  createExerciseWeightMeasurement,
  updateExerciseWeightMeasurement,
  deleteExerciseWeightMeasurement,
  updatePersonalMetricDirection,
} from '../../src/services/measurements';

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;
const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
const base = `${import.meta.env.VITE_API_BASE_URL}/measurements`;

beforeEach(() => {
  setActivePinia(createPinia());
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
    clear: () => undefined,
    key: () => null,
    length: 0,
  } as Storage;
  useUserStore().setToken('test-token');
});
afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.localStorage = originalLocalStorage;
});

describe('measurements service', () => {
  test('reads overview and preserves zero and optional identifiers', async () => {
    const body: ListResponse<MeasurementOverviewItem> = {
      data: [
        {
          kind: 'exercise_weight',
          exercise_id: 'exercise-1',
          direction: 'higher',
          latest: {
            measured_at: '2026-01-01T00:00:00Z',
            value: 0,
            source: 'manual',
            measurement_id: 'm',
          },
        },
      ],
    };
    const fetchMock = mock(async () => json(body));
    globalThis.fetch = stubFetch(fetchMock);
    expect(await fetchMeasurementsOverview()).toEqual(body);
    expect(fetchMock).toHaveBeenCalledWith(`${base}/overview`, {
      method: 'GET',
      headers: { Authorization: 'Bearer test-token' },
    });
  });
  test('uses authenticated history routes and preserves both point sources', async () => {
    const body: MeasurementHistory = {
      direction: 'higher',
      data: [
        { measured_at: '2026-01-01T00:00:00Z', value: 0, source: 'manual', measurement_id: 'm' },
        { measured_at: '2026-01-02T00:00:00Z', value: 1, source: 'activity', activity_id: 'a' },
      ],
    };
    const fetchMock = mock(async () => json(body));
    globalThis.fetch = stubFetch(fetchMock);
    expect(await fetchExerciseWeightHistory('id /+')).toEqual(body);
    expect(fetchMock).toHaveBeenLastCalledWith(`${base}/exercise_weights/id%20%2F%2B/history`, {
      method: 'GET',
      headers: { Authorization: 'Bearer test-token' },
    });
    expect(await fetchPersonalMetricHistory('body_weight')).toEqual(body);
    expect(fetchMock).toHaveBeenLastCalledWith(`${base}/personal_metrics/body_weight/history`, {
      method: 'GET',
      headers: { Authorization: 'Bearer test-token' },
    });
  });
  test('creates and updates personal measurements with JSON bodies and encoded IDs', async () => {
    const payload = {
      measured_at: '2026-01-01T00:00:00Z',
      kind: 'body_weight' as const,
      value: 70,
    };
    const body = { ...payload, id: 'm' };
    const fetchMock = mock(async () => json(body, 201));
    globalThis.fetch = stubFetch(fetchMock);
    expect(await createPersonalMetricMeasurement(payload)).toEqual(body);
    expect(fetchMock).toHaveBeenLastCalledWith(`${base}/personal_metrics`, {
      method: 'POST',
      headers: { Authorization: 'Bearer test-token', 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });
    const updated = { ...body, value: 71 };
    fetchMock.mockImplementation(async () => json(updated));
    expect(await updatePersonalMetricMeasurement('a/b', { value: 71 })).toEqual(updated);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/personal_metrics/a%2Fb`,
      expect.objectContaining({ method: 'PATCH', body: '{"value":71}' })
    );
  });
  test('creates and updates exercise weights including zero', async () => {
    const payload = { measured_at: '2026-01-01T00:00:00Z', exercise_id: 'e', weight: 0 };
    const body = { ...payload, id: 'm' };
    const fetchMock = mock(async () => json(body, 201));
    globalThis.fetch = stubFetch(fetchMock);
    expect(await createExerciseWeightMeasurement(payload)).toEqual(body);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/exercise_weights`,
      expect.objectContaining({ method: 'POST', body: JSON.stringify(payload) })
    );
    const updated = { ...body, exercise_id: 'other', weight: 0 };
    fetchMock.mockImplementation(async () => json(updated));
    expect(
      await updateExerciseWeightMeasurement('a/b', { exercise_id: 'other', weight: 0 })
    ).toEqual(updated);
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/exercise_weights/a%2Fb`,
      expect.objectContaining({ method: 'PATCH', body: '{"exercise_id":"other","weight":0}' })
    );
  });
  test('deletes both kinds and updates direction without parsing 204 bodies', async () => {
    const fetchMock = mock(async () => new Response(null, { status: 204 }));
    globalThis.fetch = stubFetch(fetchMock);
    await deletePersonalMetricMeasurement('a/b');
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/personal_metrics/a%2Fb`,
      expect.objectContaining({ method: 'DELETE' })
    );
    await deleteExerciseWeightMeasurement('a/b');
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/exercise_weights/a%2Fb`,
      expect.objectContaining({ method: 'DELETE' })
    );
    await updatePersonalMetricDirection('body_weight', 'lower');
    expect(fetchMock).toHaveBeenLastCalledWith(
      `${base}/personal_metrics/body_weight/direction?direction=lower`,
      expect.objectContaining({ method: 'PATCH' })
    );
  });
  test('propagates backend error detail and status', async () => {
    globalThis.fetch = stubFetch(mock(async () => json({ detail: 'Not found' }, 404)));
    await expect(fetchPersonalMetricHistory('body_weight')).rejects.toMatchObject({
      message: 'Not found',
      status: 404,
    });
  });
});
