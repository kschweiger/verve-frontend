<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useUserStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import { fetchMeasurementRecords } from '@/services/records';
import { fetchExercise, fetchExercises } from '@/services/workoutPlans';
import { formatActivityTimestamp } from '@/utils/datetime';
import type {
  HighlightTimeScope,
  MeasurementKind,
  MeasurementRecord,
  MeasurementRecordsResponse,
  SupportedLocale,
} from '@/types/api';

const props = defineProps<{ scope: HighlightTimeScope; year: number }>();
const { t, locale } = useI18n();
const auth = useUserStore();
const settings = useSettingsStore();
const records = ref<MeasurementRecordsResponse['data']>({});
const allRecords = computed(() => Object.values(records.value).flat());
const names = ref<Record<string, string>>({});
const selectedKey = ref<string | null>(null);
const loading = ref(false);
const failed = ref(false);
const settingsFailed = ref(false);
let requestGeneration = 0;
let nameGeneration = 0;
let active = true;
const requestedYear = computed(() => (props.scope === 'yearly' ? props.year : null));
const unsupported = computed(
  () =>
    requestedYear.value !== null &&
    (!Number.isInteger(requestedYear.value) ||
      requestedYear.value < 2000 ||
      requestedYear.value > 9998)
);
type Group = { kind: MeasurementKind; exerciseId?: string; records: MeasurementRecord[] };
const groups = computed<Group[]>(() => {
  const result: Group[] = [];
  for (const kind of ['body_weight', 'cycling_ftp'] as const) {
    const rows = allRecords.value.filter((row) => row.metric === kind);
    if (rows.length) result.push({ kind, records: [...rows].sort((a, b) => a.rank - b.rank) });
  }
  const exercises = new Map<string, MeasurementRecord[]>();
  for (const row of allRecords.value.filter((item) => item.metric === 'exercise_weight')) {
    if (!row.exercise_id) continue;
    const group = exercises.get(row.exercise_id) ?? [];
    group.push(row);
    exercises.set(row.exercise_id, group);
  }
  for (const [exerciseId, rows] of exercises)
    result.push({
      kind: 'exercise_weight',
      exerciseId,
      records: rows.sort((a, b) => a.rank - b.rank),
    });
  return result;
});
function groupKey(group: Group): string {
  return `${group.kind}:${group.exerciseId ?? ''}`;
}
const selectedGroup = computed(
  () =>
    groups.value.find((group) => groupKey(group) === selectedKey.value) ?? groups.value[0] ?? null
);
function selectGroup(event: Event) {
  selectedKey.value = (event.target as HTMLSelectElement).value;
}
const unassigned = computed(
  () =>
    allRecords.value.filter((row) => row.metric === 'exercise_weight' && !row.exercise_id).length
);
function title(group: Group) {
  return group.kind === 'exercise_weight' && group.exerciseId
    ? (names.value[group.exerciseId] ??
        t('records.measurements.exerciseFallback', { id: group.exerciseId }))
    : t(`progress.${group.kind}`);
}
function recordDate(row: MeasurementRecord) {
  if (!settings.timezone)
    return t(
      settingsFailed.value
        ? 'records.measurements.dateUnavailable'
        : 'records.measurements.dateLoading'
    );
  return formatActivityTimestamp(
    row.measured_at,
    settings.timezone,
    { dateStyle: 'medium' },
    locale.value
  ).text;
}
function recordValue(row: MeasurementRecord, kind: MeasurementKind) {
  return `${new Intl.NumberFormat(locale.value, { maximumSignificantDigits: 21 }).format(row.value)} ${kind === 'cycling_ftp' ? 'W' : 'kg'}`;
}
async function load() {
  const request = ++requestGeneration;
  nameGeneration++;
  names.value = {};
  records.value = {};
  failed.value = false;
  loading.value = false;
  if (!auth.token || unsupported.value) return;
  loading.value = true;
  try {
    const data = await fetchMeasurementRecords(requestedYear.value);
    if (active && request === requestGeneration) {
      records.value = data.data;
      if (!groups.value.some((group) => groupKey(group) === selectedKey.value))
        selectedKey.value = groups.value[0] ? groupKey(groups.value[0]) : null;
    }
  } catch {
    if (active && request === requestGeneration) failed.value = true;
  } finally {
    if (active && request === requestGeneration) loading.value = false;
  }
}
async function loadNames() {
  const request = ++nameGeneration;
  names.value = {};
  const ids = [
    ...new Set(
      allRecords.value
        .filter((record) => record.metric === 'exercise_weight')
        .flatMap((record) => (record.exercise_id ? [record.exercise_id] : []))
    ),
  ];
  if (!ids.length || !auth.token) return;
  const language: SupportedLocale = locale.value === 'de' ? 'de' : 'en';
  let catalog: Awaited<ReturnType<typeof fetchExercises>> = [];
  try {
    catalog = await fetchExercises(language);
  } catch {
    /* Historical lookups remain independent. */
  }
  if (!active || request !== nameGeneration) return;
  const found = Object.fromEntries(
    catalog.filter((item) => ids.includes(item.id)).map((item) => [item.id, item.name])
  );
  names.value = found;
  const missing = ids.filter((id) => !found[id]);
  const resolved = await Promise.allSettled(missing.map((id) => fetchExercise(id, language)));
  if (!active || request !== nameGeneration) return;
  for (const item of resolved)
    if (item.status === 'fulfilled') names.value[item.value.id] = item.value.name;
}
onMounted(() => {
  watch(
    [() => auth.token, requestedYear],
    ([token], previous) => {
      if (previous && token !== previous[0]) selectedKey.value = null;
      void load();
    },
    { immediate: true, flush: 'sync' }
  );
  watch(
    [() => auth.token, locale, records],
    () => {
      void loadNames();
    },
    { immediate: true, flush: 'sync' }
  );
  watch(
    () => auth.token,
    (token, _old, onCleanup) => {
      let current = true;
      onCleanup(() => {
        current = false;
      });
      settingsFailed.value = false;
      if (token)
        void settings.ensureSettings().catch(() => {
          if (current && active) settingsFailed.value = true;
        });
    },
    { immediate: true }
  );
});
onBeforeUnmount(() => {
  active = false;
  requestGeneration++;
  nameGeneration++;
});
</script>

<template>
  <section class="space-y-4" aria-labelledby="measurement-records-title">
    <h2 id="measurement-records-title" class="text-2xl font-bold text-verve-brown">
      {{ t('records.measurements.title') }}
    </h2>
    <p v-if="unsupported" class="rounded-lg bg-white border border-verve-brown/10 p-5">
      {{ t('records.measurements.unsupportedYear') }}
    </p>
    <p
      v-else-if="loading"
      role="status"
      class="rounded-lg bg-white border border-verve-brown/10 p-5"
    >
      {{ t('records.measurements.loading') }}
    </p>
    <div
      v-else-if="failed"
      role="alert"
      class="rounded-lg bg-white border border-verve-brown/10 p-5"
    >
      {{ t('records.measurements.error') }}
      <button type="button" @click="load" class="underline focus-visible:outline-2">
        {{ t('records.measurements.retry') }}
      </button>
    </div>
    <template v-else>
      <p v-if="unassigned" role="status" class="text-sm text-verve-brown/75">
        {{
          t(
            unassigned === 1
              ? 'records.measurements.unassignedOne'
              : 'records.measurements.unassignedMany',
            { count: new Intl.NumberFormat(locale).format(unassigned) }
          )
        }}
      </p>
      <p
        v-if="!groups.length && !unassigned"
        class="rounded-lg bg-white border border-verve-brown/10 p-5"
      >
        {{ t('records.measurements.empty') }}
      </p>
      <label
        v-if="groups.length > 1"
        for="measurement-record-group"
        class="block text-sm font-semibold text-verve-brown"
        >{{ t('records.measurements.group') }}</label
      >
      <select
        v-if="groups.length > 1"
        id="measurement-record-group"
        :value="selectedGroup ? groupKey(selectedGroup) : ''"
        @change="selectGroup"
        class="w-full sm:w-auto max-w-full rounded-lg border border-verve-brown/15 bg-white px-3 py-2 text-verve-brown focus-visible:outline-2 focus-visible:outline-verve-brown"
      >
        <option v-for="group in groups" :key="groupKey(group)" :value="groupKey(group)">
          {{ title(group) }}
        </option>
      </select>
      <div
        v-if="selectedGroup"
        :key="groupKey(selectedGroup)"
        class="rounded-lg bg-white border border-verve-brown/10 p-5 shadow-sm space-y-3"
      >
        <h3 class="font-bold text-lg text-verve-brown">
          <router-link
            :to="
              selectedGroup.kind === 'exercise_weight'
                ? { name: 'progress-exercise', params: { exerciseId: selectedGroup.exerciseId } }
                : { name: 'progress-personal', params: { kind: selectedGroup.kind } }
            "
            class="hover:underline focus-visible:outline-2"
            >{{ title(selectedGroup) }}</router-link
          >
        </h3>
        <ul class="divide-y divide-verve-brown/10">
          <li
            v-for="row in selectedGroup.records"
            :key="`${row.source}-${row.source === 'manual' ? row.measurement_id : row.activity_id}-${row.rank}`"
            class="flex flex-wrap items-center justify-between gap-3 py-3"
          >
            <span class="font-semibold">{{
              t('records.rank', {
                rank: new Intl.NumberFormat(locale, { useGrouping: false }).format(row.rank),
              })
            }}</span>
            <span class="font-bold text-verve-orange">{{
              recordValue(row, selectedGroup.kind)
            }}</span>
            <time :datetime="row.measured_at">{{ recordDate(row) }}</time>
            <router-link
              v-if="row.source === 'activity'"
              :to="{ name: 'activity-detail', params: { id: row.activity_id } }"
              class="underline focus-visible:outline-2"
              >{{ t('progress.sourceActivity') }}</router-link
            >
            <span v-else>{{ t('progress.sourceManual') }}</span>
          </li>
        </ul>
      </div>
    </template>
  </section>
</template>
