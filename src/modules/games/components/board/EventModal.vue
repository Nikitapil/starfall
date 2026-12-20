<script setup lang="ts">
import { computed, ref } from 'vue';
import BoardActionPanel from './BoardActionPanel.vue';
import GameCard from './GameCard.vue';
import type { GameCard as Card } from '../../game-types';
import AppButton from '@/components/ui/AppButton.vue';
import { useI18n } from '@/plugins/i18n';
import type {
  EventViewDto,
  RespondEventPayloadDto,
  StarfallPlayerViewDto
} from '@/api/swagger/Starfall/data-contracts';

const props = defineProps<{
  event: EventViewDto;
  player: StarfallPlayerViewDto;
  disabled: boolean;
  loading: boolean;
  error: string;
  canRetry: boolean;
}>();
defineEmits<{ respond: [payload: RespondEventPayloadDto]; retry: []; inspect: [card: Card] }>();
const { t } = useI18n();
const selected = ref<string[]>([]);
const options = computed(() =>
  [
    ...(props.player.hand ?? []).map((card) => ({ card, zone: t('game.zones.hand') })),
    ...props.player.discard.map((card) => ({ card, zone: t('game.zones.discard') })),
    ...props.player.bases.map((card) => ({ card, zone: t('game.cardTypes.base') }))
  ].filter(({ card }) => props.event.eligibleCardIds.includes(card.id))
);
</script>

<template>
  <BoardActionPanel :title="t('game.events.title', { name: t(`game.events.names.${event.eventCode}`) })">
    <template #summary>
      <p
        v-if="event.confirmed"
        role="status"
        class="mt-4 text-accent"
      >
        {{ t('game.events.waiting') }}
      </p>
    </template>
    <p class="mt-2 leading-6">{{ t(`game.events.rules.${event.eventCode}`) }}</p>
    <template v-if="!event.confirmed">
      <p class="mt-3 text-sm text-ink-muted">{{ t('game.events.paused') }}</p>
      <fieldset
        v-if="event.max > 0"
        class="mt-4 min-w-0"
      >
        <legend class="mb-2 text-sm font-semibold">
          {{
            event.eventCode === 'warpJump'
              ? t('game.events.order', { count: event.min })
              : t('game.events.choose', { count: event.max })
          }}
        </legend>
        <div class="flex gap-3 overflow-x-auto pb-2">
          <GameCard
            v-for="{ card, zone } in options"
            :key="card.id"
            :card="card"
            :selected="selected.includes(card.id)"
            @inspect="$emit('inspect', $event)"
          >
            <p class="text-center text-xs text-ink-muted">{{ zone }}</p>
            <label class="flex min-h-11 items-center gap-2 px-2 text-xs">
              <input
                v-model="selected"
                :value="card.id"
                type="checkbox"
                :disabled="disabled || (!selected.includes(card.id) && selected.length >= event.max)"
                class="size-4 shrink-0 accent-accent"
              />
              <span>
                {{ t(selected.includes(card.id) ? 'game.choices.remove' : 'game.choices.select') }}
              </span>
              <strong
                v-if="event.eventCode === 'warpJump' && selected.includes(card.id)"
                class="ml-auto text-accent"
              >
                {{ selected.indexOf(card.id) + 1 }}
              </strong>
            </label>
          </GameCard>
        </div>
      </fieldset>
    </template>
    <p
      v-if="error"
      role="alert"
      class="mt-4 text-sm text-danger"
    >
      {{ error }}
    </p>
    <div
      v-if="canRetry || !event.confirmed"
      class="mt-4 flex flex-wrap gap-3"
    >
      <AppButton
        v-if="canRetry"
        variant="secondary"
        :disabled="loading"
        @click="$emit('retry')"
        >{{ t('common.retry') }}</AppButton
      >
      <AppButton
        v-if="!event.confirmed"
        :disabled="disabled || selected.length < event.min"
        :loading="loading"
        @click="$emit('respond', { eventId: event.id, cardIds: [...selected] })"
      >
        {{ event.max ? t('common.confirm') : t('game.events.ok') }}
      </AppButton>
    </div>
  </BoardActionPanel>
</template>
