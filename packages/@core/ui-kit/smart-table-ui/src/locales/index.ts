import type { VxeUIExport } from 'vxe-table';

import type { Ref } from 'vue';

import { watch } from 'vue';

/** SmartTable 语言包模块类型（包含 vxe-pc-ui 原生词条与 smartTable 扩展词条）。 */
export interface SmartTableLocaleModule {
  default: Record<string, any>;
}

/** SmartTable 语言包按需加载函数类型。 */
export type SmartTableLocaleLoader = () => Promise<SmartTableLocaleModule>;

/** SmartTable 国际化原子提交/回滚句柄（结构兼容 `@vben/locales` 的 `LocaleUpdate`）。 */
export interface SmartTableLocaleUpdate {
  apply(): void;
  restore(): void;
}

/** SmartTable 国际化适配器接口（结构兼容 `@vben/locales` 的 `LocaleAdapter`）。 */
export interface SmartTableLocaleAdapter {
  prepare(
    load: SmartTableLocaleLoader,
    lang: string,
  ): Promise<() => SmartTableLocaleUpdate>;
}

interface SmartTableLocaleSelection {
  lang: string;
  messages: Record<string, any>;
}

type SmartTableI18nApi = Pick<VxeUIExport, 'setI18n' | 'setLanguage'>;

let selected: SmartTableLocaleSelection | undefined;
let standalone: SmartTableLocaleSelection | undefined;
let tableApi: SmartTableI18nApi | undefined;

/**
 * 将当前生效的语言包应用到已绑定的 VxeUI 实例。
 * 优先使用全局 `smartTableLocaleAdapter` 提交的结果，未接管时使用独立模式的兜底结果。
 */
function applySmartTableLocale() {
  const selection = selected ?? standalone;
  if (tableApi && selection) {
    tableApi.setI18n(selection.lang as any, selection.messages);
    tableApi.setLanguage(selection.lang as any);
  }
}

/**
 * SmartTable 内置按需语言包映射。
 * 保持字面量键以提供精确类型推断，可直接作为 `defineLocaleConfig` 的资源配置。
 */
export const smartTableLocales = {
  'en-US': () => import('./langs/en-US'),
  'zh-CN': () => import('./langs/zh-CN'),
  'zh-TW': () => import('./langs/zh-TW'),
} satisfies Record<string, SmartTableLocaleLoader>;

/**
 * 按需加载指定语言的 SmartTable 词条对象，未内置的语言回退至 `en-US`。
 *
 * @param locale 语言标识（如 `zh-CN`、`en-US`、`zh-TW`）
 * @returns 合并了 vxe-pc-ui 与 smartTable 词条的语言对象
 */
export async function loadSmartTableLocale(
  locale: string,
): Promise<Record<string, any>> {
  const loaders: Record<string, SmartTableLocaleLoader> = smartTableLocales;
  // 未打包对应语言包时回退至 en-US，避免界面出现未翻译的原始 key。
  const loader = loaders[locale] ?? smartTableLocales['en-US'];
  const module = await loader();
  return module.default ?? {};
}

/**
 * SmartTable 国际化适配器，可直接注册到 `defineLocaleConfig({ adapters: { smartTable: smartTableLocaleAdapter } })`。
 * 内部通过结构化协议实现，避免 `@vben-core/smart-table-ui` 反向依赖 `@vben/locales` 或 `@vben/plugins`。
 */
export const smartTableLocaleAdapter: SmartTableLocaleAdapter = {
  async prepare(load, lang) {
    const module = await load();
    const next: SmartTableLocaleSelection = {
      lang,
      messages: module.default ?? {},
    };
    return () => {
      const previous = selected;
      return {
        apply() {
          selected = next;
          applySmartTableLocale();
        },
        restore() {
          selected = previous;
          applySmartTableLocale();
        },
      };
    };
  },
};

/**
 * 绑定 SmartTable 的 VxeUI 实例以同步语言包。
 * 若宿主已通过 `smartTableLocaleAdapter` 接管，则直接补刷已选语言；
 * 否则在独立模式下监听 `locale` 按需加载内置语言包并防止异步竞态覆盖。
 *
 * @param api VxeUI 实例（需提供 `setI18n` 与 `setLanguage`）
 * @param locale 当前语言的响应式引用
 */
export function bindSmartTableLocale(
  api: SmartTableI18nApi,
  locale: Readonly<Ref<string>>,
) {
  tableApi = api;
  if (selected) {
    applySmartTableLocale();
    return;
  }
  watch(
    locale,
    async (lang, _, onCleanup) => {
      if (selected) {
        return;
      }
      let current = true;
      onCleanup(() => {
        current = false;
      });
      const messages = await loadSmartTableLocale(lang);
      // 仅在仍为最新请求且未被外部适配器接管时写入，避免旧请求覆盖新语言。
      if (current && !selected) {
        standalone = { lang, messages };
        applySmartTableLocale();
      }
    },
    { immediate: true },
  );
}
