import type { BpmFlowCondition } from '../../../types/designer';

/**
 * 按后端 BpmBpmnSupport.CONDITION 解析受限表达式，不接受方法、Bean 或脚本。
 * @param text XML 中的表达式正文
 * @returns 可编辑字段；不受支持时返回 undefined；不抛异常
 */
export function parseCondition(text: string): BpmFlowCondition | undefined {
  // Java String.trim 仅去除 <= U+0020；不能用 JS trim 扩大后端允许的字符集合。
  let start = 0;
  let end = text.length;
  while (start < end && (text.codePointAt(start) ?? 0) <= 32) {
    start++;
  }
  while (end > start && (text.codePointAt(end - 1) ?? 0) <= 32) {
    end--;
  }
  const match =
    /^\$\{[ \t\n\v\f\r]*([A-Za-z_][A-Za-z0-9_]{0,63})[ \t\n\v\f\r]*(?:(==|!=|>=|<=|>|<)[ \t\n\v\f\r]*(-?\d+(?:\.\d+)?|true|false|'[A-Za-z0-9_ \u4E00-\u9FFF-]{0,128}'))?[ \t\n\v\f\r]*\}$/.exec(
      text.slice(start, end),
    );
  const variable = match?.[1];
  if (!variable || ['false', 'null', 'true'].includes(variable)) {
    return undefined;
  }
  const scalar = match?.[3] ?? '';
  let valueType: BpmFlowCondition['valueType'] = 'number';
  if (scalar.startsWith("'")) {
    valueType = 'string';
  } else if (['false', 'true'].includes(scalar)) {
    valueType = 'boolean';
  }
  return {
    variable,
    operator: (match?.[2] ?? '') as BpmFlowCondition['operator'],
    valueType,
    value: scalar.startsWith("'") ? scalar.slice(1, -1) : scalar,
  };
}

/**
 * 从受控字段生成表达式并复用同一规则复验；不会经 Number 中转数值。
 * @param condition 面板字段
 * @returns 后端允许的表达式
 * @throws Error：变量、操作符或标量不合法
 */
export function buildCondition(condition: BpmFlowCondition): string {
  const { variable, operator, valueType, value } = condition;
  if (
    !['', '!=', '<', '<=', '==', '>', '>='].includes(operator) ||
    !['boolean', 'number', 'string'].includes(valueType) ||
    !/^[A-Za-z_][A-Za-z0-9_]{0,63}$/.test(variable) ||
    variable.trim() !== variable ||
    (operator &&
      ((valueType === 'number' && !/^-?\d+(?:\.\d+)?$/.test(value)) ||
        (valueType === 'boolean' && !['false', 'true'].includes(value)) ||
        (valueType === 'string' &&
          !/^[A-Za-z0-9_ \u4E00-\u9FFF-]{0,128}$/.test(value)) ||
        value.includes('\n') ||
        value.includes('\r')))
  ) {
    throw new Error('Invalid flow condition');
  }
  const scalar = valueType === 'string' ? `'${value}'` : value;
  const text = operator
    ? `\${${variable} ${operator} ${scalar}}`
    : `\${${variable}}`;
  if (!parseCondition(text)) {
    throw new Error('Invalid flow condition');
  }
  return text;
}
