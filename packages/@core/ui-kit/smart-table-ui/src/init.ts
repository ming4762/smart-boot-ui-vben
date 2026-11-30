import type { Component, Slots } from 'vue';

import type { SmartAuthType } from '@vben-core/typings';

import type {
  SetupSmartTable,
  SmartTableMessageHandler,
} from './types/SmartTableAdapterType';

import { computed, defineComponent, watch } from 'vue';

import {
  VxeButton,
  VxeCheckbox,
  VxeIcon,
  VxeInput,
  VxeModal,
  VxeNumberInput,
  VxePager,
  VxeRadioGroup,
  VxeSelect,
  VxeTooltip,
  VxeUI,
  VxeUpload,
} from 'vxe-pc-ui';
import {
  VxeColgroup,
  VxeColumn,
  VxeGrid,
  VxeTable,
  VxeToolbar,
} from 'vxe-table';

import initSmartTableFormatter from './formatter';
import { bindSmartTableLocale } from './locales';
import { initSmartTableRender } from './renderer';

import 'vxe-table/styles/all.scss';
import 'vxe-pc-ui/styles/all.scss';
import './style/index.scss';

interface SmartSetupHandler {
  defaultSlots?: () => Slots;
  getComponent: (name: string) => Component | string | undefined;
  hasPermission: (auth?: SmartAuthType) => boolean;
  messageHandler: SmartTableMessageHandler;
}

/**
 * 消息处理功能
 */
const defaultMessageHandle = () => console.warn('请设置messageHandler');

const DEFAULT_SETUP_HANDLER: SmartSetupHandler = {
  getComponent: (_: string) => undefined,
  hasPermission: (_?: SmartAuthType) => false,
  messageHandler: {
    confirm: defaultMessageHandle,
    error: defaultMessageHandle,
    success: defaultMessageHandle,
    warning: defaultMessageHandle,
  },
};

// 是否加载过
let isInit = false;

const createVirtualComponent = (name = '') => {
  return defineComponent({
    name,
  });
};

/**
 * 初始化组件
 */
const initSmartTableComponent = () => {
  if (isInit) {
    return;
  }
  VxeUI.component(VxeTable);
  VxeUI.component(VxeColumn);
  VxeUI.component(VxeColgroup);
  VxeUI.component(VxeGrid);
  VxeUI.component(VxeToolbar);

  VxeUI.component(VxePager);
  VxeUI.component(VxeSelect);
  VxeUI.component(VxeIcon);
  VxeUI.component(VxeTooltip);
  VxeUI.component(VxeButton);
  VxeUI.component(VxeInput);
  VxeUI.component(VxeNumberInput);
  VxeUI.component(VxeModal);
  VxeUI.component(VxeRadioGroup);
  VxeUI.component(VxeCheckbox);
  VxeUI.component(VxeUpload);

  VxeUI.component(createVirtualComponent('VxeForm'));

  isInit = true;
};

/**
 * 初始化 SmartTable 全局组件、主题、国际化、渲染器与格式化器。
 *
 * @param setupOptions 表格初始化配置项
 */
const setupSmartTable = (setupOptions: SetupSmartTable) => {
  const {
    componentHandler,
    configSmartTable,
    defaultSlots,
    i18nHandler,
    messageHandler,
    permissionHandler,
    watcherField,
  } = setupOptions;

  // 初始化组件
  initSmartTableComponent();
  VxeUI.setConfig({
    translate(key, args) {
      if (!i18nHandler) {
        return key;
      }
      if (key.startsWith('{') && key.endsWith('}')) {
        const i18nKey = key.replace('{', '').replace('}', '');
        return i18nHandler(i18nKey, args);
      }
      return key;
    },
  });

  // 主题与语言拆开处理，避免切换主题时重复触发语言包加载。
  watch(
    () => watcherField.value.theme,
    (theme) => {
      VxeUI.setTheme(theme === 'dark' ? 'dark' : 'light');
    },
    { immediate: true },
  );

  // 绑定语言实例：宿主若已注册 smartTableLocaleAdapter 则自动复用，否则回退为按需监听。
  bindSmartTableLocale(
    VxeUI,
    computed(() => watcherField.value.locale),
  );

  if (messageHandler) {
    Object.assign(DEFAULT_SETUP_HANDLER.messageHandler, messageHandler);
  }

  if (permissionHandler) {
    DEFAULT_SETUP_HANDLER.hasPermission = permissionHandler;
  }
  if (componentHandler) {
    DEFAULT_SETUP_HANDLER.getComponent = componentHandler;
  }
  DEFAULT_SETUP_HANDLER.defaultSlots = defaultSlots;

  configSmartTable(VxeUI);

  // 初始化按钮渲染器
  initSmartTableRender();
  // 初始化全局formatter
  initSmartTableFormatter();
};

export { DEFAULT_SETUP_HANDLER, setupSmartTable };
