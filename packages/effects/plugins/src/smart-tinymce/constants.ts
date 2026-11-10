// eslint-disable-next-line spaced-comment -- TypeScript 类型引用必须使用三斜线，确保调用方加载插件声明。
/// <reference types="./tinymce-modules" />

import type { RawEditorOptions } from 'tinymce';

/**
 * TinyMCE插件路径
 */
export const TINYMCE_PLUGIN_PATH: Record<
  string,
  () => Array<Promise<unknown>> | Promise<unknown>
> = {
  accordion: () => import('tinymce/plugins/accordion'),
  advlist: () => import('tinymce/plugins/advlist'),
  anchor: () => import('tinymce/plugins/anchor'),
  autolink: () => import('tinymce/plugins/autolink'),
  autoresize: () => import('tinymce/plugins/autoresize'),
  autosave: () => import('tinymce/plugins/autosave'),
  charmap: () => import('tinymce/plugins/charmap'),
  code: () => import('tinymce/plugins/code'),
  codesample: () => import('tinymce/plugins/codesample'),
  directionality: () => import('tinymce/plugins/directionality'),
  emoticons: () => [
    import('tinymce/plugins/emoticons'),
    import('tinymce/plugins/emoticons/js/emojis.js'),
  ],
  fullscreen: () => import('tinymce/plugins/fullscreen'),
  help: () => import('tinymce/plugins/help'),
  image: () => import('tinymce/plugins/image'),
  importcss: () => import('tinymce/plugins/importcss'),
  insertdatetime: () => import('tinymce/plugins/insertdatetime'),
  link: () => import('tinymce/plugins/link'),
  lists: () => import('tinymce/plugins/lists'),
  media: () => import('tinymce/plugins/media'),
  nonbreaking: () => import('tinymce/plugins/nonbreaking'),
  pagebreak: () => import('tinymce/plugins/pagebreak'),
  preview: () => import('tinymce/plugins/preview'),
  quickbars: () => import('tinymce/plugins/quickbars'),
  save: () => import('tinymce/plugins/save'),
  searchreplace: () => import('tinymce/plugins/searchreplace'),
  table: () => import('tinymce/plugins/table'),
  visualblocks: () => import('tinymce/plugins/visualblocks'),
  visualchars: () => import('tinymce/plugins/visualchars'),
  wordcount: () => import('tinymce/plugins/wordcount'),
};

/**
 * TinyMCE语言包
 */
export const LANGUAGE_IMPORT_MAP: Record<
  string,
  (plugins?: string[]) => Promise<unknown>[]
> = {
  zh_CN: (pluginList) => {
    const importList = [import('tinymce-i18n/langs7/zh_CN.js')];
    if (pluginList?.includes('help')) {
      importList.push(import('tinymce/plugins/help/js/i18n/keynav/zh_CN.js'));
    }
    return importList;
  },
};

export const DEFAULT_TOOLBAR = [
  'fontsizeselect lineheight searchreplace bold italic underline strikethrough alignleft aligncenter alignright outdent indent  blockquote undo redo removeformat subscript superscript code codesample',
  'hr bullist numlist link  preview anchor pagebreak insertdatetime media  forecolor backcolor fullscreen',
];

export const DEFAULT_PLUGINS = [
  'accordion',
  'advlist',
  'anchor',
  'autolink',
  // 'autoresize',
  'autosave',
  'charmap',
  'code',
  'codesample',
  'directionality',
  'emoticons',
  'fullscreen',
  // 'help',
  'image',
  'importcss',
  'insertdatetime',
  'link',
  'lists',
  'media',
  'nonbreaking',
  'pagebreak',
  'preview',
  'quickbars',
  'save',
  'searchreplace',
  'table',
  'visualblocks',
  'visualchars',
  'wordcount',
];

/**
 * 默认的TinyMCE配置
 */
export const DEFAULT_TINYMCE_CONFIG: Partial<RawEditorOptions> = {
  // 移除右下角品牌标识
  branding: false,
  // 移除升级推广按钮
  promotion: false,
  skin: false,
  content_css: false,
};

export const LANGUAGE_MAP: Record<string, string> = {
  'zh-CN': 'zh_CN',
};

/**
 * TinyMCE皮肤
 */
export const SHIN_IMPORT_MAP: Record<string, () => Array<Promise<unknown>>> = {
  oxide: () => [
    import('tinymce/skins/ui/oxide/skin.min.css'),
    // import('tinymce/skins/content/default/content.css'),
  ],
  'oxide-dark': () => [
    import('tinymce/skins/ui/oxide-dark/skin.min.css'),
    // import('tinymce/skins/content/dark/content.css'),
  ],
};
