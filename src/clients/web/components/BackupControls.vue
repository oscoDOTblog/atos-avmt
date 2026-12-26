<script setup lang="ts">
import { ref } from 'vue';
import { backupText, MAX_BACKUP_BYTES, readBackup } from '../../../app/backup.js';
import { useWeb } from '../context.js';

const { data, dataState } = useWeb();
const picker = ref<HTMLInputElement>();
const dialog = ref<HTMLDialogElement>();
const preview = ref<{ text: string; steps: number; answers: number; date: string }>();
const busy = ref(false);
const error = ref('');

function download() {
  error.value = '';
  try {
    const text = backupText(data.snapshot, new Date());
    const link = document.createElement('a');
    link.download = 'AVMT-backup.json';
    link.href = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch {
    error.value = '无法备份。 / The current data could not be backed up.';
  }
}

async function chooseFile() {
  const file = picker.value?.files?.[0];
  if (!file || busy.value) return;
  if (picker.value) picker.value.value = '';
  error.value = '';
  busy.value = true;
  try {
    if (file.size > MAX_BACKUP_BYTES) throw new RangeError();
    const text = await file.text();
    const { steps, answers, savedAt } = readBackup(text);
    preview.value = { text, steps, answers, date: new Date(savedAt).toLocaleDateString() };
    dialog.value?.showModal();
  } catch {
    error.value = '文件无效或版本不同。 / Invalid file or incompatible version. Nothing changed.';
  } finally {
    busy.value = false;
  }
}

async function restore() {
  if (!preview.value || busy.value) return;
  busy.value = true;
  if (await data.restoreBackup(preview.value.text)) {
    // Recreate both clients with the restored profile and clear in-page session counters.
    window.location.reload();
    return;
  }
  busy.value = false;
  dialog.value?.close();
  error.value = '无法恢复。 / Restore failed. Your existing data was kept.';
}
</script>

<template>
  <div class="backup">
    <p>备份包括个人资料、设置、教程、课程进度和回答。 / Back up your profile, settings, tutorials, lesson progress and answers.</p>
    <div class="row">
      <button type="button" :disabled="busy || !dataState.profile || !!dataState.invalid.length" data-testid="export-backup" @click="download">
        保存备份 / Save backup
      </button>
      <button type="button" :disabled="busy || dataState.status !== 'saved'" data-testid="choose-backup" @click="picker?.click()">
        恢复备份 / Restore backup
      </button>
      <input ref="picker" type="file" accept=".json,application/json" hidden data-testid="backup-file" @change="chooseFile">
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
    <dialog ref="dialog" aria-labelledby="backup-title" @cancel="busy && $event.preventDefault()" @close="preview = undefined">
      <h2 id="backup-title">替换本机记录？ / Replace data on this device?</h2>
      <p v-if="preview" data-testid="backup-summary">{{ preview.date }} · {{ preview.steps }} 个已完成步骤 / completed steps · {{ preview.answers }} 个回答 / answers</p>
      <p>这会替换个人资料、设置、教程、课程进度和回答。请先保存当前备份。 / This replaces your profile, settings, tutorials, lesson progress and answers. Save a current backup first.</p>
      <div class="row">
        <button type="button" :disabled="busy" autofocus data-testid="cancel-backup" @click="dialog?.close()">取消 / Cancel</button>
        <button type="button" :disabled="busy" data-testid="confirm-backup" @click="restore">替换并重新加载 / Replace and reload</button>
      </div>
    </dialog>
  </div>
</template>

<style scoped>
dialog { max-width: min(32rem, 90vw); color: inherit; background: var(--bg); border: 1px solid var(--line); border-radius: 1rem; padding: 1.3rem; }
dialog::backdrop { background: rgb(0 0 0 / 55%); }
</style>
