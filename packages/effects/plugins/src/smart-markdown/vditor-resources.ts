import type Vditor from 'vditor';

/** Vditor 4.0.1 用全局脚本节点去重，资源标记用于识别图标或 CDN 切换。 */
const iconScriptId = 'vditorIconScript';
const iconResourceAttribute = 'data-smart-markdown-icon-resource';

/** 一次编辑器初始化与页面共享资源之间的生命周期接口。 */
interface VditorResources {
  /**
   * 在 Vditor after 返回后的下一轮调用，记录已经加载的图标资源。
   * @returns 无返回值
   */
  markReady: () => void;
  /**
   * 销毁编辑器实例，同时保留页面仍在使用的图标资源标记。
   * @param editor 已完成初始化的编辑器实例
   * @returns 无返回值
   * @throws 透传编辑器销毁异常，资源标记仍会在 finally 中恢复
   */
  destroyEditor: (editor: Pick<Vditor, 'destroy'>) => void;
}

/**
 * 协调编辑器与页面共享图标的生命周期，隔离 Vditor 4.0.1 的兼容处理。
 *
 * @param cdn 本次初始化使用的资源根地址，包含版本路径
 * @param icon 图标类型；默认 ant，空字符串、null 或 false 表示禁用
 * @returns 使用配置快照的生命周期接口；实际共享状态保存在页面脚本节点中
 * @throws 浏览器 DOM 操作失败时抛出异常
 */
export function prepareVditorResources(
  cdn: string,
  icon: false | null | string = 'ant',
): VditorResources {
  const iconResource = icon ? `${cdn}/dist/js/icons/${icon}.js` : null;
  const previousScript = document.querySelector(`#${iconScriptId}`);
  const previousResource = previousScript?.getAttribute(iconResourceAttribute);
  if (iconResource && previousResource && previousResource !== iconResource) {
    // 仅使本模块管理的旧标记失效；禁用图标时保留其他实例使用的共享资源。
    previousScript?.remove();
  }

  return {
    markReady() {
      const iconScript = document.querySelector(`#${iconScriptId}`);
      if (
        iconResource &&
        iconScript &&
        !iconScript.hasAttribute(iconResourceAttribute)
      ) {
        iconScript.setAttribute(iconResourceAttribute, iconResource);
      }
    },
    destroyEditor(editor) {
      const iconScript = document.querySelector(`#${iconScriptId}`);
      try {
        editor.destroy();
      } finally {
        if (iconScript && !document.querySelector(`#${iconScriptId}`)) {
          // 4.0.1 destroy 只删除脚本标记，SVG 仍在 body。放回同一个已执行节点不会
          // 重跑脚本，后续实例可跳过同步 XHR，也不会重复插入 SVG。
          document.head.append(iconScript);
        }
      }
    },
  };
}
