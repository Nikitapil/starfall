<script setup lang="ts">
import { useI18n } from '@/plugins/i18n';
import { computed, ref, watch } from 'vue';
import AppButton from '@/components/ui/AppButton.vue';
import GameCard from './GameCard.vue';
import type { GameAction, GameCard as Card, GameView } from '../../game-types';
import { describeEffects, pendingChoices } from '../../game-presentation';

const props = defineProps<{ game: GameView; playerId: string; disabled: boolean; loading: boolean }>();
const emit = defineEmits<{ action: [action: GameAction]; inspect: [card: Card] }>();
const choices = computed(() => pendingChoices(props.game, props.playerId));
const expanded = ref(true);
const panel = ref<HTMLElement | null>(null);
const position = ref<{ x: number; y: number } | null>(null);
let drag: { pointerId: number; offsetX: number; offsetY: number } | null = null;

const startDrag = (event: PointerEvent) => {
  if (expanded.value || !panel.value || !event.isPrimary || event.button !== 0) return;
  if (event.target instanceof Element && event.target.closest('button')) return;

  const bounds = panel.value.getBoundingClientRect();
  drag = { pointerId: event.pointerId, offsetX: event.clientX - bounds.left, offsetY: event.clientY - bounds.top };
  panel.value.setPointerCapture(event.pointerId);
};
const moveDrag = (event: PointerEvent) => {
  if (expanded.value || !drag || drag.pointerId !== event.pointerId) return;
  position.value = { x: event.clientX - drag.offsetX, y: event.clientY - drag.offsetY };
};
const endDrag = (event: PointerEvent) => {
  if (drag?.pointerId === event.pointerId) drag = null;
};

const selected = ref<string[]>([]);
const option = ref<number | null>(null);
const isEffect = computed(() => props.game.pendingAction?.type === 'choose_effect');
watch(
  () => props.game.version,
  () => {
    expanded.value = true;
    position.value = null;
    drag = null;
    selected.value = [];
    option.value = null;
  }
);
const valid = computed(() => {
  if (isEffect.value) {
    return option.value !== null && !!props.game.pendingAction?.options?.[option.value];
  }
  return !!choices.value && selected.value.length >= choices.value.min && selected.value.length <= choices.value.max;
});
const toggle = (id: string) => {
  if (props.disabled || !choices.value) {
    return;
  }
  if (selected.value.includes(id)) {
    selected.value = selected.value.filter((value) => value !== id);
  } else if (!choices.value.multiple) {
    selected.value = [id];
  } else if (selected.value.length < choices.value.max) {
    selected.value = [...selected.value, id];
  }
};
const confirm = () => {
  if (!valid.value || props.disabled) {
    return;
  }
  emit('action', {
    type: 'resolve_pending',
    payload: isEffect.value
      ? { optionIndex: option.value ?? 0 }
      : choices.value?.multiple
        ? { cardIds: selected.value }
        : { cardId: selected.value[0] }
  });
};

const { t } = useI18n();
const toggleLabel = computed(() => t(expanded.value ? 'game.choices.collapse' : 'game.choices.expand'));
</script>
<template>
  <section
    v-if="choices"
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
    aria-labelledby="pending-title"
  >
    <header class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p
          v-if="expanded"
          class="text-xs font-semibold uppercase tracking-widest text-accent"
        >
          {{ t('game.choices.required') }}
        </p>
        <h2
          id="pending-title"
          class="text-lg font-semibold"
          aria-live="polite"
        >
          {{ choices.title }}
        </h2>
        <p
          v-if="!isEffect"
          class="text-sm text-ink-muted"
        >
          {{
            t(
              'game.choices.selection',
              {
                range: choices.min === choices.max ? choices.min : `${choices.min}–${choices.max}`,
                selected: selected.length
              },
              choices.max
            )
          }}
        </p>
      </div>
      <AppButton
        variant="ghost"
        class="size-11 shrink-0"
        :title="toggleLabel"
        :aria-label="toggleLabel"
        :aria-expanded="expanded"
        aria-controls="pending-options"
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
          aria-hidden="true"
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </AppButton>
    </header>
    <div
      id="pending-options"
      v-show="expanded"
    >
      <div
        v-if="isEffect"
        class="mt-4 grid gap-3"
        role="group"
        :aria-label="t('game.choices.options')"
      >
        <AppButton
          v-for="(effects, index) in game.pendingAction?.options"
          :key="index"
          :variant="option === index ? 'primary' : 'secondary'"
          block
          type="button"
          :disabled="disabled"
          :aria-pressed="option === index"
          @click="option = index"
        >
          {{ describeEffects(effects) }}
        </AppButton>
      </div>
      <div
        v-else
        class="mt-4 flex gap-3 overflow-x-auto pb-3"
      >
        <GameCard
          v-for="{ card, zone } in choices.cards"
          :key="card.id"
          :card="card"
          :selected="selected.includes(card.id)"
          @inspect="$emit('inspect', $event)"
        >
          <p class="text-center text-xs text-ink-muted">{{ zone }}</p>
          <AppButton
            block
            variant="secondary"
            :aria-pressed="selected.includes(card.id)"
            :disabled="disabled || (choices.multiple && !selected.includes(card.id) && selected.length >= choices.max)"
            @click="toggle(card.id)"
          >
            {{ t(selected.includes(card.id) ? 'game.choices.remove' : 'game.choices.select') }}
          </AppButton>
        </GameCard>
        <p
          v-if="!choices.cards.length"
          class="text-sm text-ink-muted"
        >
          {{ t('game.choices.empty') }}
        </p>
      </div>
      <div class="mt-4 flex flex-wrap gap-3">
        <AppButton
          :disabled="disabled || !valid"
          :loading="loading"
          @click="confirm"
        >
          {{ t('game.choices.confirm') }}
        </AppButton>
        <AppButton
          v-if="choices.canCancel"
          variant="secondary"
          :disabled="disabled"
          @click="emit('action', { type: 'cancel_pending', payload: {} })"
        >
          {{ t('game.choices.skip') }}
        </AppButton>
      </div>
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
