import type { ExtendSmartTableApi } from '@vben/common-ui';

import { h, ref } from 'vue';

import { $t as t } from '@vben/locales';

import {
  createConfirm,
  errorMessage,
  successMessage,
  warnMessage,
} from '@smart/common/utils';
import { useClipboard } from '@vueuse/core';

import { generateClientSecretApi } from '../IamOauth2ClientListView.api';

/**
 * 封装 OAuth2 客户端密钥生成、服务端密钥回填及客户端明文展示与复制。
 *
 * @param tableApi 提供当前编辑表单和编辑弹窗的表格 API
 * @returns 生成状态及生成操作，客户端明文仅由本次复制弹窗持有
 * @throws 返回的生成操作在表格未挂载时抛出异常；接口失败由请求拦截器统一反馈
 */
export function useClientSecret(
  tableApi: Pick<ExtendSmartTableApi, 'getAddEditForm' | 'getAddEditModal'>,
) {
  const { copy } = useClipboard({ legacy: true });
  const generatingSecret = ref(false);

  /**
   * 仅在用户主动点击时复制客户端明文密钥，成功后关闭弹窗。
   *
   * @param clientSecret 本次生成的客户端明文密钥
   * @param close 复制成功后执行的弹窗关闭动作
   * @returns 复制操作完成；失败时提示并保留弹窗供手动复制
   */
  const copyClientSecret = async (clientSecret: string, close: () => void) => {
    try {
      await copy(clientSecret);
      successMessage(t('common.message.copySuccess'));
      close();
    } catch {
      warnMessage('复制失败，请手动复制客户端密钥');
    }
  };

  /** 请求密钥对并填入服务端密钥，锁定编辑弹窗以避免请求期间切换或保存客户端。 */
  const generateClientSecret = async () => {
    const formApi = tableApi.getAddEditForm();
    if (!formApi || generatingSecret.value) {
      return;
    }
    const modalApi = tableApi.getAddEditModal();
    generatingSecret.value = true;
    modalApi.lock();
    try {
      const secretPair = await generateClientSecretApi().catch(() => {
        // requestClient 已通过公共 errorMessage 提示接口错误，避免重复显示失败消息。
        return undefined;
      });
      if (!secretPair) {
        return;
      }
      const { clientSecret, serverSecret } = secretPair;
      // 服务端校验使用编码后的密钥，客户端连接配置使用对应明文，二者不可混用。
      if (!clientSecret || !serverSecret) {
        errorMessage('生成密钥失败，未获取到完整密钥对');
        return;
      }
      await formApi.setFieldValue('clientSecret', serverSecret);
      createConfirm({
        title: '客户端密钥',
        okText: '复制',
        cancelText: '关闭',
        // 密钥通过文本节点渲染，避免公共工具将字符串按 HTML 解析。
        content: h('div', [
          h(
            'p',
            { class: 'mb-3' },
            '请复制并妥善保存客户端密钥，用于客户端连接配置。保存表单后密钥才会生效。',
          ),
          h(
            'pre',
            { style: 'white-space: pre-wrap; overflow-wrap: anywhere' },
            clientSecret,
          ),
        ]),
        onOk: (close: () => void) => {
          // 手动关闭以保留复制失败时的密钥展示，异步错误由复制操作处理。
          void copyClientSecret(clientSecret, close);
        },
      });
    } catch (error) {
      // 接口错误已提前处理，这里仅反馈本地表单回填或弹窗展示失败。
      errorMessage(error instanceof Error ? error : String(error));
    } finally {
      generatingSecret.value = false;
      modalApi.unlock();
    }
  };

  return {
    generateClientSecret,
    generatingSecret,
  };
}
