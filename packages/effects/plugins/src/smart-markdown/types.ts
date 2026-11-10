import type { Ref } from 'vue';

type SmartMarkdownEditMode = 'html' | 'ir' | 'preview' | 'sv' | 'wysiwyg';
type SmartMarkdownThemeMode = 'dark' | 'light';
type SmartMarkdownLang =
  | 'en_US'
  | 'fr_FR'
  | 'ja_JP'
  | 'ko_KR'
  | 'pt_BR'
  | 'ru_RU'
  | 'sv_SE'
  | 'zh_CN'
  | 'zh_TW';

interface SmartMarkdownProps {
  mode?: SmartMarkdownEditMode;
  value?: string;
  theme?: SmartMarkdownThemeMode;
  width?: number | string;
  height?: number | string;
  options?: Record<string, any>;
  lang?: SmartMarkdownLang;
}

interface SmartMarkdownListeners {
  'update:value': [string];
  change: [string];
}

/** useSmartMarkdown 的配置及内容管理 API，每次调用持有独立状态。 */
interface SmartMarkdownApi {
  /** 读取当前保存的 Markdown 内容；组件尚未挂载时返回初始化内容。 */
  getValue: () => string;
  /**
   * 合并组件配置，嵌套对象递归合并，数组整体替换。
   * @param stateOrFn 配置补丁，或根据当前配置生成补丁的函数
   * @returns 无返回值；组件显式属性优先于这里设置的配置
   */
  setState: (
    stateOrFn:
      | ((previous: SmartMarkdownProps) => Partial<SmartMarkdownProps>)
      | Partial<SmartMarkdownProps>,
  ) => void;
  /**
   * 更新 hook 管理的内容，支持在挂载前调用，不主动触发组件事件。
   * @param value Markdown 文本；绑定组件 value 或 v-model 时以绑定值为准
   * @returns 无返回值
   */
  setValue: (value: string) => void;
  /**
   * 在 setup 中订阅全部配置或选定字段，订阅随组件作用域自动清理。
   * @param selector 可选的状态选择函数
   * @returns 只读的响应式状态引用
   */
  useStore: <S = SmartMarkdownProps>(
    selector?: (state: SmartMarkdownProps) => S,
  ) => Readonly<Ref<S>>;
}

export type {
  SmartMarkdownApi,
  SmartMarkdownLang,
  SmartMarkdownListeners,
  SmartMarkdownProps,
};
