<script setup lang="ts">
import { ref, watch } from 'vue';
import { useI18n } from '@/plugins/i18n';
import AppButton from '@/components/ui/AppButton.vue';

const props = defineProps<{ title: string; label?: string; resetKey?: number }>();
const expanded = ref(true);
const panel = ref<HTMLElement | null>(null);
const position = ref<{ x: number; y: number } | null>(null);
let drag: { pointerId: number; offsetX: number; offsetY: number } | null = null;

const startDrag = (event: PointerEvent) => {
  if (expanded.value || !panel.value || !event.isPrimary || event.button !== 0) {
    return;
  }
  if (event.target instanceof Element && event.target.closest('button')) {
    return;
  }

  const bounds = panel.value.getBoundingClientRect();
  drag = { pointerId: event.pointerId, offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top };
  panel.value.setPointerCapture(event.pointerId);
};
const moveDrag = (event: PointerEvent) => {
  if (expanded.value || !drag || drag.pointerId !== event.pointerId) {
    return;
  }
  position.value = { x: event.clientX - drag.offsetX, y: event.clientY - drag.offsetY };
};
const endDrag = (event: PointerEvent) => {
  if (drag?.pointerId === event.pointerId) {
    drag = null;
  }
};

watch(
  () => props.resetKey,
  () => {
    expanded.value = true;
    position.value = null;
    drag = null;
  }
);
const { t } = useI18n();
</script>

<template>
  <section
    ref="panel"
    class="pending-overlay min-w-0 rounded-panel border border-accent shadow-panel"
    :class="
      expanded ? 'p-4 sm:p-5' : 'collapsed cursor-grab touch-none select-none px-4 py-2 active:cursor-grabbing sm:px-5'
    "
    :style="!expanded && position ? { '--drag-x': position.x + 'px', '--drag-y': position.y + 'px' } : undefined"
    @pointerdown="startDrag"
    @pointermove="moveDrag"
    @pointerup="endDrag"
    @pointercancel="endDrag"
    @lostpointercapture="endDrag"
  >
    <header class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p
          v-if="expanded && label"
          class="text-xs font-semibold uppercase tracking-widest text-accent"
        >
          {{ label }}
        </p>
        <h2 class="text-lg font-semibold">
          {{ title }}
        </h2>
        <slot name="summary" />
      </div>
      <AppButton
        variant="ghost"
        class="size-11 shrink-0"
        :title="t(expanded ? 'game.panel.collapse' : 'game.panel.expand')"
        @click="expanded = !expanded"
      >
        <svg
          class="size-5"
          :class="{ 'rotate-180': !expanded }"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          stroke-width="2"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </AppButton>
    </header>
    <div v-show="expanded">
      <slot />
    </div>
  </section>
</template>

<style scoped>
.pending-overlay {
  position: absolute;
  z-index: 20;
  bottom: 0;
  left: 50%;
  transform: translateX(-50%);
  width: min(100%, 46rem);
  max-height: 90%;
  overflow: auto;
  background: color-mix(in srgb, var(--color-accent-soft) 30%, var(--color-surface));
  font-size: 1rem;
}

.pending-overlay.collapsed {
  --left-limit: max(0.5rem, env(safe-area-inset-left));
  --right-limit: max(0.5rem, env(safe-area-inset-right));
  --top-limit: max(0.5rem, env(safe-area-inset-top));
  --bottom-limit: max(0.5rem, env(safe-area-inset-bottom));
  position: fixed;
  inset: 0 auto auto 0;
  width: max-content;
  max-width: min(46rem, calc(100dvw - var(--left-limit) - var(--right-limit)));
  max-height: calc(100dvh - var(--top-limit) - var(--bottom-limit));
  transform: translate(
    clamp(var(--left-limit), var(--drag-x, calc(50dvw - 50%)), calc(100dvw - 100% - var(--right-limit))),
    clamp(var(--top-limit), var(--drag-y, 100dvh), calc(100dvh - 100% - var(--bottom-limit)))
  );
}
</style>
