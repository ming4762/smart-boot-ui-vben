import type { HttpResponse } from '@vben/request';

import { nextTick } from 'vue';

import { useApiExceptionStore } from '@vben/stores';

import { message as Message } from 'antdv-next';
import { createPinia, setActivePinia } from 'pinia';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { errorMessage } from '../antd-message-utils';

// 仅加载实际使用的组件，避开整包入口中日期组件的 Node ESM 依赖解析问题。
// Message 保持真实实现，重复提示用例直接验证 DOM 中的显示数量。
vi.mock('antdv-next', async () => {
  const [{ default: message }, { default: Modal }] = await Promise.all([
    import('antdv-next/dist/message/index'),
    import('antdv-next/dist/modal/index'),
  ]);
  return { message, Modal };
});

/** 等待真实消息组件完成渲染；虚拟时间避免消息自动关闭造成断言不稳定。 */
async function flushMessages() {
  await nextTick();
  await vi.advanceTimersByTimeAsync(50);
  await nextTick();
}

/** 读取用户当前看到的错误提示，不约束内部使用 key 更新还是主动去重。 */
function getErrorMessages() {
  return [...document.querySelectorAll('.ant-message-error')].map(
    (element) => element.textContent,
  );
}

describe('errorMessage', () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setActivePinia(createPinia());
    Message.config({ duration: 3, pauseOnHover: false });
    vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(async () => {
    // 先让消息自然关闭，使后续去重实现的关闭回调也能清理状态。
    await vi.advanceTimersByTimeAsync(5000);
    Message.destroy();
    await flushMessages();
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('显示字符串错误消息', async () => {
    errorMessage('操作失败');

    await flushMessages();

    expect(getErrorMessages()).toEqual(['操作失败']);
  });

  it('显示 Error 对象的 message', async () => {
    errorMessage(new Error('请求超时'));

    await flushMessages();

    expect(getErrorMessages()).toEqual(['请求超时']);
  });

  it('显示非 500 响应的 message', async () => {
    const response: HttpResponse = {
      code: 403,
      data: null,
      message: '无权访问',
    };

    errorMessage(response);

    await flushMessages();

    expect(getErrorMessages()).toEqual(['无权访问']);
  });

  it('多个请求同时报告相同消息时只显示一条', async () => {
    // 每个微任务模拟一个独立请求失败；不返回可等待关闭的消息句柄。
    await Promise.all(
      Array.from({ length: 10 }, () =>
        Promise.resolve().then(() => {
          errorMessage('token 失效');
        }),
      ),
    );

    await flushMessages();

    expect(getErrorMessages()).toEqual(['token 失效']);
  });

  it('不同 Error 实例包含相同文本时只显示一条', async () => {
    errorMessage(new Error('登录已过期'));
    errorMessage(new Error('登录已过期'));
    errorMessage(new Error('登录已过期'));

    await flushMessages();

    expect(getErrorMessages()).toEqual(['登录已过期']);
  });

  it('字符串、Error 和响应对象包含相同文本时只显示一条', async () => {
    errorMessage('请重新登录');
    errorMessage(new Error('请重新登录'));
    errorMessage({ code: 401, data: null, message: '请重新登录' });

    await flushMessages();

    expect(getErrorMessages()).toEqual(['请重新登录']);
  });

  it('相同消息仍在显示时再次触发不会增加提示', async () => {
    errorMessage('网络异常');
    await flushMessages();
    await vi.advanceTimersByTimeAsync(500);

    errorMessage('网络异常');
    await flushMessages();

    expect(getErrorMessages()).toEqual(['网络异常']);
  });

  it('合并重复消息时仍保留其他不同消息', async () => {
    errorMessage('token 失效');
    errorMessage('保存失败');
    errorMessage('token 失效');
    errorMessage('无权访问');
    errorMessage('保存失败');

    await flushMessages();

    expect(getErrorMessages()).toHaveLength(3);
    expect(getErrorMessages()).toEqual(
      expect.arrayContaining(['token 失效', '保存失败', '无权访问']),
    );
  });

  it('消息自动关闭后允许再次显示相同文本', async () => {
    errorMessage('服务暂时不可用');
    await flushMessages();
    expect(getErrorMessages()).toEqual(['服务暂时不可用']);

    await vi.advanceTimersByTimeAsync(4000);
    await nextTick();
    expect(getErrorMessages()).toEqual([]);

    errorMessage('服务暂时不可用');
    await flushMessages();

    expect(getErrorMessages()).toEqual(['服务暂时不可用']);
  });

  it('返回的句柄可以关闭消息，关闭后允许再次显示', async () => {
    const close = errorMessage('提交失败');
    await flushMessages();
    expect(getErrorMessages()).toEqual(['提交失败']);
    expect(close).toBeTypeOf('function');

    if (typeof close === 'function') {
      close();
    }
    await vi.advanceTimersByTimeAsync(1000);
    await nextTick();
    expect(getErrorMessages()).toEqual([]);

    errorMessage('提交失败');
    await flushMessages();

    expect(getErrorMessages()).toEqual(['提交失败']);
  });

  it('500 响应携带异常编号时展示异常详情，不显示普通消息', async () => {
    errorMessage({
      code: 500,
      data: null,
      exceptionNo: 1001,
      message: '服务器异常',
    });

    await flushMessages();

    const store = useApiExceptionStore();
    expect(store.modalShow).toBe(true);
    expect(store.exceptionNoList).toEqual([1001]);
    expect(getErrorMessages()).toEqual([]);
  });

  it('500 响应没有异常编号时保留现有返回行为', async () => {
    const result = errorMessage({
      code: 500,
      data: null,
      message: '服务器异常',
    });

    await flushMessages();

    expect(result).toBe(false);
    expect(useApiExceptionStore().modalShow).toBe(false);
    expect(getErrorMessages()).toEqual([]);
  });
});
