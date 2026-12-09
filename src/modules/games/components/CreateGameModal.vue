<script setup lang="ts">
import { useI18n } from '@/plugins/i18n';
import { ref, useId } from 'vue';
import AppModal from '@/components/ui/AppModal.vue';
import IntegerInput from '@/components/ui/IntegerInput.vue';
import AppButton from '@/components/ui/AppButton.vue';
import { CreateStarfallGameDtoExpansionsEnum } from '@/api/swagger/Starfall/data-contracts';
import { useCreateGame } from '../useCreateGame';
import { useForm } from 'vee-validate';

const isOpen = defineModel<boolean>({ required: true });
const emit = defineEmits<{ created: [gameId: string] }>();
const startingHp = ref<string | number | null>(50);
const availableExpansions = Object.values(CreateStarfallGameDtoExpansionsEnum);
const expansions = ref<CreateStarfallGameDtoExpansionsEnum[]>([]);
const formId = `create-game-${useId()}`;
const { createGame, isLoading, error } = useCreateGame();
const { validate } = useForm();

const submit = async () => {
  if (isLoading.value) return;
  const { valid } = await validate();
  if (!valid) return;

  const game = await createGame({
    startingHp: Number(startingHp.value),
    ...(expansions.value.length ? { expansions: expansions.value } : {})
  });
  if (game) {
    emit('created', game.id);
    isOpen.value = false;
  }
};

const { t } = useI18n();
</script>

<template>
  <AppModal
    v-model="isOpen"
    :title="t('lobby.createTitle')"
    :description="t('lobby.createDescription')"
    :dismissible="!isLoading"
  >
    <form
      :id="formId"
      novalidate
      :aria-busy="isLoading || undefined"
      @submit.prevent="submit"
    >
      <IntegerInput
        v-model="startingHp"
        name="startingHp"
        :label="t('lobby.startingHp')"
        :hint="t('lobby.hpHint')"
        required
        autofocus
        :disabled="isLoading"
        rules="integer|max_value:500|min_value:10|required"
        :validationName="t('lobby.hpValidation')"
      />
      <fieldset
        class="mt-5"
        :disabled="isLoading"
      >
        <legend class="mb-2 text-sm font-semibold">{{ t('lobby.expansions') }}</legend>
        <label
          v-for="id in availableExpansions"
          :key="id"
          class="flex cursor-pointer items-center gap-3 rounded-control border border-line p-3"
        >
          <input
            v-model="expansions"
            type="checkbox"
            :value="id"
            class="size-4 accent-accent"
          />
          <span>{{ t(`lobby.expansionNames.${id}`) }}</span>
        </label>
      </fieldset>
      <p
        v-if="error"
        role="alert"
        class="mt-4 rounded-control border border-danger/25 bg-danger/10 px-4 py-3 text-sm text-danger"
      >
        {{ error }}
      </p>
    </form>
    <template #actions>
      <AppButton
        variant="secondary"
        :disabled="isLoading"
        @click="isOpen = false"
        >{{ t('common.cancel') }}</AppButton
      >
      <AppButton
        type="submit"
        :form="formId"
        :loading="isLoading"
      >
        {{ t(isLoading ? 'lobby.creating' : 'lobby.create') }}
      </AppButton>
    </template>
  </AppModal>
</template>
