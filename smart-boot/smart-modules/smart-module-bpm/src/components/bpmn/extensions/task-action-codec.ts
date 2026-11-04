/** 后端 BpmBpmnSupport 仅允许同意和拒绝，不开放尚未实现的办理动作。 */
export type BpmTaskAction = 'APPROVE' | 'REJECT';

/**
 * 校验动作白名单、数量与唯一性；UI 和 XML 预检共用，避免保存端与读取端约束不同。
 * @param value 待校验的动作数组
 * @returns 无返回值，成功后收窄为合法动作数组
 * @throws Error：不是包含 1～2 个不重复白名单项的数组
 */
function assertActions(value: unknown): asserts value is BpmTaskAction[] {
  if (
    !Array.isArray(value) ||
    value.length === 0 ||
    value.length > 2 ||
    new Set(value).size !== value.length ||
    value.some((action) => action !== 'APPROVE' && action !== 'REJECT')
  ) {
    throw new Error('Invalid task actions');
  }
}

/**
 * 读取显式动作扩展；缺省行为由快照处理，不将缺省内容写回模型。
 * @param body actions 扩展中的 JSON 文本
 * @returns 校验通过的动作数组，保留已有顺序
 * @throws Error：JSON 或动作数组不合法
 */
export function decodeTaskActions(body: string): BpmTaskAction[] {
  const value: unknown = JSON.parse(body);
  assertActions(value);
  return value;
}

/**
 * 将明确应用的动作编码为 version=1 扩展的 JSON 文本。
 * @param actions 用户选择的动作数组
 * @returns 合法的 JSON 文本
 * @throws Error：动作数量、唯一性或白名单校验失败
 */
export function encodeTaskActions(actions: BpmTaskAction[]): string {
  assertActions(actions);
  return JSON.stringify(actions);
}
