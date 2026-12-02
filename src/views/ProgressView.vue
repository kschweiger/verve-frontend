<script setup lang="ts">
import { computed, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { useUserStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
import {
  fetchMeasurementsOverview,
  fetchPersonalMetricHistory,
  fetchExerciseWeightHistory,
} from '@/services/measurements';
import ProgressHistoryChart from '@/components/ProgressHistoryChart.vue';
import { fetchExercise, fetchExercises, type Exercise } from '@/services/workoutPlans';
import { formatActivityTimestamp } from '@/utils/datetime';
import type {
  MeasurementOverviewItem,
  MeasurementPoint,
  PersonalMetricKind,
  SupportedLocale,
} from '@/types/api';

const route = useRoute();
const { t, locale } = useI18n();
const auth = useUserStore();
const settings = useSettingsStore();
const items = ref<MeasurementOverviewItem[]>([]);
const exercises = ref<Exercise[]>([]);
const names = ref<Record<string, string>>({});
const loading = ref(false);
const catalogLoading = ref(false);
const settingsError = ref(false);
const overviewError = ref(false);
const catalogError = ref(false);
const search = ref('');
const historyPoints = ref<MeasurementPoint[]>([]);
const historyLoading = ref(false);
const historyError = ref(false);
const selectedHistoryIndex = ref(0);
let historyGeneration = 0;
let generation = 0;
let pendingNames = new Set<string>();
const personalKinds: PersonalMetricKind[] = ['body_weight', 'cycling_ftp'];
const exerciseItems = computed(() => items.value.filter((item) => item.kind === 'exercise_weight'));
const filteredExercises = computed(() =>
  exercises.value.filter((exercise) =>
    exercise.name
      .toLocaleLowerCase(locale.value)
      .includes(search.value.trim().toLocaleLowerCase(locale.value))
  )
);
const selectedKind = computed(() =>
  route.name === 'progress-personal' ? (route.params.kind as PersonalMetricKind) : null
);
const selectedExercise = computed(() =>
  route.name === 'progress-exercise' && typeof route.params.exerciseId === 'string'
    ? route.params.exerciseId
    : null
);
const personalRows = computed(() =>
  personalKinds.map((kind) => ({ kind, item: items.value.find((item) => item.kind === kind) }))
);
const selectedTitle = computed(() =>
  selectedKind.value
    ? t(`progress.${selectedKind.value}`)
    : selectedExercise.value
      ? exerciseName(selectedExercise.value)
      : ''
);
const selectedItem = computed(() =>
  selectedKind.value
    ? items.value.find((item) => item.kind === selectedKind.value)
    : exerciseItems.value.find((item) => item.exercise_id === selectedExercise.value)
);
const orderedHistory = computed(() =>
  [...historyPoints.value].sort((a, b) => Date.parse(a.measured_at) - Date.parse(b.measured_at))
);
const historyUnit = computed(() => (selectedKind.value === 'cycling_ftp' ? 'W' : 'kg'));
const selectedHistory = computed(() => orderedHistory.value[selectedHistoryIndex.value]);
watch(
  historyPoints,
  () => {
    selectedHistoryIndex.value = 0;
  },
  { flush: 'sync' }
);
async function loadHistory() {
  const request = ++historyGeneration;
  historyPoints.value = [];
  historyError.value = false;
  historyLoading.value = false;
  const kind = selectedKind.value;
  const exerciseId = selectedExercise.value;
  if (!auth.token || (!kind && !exerciseId)) return;
  historyLoading.value = true;
  try {
    const result = kind
      ? await fetchPersonalMetricHistory(kind)
      : exerciseId
        ? await fetchExerciseWeightHistory(exerciseId)
        : null;
    if (!result) return;
    if (request === historyGeneration) historyPoints.value = result.data;
  } catch {
    if (request === historyGeneration) historyError.value = true;
  } finally {
    if (request === historyGeneration) historyLoading.value = false;
  }
}
function handleHistoryKey(event: KeyboardEvent) {
  if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return;
  event.preventDefault();
  const delta = event.key === 'ArrowLeft' ? -1 : 1;
  selectedHistoryIndex.value = Math.max(
    0,
    Math.min(orderedHistory.value.length - 1, selectedHistoryIndex.value + delta)
  );
}
function historyDate(point: MeasurementPoint) {
  if (!settings.timezone)
    return t(settingsError.value ? 'progress.dateUnavailable' : 'progress.dateLoading');
  return formatActivityTimestamp(
    point.measured_at,
    settings.timezone,
    { dateStyle: 'medium', timeStyle: 'medium' },
    locale.value
  ).text;
}
function exerciseName(id: string) {
  return names.value[id] ?? t('progress.fallback', { id });
}
function value(point: MeasurementPoint, unit: string) {
  return `${new Intl.NumberFormat(locale.value, { maximumSignificantDigits: 21 }).format(point.value)} ${unit}`;
}
function date(point: MeasurementPoint) {
  if (!settings.timezone)
    return t(settingsError.value ? 'progress.dateUnavailable' : 'progress.dateLoading');
  return formatActivityTimestamp(
    point.measured_at,
    settings.timezone,
    { dateStyle: 'medium' },
    locale.value
  ).text;
}
function currentLocale(): SupportedLocale {
  return locale.value === 'de' ? 'de' : 'en';
}
async function loadSettings(request = generation) {
  settingsError.value = false;
  try {
    await settings.ensureSettings();
  } catch {
    if (request === generation) settingsError.value = true;
  }
}
async function loadOverview(request = generation) {
  loading.value = true;
  overviewError.value = false;
  try {
    const result = await fetchMeasurementsOverview();
    if (request !== generation) return;
    items.value = result.data;
    if (!catalogLoading.value) void resolveNames(request, currentLocale());
  } catch {
    if (request === generation) overviewError.value = true;
  } finally {
    if (request === generation) loading.value = false;
  }
}
async function loadCatalog(request = generation) {
  catalogLoading.value = true;
  catalogError.value = false;
  try {
    const result = await fetchExercises(currentLocale());
    if (request !== generation) return;
    exercises.value = result.filter((exercise) => exercise.is_active);
    names.value = {
      ...names.value,
      ...Object.fromEntries(result.map((exercise) => [exercise.id, exercise.name])),
    };
  } catch {
    if (request === generation) catalogError.value = true;
  } finally {
    if (request === generation) {
      catalogLoading.value = false;
      void resolveNames(request, currentLocale());
    }
  }
}
function load() {
  const request = ++generation;
  items.value = [];
  exercises.value = [];
  names.value = {};
  pendingNames = new Set();
  overviewError.value = false;
  catalogError.value = false;
  settingsError.value = false;
  loading.value = false;
  catalogLoading.value = false;
  if (!auth.token) return;
  void loadSettings(request);
  void loadOverview(request);
  void loadCatalog(request);
  if (selectedExercise.value) void resolveNames(request, currentLocale());
}
async function resolveNames(request: number, currentLocale: SupportedLocale) {
  const ids = new Set(exerciseItems.value.map((item) => item.exercise_id));
  if (selectedExercise.value) ids.add(selectedExercise.value);
  const missing = [...ids].filter((id) => !names.value[id] && !pendingNames.has(id));
  missing.forEach((id) => pendingNames.add(id));
  const resolved = await Promise.allSettled(missing.map((id) => fetchExercise(id, currentLocale)));
  if (request !== generation) return;
  missing.forEach((id) => pendingNames.delete(id));
  resolved.forEach((result) => {
    if (result.status === 'fulfilled') names.value[result.value.id] = result.value.name;
  });
}
watch(
  [() => auth.token, locale],
  () => {
    void load();
  },
  { immediate: true, flush: 'sync' }
);
watch(
  [() => auth.token, selectedKind, selectedExercise],
  () => {
    void loadHistory();
  },
  { immediate: true, flush: 'sync' }
);
watch(selectedExercise, () => {
  if (auth.token) void resolveNames(generation, locale.value === 'de' ? 'de' : 'en');
});
onBeforeUnmount(() => {
  generation++;
  historyGeneration++;
});
</script>

<template>
  <div class="p-4 sm:p-6 lg:p-8 bg-verve-light/30 min-h-[calc(100vh-64px)]">
    <div v-if="selectedKind || selectedExercise" class="max-w-7xl mx-auto space-y-8">
      <div class="bg-white p-6 rounded-xl shadow-sm border border-verve-medium/30 space-y-3">
        <router-link
          :to="{ name: 'progress' }"
          class="text-verve-brown underline focus-visible:outline-2"
          >{{ t('progress.back') }}</router-link
        >
        <h1 class="text-3xl font-bold">
          {{ selectedTitle }}
        </h1>
        <p v-if="loading">{{ t('progress.loading') }}</p>
        <div v-else-if="overviewError" role="alert">
          {{ t('progress.error') }}
          <button class="underline focus-visible:outline-2" @click="loadOverview()">
            {{ t('progress.retry') }}
          </button>
        </div>
        <p v-else-if="selectedItem">
          {{ t('progress.latest') }}:
          {{ value(selectedItem.latest, selectedKind === 'cycling_ftp' ? 'W' : 'kg') }} ·
          {{ date(selectedItem.latest) }}
        </p>
        <p v-else>{{ t('progress.empty') }}</p>
      </div>
      <section
        class="bg-white p-6 rounded-xl shadow-sm border border-verve-medium/30 space-y-4"
        aria-labelledby="history-title"
      >
        <h2 id="history-title" class="text-xl font-semibold">{{ t('progress.history') }}</h2>
        <p v-if="selectedExercise">{{ t('progress.trainingExplanation') }}</p>
        <p v-if="historyLoading">{{ t('progress.historyLoading') }}</p>
        <div v-else-if="historyError" role="alert">
          {{ t('progress.historyError') }}
          <button class="underline focus-visible:outline-2" @click="loadHistory">
            {{ t('progress.retry') }}
          </button>
        </div>
        <p v-else-if="!orderedHistory.length">{{ t('progress.empty') }}</p>
        <template v-else>
          <div
            tabindex="0"
            role="group"
            :aria-label="t('progress.chartLabel')"
            aria-describedby="history-keyboard-help"
            @keydown="handleHistoryKey"
            class="rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-verve-brown"
          >
            <span id="history-keyboard-help" class="sr-only">{{
              t('progress.historyKeyboardHelp')
            }}</span>
            <ProgressHistoryChart
              v-if="settings.timezone"
              :points="orderedHistory"
              :unit="historyUnit"
              :timezone="settings.timezone"
              :selected-index="selectedHistoryIndex"
              @select="selectedHistoryIndex = $event"
            />
          </div>
          <div
            v-if="selectedHistory"
            class="flex flex-wrap items-center justify-between gap-4 pt-2"
          >
            <div class="flex flex-wrap items-center gap-x-4 gap-y-1" aria-live="polite">
              <time :datetime="selectedHistory.measured_at">{{
                historyDate(selectedHistory)
              }}</time>
              <span class="font-semibold">{{ value(selectedHistory, historyUnit) }}</span>
              <router-link
                v-if="selectedHistory.source === 'activity'"
                :to="{ name: 'activity-detail', params: { id: selectedHistory.activity_id } }"
                class="underline focus-visible:outline-2"
                >{{ t('progress.sourceActivity') }}</router-link
              >
              <span v-else>{{ t('progress.sourceManual') }}</span>
            </div>
          </div>
        </template>
      </section>
      <div v-if="settingsError" role="alert">
        {{ t('progress.dateUnavailable') }}
        <button class="underline focus-visible:outline-2" @click="loadSettings()">
          {{ t('progress.retry') }}
        </button>
      </div>
    </div>
    <div v-else class="max-w-7xl mx-auto space-y-8">
      <h1 class="text-3xl font-bold">{{ t('progress.title') }}</h1>
      <p v-if="loading">{{ t('progress.loading') }}</p>
      <div v-if="overviewError" role="alert">
        {{ t('progress.error') }}
        <button class="underline focus-visible:outline-2" @click="loadOverview()">
          {{ t('progress.retry') }}
        </button>
      </div>
      <div v-if="settingsError" role="alert">
        {{ t('progress.dateUnavailable') }}
        <button class="underline focus-visible:outline-2" @click="loadSettings()">
          {{ t('progress.retry') }}
        </button>
      </div>
      <section class="bg-white p-6 rounded-xl shadow-sm border border-verve-medium/30 space-y-3">
        <h2 class="text-xl font-semibold">{{ t('progress.personal') }}</h2>
        <div class="divide-y divide-verve-medium/30">
          <router-link
            v-for="row in personalRows"
            :key="row.kind"
            :to="{ name: 'progress-personal', params: { kind: row.kind } }"
            class="flex flex-wrap justify-between gap-4 py-4 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
          >
            <span>{{ t(`progress.${row.kind}`) }}</span>
            <span v-if="row.item"
              >{{ value(row.item.latest, row.kind === 'cycling_ftp' ? 'W' : 'kg') }} ·
              {{ date(row.item.latest) }}</span
            >
            <span v-else-if="!loading && !overviewError" class="text-verve-brown/60">{{
              t('progress.empty')
            }}</span>
          </router-link>
        </div>
      </section>
      <section class="bg-white p-6 rounded-xl shadow-sm border border-verve-medium/30 space-y-3">
        <h2 class="text-xl font-semibold">{{ t('progress.exercises') }}</h2>
        <p v-if="!loading && !overviewError && !exerciseItems.length">
          {{ t('progress.noExercises') }}
        </p>
        <div class="divide-y divide-verve-medium/30">
          <router-link
            v-for="item in exerciseItems"
            :key="item.exercise_id"
            :to="{ name: 'progress-exercise', params: { exerciseId: item.exercise_id } }"
            class="flex flex-wrap justify-between gap-4 py-4 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
            ><span>{{ exerciseName(item.exercise_id) }}</span
            ><span>{{ value(item.latest, 'kg') }} · {{ date(item.latest) }}</span></router-link
          >
        </div>
        <h3 class="font-semibold pt-4">{{ t('progress.choose') }}</h3>
        <p v-if="catalogLoading">{{ t('progress.catalogLoading') }}</p>
        <div v-else-if="catalogError" role="alert">
          {{ t('progress.catalogError') }}
          <button class="underline focus-visible:outline-2" @click="loadCatalog()">
            {{ t('progress.retry') }}
          </button>
        </div>
        <template v-else>
          <label for="exercise-search" class="block">{{ t('progress.search') }}</label>
          <input
            id="exercise-search"
            v-model="search"
            type="search"
            class="w-full max-w-md rounded border border-verve-medium px-3 py-2 focus-visible:outline-2 focus-visible:outline-verve-brown"
          />
          <p v-if="!catalogLoading && !filteredExercises.length">{{ t('progress.noMatches') }}</p>
          <ul class="divide-y divide-verve-medium/30 max-h-64 overflow-y-auto">
            <li v-for="exercise in filteredExercises" :key="exercise.id">
              <router-link
                :to="{ name: 'progress-exercise', params: { exerciseId: exercise.id } }"
                class="block py-3 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
                >{{ exercise.name }}</router-link
              >
            </li>
          </ul>
        </template>
      </section>
    </div>
  </div>
</template>
