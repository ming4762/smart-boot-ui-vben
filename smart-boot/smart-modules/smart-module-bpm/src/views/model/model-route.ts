import type { LocationQuery } from 'vue-router';

import { assertBpmId } from '../../ids';
import { BPM_PERMISSIONS } from '../../permissions';

/** 后台隐藏菜单的固定路由名称；只定位已下发的路由，不自动注册。 */
export const BPM_DESIGNER_ROUTE_NAME = 'BpmDesigner';

/** 页面只接收白名单模式和字符串 ID，不接受 XML、状态、权限或任意跳转地址。 */
export type BpmDesignerContext =
  | { mode: 'create'; categoryId?: string }
  | { mode: 'edit' | 'versions'; id: string }
  | { mode: 'preview' };

/**
 * 读取设计器入口参数；数组、空值、零/越界 ID 及相互冲突的模式参数均拒绝。
 * @param query Vue Router 原始查询参数；没有业务参数时保留原本地审查入口
 * @returns 已验证的最小页面上下文
 * @throws TypeError 入口模式或参数非法
 */
export function readBpmDesignerContext(
  query: LocationQuery,
): BpmDesignerContext {
  const { mode, id, categoryId } = query;
  if (mode === undefined && id === undefined && categoryId === undefined) {
    return { mode: 'preview' };
  }
  if (mode === 'create' && id === undefined) {
    if (categoryId !== undefined) {
      assertBpmId(categoryId);
      if (categoryId === '0') {
        throw new TypeError('Expected positive category ID');
      }
    }
    return { mode, ...(categoryId === undefined ? {} : { categoryId }) };
  }
  if ((mode === 'edit' || mode === 'versions') && categoryId === undefined) {
    assertBpmId(id);
    if (id === '0') {
      throw new TypeError('Expected positive model ID');
    }
    return { mode, id };
  }
  throw new TypeError('Invalid BPM designer context');
}

/**
 * 各入口按实际操作授权；版本入口不附加 get/save，编辑不附加创建权限。
 * @param context 已通过参数校验的入口上下文
 * @param codes 当前认证服务返回的权限码
 * @returns 当前身份能否访问该入口；服务端仍最终检查权限、租户及状态
 */
export function canAccessBpmDesigner(
  context: BpmDesignerContext,
  codes: readonly string[],
): boolean {
  const p = BPM_PERMISSIONS.model;
  let required: string[] = [p.save];
  if (context.mode === 'versions') {
    required = [p.listVersions];
  }
  if (context.mode === 'edit') {
    required = [p.get, p.update];
  }
  return required.every((code) => codes.includes(code));
}
