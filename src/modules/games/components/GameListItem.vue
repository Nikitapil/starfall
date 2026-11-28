<script lang="ts" setup>
import { useI18n } from '@/plugins/i18n';
import type { StarfallGameListItemDto } from '@/api/swagger/Starfall/data-contracts';
import IconStar from '@/components/icons/IconStar.vue';
import AppCard from '@/components/ui/AppCard.vue';
import { computed } from 'vue';
import { formatCreatedAt } from '@/helpers/date.ts';

const { t, locale } = useI18n();

const props = defineProps<{
  game: StarfallGameListItemDto;
}>();

const date = computed(() => formatCreatedAt(props.game.createdAt, locale.value));
</script>

<template>
  <AppCard
    as="li"
    padding="none"
    interactive
  >
    <RouterLink
      :to="{ name: 'game', params: { gameId: game.id } }"
      class="group flex flex-col gap-5 rounded-card p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6"
    >
      <div class="flex min-w-0 items-start gap-4 sm:items-center">
        <span
          class="grid size-11 shrink-0 place-items-center rounded-control border border-line bg-surface-raised text-accent"
          aria-hidden="true"
        >
          <IconStar class="size-5" />
        </span>
        <div class="min-w-0">
          <div class="flex flex-wrap items-center gap-2">
            <h3 class="font-display text-lg font-semibold text-ink">
              {{ t('lobby.gameName', { id: game.id.slice(0, 8) }) }}
            </h3>
            <span
              class="rounded-full border border-line bg-surface-raised px-2.5 py-1 text-xs font-medium"
              :class="game.status === 'active' ? 'text-accent' : 'text-ink-muted'"
            >
              {{ t(`lobby.status.${game.status}`) }}
            </span>
          </div>
          <p class="mt-1 break-words text-sm text-ink-muted">
            {{ game.players.length ? game.players.join(' · ') : t('lobby.noPlayers') }}
          </p>
          <p
            v-if="game.status === 'finished' && game.winner"
            class="mt-1 break-words text-sm font-medium text-accent"
          >
            {{ t('lobby.winner', { name: game.winner }) }}
          </p>
        </div>
      </div>
      <div class="flex shrink-0 items-center justify-between gap-6 sm:text-right">
        <div>
          <p class="text-xs font-medium text-accent">
            {{ t('lobby.playerCount', game.players.length) }}
          </p>
          <p class="mt-1 text-xs text-ink-muted">
            {{ t('lobby.created') }} <time :datetime="game.createdAt">{{ date }}</time>
          </p>
        </div>
        <span
          class="text-sm font-semibold text-ink transition-colors group-hover:text-accent group-focus-visible:text-accent"
        >
          {{ t('lobby.open') }} <span aria-hidden="true">→</span>
        </span>
      </div>
    </RouterLink>
  </AppCard>
</template>
