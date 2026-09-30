<script setup lang="ts">
import { computed, ref, unref } from 'vue';

import { useVbenModal } from '@vben/common-ui';
import { $t as t } from '@vben/locales';
import { SmartTinymcePreview } from '@vben/plugins/smart-tinymce';

import { Tag } from 'antdv-next';

import { markAsReadApi } from '#/api';

import { getMessagePriorityEnum } from '../SmartMessageConstants';
import { getDetailByIdApi } from '../views/SystemMessage/SmartMessageSystemListView.api';

/** 消息弹窗接收的消息标识，以及个人消息可选的已读状态。 */
interface SystemMessageModalData {
  id: number;
  messageId: number;
  readYn?: boolean;
}

const emit = defineEmits<{ confirm: [] }>();

const messageDataRef = ref<any>({});

const [Modal, modalApi] = useVbenModal<SystemMessageModalData>({
  title: t('common.button.look'),
  class: 'w-[800px] min-h-[500px]',
  onOpened: async () => {
    const modalData = modalApi.getData();
    if (!modalData) {
      throw new Error('消息弹窗缺少消息数据');
    }
    try {
      modalApi.setState({ loading: true });
      messageDataRef.value =
        (await getDetailByIdApi(modalData.messageId)) || {};
    } finally {
      modalApi.setState({ loading: false });
    }
  },
  onConfirm: async () => {
    const modalData = modalApi.getData();
    if (!modalData) {
      throw new Error('消息弹窗缺少消息数据');
    }
    const { id, readYn } = modalData;
    if (readYn) {
      modalApi.close();
      return;
    }
    try {
      modalApi.setState({ confirmLoading: true });
      await markAsReadApi({
        messageIdList: [id],
      });
      emit('confirm');
      modalApi.close();
    } finally {
      modalApi.setState({ confirmLoading: false });
    }
  },
});

const messagePriorityEnum = getMessagePriorityEnum();
/**
 * 优先级计算属性
 */
const computedMessagePriority = computed(() => {
  const enumList = messagePriorityEnum.filter(
    (item) => item.value === unref(messageDataRef).priority,
  );
  if (enumList.length > 0) {
    return enumList[0];
  }
  return null;
});
</script>

<template>
  <Modal>
    <div>
      <div>
        <h2 class="message-title">{{ messageDataRef.title }}</h2>
        <div v-if="computedMessagePriority !== null" class="sub-title">
          <Tag :color="computedMessagePriority!.color">
            {{ computedMessagePriority!.label }}
          </Tag>
          <span class="sub-title-sender">
            {{ messageDataRef.sender?.fullName || messageDataRef.createBy }}
          </span>
          <span class="sub-title-sender">{{ messageDataRef.sendTime }}</span>
        </div>
      </div>
      <SmartTinymcePreview :content="messageDataRef.content" />
    </div>
  </Modal>
</template>

<style scoped>
.message-title {
  margin: 0 0 14px;
  font-size: 22px;
  line-height: 1.4;
}

.sub-title {
  margin-bottom: 22px;
  font-size: 0;
  line-height: 20px;
  hyphens: auto;
  overflow-wrap: break-word;
}

.sub-title-sender {
  display: inline-block;
  margin: 0 10px 10px 0;
  font-size: 15px;
  vertical-align: middle;
  -webkit-tap-highlight-color: rgb(0 0 0 / 0%);
}
</style>
