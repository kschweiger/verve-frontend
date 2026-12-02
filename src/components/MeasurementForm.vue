<script setup lang="ts">
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';

const props = defineProps<{
  time: string;
  value: string | number;
  unit: string;
  mode: 'create' | 'edit';
  writing: boolean;
  error: string;
  canSave: boolean;
}>();
const emit = defineEmits<{
  'update:time': [value: string];
  'update:value': [value: string | number];
  save: [];
  cancel: [];
}>();
const { t } = useI18n();
const time = computed({
  get: () => props.time,
  set: (value: string) => emit('update:time', value),
});
const value = computed({
  get: () => props.value,
  set: (value: string | number) => emit('update:value', value),
});
const timeInput = ref<HTMLInputElement | null>(null);
defineExpose({ focus: () => timeInput.value?.focus() });
</script>

<template>
  <form @submit.prevent="emit('save')" class="space-y-4 pt-4" novalidate>
    <h2 class="font-semibold">{{ t(mode === 'create' ? 'progress.add' : 'progress.edit') }}</h2>
    <slot />
    <div class="flex flex-wrap gap-4">
      <label class="space-y-1"
        ><span class="block">{{ t('progress.measuredAt') }}</span
        ><input
          ref="timeInput"
          v-model="time"
          type="datetime-local"
          required
          :disabled="writing"
          class="rounded border border-verve-medium px-3 py-2 focus-visible:outline-2"
      /></label>
      <label class="space-y-1"
        ><span class="block">{{ t('progress.measurementValue', { unit }) }}</span
        ><input
          v-model="value"
          type="number"
          step="any"
          required
          :disabled="writing"
          class="rounded border border-verve-medium px-3 py-2 focus-visible:outline-2"
      /></label>
    </div>
    <p v-if="error" role="alert" class="text-red-700">{{ error }}</p>
    <div class="flex gap-3">
      <button
        type="submit"
        :disabled="writing || !canSave"
        class="rounded-xl bg-verve-brown px-4 py-2 font-semibold text-white focus-visible:outline-2 disabled:opacity-50"
      >
        {{ t('progress.save') }}</button
      ><button
        type="button"
        :disabled="writing"
        @click="emit('cancel')"
        class="rounded-xl border border-verve-medium px-4 py-2 focus-visible:outline-2"
      >
        {{ t('progress.cancel') }}
      </button>
    </div>
  </form>
</template>
