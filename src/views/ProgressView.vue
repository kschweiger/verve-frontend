<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { useI18n } from 'vue-i18n';
import { Plus } from '@lucide/vue';
import { useUserStore } from '@/stores/auth';
import { useSettingsStore } from '@/stores/settings';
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
} from '@/services/measurements';
import ProgressHistoryChart from '@/components/ProgressHistoryChart.vue';
import MeasurementForm from '@/components/MeasurementForm.vue';
import {
  beginMeasurementWrite,
  endMeasurementWrite,
  measurementWritePending,
  onMeasurementWrite,
  recordMeasurementWrite,
} from '@/services/measurementWriteGuard';
import { fetchExercise, fetchExercises, type Exercise } from '@/services/workoutPlans';
import { formatActivityTimestamp } from '@/utils/datetime';
import { currentActivityLocalTime, localActivityTimeToInstant } from '@/utils/manualActivityTime';
import type {
  MeasurementOverviewItem,
  MeasurementPoint,
  PersonalMetricKind,
  SupportedLocale,
  ValueDirection,
} from '@/types/api';

const route = useRoute();
const { t, locale } = useI18n();
const auth = useUserStore();
const settings = useSettingsStore();
const items = ref<MeasurementOverviewItem[]>([]);
const exercises = ref<Exercise[]>([]);
const names = ref<Record<string, string>>({});
const exerciseActive = ref<Record<string, boolean>>({});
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
const direction = ref<ValueDirection | null>(null);
const directionDraft = ref<ValueDirection>('higher');
const formMode = ref<'create' | 'edit' | null>(null);
const draftTime = ref('');
const initialTime = ref('');
const draftValue = ref<string | number>('');
const editingPoint = ref<Extract<MeasurementPoint, { source: 'manual' }> | null>(null);
const confirmingDelete = ref(false);
const deletePoint = ref<Extract<MeasurementPoint, { source: 'manual' }> | null>(null);
const measurementForm = ref<InstanceType<typeof MeasurementForm> | null>(null);
const overviewDialog = ref<HTMLDialogElement | null>(null);
let overviewOrigin: HTMLButtonElement | null = null;
const overviewTarget = ref<MeasurementTarget | null>(null);
const deleteCancelButton = ref<HTMLButtonElement | null>(null);
let focusGeneration = 0;
const mutationError = ref('');
const writing = computed(() => measurementWritePending(auth.token));
let mutationGeneration = 0;
let overviewGeneration = 0;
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
type MeasurementTarget =
  { kind: PersonalMetricKind } | { kind: 'exercise_weight'; exerciseId: string };
const formTarget = computed<MeasurementTarget | null>(() => {
  if (selectedKind.value) return { kind: selectedKind.value };
  if (selectedExercise.value)
    return { kind: 'exercise_weight', exerciseId: selectedExercise.value };
  return overviewTarget.value;
});
const formUnit = computed(() => (formTarget.value?.kind === 'cycling_ftp' ? 'W' : 'kg'));
const overviewTargetName = computed(() => {
  const target = overviewTarget.value;
  if (!target) return '';
  return target.kind === 'exercise_weight'
    ? exerciseName(target.exerciseId)
    : t(`progress.${target.kind}`);
});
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
  direction.value = null;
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
    if (request === historyGeneration) {
      historyPoints.value = result.data;
      direction.value = result.direction;
      directionDraft.value = result.direction;
    }
  } catch {
    if (request === historyGeneration) historyError.value = true;
  } finally {
    if (request === historyGeneration) historyLoading.value = false;
  }
}
const canAdd = computed(
  () =>
    !!settings.timezone &&
    (!!selectedKind.value ||
      (!!selectedExercise.value && exerciseActive.value[selectedExercise.value] === true))
);
function closeForm() {
  const origin = overviewOrigin;
  const owner = mutationGeneration;
  overviewOrigin = null;
  if (overviewDialog.value?.open) overviewDialog.value.close();
  formMode.value = null;
  mutationError.value = '';
  overviewTarget.value = null;
  if (origin)
    void nextTick(() => {
      if (owner === mutationGeneration) origin.focus();
    });
}
function cancelOverviewForm() {
  if (!writing.value) closeForm();
}
function openOverviewForm(target: MeasurementTarget, event?: MouseEvent) {
  if (formMode.value || writing.value || !settings.timezone) return;
  if (target.kind === 'exercise_weight' && exerciseActive.value[target.exerciseId] !== true) return;
  overviewTarget.value = target;
  overviewOrigin = (event?.currentTarget as HTMLButtonElement | null) ?? null;
  openForm();
}
function openForm(point?: MeasurementPoint) {
  if (!settings.timezone || writing.value || (point && point.source !== 'manual')) return;
  try {
    editingPoint.value = point?.source === 'manual' ? point : null;
    draftTime.value = currentActivityLocalTime(
      settings.timezone,
      point ? new Date(point.measured_at) : new Date()
    );
    initialTime.value = draftTime.value;
    draftValue.value = point ? String(point.value) : '';
    mutationError.value = '';
    const mode = point ? 'edit' : 'create';
    const focusRequest = ++focusGeneration;
    const owner = mutationGeneration;
    const pointId = point?.source === 'manual' ? point.measurement_id : null;
    formMode.value = mode;
    void nextTick(() => {
      if (
        focusRequest === focusGeneration &&
        owner === mutationGeneration &&
        formMode.value === mode &&
        (editingPoint.value?.measurement_id ?? null) === pointId
      ) {
        if (overviewTarget.value && overviewDialog.value && !overviewDialog.value.open)
          overviewDialog.value.showModal();
        measurementForm.value?.focus();
      }
    });
  } catch {
    mutationError.value = t('progress.invalidTime');
  }
}
async function runMutation(action: () => Promise<unknown>, onSuccess: () => void) {
  const account = auth.token;
  if (!account || writing.value || !beginMeasurementWrite(account)) return;
  const owner = mutationGeneration;
  mutationError.value = '';
  try {
    await action();
    if (owner === mutationGeneration) onSuccess();
    recordMeasurementWrite(account);
  } catch {
    if (owner === mutationGeneration) mutationError.value = t('progress.writeError');
  } finally {
    endMeasurementWrite(account);
  }
}
async function saveMeasurement() {
  if (writing.value || !settings.timezone || !formMode.value) return;
  const target = formTarget.value;
  if (!target) return;
  const numeric = Number(draftValue.value);
  if (
    !String(draftValue.value).trim() ||
    !Number.isFinite(numeric) ||
    (target.kind !== 'exercise_weight' ? numeric <= 0 : numeric < 0)
  ) {
    mutationError.value = t('progress.invalidValue');
    return;
  }
  let instant: string | undefined;
  try {
    if (formMode.value === 'create' || draftTime.value !== initialTime.value)
      instant = localActivityTimeToInstant(draftTime.value, settings.timezone);
  } catch {
    mutationError.value = t('progress.invalidTime');
    return;
  }
  const kind = target.kind === 'exercise_weight' ? null : target.kind;
  const exerciseId = target.kind === 'exercise_weight' ? target.exerciseId : null;
  const point = editingPoint.value;
  if (formMode.value === 'create') {
    if (!instant || (!kind && (!exerciseId || exerciseActive.value[exerciseId] !== true))) return;
    const measured_at = instant;
    const action = kind
      ? () => createPersonalMetricMeasurement({ kind, measured_at, value: numeric })
      : exerciseId
        ? () =>
            createExerciseWeightMeasurement({
              exercise_id: exerciseId,
              measured_at,
              weight: numeric,
            })
        : null;
    if (!action) return;
    await runMutation(action, () => {
      closeForm();
    });
  } else if (point) {
    const changed = numeric !== point.value;
    if (!changed && instant === undefined) {
      closeForm();
      return;
    }
    await runMutation(
      () =>
        kind
          ? updatePersonalMetricMeasurement(point.measurement_id, {
              ...(instant !== undefined && { measured_at: instant }),
              ...(changed && { value: numeric }),
            })
          : updateExerciseWeightMeasurement(point.measurement_id, {
              ...(instant !== undefined && { measured_at: instant }),
              ...(changed && { weight: numeric }),
            }),
      () => {
        formMode.value = null;
      }
    );
  }
}
function openDeleteConfirmation(point: MeasurementPoint) {
  if (point.source !== 'manual' || writing.value) return;
  deletePoint.value = point;
  confirmingDelete.value = true;
  mutationError.value = '';
  const request = ++focusGeneration;
  const owner = mutationGeneration;
  void nextTick(() => {
    if (
      request === focusGeneration &&
      owner === mutationGeneration &&
      confirmingDelete.value &&
      deletePoint.value?.measurement_id === point.measurement_id
    )
      deleteCancelButton.value?.focus();
  });
}
async function deleteMeasurement() {
  const point = deletePoint.value;
  const kind = selectedKind.value;
  if (!point || point.source !== 'manual' || !confirmingDelete.value) return;
  await runMutation(
    () =>
      kind
        ? deletePersonalMetricMeasurement(point.measurement_id)
        : deleteExerciseWeightMeasurement(point.measurement_id),
    () => {
      confirmingDelete.value = false;
    }
  );
}
async function saveDirection() {
  const kind = selectedKind.value;
  const next = directionDraft.value;
  if (!kind || !direction.value || direction.value === next) return;
  await runMutation(
    () => updatePersonalMetricDirection(kind, next),
    () => {}
  );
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
  const overviewRequest = ++overviewGeneration;
  loading.value = true;
  overviewError.value = false;
  try {
    const result = await fetchMeasurementsOverview();
    if (request !== generation || overviewRequest !== overviewGeneration) return;
    items.value = result.data;
    if (!catalogLoading.value) void resolveNames(request, currentLocale());
  } catch {
    if (request === generation && overviewRequest === overviewGeneration)
      overviewError.value = true;
  } finally {
    if (request === generation && overviewRequest === overviewGeneration) loading.value = false;
  }
}
async function loadCatalog(request = generation) {
  catalogLoading.value = true;
  catalogError.value = false;
  try {
    const result = await fetchExercises(currentLocale());
    if (request !== generation) return;
    exercises.value = result.filter((exercise) => exercise.is_active);
    exerciseActive.value = {
      ...exerciseActive.value,
      ...Object.fromEntries(result.map((exercise) => [exercise.id, exercise.is_active])),
    };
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
  exerciseActive.value = {};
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
    if (result.status === 'fulfilled') {
      names.value[result.value.id] = result.value.name;
      exerciseActive.value[result.value.id] = result.value.is_active;
    }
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
    mutationGeneration++;
    focusGeneration++;
    if (overviewDialog.value?.open) overviewDialog.value.close();
    overviewOrigin = null;
    formMode.value = null;
    overviewTarget.value = null;
    confirmingDelete.value = false;
    mutationError.value = '';
    void loadHistory();
  },
  { immediate: true, flush: 'sync' }
);
const stopWriteNotifications = onMeasurementWrite((account) => {
  if (account !== auth.token) return;
  void loadOverview();
  void loadHistory();
});
watch(selectedExercise, () => {
  if (auth.token) void resolveNames(generation, locale.value === 'de' ? 'de' : 'en');
});
onBeforeUnmount(() => {
  stopWriteNotifications();
  if (overviewDialog.value?.open) overviewDialog.value.close();
  overviewOrigin = null;
  focusGeneration++;
  generation++;
  historyGeneration++;
  mutationGeneration++;
  overviewGeneration++;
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
        <button
          v-if="canAdd"
          type="button"
          :disabled="writing"
          @click="openForm()"
          class="rounded-xl bg-verve-brown px-4 py-2 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
        >
          {{ t('progress.add') }}
        </button>
        <div v-if="selectedKind && direction" class="flex flex-wrap items-end gap-3 pt-3">
          <label for="measurement-direction" class="font-semibold">{{
            t('progress.direction')
          }}</label>
          <select
            id="measurement-direction"
            v-model="directionDraft"
            :disabled="writing"
            class="rounded border border-verve-medium px-3 py-2 focus-visible:outline-2"
          >
            <option value="higher">{{ t('progress.higher') }}</option>
            <option value="lower">{{ t('progress.lower') }}</option>
          </select>
          <button
            type="button"
            :disabled="writing || directionDraft === direction"
            @click="saveDirection"
            class="rounded-lg border border-verve-medium px-3 py-2 focus-visible:outline-2 disabled:opacity-40"
          >
            {{ t('progress.saveDirection') }}
          </button>
        </div>
        <p v-if="selectedExercise && direction">
          {{ t('progress.direction') }}:
          {{ t(direction === 'higher' ? 'progress.higher' : 'progress.lower') }}
        </p>
        <p v-if="mutationError && !formMode && !confirmingDelete" role="alert" class="text-red-700">
          {{ mutationError }}
        </p>
        <MeasurementForm
          v-if="formMode"
          ref="measurementForm"
          v-model:time="draftTime"
          v-model:value="draftValue"
          :mode="formMode"
          :unit="formUnit"
          :writing="writing"
          :error="mutationError"
          :can-save="!!formTarget"
          @save="saveMeasurement"
          @cancel="closeForm"
        />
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
              <template v-if="selectedHistory.source === 'manual'"
                ><button
                  type="button"
                  :disabled="writing || !settings.timezone"
                  @click="openForm(selectedHistory)"
                  class="underline focus-visible:outline-2 disabled:opacity-40"
                >
                  {{ t('progress.edit') }}</button
                ><button
                  type="button"
                  :disabled="writing"
                  @click="openDeleteConfirmation(selectedHistory)"
                  class="text-red-700 underline focus-visible:outline-2 disabled:opacity-40"
                >
                  {{ t('progress.delete') }}
                </button></template
              >
            </div>
          </div>
        </template>
        <div
          v-if="confirmingDelete"
          role="group"
          aria-labelledby="delete-measurement-title"
          class="border-t border-verve-medium/30 pt-4 space-y-3"
        >
          <p id="delete-measurement-title">
            {{ t('progress.deleteConfirm') }}
            <template v-if="deletePoint"
              >{{ value(deletePoint, historyUnit) }} · {{ historyDate(deletePoint) }}</template
            >
          </p>
          <p v-if="mutationError" role="alert" class="text-red-700">{{ mutationError }}</p>
          <div class="flex gap-3">
            <button
              type="button"
              :disabled="writing"
              @click="deleteMeasurement"
              class="rounded-lg bg-red-700 px-4 py-2 text-white focus-visible:outline-2 disabled:opacity-40"
            >
              {{ t('progress.delete') }}</button
            ><button
              type="button"
              :disabled="writing"
              ref="deleteCancelButton"
              @click="confirmingDelete = false"
              class="rounded-lg border border-verve-medium px-4 py-2 focus-visible:outline-2"
            >
              {{ t('progress.cancel') }}
            </button>
          </div>
        </div>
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
      <p v-if="mutationError && !formMode" role="alert" class="text-red-700">{{ mutationError }}</p>
      <dialog
        v-if="formMode && overviewTarget"
        ref="overviewDialog"
        aria-labelledby="overview-measurement-title"
        @cancel.prevent="cancelOverviewForm"
        class="m-auto w-full max-w-md rounded-xl bg-white p-6 text-verve-brown shadow-xl backdrop:bg-black/40"
      >
        <h2 id="overview-measurement-title" class="text-xl font-bold">{{ overviewTargetName }}</h2>
        <MeasurementForm
          ref="measurementForm"
          v-model:time="draftTime"
          v-model:value="draftValue"
          :mode="formMode"
          :unit="formUnit"
          :writing="writing"
          :error="mutationError"
          :can-save="!!formTarget"
          @save="saveMeasurement"
          @cancel="cancelOverviewForm"
        />
      </dialog>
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
          <div v-for="row in personalRows" :key="row.kind" class="flex items-center gap-3">
            <router-link
              :to="{ name: 'progress-personal', params: { kind: row.kind } }"
              class="flex flex-wrap justify-between gap-4 py-4 grow min-w-0 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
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
            <button
              type="button"
              :aria-label="t('progress.addFor', { name: t(`progress.${row.kind}`) })"
              :disabled="writing || !settings.timezone || !!formMode"
              @click="openOverviewForm({ kind: row.kind }, $event)"
              class="shrink-0 rounded-lg p-2 hover:bg-verve-light focus-visible:outline-2 focus-visible:outline-verve-brown disabled:opacity-40"
            >
              <Plus aria-hidden="true" class="size-5" />
            </button>
          </div>
        </div>
      </section>
      <section class="bg-white p-6 rounded-xl shadow-sm border border-verve-medium/30 space-y-3">
        <h2 class="text-xl font-semibold">{{ t('progress.exercises') }}</h2>
        <p v-if="!loading && !overviewError && !exerciseItems.length">
          {{ t('progress.noExercises') }}
        </p>
        <div class="divide-y divide-verve-medium/30">
          <div
            v-for="item in exerciseItems"
            :key="item.exercise_id"
            class="flex items-center gap-3"
          >
            <router-link
              :to="{ name: 'progress-exercise', params: { exerciseId: item.exercise_id } }"
              class="flex flex-wrap justify-between gap-4 py-4 grow min-w-0 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
              ><span>{{ exerciseName(item.exercise_id) }}</span
              ><span>{{ value(item.latest, 'kg') }} · {{ date(item.latest) }}</span></router-link
            >
            <button
              v-if="exerciseActive[item.exercise_id] === true"
              type="button"
              :aria-label="t('progress.addFor', { name: exerciseName(item.exercise_id) })"
              :disabled="writing || !settings.timezone || !!formMode"
              @click="
                openOverviewForm({ kind: 'exercise_weight', exerciseId: item.exercise_id }, $event)
              "
              class="shrink-0 rounded-lg p-2 hover:bg-verve-light focus-visible:outline-2 focus-visible:outline-verve-brown disabled:opacity-40"
            >
              <Plus aria-hidden="true" class="size-5" />
            </button>
          </div>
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
            <li
              v-for="exercise in filteredExercises"
              :key="exercise.id"
              class="flex items-center gap-3"
            >
              <router-link
                :to="{ name: 'progress-exercise', params: { exerciseId: exercise.id } }"
                class="block py-3 grow min-w-0 hover:text-verve-brown/70 focus-visible:outline-2 focus-visible:outline-verve-brown"
                >{{ exercise.name }}</router-link
              >
              <button
                type="button"
                :aria-label="t('progress.addFor', { name: exercise.name })"
                :disabled="writing || !settings.timezone || !!formMode"
                @click="
                  openOverviewForm({ kind: 'exercise_weight', exerciseId: exercise.id }, $event)
                "
                class="shrink-0 rounded-lg p-2 hover:bg-verve-light focus-visible:outline-2 focus-visible:outline-verve-brown disabled:opacity-40"
              >
                <Plus aria-hidden="true" class="size-5" />
              </button>
            </li>
          </ul>
        </template>
      </section>
    </div>
  </div>
</template>
