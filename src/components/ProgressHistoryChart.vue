<script setup lang="ts">
import { computed } from 'vue';
import { Line } from 'vue-chartjs';
import {
  Chart as ChartJS,
  LineElement,
  PointElement,
  LinearScale,
  Filler,
  Tooltip,
  type ChartData,
  type ChartOptions,
} from 'chart.js';
import { useI18n } from 'vue-i18n';
import type { MeasurementPoint } from '@/types/api';
import { VERVE_COLORS, hexToRgba } from '@/utils/colors';
import annotationPlugin from 'chartjs-plugin-annotation';

ChartJS.register(LineElement, PointElement, LinearScale, Filler, Tooltip, annotationPlugin);
const props = defineProps<{
  points: MeasurementPoint[];
  unit: string;
  timezone: string;
  selectedIndex: number;
}>();
const emit = defineEmits<{ select: [index: number] }>();
const { locale, t } = useI18n();
const chartData = computed<ChartData<'line', { x: number; y: number }[]>>(() => ({
  datasets: [
    {
      label: t('progress.history'),
      data: props.points.map((point) => ({ x: Date.parse(point.measured_at), y: point.value })),
      borderColor: VERVE_COLORS.dark,
      backgroundColor: hexToRgba(VERVE_COLORS.dark, 0.2),
      fill: true,
      pointRadius: props.points.length === 1 ? 4 : 2,
      pointHoverRadius: 6,
      tension: 0,
    },
  ],
}));
const options = computed<ChartOptions<'line'>>(() => {
  let earliest = Infinity;
  let latest = -Infinity;
  let minValue = Infinity;
  let maxValue = -Infinity;
  for (const point of chartData.value.datasets[0]?.data ?? []) {
    earliest = Math.min(earliest, point.x);
    latest = Math.max(latest, point.x);
    minValue = Math.min(minValue, point.y);
    maxValue = Math.max(maxValue, point.y);
  }
  const sameInstant = earliest === latest;
  const span = latest - earliest;
  const timeZone = props.timezone;
  const language = locale.value;
  const numberFormatter = new Intl.NumberFormat(language, { maximumSignificantDigits: 21 });
  const tickFormatterValue =
    props.unit === 'kg'
      ? new Intl.NumberFormat(language, { maximumFractionDigits: 1 })
      : numberFormatter;
  const yAxis = {
    type: 'linear' as const,
    title: { display: true, text: props.unit },
    ...(props.unit === 'kg' && maxValue - minValue < 0.1
      ? {
          suggestedMin:
            minValue >= 0
              ? Math.max(0, Math.floor(minValue * 10) / 10 - 0.1)
              : Math.floor(minValue * 10) / 10 - 0.1,
          suggestedMax: Math.ceil(maxValue * 10) / 10 + 0.1,
        }
      : {}),
    ticks: {
      ...(props.unit === 'kg' ? { precision: 1 } : {}),
      callback: (tick: string | number) => tickFormatterValue.format(Number(tick)),
    },
  };
  const dateOptions: Intl.DateTimeFormatOptions =
    span <= 86400000
      ? {
          dateStyle: 'medium',
          timeStyle: !sameInstant && span < 600000 ? 'medium' : 'short',
          timeZone,
        }
      : { dateStyle: 'medium', timeZone };
  let tickFormatter: Intl.DateTimeFormat;
  let tooltipFormatter: Intl.DateTimeFormat;
  try {
    tickFormatter = new Intl.DateTimeFormat(language, dateOptions);
    tooltipFormatter = new Intl.DateTimeFormat(language, {
      dateStyle: 'medium',
      timeStyle: 'medium',
      timeZone,
    });
  } catch {
    // Do not silently substitute the browser timezone when the account timezone is invalid.
    return {
      responsive: true,
      maintainAspectRatio: false,
      parsing: false,
      animation: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          type: 'linear',
          bounds: 'data',
          ...(sameInstant ? { min: earliest - 3600000, max: latest + 3600000 } : {}),
          ticks: { callback: () => t('progress.dateUnavailable'), maxTicksLimit: 6 },
        },
        y:
          props.unit === 'kg'
            ? yAxis
            : { type: 'linear', title: { display: true, text: props.unit } },
      },
    };
  }
  return {
    responsive: true,
    maintainAspectRatio: false,
    parsing: false,
    animation: false,
    interaction: { mode: 'nearest', intersect: false },
    onHover: (_event, elements) => {
      const index = elements[0]?.index;
      if (index !== undefined && index !== props.selectedIndex) emit('select', index);
    },
    onClick: (_event, elements) => {
      const index = elements[0]?.index;
      if (index !== undefined && index !== props.selectedIndex) emit('select', index);
    },
    scales: {
      x: {
        type: 'linear',
        bounds: 'data',
        ...(sameInstant ? { min: earliest - 3600000, max: latest + 3600000 } : {}),
        ticks: { callback: (tick) => tickFormatter.format(Number(tick)), maxTicksLimit: 6 },
      },
      y: yAxis,
    },
    plugins: {
      legend: { display: false },
      annotation: {
        annotations: {
          selected: {
            type: 'line',
            scaleID: 'x',
            value: chartData.value.datasets[0]?.data[props.selectedIndex]?.x ?? earliest,
            borderColor: 'rgba(17, 24, 39, 0.42)',
            borderWidth: 1,
            borderDash: [6, 6],
          },
        },
      },
      tooltip: {
        callbacks: {
          title: (entries) =>
            entries[0]?.parsed.x != null ? tooltipFormatter.format(entries[0].parsed.x) : '',
          label: (entry) =>
            entry.parsed.y == null ? '' : `${numberFormatter.format(entry.parsed.y)} ${props.unit}`,
        },
      },
    },
  };
});
</script>

<template>
  <div class="relative h-72">
    <Line :data="chartData" :options="options" :aria-label="t('progress.chartLabel')" />
  </div>
</template>
