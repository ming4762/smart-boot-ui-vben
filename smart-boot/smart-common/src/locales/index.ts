import type { Locale } from 'antdv-next/dist/locale/index';

import type { App } from 'vue';

import type { LocaleMessages, LocaleSetupOptions } from '@vben/locales';

import {
  $ct,
  $t,
  setupI18n as coreSetup,
  createDayjsLocale,
  createMessageLoader,
  createUiLocale,
  defineLocaleConfig,
  loadLocalesMapFromDir,
} from '@vben/locales';
import {
  preferences,
  preferencesManager,
  updatePreferences,
} from '@vben/preferences';

import {
  smartTableLocaleAdapter,
  smartTableLocales,
} from '@vben-core/smart-table-ui';

import dayjs from 'dayjs';

import { readFrontI18nApi } from '../api';

const { adapter: ui, locale: antdLocale } = createUiLocale<Locale>();

const loadLocalMessages = createMessageLoader(
  import.meta.glob('./langs/**/*.json'),
);

/**
 * modules 目录下的国际化信息加载映射。
 */
const modulesLocalesMap = loadLocalesMapFromDir(
  /^\.\.\/modules\/[^/]+\/locales\/langs\/([^/]+)\/([^/]+)\.json$/,
  import.meta.glob('../modules/**/langs/**/*.json'),
);

/**
 * 加载应用本地、模块目录及服务端下发的前台国际化词条。
 *
 * @param lang 目标语言标识
 * @returns 合并后的国际化词条对象
 */
async function loadMessages(lang: string): Promise<LocaleMessages> {
  const [appLocaleMessages, modulesAppLocaleMessages, frontI18nMessage] =
    await Promise.all([
      loadLocalMessages(lang),
      modulesLocalesMap[lang]?.(),
      // 显式透传目标语言，确保在 i18n 原子提交前也能拉取到对应语言的远端词条。
      readFrontI18nApi(lang),
    ]);
  return {
    ...appLocaleMessages,
    ...modulesAppLocaleMessages?.default,
    ...frontI18nMessage,
  };
}

/**
 * Smart Boot 公共国际化配置：统一管理 antdv-next、dayjs 与 SmartTable/VxeTable 语言资源。
 */
const localeConfig = defineLocaleConfig({
  adapters: {
    dayjs: createDayjsLocale(dayjs.locale),
    smartTable: smartTableLocaleAdapter,
    ui,
  },
  languages: {
    'zh-CN': {
      label: '简体中文',
      resources: {
        dayjs: () => import('dayjs/locale/zh-cn'),
        smartTable: smartTableLocales['zh-CN'],
        ui: () => import('antdv-next/dist/locale/zh_CN'),
      },
    },
    'en-US': {
      label: 'English',
      resources: {
        dayjs: () => import('dayjs/locale/en'),
        smartTable: smartTableLocales['en-US'],
        ui: () => import('antdv-next/dist/locale/en_US'),
      },
    },
  },
  loadMessages,
});

/** Smart Boot 应用支持的语言联合类型。 */
export type AppLocale = keyof typeof localeConfig.languages;

/**
 * 初始化应用国际化实例，并在语言切换提交后同步偏好设置。
 *
 * @param app Vue 应用实例
 * @param options 额外的国际化初始化覆盖选项
 */
async function setupI18n(app: App, options: LocaleSetupOptions = {}) {
  await coreSetup(app, {
    ...localeConfig,
    defaultLocale: preferencesManager.getInitialPreferences().app.locale,
    initialLocale: preferences.app.locale,
    missingWarn: !import.meta.env.PROD,
    ...options,
    onLocaleChanged(locale) {
      if (preferences.app.locale !== locale) {
        updatePreferences({ app: { locale } });
      }
      return options.onLocaleChanged?.(locale);
    },
  });
}

export { $ct, $t, antdLocale, localeConfig, setupI18n };
