<script setup lang="ts">
import { computed } from 'vue';
import { renderMarkdown } from '@/utils/markdown';

const props = defineProps<{ source: string }>();
const content = computed(() => renderMarkdown(props.source));
const Content = () => content.value;
</script>

<template>
  <div
    v-if="content.length"
    class="flow-root overflow-x-auto break-words leading-relaxed
      [&>*+*]:mt-3 [&_a]:underline [&_a]:underline-offset-2
      [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-verve-dark
      [&_:is(h2,h3,h4,h5,h6)]:font-bold [&_h2]:text-xl [&_h3]:text-lg
      [&_ol]:list-decimal [&_ul]:list-disc [&_:is(ol,ul)]:ps-6
      [&_blockquote]:border-s-2 [&_blockquote]:border-verve-medium [&_blockquote]:ps-4
      [&_code]:rounded [&_code]:bg-verve-light/60 [&_code]:px-1
      [&_pre]:overflow-x-auto [&_pre]:rounded-lg [&_pre]:bg-verve-light/60 [&_pre]:p-3
      [&_pre_code]:bg-transparent [&_pre_code]:p-0
      [&_:is(th,td)]:border [&_:is(th,td)]:border-verve-medium [&_:is(th,td)]:px-2 [&_:is(th,td)]:py-1"
  >
    <Content />
  </div>
</template>
