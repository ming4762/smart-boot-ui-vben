import type { VxeComponentSlotType, VxeGlobalRendererHandles } from 'vxe-table';

import type {
  SmartTableButton,
  SmartTableToolbarTool,
} from '../../types/SmartTableToolbarType';

import { isString } from '@vben-core/shared/utils';

import VXETable from 'vxe-table';

import { SmartTableToolbarSlotRenderer } from '../constants';

/**
 * 注册 toolbar 按钮及工具插槽渲染器。
 * @returns 注册完成后结束
 * @author zhongming4762
 */
export default function smartTableToolbarSlotRenderer() {
  VXETable.renderer.add(SmartTableToolbarSlotRenderer, {
    renderToolbarButton(
      _: VxeGlobalRendererHandles.RenderButtonOptions,
      params: VxeGlobalRendererHandles.RenderButtonParams,
    ): VxeComponentSlotType | VxeComponentSlotType[] {
      const button = params.button as SmartTableButton;
      if (!button.slot || isString(button.slot)) {
        return '';
      }
      return button.slot(button);
    },
    renderToolbarTool(
      _: VxeGlobalRendererHandles.RenderToolOptions,
      { tool }: VxeGlobalRendererHandles.RenderToolParams,
    ): VxeComponentSlotType | VxeComponentSlotType[] {
      const { slot } = tool as SmartTableToolbarTool;
      if (!slot || isString(slot)) {
        return '';
      }
      return slot(tool);
    },
  });
}
