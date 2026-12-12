import { describe, expect, test } from 'bun:test';
import * as edit from '../../src/utils/activityEdit';

const original = {
  name: 'Hike',
  description: null,
  timezone: 'America/Los_Angeles',
  type_id: 1,
  sub_type_id: null,
  distance: 1.2345,
  durationSeconds: 600.75,
};

describe('activity editor updates', () => {
  test('saves Markdown source with its formatting whitespace', () => {
    const baseline = edit.toActivityEditValues(original);
    const description = '# Hike\n\n    indented code\n';
    expect(edit.buildActivityUpdate(baseline, { ...baseline, description })).toEqual({
      description,
    });
  });

  test('clears a saved description when the field contains only whitespace', () => {
    const baseline = edit.toActivityEditValues({ ...original, description: '**Hike**' });
    expect(baseline.description).toBe('**Hike**');
    expect(edit.buildActivityUpdate(baseline, { ...baseline, description: ' \n ' })).toEqual({
      description: null,
    });
  });

  test('unchanged displayed values do not submit rounded distance or duration', () => {
    const baseline = edit.toActivityEditValues(original);
    expect(baseline.distance).toBe(1.23);
    expect(baseline.durationSeconds).toBe(600);
    expect(edit.buildActivityUpdate(baseline, { ...baseline })).toEqual({});
  });

  test('a blank description stays omitted for an activity without a description', () => {
    const baseline = edit.toActivityEditValues(original);
    expect(edit.buildActivityUpdate(baseline, { ...baseline, description: ' \n ' })).toEqual({});
  });

  test('changing only timezone sends only timezone', () => {
    const baseline = edit.toActivityEditValues(original);
    expect(edit.buildActivityUpdate(baseline, { ...baseline, timezone: 'Europe/Berlin' })).toEqual({
      timezone: 'Europe/Berlin',
    });
  });

  test('combines timezone with other deliberate changes', () => {
    const baseline = edit.toActivityEditValues(original);
    expect(
      edit.buildActivityUpdate(baseline, {
        ...baseline,
        timezone: 'Asia/Tokyo',
        name: 'Renamed hike',
        distance: 2,
        durationSeconds: 900,
      })
    ).toEqual({ timezone: 'Asia/Tokyo', name: 'Renamed hike', distance: 2, duration: 'PT15M' });
  });

  test.each([
    [{ timezone: '' }, 'invalidTimezone'],
    [{ durationSeconds: 0 }, 'invalidDuration'],
  ])('returns a validation reason for %j', (change, reason) => {
    const baseline = edit.toActivityEditValues(original);
    expect.assertions(1);
    try {
      edit.buildActivityUpdate(baseline, { ...baseline, ...change });
    } catch (error) {
      expect(error).toHaveProperty('reason', reason);
    }
  });
});
