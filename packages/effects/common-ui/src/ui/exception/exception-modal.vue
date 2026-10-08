<script setup lang="ts">
import { reactive, ref, watch } from 'vue';

import { IconifyIcon } from '@vben/icons';
import { $t as t } from '@vben/locales';

import { useVbenModal } from '@vben-core/popup-ui';
import { globalShareState } from '@vben-core/shared/global-state';

/** 弹窗向业务反馈接口提交的编号和反馈内容。 */
interface FeedBack {
  exceptionNoList: number[];
  feedBackContent: string;
}

/** 异常反馈弹窗配置；反馈回调必须明确确认保存成功。 */
interface Props {
  open?: boolean;
  exceptionNoList?: number[];
  /** 返回 true 表示整批保存成功，失败可返回 false 或抛出请求错误。 */
  feedbackApi?: (feedback: FeedBack) => Promise<boolean>;
}

const props = withDefaults(defineProps<Props>(), {
  open: false,
  exceptionNoList: undefined,
  feedbackApi: undefined,
});

const emit = defineEmits<{ hide: [] }>();

const model = reactive({
  feedbackMessage: '',
});
const submitLoading = ref(false);
const submitError = ref('');

const RenderTextarea = globalShareState.getComponents().Textarea;
const RenderDefaultButton = globalShareState.getComponents().DefaultButton;
const RenderPrimaryButton = globalShareState.getComponents().PrimaryButton;

const [Modal, modalApi] = useVbenModal({
  header: false,
  footer: false,
  closeOnClickModal: false,
  closeOnPressEscape: false,
  fullscreenButton: false,
  closable: false,
  zIndex: 10_000,
  onOpenChange: (isOpen) => {
    if (isOpen) {
      model.feedbackMessage = '';
      submitError.value = '';
    }
  },
});

const handleHideModal = () => {
  emit('hide');
};

watch(
  () => props.open,
  (val) => {
    if (val) {
      modalApi?.open();
    } else {
      modalApi?.close();
    }
  },
  {
    immediate: true,
  },
);

/** 提交反馈，只有收到保存成功确认才关闭；失败时保留用户输入供重试。 */
const handleSubmit = async () => {
  if (submitLoading.value) {
    return;
  }
  submitError.value = '';
  if (!props.feedbackApi) {
    submitError.value = t('ui.fallback.feedbackUnavailable');
    return;
  }
  submitLoading.value = true;
  try {
    const saved = await props.feedbackApi({
      exceptionNoList: props.exceptionNoList || [],
      feedBackContent: model.feedbackMessage,
    });
    // 同时防止旧后端返回 success(false)，或回调未返回确认值时误关闭。
    if (saved !== true) {
      submitError.value = t('ui.fallback.feedbackFailed');
      return;
    }
    handleHideModal();
  } catch {
    // 请求拦截器可显示具体原因，弹窗仍保留未保存的内容并提供持续可见的提示。
    submitError.value = t('ui.fallback.feedbackFailed');
  } finally {
    submitLoading.value = false;
  }
};
</script>

<template>
  <Modal>
    <div class="exception-modal">
      <div class="exception-modal-body">
        <IconifyIcon
          class="anticon icon"
          icon="ant-design:close-circle-outlined"
        />
        <span class="title">{{ t('ui.fallback.exceptionTitle') }}</span>
        <div class="content">
          <span style="white-space: pre">
            NO: {{ exceptionNoList?.join(' ') }}
          </span>
          <RenderTextarea
            v-model:value="model.feedbackMessage"
            :placeholder="t('ui.formRules.required')"
            :rows="5"
            style="margin-top: 10px"
          />
          <p v-if="submitError" class="text-destructive mt-2" role="alert">
            {{ submitError }}
          </p>
        </div>
      </div>
      <div class="exception-modal-button">
        <RenderDefaultButton @click="handleHideModal">
          {{ t('common.cancel') }}
        </RenderDefaultButton>
        <RenderPrimaryButton
          :loading="submitLoading"
          style="margin-left: 5px"
          @click="handleSubmit"
        >
          {{ t('common.submit') }}
        </RenderPrimaryButton>
      </div>
    </div>
  </Modal>
</template>

<style lang="less" scoped>
.exception-modal {
  padding: 15px;

  &::after {
    content: '';
    display: block;
    clear: both;
  }

  .exception-modal-body {
    .icon {
      margin-right: 16px;
      color: red;
      font-size: 22px;
    }

    .title {
      display: inline;
      overflow: hidden;
      //color: #000000d9;
      font-size: 16px;
      font-weight: 500;
      line-height: 1.4;
    }

    .content {
      margin-top: 8px;
      font-size: 14px;
    }
  }

  .exception-modal-button {
    margin-top: 24px;
    float: right;
  }
}
</style>
