import type { BpmAssigneeRuleType } from '../../../types/bpm';

import JSONBig from 'json-bigint';

import { assertBpmId } from '../../../ids';

/** 编辑器内的规则：业务 ID 保持字符串，仅写入扩展 JSON 时转换为整数。 */
export interface BpmAssigneeRule {
  type: BpmAssigneeRuleType;
  targetIds: string[];
  variableName?: null | string;
  description?: null | string;
}

// 对齐 BpmBpmnSupport；拒绝重复键及原型字段，不依赖浏览器原生 BigInt。
const json = JSONBig({
  strict: true,
  alwaysParseAsBig: true,
  useNativeBigInt: false,
  storeAsString: false,
  protoAction: 'error',
  constructorAction: 'error',
});
const targetedTypes = new Set([
  'DEPARTMENT_LEADER',
  'ROLE',
  'USER',
  'USER_GROUP',
]);
const ruleTypes = new Set([
  ...targetedTypes,
  'INITIATOR',
  'INITIATOR_DEPARTMENT_LEADER',
  'PROCESS_VARIABLE',
]);

/** 校验 UI 规则结构；不接受 number，即使其当前数值尚在安全整数范围内。 */
function validateRules(value: unknown): asserts value is BpmAssigneeRule[] {
  if (!Array.isArray(value) || value.length === 0 || value.length > 32) {
    throw new TypeError('Expected 1 to 32 assignee rules');
  }
  for (const rule of value) {
    if (
      !rule ||
      typeof rule !== 'object' ||
      Array.isArray(rule) ||
      !ruleTypes.has(rule.type) ||
      Object.keys(rule).some(
        (key) =>
          !['description', 'targetIds', 'type', 'variableName'].includes(key),
      )
    ) {
      throw new TypeError('Invalid assignee rule');
    }
    if (!Array.isArray(rule.targetIds)) {
      throw new TypeError('Expected target ID array');
    }
    for (const id of rule.targetIds) {
      assertBpmId(id);
      if (id === '0') {
        throw new TypeError('Target ID must be positive');
      }
    }
    const requiresTargets = targetedTypes.has(rule.type);
    if (
      requiresTargets ? rule.targetIds.length === 0 : rule.targetIds.length > 0
    ) {
      throw new TypeError('Targets do not match rule type');
    }
    for (const key of ['variableName', 'description']) {
      if (
        rule[key] !== null &&
        rule[key] !== undefined &&
        typeof rule[key] !== 'string'
      ) {
        throw new TypeError('Expected text rule field');
      }
    }
    // 后端只接受简单变量标识符；额外排除 JS $ 锚点可接受的末尾换行，其他规则不能夹带变量绑定。
    if (
      rule.type === 'PROCESS_VARIABLE'
        ? typeof rule.variableName !== 'string' ||
          !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(rule.variableName) ||
          rule.variableName.trim() !== rule.variableName
        : (rule.variableName ?? '') !== ''
    ) {
      throw new TypeError('Invalid rule variable');
    }
  }
}

/**
 * 读取 XML 扩展中的规则 JSON，将整数 ID 无损转为 UI 字符串。
 * @param text assigneeRules 的文本内容
 * @returns 已校验的规则；缺省 targetIds 规范为 []
 * @throws JSON、整数表示、Long 范围或规则结构非法时拒绝读取
 */
export function decodeAssigneeRules(text: string): BpmAssigneeRule[] {
  // json-bigint 会接受 1.0/1e3 等整数值；后端要求整数 token，因此先检查数字字面量。
  // 跳过完整字符串（包括转义引号）；仅替换数字为 0 交给原生解析器检查语法，ID 不经 Number 中转。
  const syntaxOnly = text.replaceAll(
    /"(?:[^"\\]|\\.)*"|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?/g,
    (token) => {
      if (token.startsWith('"')) {
        return token;
      }
      assertBpmId(token);
      if (token === '0') {
        throw new TypeError('Target ID must be positive');
      }
      return '0';
    },
  );
  JSON.parse(syntaxOnly);
  const rules: unknown = json.parse(text);
  if (Array.isArray(rules)) {
    for (const rule of rules) {
      if (rule && typeof rule === 'object' && !Array.isArray(rule)) {
        if (rule.targetIds === undefined) {
          rule.targetIds = [];
        } else if (Array.isArray(rule.targetIds)) {
          rule.targetIds = rule.targetIds.map((id: unknown) =>
            json.stringify(id),
          );
        }
      }
    }
  }
  validateRules(rules);
  return rules;
}

/**
 * 将 UI 字符串 ID 写成后端要求的 JSON 整数 token，保留中文和转义文本。
 * @param rules 编辑器规则；禁止传入 number ID
 * @returns 可作为 assigneeRules 文本写入 moddle 的 JSON
 * @throws TypeError：规则或 ID 非法
 */
export function encodeAssigneeRules(rules: BpmAssigneeRule[]): string {
  validateRules(rules);
  return json.stringify(
    rules.map((rule) => ({
      ...rule,
      targetIds: rule.targetIds.map((id) => json.parse(id)),
    })),
  );
}
