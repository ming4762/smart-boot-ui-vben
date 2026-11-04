import { $t, $te } from '@vben/locales';

/**
 * 将 bpmn-js 的原始文案交给项目国际化；未知文案保留原文，便于后续依赖升级补齐。
 * @param template bpmn-js 文案模板
 * @param replacements 模板占位参数；只作为文本插值，不按 HTML 解释
 * @returns 当前语言的文案；未收录时返回替换占位符后的原文，不抛出业务异常
 */
export function translateBpmn(
  template: string,
  replacements: Record<string, number | string> = {},
): string {
  const key = `bpm.designer.bpmn[${JSON.stringify(template)}]`;
  if ($te(key)) {
    return $t(key, replacements);
  }
  return template.replaceAll(/\{([^}]+)\}/g, (match, name: string) =>
    Object.hasOwn(replacements, name) ? String(replacements[name]) : match,
  );
}

/** 按 bpmn-js 官方 additionalModules 接口替换翻译服务，不修改第三方源码。 */
export const bpmTranslateModule = { translate: ['value', translateBpmn] };
