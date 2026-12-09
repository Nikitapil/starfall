<script setup lang="ts">
import { computed, ref } from 'vue';
import AppModal from '@/components/ui/AppModal.vue';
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
defineEmits<{ respond: [payload: RespondEventPayloadDto]; retry: [] }>();
const { t } = useI18n();
const selected = ref<string[]>([]);
const key = computed(() => props.event.name.replace(/ /g, ''));
const options = computed(() =>
  [
    ...(props.player.hand ?? []).map((card) => ({ card, zone: t('game.zones.hand') })),
    ...props.player.discard.map((card) => ({ card, zone: t('game.zones.discard') })),
    ...props.player.bases.map((card) => ({ card, zone: t('game.cardTypes.base') }))
  ].filter(({ card }) => props.event.eligibleCardIds.includes(card.id))
);
</script>

<template>
  <AppModal
    :model-value="true"
    :dismissible="false"
    hide-close
    :title="t('game.events.title', { name: t(`game.events.names.${key}`) })"
  >
    <p class="leading-6">{{ t(`game.events.rules.${key}`) }}</p>
    <p
      v-if="event.confirmed"
      role="status"
      class="mt-4 text-accent"
    >
      {{ t('game.events.waiting') }}
    </p>
    <template v-else>
      <p class="mt-3 text-sm text-ink-muted">{{ t('game.events.paused') }}</p>
      <fieldset
        v-if="event.max > 0"
        class="mt-4 space-y-2"
        :disabled="disabled"
      >
        <legend class="mb-2 text-sm font-semibold">
          {{
            event.name === 'Warp Jump'
              ? t('game.events.order', { count: event.min })
              : t('game.events.choose', { count: event.max })
          }}
        </legend>
        <label
          v-for="{ card, zone } in options"
          :key="card.id"
          class="flex items-center gap-3 rounded-control border border-line p-3"
        >
          <input
            v-model="selected"
            :value="card.id"
            type="checkbox"
            :disabled="!selected.includes(card.id) && selected.length >= event.max"
            class="size-4 accent-accent"
          />
          <span
            >{{ card.name }} <small class="text-ink-muted">· {{ zone }}</small></span
          >
          <strong
            v-if="event.name === 'Warp Jump' && selected.includes(card.id)"
            class="ml-auto text-accent"
            >{{ selected.indexOf(card.id) + 1 }}</strong
          >
        </label>
      </fieldset>
    </template>
    <p
      v-if="error"
      role="alert"
      class="mt-4 text-sm text-danger"
    >
      {{ error }}
    </p>
    <template #actions>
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
        >{{ event.max ? t('common.confirm') : t('game.events.ok') }}</AppButton
      >
    </template>
  </AppModal>
</template>
