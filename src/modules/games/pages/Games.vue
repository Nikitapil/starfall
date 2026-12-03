<script setup lang="ts">
import { useI18n } from '@/plugins/i18n';
import { onMounted, onUnmounted, ref } from 'vue';
import { useRouter } from 'vue-router';
import AppPageHeader from '@/components/layout/AppPageHeader.vue';
import AppButton from '@/components/ui/AppButton.vue';
import AppCard from '@/components/ui/AppCard.vue';
import IconStar from '@/components/icons/IconStar.vue';
import StarfallLoader from '@/components/ui/StarfallLoader.vue';
import { useGamesList } from '../useGamesList';
import GameListItem from '@/modules/games/components/GameListItem.vue';
import CreateGameModal from '@/modules/games/components/CreateGameModal.vue';

const { tab, games, getGames, selectTab, openTab, clear, isLoading, error } = useGamesList();

const router = useRouter();
const isCreateModalOpen = ref(false);

const tabs = ['available', 'mine'] as const;

const { t } = useI18n();

onMounted(openTab);
onUnmounted(clear);
</script>

<template>
  <section class="w-full py-12 sm:py-16">
    <AppPageHeader
      :eyebrow="t('lobby.eyebrow')"
      :title="t('lobby.title')"
      :description="t('lobby.description')"
    >
      <template #actions>
        <AppButton
          size="lg"
          @click="isCreateModalOpen = true"
        >
          <template #leading><span aria-hidden="true">+</span></template>
          {{ t('lobby.create') }}
        </AppButton>
      </template>
    </AppPageHeader>

    <div class="mt-8 inline-flex max-w-full gap-1 rounded-control border border-line bg-canvas p-1">
      <AppButton
        v-for="item in tabs"
        :id="`games-tab-${item}`"
        :key="item"
        role="tab"
        :variant="tab === item ? 'primary' : 'ghost'"
        @click="selectTab(item)"
      >
        {{ t(`lobby.${item}`) }}
      </AppButton>
    </div>

    <div id="games-panel">
      <div
        v-if="isLoading"
        class="grid min-h-80 place-items-center py-16"
      >
        <StarfallLoader :label="t('lobby.loading')" />
      </div>

      <AppCard
        v-else-if="error"
        class="mt-8 text-center"
        variant="danger"
      >
        <p
          role="alert"
          class="text-sm text-ink"
        >
          {{ error }}
        </p>
        <AppButton
          class="mt-5"
          variant="secondary"
          @click="getGames"
        >
          {{ t('common.retry') }}
        </AppButton>
      </AppCard>

      <AppCard
        v-else-if="!games.length"
        class="mt-8 flex min-h-80 flex-col items-center justify-center text-center"
      >
        <span
          class="grid size-16 place-items-center rounded-full border border-accent/20 bg-accent-soft text-accent"
          aria-hidden="true"
        >
          <IconStar class="size-8" />
        </span>
        <h2 class="mt-6 font-display text-2xl font-semibold tracking-tight text-ink">
          {{ t(tab === 'mine' ? 'lobby.mineEmptyTitle' : 'lobby.emptyTitle') }}
        </h2>
        <p class="mt-3 max-w-sm text-sm leading-6 text-ink-muted">
          {{ t(tab === 'mine' ? 'lobby.mineEmptyText' : 'lobby.emptyText') }}
        </p>
      </AppCard>

      <div
        v-else
        class="mt-8"
      >
        <p class="mb-4 text-sm text-ink-muted">{{ t('lobby.gameCount', games.length) }}</p>

        <ul class="grid gap-3">
          <GameListItem
            v-for="game in games"
            :key="game.id"
            :game="game"
          />
        </ul>
      </div>
    </div>
  </section>
  <CreateGameModal
    v-if="isCreateModalOpen"
    v-model="isCreateModalOpen"
    @created="router.push({ name: 'game', params: { gameId: $event } })"
  />
</template>
