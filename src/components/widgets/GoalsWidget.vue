<script setup lang="ts">
import { ArrowRight, Check, ChevronDown } from '@lucide/vue';
import { computed, onMounted, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { useGoalStore, type Goal } from '@/stores/goals';
import { useActivityStore } from '@/stores/activity';
import { useDashboardLoadError } from '@/composables/useDashboardLoadError';

const goalStore = useGoalStore();
const activityStore = useActivityStore();
const { t, n } = useI18n();
const formatLoadError = useDashboardLoadError();
const listId = useId();

const monthlyPreviewLimit = 3;
const expandedYearRowLimit = 6;
const monthExpanded = ref(false);
const yearExpanded = ref(false);

const monthlyGoals = computed(() =>
  [...goalStore.monthlyGoals].sort((a, b) => Number(a.reached) - Number(b.reached)),
);
const monthlyPreview = computed(() => monthlyGoals.value.slice(0, monthlyPreviewLimit));
const hiddenMonthlyCount = computed(() => monthlyGoals.value.length - monthlyPreview.value.length);
const yearNeedsToggle = computed(() =>
  goalStore.weeklyGoals.length + monthlyPreview.value.length + goalStore.yearlyGoals.length
    > expandedYearRowLimit,
);

const sections = computed(() => [
  { period: 'weekly', goals: goalStore.weeklyGoals },
  { period: 'monthly', goals: monthExpanded.value ? monthlyGoals.value : monthlyPreview.value },
  { period: 'yearly', goals: goalStore.yearlyGoals },
].filter(({ goals }) => goals.length > 0));

function getISOWeek(date: Date) {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

const refreshGoals = () => {
  const now = new Date();
  return goalStore.fetchAllGoalsForView(now.getFullYear(), now.getMonth() + 1, getISOWeek(now));
};

onMounted(refreshGoals);
watch(() => activityStore.lastUpdate, refreshGoals);

const decimalPrecision = { minimumFractionDigits: 1, maximumFractionDigits: 1 };
const countPrecision = { maximumSignificantDigits: 21 };

function formatValue(value: number, aggregation: Goal['aggregation'], showUnit = false): string {
  if (aggregation === 'duration') {
    const hours = n(value / 3600, decimalPrecision);
    return showUnit ? t('dashboard.goals.hours', { value: hours }) : hours;
  }
  if (aggregation.includes('distance')) {
    return showUnit
      ? n(value, { ...decimalPrecision, style: 'unit', unit: 'kilometer', unitDisplay: 'short' })
      : n(value, decimalPrecision);
  }
  if (aggregation === 'active_days' && showUnit) {
    return n(value, { ...countPrecision, style: 'unit', unit: 'day', unitDisplay: 'long' });
  }
  return n(value, countPrecision);
}
</script>

<template>
  <section class="flex h-full min-w-0 flex-col rounded-xl border border-verve-medium/30 bg-white p-6 shadow-sm">
    <div class="mb-4 flex flex-wrap items-center justify-between gap-2">
      <h3 class="text-xl font-bold text-verve-brown">{{ t('dashboard.goals.title') }}</h3>
      <router-link :to="{ name: 'goals' }"
        :aria-label="t('dashboard.goals.viewAll')" :title="t('dashboard.goals.viewAll')"
        class="inline-flex size-8 shrink-0 items-center justify-center rounded text-verve-brown hover:bg-verve-light hover:text-verve-orange focus-visible:outline-2 focus-visible:outline-offset-2">
        <ArrowRight class="size-5" aria-hidden="true" />
      </router-link>
    </div>

    <p v-if="goalStore.isLoadingPeriods" role="status" class="py-6 text-center text-sm text-verve-brown/70">
      {{ t('dashboard.goals.loading') }}
    </p>

    <div v-else-if="goalStore.periodsError" role="alert" class="p-3 text-sm text-red-700">
      <p>{{ formatLoadError('goals', goalStore.periodsError) }}</p>
      <button type="button" @click="refreshGoals"
        class="mt-2 rounded px-2 py-1 font-bold underline focus-visible:outline-2 focus-visible:outline-offset-2">
        {{ t('dashboard.goals.retry') }}
      </button>
    </div>

    <p v-else-if="sections.length === 0" class="py-6 text-center text-sm text-verve-brown/70">
      {{ t('dashboard.goals.empty') }}
    </p>

    <div v-else class="space-y-3">
      <div v-for="{ period, goals } in sections" :key="period">
        <button v-if="period === 'yearly' && yearNeedsToggle" type="button" :aria-expanded="yearExpanded"
          :aria-controls="`${listId}-yearly`" @click="yearExpanded = !yearExpanded"
          class="flex w-full cursor-pointer items-center justify-between gap-2 rounded text-left text-sm font-bold text-verve-brown hover:text-verve-orange focus-visible:outline-2 focus-visible:outline-offset-2">
          {{ t('dashboard.goals.yearlyCount', goals.length) }}
          <ChevronDown class="size-4 shrink-0" :class="{ 'rotate-180': yearExpanded }" aria-hidden="true" />
        </button>

        <ul v-show="period !== 'yearly' || !yearNeedsToggle || yearExpanded" :id="`${listId}-${period}`"
          class="space-y-3" :class="{ 'mt-3': period === 'yearly' && yearNeedsToggle }">
          <li v-for="goal in goals" :key="goal.id">
            <div class="mb-1.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-0.5">
              <span class="flex min-w-0 items-center gap-1.5 text-sm font-medium text-verve-brown">
                <template v-if="goal.reached">
                  <Check class="size-4 shrink-0" aria-hidden="true" />
                  <span class="sr-only">{{ t('dashboard.goals.reached') }}</span>
                </template>
                <span class="wrap-anywhere">{{ goal.name }}</span>
              </span>
              <span class="font-mono text-xs text-verve-brown/75">
                {{ formatValue(goal.current, goal.aggregation) }} /
                {{ formatValue(goal.target, goal.aggregation, true) }}
              </span>
            </div>
            <div class="progress-track" aria-hidden="true">
              <div class="progress-fill"
                :class="goal.reached ? 'bg-verve-neon' : 'bg-verve-orange'"
                :style="{ width: `${Math.max(0, Math.min(goal.progress * 100, 100))}%` }"></div>
            </div>
          </li>
        </ul>

        <button v-if="period === 'monthly' && hiddenMonthlyCount > 0" type="button"
          :aria-expanded="monthExpanded" :aria-controls="`${listId}-monthly`" @click="monthExpanded = !monthExpanded"
          class="mt-3 inline-flex cursor-pointer items-center gap-1 rounded text-sm font-medium text-verve-brown underline underline-offset-4 hover:text-verve-orange focus-visible:outline-2 focus-visible:outline-offset-2">
          {{ monthExpanded ? t('dashboard.goals.fewerMonthly') : t('dashboard.goals.moreMonthly', hiddenMonthlyCount) }}
          <ChevronDown class="size-4 shrink-0" :class="{ 'rotate-180': monthExpanded }" aria-hidden="true" />
        </button>
      </div>
    </div>
  </section>
</template>
