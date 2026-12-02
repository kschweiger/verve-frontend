import { stubFetch } from '../helpers/fetch';
import type { ActivityHighlightPublic } from '../../src/types/api';
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import { createPinia, setActivePinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import {
  buildRecordsQuery,
  fetchRecordsOverview,
  mapHighlightsByMetricResponse,
} from '../../src/services/records';

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

const jsonResponse = (body: unknown, init?: ResponseInit): Response =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
  });

const validRecord = (
  overrides: Partial<ActivityHighlightPublic> = {}
): ActivityHighlightPublic => ({
  activity_id: 'activity-1',
  type_id: 1,
  metric: 'distance',
  scope: 'yearly',
  year: 2026,
  value: 12345,
  track_id: 10,
  rank: 1,
  ...overrides,
});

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
});

afterEach(() => {
  globalThis.fetch = originalFetch;
  globalThis.localStorage = originalLocalStorage;
});

describe('records service', () => {
  test('builds query strings with year and type_id', () => {
    expect(buildRecordsQuery({ year: 2026, typeId: 3 })).toBe('year=2026&type_id=3');
  });

  test('omits year when year is null for lifetime records', () => {
    expect(buildRecordsQuery({ year: null, typeId: 3 })).toBe('type_id=3');
  });

  test('query builder can omit type_id for non-records-page callers', () => {
    expect(buildRecordsQuery({ year: 2026, typeId: null })).toBe('year=2026');
  });

  test('parses a valid overview dictionary into metric groups', () => {
    const result = mapHighlightsByMetricResponse({
      data: {
        distance: [
          validRecord({ activity_id: 'activity-2', rank: 2 }),
          validRecord({ activity_id: 'activity-1', rank: 1 }),
        ],
      },
    });

    expect(result).toEqual([
      {
        metric: 'distance',
        records: [
          {
            activity_id: 'activity-1',
            type_id: 1,
            metric: 'distance',
            scope: 'yearly',
            year: 2026,
            value: 12345,
            track_id: 10,
            rank: 1,
          },
          {
            activity_id: 'activity-2',
            type_id: 1,
            metric: 'distance',
            scope: 'yearly',
            year: 2026,
            value: 12345,
            track_id: 10,
            rank: 2,
          },
        ],
      },
    ]);
  });

  test('maps missing nullable fields to null', () => {
    const result = mapHighlightsByMetricResponse({
      data: {
        distance: [validRecord({ year: undefined, track_id: undefined })],
      },
    });

    expect(result[0]?.records[0]?.year).toBeNull();
    expect(result[0]?.records[0]?.track_id).toBeNull();
  });

  test('preserves duration values and unrestricted integer ranks from the contract', () => {
    const result = mapHighlightsByMetricResponse({
      data: { duration: [validRecord({ metric: 'duration', value: 'P1D', rank: 0 })] },
    });
    expect(result[0]?.records[0]?.value).toBe('P1D');
    expect(result[0]?.records[0]?.rank).toBe(0);
  });

  test('fetches the overview with auth headers and parses the response', async () => {
    const userStore = useUserStore();
    userStore.setToken('token-123');
    const fetchMock = mock(async () =>
      jsonResponse({
        data: {
          distance: [validRecord()],
        },
      })
    );
    globalThis.fetch = stubFetch(fetchMock);

    const result = await fetchRecordsOverview({ year: 2026, typeId: 2 });

    expect(fetchMock).toHaveBeenCalledWith(
      `${import.meta.env.VITE_API_BASE_URL}/highlights/?year=2026&type_id=2`,
      expect.objectContaining({
        headers: { Authorization: 'Bearer token-123' },
      })
    );
    expect(result[0]?.metric).toBe('distance');
  });
});

test('measurement records use authenticated year-only and lifetime requests', async () => {
  useUserStore().setToken('test-token');
  const fetchMock = mock(async () =>
    jsonResponse({
      data: {
        exercise_weight: [
          {
            metric: 'exercise_weight',
            rank: 1,
            scope: 'yearly',
            measured_at: '2026-01-01T00:00:00Z',
            value: 0,
            source: 'manual',
            measurement_id: 'm',
          },
        ],
      },
    })
  );
  globalThis.fetch = stubFetch(fetchMock);
  const { fetchMeasurementRecords } = await import('../../src/services/records');
  const result = await fetchMeasurementRecords(2026);
  expect(result.data.exercise_weight?.[0]?.value).toBe(0);
  expect(fetchMock).toHaveBeenLastCalledWith(
    `${import.meta.env.VITE_API_BASE_URL}/highlights/measurements?year=2026`,
    { method: 'GET', headers: { Authorization: 'Bearer test-token' } }
  );
  await fetchMeasurementRecords(null);
  expect(fetchMock).toHaveBeenLastCalledWith(
    `${import.meta.env.VITE_API_BASE_URL}/highlights/measurements`,
    { method: 'GET', headers: { Authorization: 'Bearer test-token' } }
  );
});
