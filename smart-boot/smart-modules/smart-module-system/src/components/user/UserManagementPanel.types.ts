import type { Recordable } from '@vben/types';

import type { UserFields } from '../../api/UserApi';

/** 用户及租户ID沿用接口的数字或字符串表示，避免长整型精度丢失。 */
export type UserId = number | string;

/** 账户属于共享用户，租户只用于校验用户管理范围。 */
export interface UserAccount extends Recordable<any> {
  accountStatus?: null | string;
  id: UserId;
  userId: UserId;
}

/** 两个入口使用相同列表结构；租户关系字段与全局用户字段分开表达。 */
export interface UserManagementRow extends UserFields {
  bindBy?: string;
  bindTime?: string;
  buildIn?: boolean;
  tenantUseYn?: boolean;
  userAccount?: null | UserAccount;
  userId: UserId;
  useYn?: boolean;
}

/** 角色、账户等弹窗固定打开时的租户和用户，避免请求过程中切换范围。 */
export interface UserManagementSelection {
  tenantId: UserId;
  userId: UserId;
}

/** 统一面板参数；当前租户入口可省略 tenantId，由面板读取登录租户。 */
export interface UserManagementPanelProps {
  activated?: boolean;
  /** 页面提供的新增默认值，不影响编辑已有用户时的数据回显。 */
  initialValues?: Partial<UserFields>;
  /** 页面提供的列表筛选条件；目标租户始终由 tenantId 确定。 */
  queryParameters?: Recordable<any>;
  tableId?: string;
  tenantId?: UserId;
}
