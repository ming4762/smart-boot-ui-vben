import { h } from 'vue';

import { $t as t } from '@vben/locales';

import { createConfirm, successMessage } from '@smart/common/utils';

/**
 * 一次性展示本次创建账号的初始密码，关闭弹窗后不保存在前端状态中。
 *
 * @param passwords 用户ID与初始密码
 * @param copy 用户主动点击时执行的复制操作
 * @returns 无
 */
export function showInitialPasswords(
  passwords: Record<string, string>,
  copy: (text: string) => void,
): void {
  const entries = Object.entries(passwords);
  const firstEntry = entries[0];
  if (!firstEntry) {
    return;
  }
  const content =
    entries.length === 1
      ? firstEntry[1]
      : entries
          .map(([userId, password]) => `${userId}: ${password}`)
          .join('\n');
  createConfirm({
    iconType: 'warning',
    okText: t('system.views.user.button.copyPassword'),
    onOk: () => {
      copy(content);
      successMessage(t('common.message.copySuccess'));
    },
    title: t('system.views.user.message.resetSavePassword'),
    // 使用文本节点，避免用户ID或密码被作为 HTML 解析。
    content: h('pre', { style: 'white-space: pre-wrap' }, content),
  });
}
