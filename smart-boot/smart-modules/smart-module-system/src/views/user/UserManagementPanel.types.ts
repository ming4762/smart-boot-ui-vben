import type { ExtendSmartTableApi, SmartTableProps } from '@vben/common-ui';
import type { Recordable } from '@vben/types';

/** 场景校验通过后的账户创建选择及确认提示。 */
export interface UserAccountCreationSelection {
  confirmContent?: string;
  confirmTitle?: string;
  successText: string;
  userIdList: Array<number | string>;
}

/** 公共面板提供的操作；表格 API 仅可在面板初始化后通过回调获取。 */
export interface UserManagementContext {
  /**
   * 校验当前选择并发起账户创建确认。
   * @returns 无返回值
   * @throws 场景校验或租户上下文无效时可能抛出错误
   */
  createAccounts: () => void;
  /**
   * 获取面板表格 API，供工具栏点击时操作。
   * @returns 当前面板的表格 API
   * @throws 初始化完成前调用会抛出错误
   */
  getTableApi: () => ExtendSmartTableApi;
}

/** 两个用户入口的列表、表单和专属操作差异；用户写入统一由面板处理。 */
export interface UserManagementAdapter {
  /**
   * 创建场景表格配置；回调中的表格 API 只能在用户交互时获取。
   * @param context 面板共用操作
   * @returns 列表、表单及工具栏配置
   * @throws 配置初始化错误向调用方传播
   */
  createTableOptions: (context: UserManagementContext) => SmartTableProps;
  /**
   * 校验并筛选待创建账户的用户，失败时由场景提示原因。
   * @param rows 当前勾选的用户
   * @returns 账户创建选择及提示，校验失败返回 false
   * @throws 场景校验错误向调用方传播
   */
  prepareCreateAccounts: (
    rows: Recordable<any>[],
  ) => false | UserAccountCreationSelection;
}
