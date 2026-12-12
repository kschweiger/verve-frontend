import { stubFetch } from '../helpers/fetch';
import { afterEach, beforeEach, describe, expect, mock, test } from 'bun:test';
import { createPinia, setActivePinia } from 'pinia';
import { useUserStore } from '../../src/stores/auth';
import {
  fetchActivityPage,
  fetchActivitySummary,
  mapApiActivity,
  removeTrackExtensionData,
} from '../../src/services/api';

const originalFetch = globalThis.fetch;
const originalLocalStorage = globalThis.localStorage;

const jsonResponse = (body: unknown, init?: ResponseInit): Response =>
  new Response(JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json' },
    ...init,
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

test.each([
  [{ description: '## Ride\n\n**Fast finish**' }, '## Ride\n\n**Fast finish**'],
  [{ description: null }, null],
  [{}, null],
] as const)('maps optional detail description %j', async (fields, expected) => {
  useUserStore().setToken('token-123');
  const activity = {
    id: '00000000-0000-4000-8000-000000000001',
    start: '2026-06-01T08:00:00Z',
    timezone: 'Europe/Berlin',
    duration: 'PT1H',
    distance: 10,
    type_id: 1,
    sub_type_id: null,
    name: 'Morning ride',
    created_at: '2026-06-01T09:00:00Z',
    tags: [],
    ...fields,
  };
  globalThis.fetch = stubFetch(mock(async () => jsonResponse(activity)));
  expect((await fetchActivitySummary(activity.id)).description).toBe(expected);
});

describe('activity API page helper', () => {
  test('maps moving duration as primary effective duration when available', () => {
    const result = mapApiActivity({
      id: '00000000-0000-4000-8000-000000000001',
      start: '2026-06-01T08:00:00Z',
      timezone: 'Europe/Berlin',
      duration: 'PT1H',
      moving_duration: 'PT45M',
      distance: 10,
      type_id: 1,
      sub_type_id: null,
      name: 'Morning ride',
      created_at: '2026-06-01T09:00:00Z',
      tags: [],
    });

    expect(result.duration).toBe('1h 0m');
    expect(result.durationSeconds).toBe(3600);
    expect(result.movingDuration).toBe('45m 0s');
    expect(result.movingDurationSeconds).toBe(2700);
    expect(result.effectiveDuration).toBe('45m 0s');
    expect(result.effectiveDurationSeconds).toBe(2700);
  });

  test('falls back to total duration for effective duration when moving duration is missing or zero', () => {
    const missingMoving = mapApiActivity({
      id: '00000000-0000-4000-8000-000000000001',
      start: '2026-06-01T08:00:00Z',
      timezone: 'Europe/Berlin',
      duration: 'PT1H',
      moving_duration: null,
      distance: 10,
      type_id: 1,
      sub_type_id: null,
      name: 'Manual entry',
      created_at: '2026-06-01T09:00:00Z',
      tags: [],
    });
    const zeroMoving = mapApiActivity({
      id: '00000000-0000-4000-8000-000000000002',
      start: '2026-06-01T08:00:00Z',
      timezone: 'Europe/Berlin',
      duration: 'PT1H',
      moving_duration: 'PT0S',
      distance: 10,
      type_id: 1,
      sub_type_id: null,
      name: 'Zero moving import',
      created_at: '2026-06-01T09:00:00Z',
      tags: [],
    });

    expect(missingMoving.movingDuration).toBeNull();
    expect(missingMoving.effectiveDurationSeconds).toBe(3600);
    expect(missingMoving.effectiveDuration).toBe('1h 0m');
    expect(zeroMoving.movingDurationSeconds).toBe(0);
    expect(zeroMoving.effectiveDurationSeconds).toBe(3600);
    expect(zeroMoving.effectiveDuration).toBe('1h 0m');
  });

  test('maps available average and max activity metrics', () => {
    const result = mapApiActivity({
      id: '00000000-0000-4000-8000-000000000001',
      start: '2026-06-01T08:00:00Z',
      timezone: 'Europe/Berlin',
      duration: 'PT1H',
      distance: 10,
      type_id: 1,
      sub_type_id: null,
      name: 'Power ride',
      created_at: '2026-06-01T09:00:00Z',
      avg_speed: 24.6,
      max_speed: 51.2,
      avg_heartrate: 142,
      max_heartrate: 178,
      avg_power: 210,
      max_power: 612,
      tags: [],
    });

    expect(result.avg_speed).toBe(24.6);
    expect(result.max_speed).toBe(51.2);
    expect(result.avg_heartrate).toBe(142);
    expect(result.max_heartrate).toBe(178);
    expect(result.avg_power).toBe(210);
    expect(result.max_power).toBe(612);
  });

  test('fetches a filtered activity page with auth headers', async () => {
    const userStore = useUserStore();
    userStore.setToken('token-123');
    const fetchMock = mock(async () =>
      jsonResponse({
        data: [
          {
            id: '00000000-0000-4000-8000-000000000001',
            start: '2026-06-01T08:00:00Z',
            timezone: 'Europe/Berlin',
            duration: 'PT1H',
            distance: 10,
            type_id: 1,
            sub_type_id: null,
            name: 'Morning run',
            created_at: '2026-06-01T09:00:00Z',
            tags: [],
          },
        ],
      })
    );
    globalThis.fetch = stubFetch(fetchMock);

    const result = await fetchActivityPage({
      limit: 25,
      offset: 50,
      year: 2026,
      month: 6,
      type_id: 1,
    });

    expect(fetchMock).toHaveBeenCalledWith(
      `${import.meta.env.VITE_API_BASE_URL}/activity/?limit=25&offset=50&year=2026&month=6&type_id=1`,
      expect.objectContaining({
        method: 'GET',
        headers: { Authorization: 'Bearer token-123' },
      })
    );
    expect(result[0]?.id).toBe('00000000-0000-4000-8000-000000000001');
    expect(result[0]?.duration).toBe('1h 0m');
  });

  test('throws when not authenticated', async () => {
    await expect(fetchActivityPage({ limit: 10, offset: 0 })).rejects.toThrow('Not authenticated');
  });
});

describe('track extension API requests', () => {
  test('removes an activity heart-rate stream with the documented PATCH request', async () => {
    const userStore = useUserStore();
    userStore.setToken('token-123');
    const fetchMock = mock(async () => new Response(null, { status: 204 }));
    globalThis.fetch = stubFetch(fetchMock);

    await removeTrackExtensionData('activity-123', 'heartrate');

    expect(fetchMock).toHaveBeenCalledWith(
      `${import.meta.env.VITE_API_BASE_URL}/track/clear_track_extension_data/activity-123?extension=heartrate`,
      expect.objectContaining({
        method: 'PATCH',
        headers: { Authorization: 'Bearer token-123' },
      })
    );
  });

  test('reports a failed track-extension removal', async () => {
    const userStore = useUserStore();
    userStore.setToken('token-123');
    globalThis.fetch = stubFetch(mock(async () => new Response(null, { status: 500 })));

    await expect(removeTrackExtensionData('activity-123', 'power')).rejects.toThrow(
      'Failed to remove track extension data.'
    );
  });

  test('rejects a successful-looking response that does not match the documented 204 status', async () => {
    const userStore = useUserStore();
    userStore.setToken('token-123');
    globalThis.fetch = stubFetch(mock(async () => new Response(null, { status: 200 })));

    await expect(removeTrackExtensionData('activity-123', 'cadence')).rejects.toThrow(
      'Failed to remove track extension data.'
    );
  });
});
