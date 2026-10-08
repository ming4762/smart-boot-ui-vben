import type { BpmId } from './types/bpm';

/**
 * 检查标识符仍为合法 Long 字符串，拒绝已经发生精度损失的 number。
 * @param value 标识符；分类根节点可为 "0"
 * @throws TypeError 格式不正确或超过后端 Long 上限
 */
export function assertBpmId(value: unknown): asserts value is BpmId {
  if (
    typeof value !== 'string' ||
    !/^(0|[1-9]\d*)$/.test(value) ||
    value.length > 19 ||
    (value.length === 19 && value > '9223372036854775807')
  ) {
    throw new TypeError('BPM ID must be a decimal Long string');
  }
}

/**
 * 构造固定工作台入口的实例定位参数，适用于路由与通知跳转。
 * @param processInstanceId 平台实例 ID；必须为正 Long 字符串
 * @returns 路由位置，保留原始 ID 字符串
 * @throws TypeError ID 非法；具体详情展示由工作台页面提供
 */
export function bpmInstanceLocation(processInstanceId: BpmId) {
  assertBpmId(processInstanceId);
  if (processInstanceId === '0')
    throw new TypeError('BPM instance ID must be positive');
  return { path: '/bpm/workbench', query: { processInstanceId } };
}
