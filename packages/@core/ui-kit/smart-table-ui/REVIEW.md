# SmartTable 审查与改进清单

更新时间：2026-10-03。

本文件记录本次 SmartTable 源码审查、与 `packages/effects/plugins/src/vxe-table` 的对比，以及已实施的调整，供后续继续工作时读取。范围是当前组件包，不是整个前端项目。

## 使用约定

- 问题编号保持不变，修复后更新状态、实现说明和验证结果。
- 源码位置使用文件路径和函数名；组件重构后不要继续引用已删除的文件。
- “待修复”表示源码中仍存在问题，不表示已经完成浏览器复现。
- “已完成”表示实现已调整并通过记录中的静态检查，不代表所有业务场景已验证。
- “建议评估”属于设计或性能优化方向，应结合实际需求决定，不要求全部实施。
- 遵循工作区 AGENTS.md：优先最小修改；没有明确要求时不新增或修改测试文件，不提交或推送代码。

## 当前结构与验证范围

组件已收敛为两层：

```text
use-smart-table.ts → smart-table.vue → VxeGrid
```

- [use-smart-table.ts](./src/use-smart-table.ts)：创建 API，返回绑定该 API 的组件，保留响应式 columns 更新能力。
- [smart-table.vue](./src/smart-table.vue)：合并 Store 与外部配置，组织 hooks，渲染表格、搜索表单和弹窗，管理 API 挂载与卸载。
- [smart-table-api.ts](./src/smart-table-api.ts)：固定定义公开方法，转发到当前挂载组件提供的操作。
- 原 `src/smart-use-table.vue` 和 `src/render/smart-table-render.vue` 已移除，公开导出入口已更新。

两层组件和稳定 API 调整完成后，以下检查通过：

- 包级 `vue-tsc --noEmit` 类型检查。
- 修改文件的 ESLint 检查。
- `smart-table.vue` 的 Vue SFC script/template 编译。
- 相关路径的 `git diff --check`。

未执行完整应用构建、浏览器交互或性能验证；未新增测试。原始审查基于源码、业务调用、文档和本地安装的 VXE 实现。以上为结构调整时的检查结果，后续修复的实际验证记录见对应条目。

## 状态总览

| 编号  | 优先级/类别 | 建议                                | 状态            |
| ----- | ----------- | ----------------------------------- | --------------- |
| ST-01 | P1          | 保持事件参数结构                    | 已完成          |
| ST-02 | P1          | 完整结束删除、启停的异步流程        | 已完成          |
| ST-03 | P1          | 每个实例生成独立默认 ID             | 已完成          |
| ST-04 | P1          | 避免覆盖权限禁用结果                | 已完成          |
| ST-05 | P2          | 统一编辑弹窗数据契约与异步顺序      | 已完成          |
| ST-06 | P2          | 接入列级编辑校验规则                | 已完成          |
| ST-07 | P2          | 保留普通工具栏按钮配置              | 已完成          |
| ST-08 | P2          | 避免默认权限配置遮蔽用户配置        | 已完成          |
| ST-09 | P2          | 正确回显下拉表格初始值              | 已完成          |
| ST-10 | 结构        | 收敛为两层组件                      | 已完成          |
| ST-11 | 结构        | 固定公开 API 与生命周期行为         | 已完成          |
| ST-12 | 结构        | 收敛配置和状态覆盖规则              | 建议评估        |
| ST-13 | 结构        | 减少 hooks 对完整上下文的依赖       | 建议评估        |
| ST-14 | 维护/状态   | 统一尺寸映射并稳定按钮 loading 状态 | 待修复/建议评估 |
| ST-15 | P2          | 数组启停操作透传额外参数            | 已完成          |
| ST-16 | P2          | 保留列组件的显式假值默认值          | 已完成          |
| ST-17 | 查询行为    | 区分保持当前页与重置分页的查询      | 建议评估        |
| ST-18 | 性能/初始化 | 稳定列引用并明确首次查询时序        | 建议评估        |

## 待修复问题

### ST-14 尺寸映射重复、拼写错误及按钮 loading 状态重建

- 位置：[utils/index.ts](./src/utils/index.ts)，FormSizeMap；[useSmartTableModalAddEdit.ts](./src/hooks/useSmartTableModalAddEdit.ts)，SizeMap；[useSmartTableToolbar.ts](./src/hooks/useSmartTableToolbar.ts)，getReactiveButtonProps、convertButtons。
- 明确缺陷：两个表单尺寸映射使用 `midum`，与表格尺寸 `medium` 不一致；尺寸转换逻辑重复。
- 状态风险：工具栏配置重新计算时可能重新创建按钮 loading ref，导致异步点击状态被重置。该风险尚未通过浏览器验证。
- 建议：复用统一的尺寸转换；按稳定按钮标识保存局部加载状态，或者让按钮组件管理状态。不要在未测量时宣称性能收益。
- 验证要点：medium 尺寸，以及异步按钮点击过程中修改表格尺寸或工具栏配置。
- 状态：尺寸映射待修复；按钮状态管理建议评估。

## 已完成调整

### ST-01 [P1] 保持事件名称与原始参数结构

- 位置：[smart-table.vue](./src/smart-table.vue)、[types/index.ts](./src/types/index.ts)，以及 checkbox、Ajax、搜索表单、弹窗和工具栏 hooks。
- 原问题：`emit(code as never, args)` 将全部参数作为单个数组传递，使 `cellClick` 收到 `[params]`、`afterSaveUpdate` 收到 `[boolean]`，无参数事件也收到空数组参数。
- 实现：移除 emitHandler，5 个 hooks 直接使用 Vue 的 emit；新增 `SmartTableEmit = EmitFn<SmartTableRenderListeners>`，统一约束事件名称、参数类型和数量，不再通过 `as never` 绕过事件检查。
- 类型校正：checkbox 点击处理统一使用 Grid 事件参数，移除不匹配的 `Partial<SmartTableRenderProps>` 断言；addEditModalShow 的 formData、selectData 标记为可选，与实际弹窗打开参数一致，没有改变运行时数据。
- 结果：cellClick 保留原对象，afterSaveUpdate(false) 保留布尔值 false，formQuery 等无参数事件不附加参数。
- 验证：包级 vue-tsc、修改文件 ESLint、格式检查和差异空白检查通过。核对全部 hook emit 调用与事件声明；未新增测试，未执行浏览器点击、保存和查询交互验证或完整应用构建。
- 状态：已完成。

### ST-03 [P1] 每个实例生成独立默认 ID

- 位置：[smart-table.vue](./src/smart-table.vue)，withDefaults。
- 原问题：`id: buildUUID()` 在组件定义生成时执行，多个实例共享默认值，可能串用持久化配置。
- 实现：改为默认值工厂 `id: () => buildUUID()`。
- 使用约束：需要跨挂载或刷新恢复配置的表格，仍应显式传入稳定的业务 ID。
- 验证：类型检查、ESLint、SFC 编译通过；编译产物确认默认值为工厂。未执行多实例浏览器验证。
- 状态：已完成。

### ST-02 [P1] 删除、启停操作等待完整异步流程

- 位置：[useSmartTableAjax.ts](./src/hooks/useSmartTableAjax.ts)，confirmOperation、doDelete、doSetUseYn、query；[SmartTableAjaxType.ts](./src/types/SmartTableAjaxType.ts)、[SmartTableMessageType.ts](./src/types/SmartTableMessageType.ts)。
- 原问题：确认回调的请求异常未拒绝外层 Promise，后续处理没有被等待。
- 实现：删除和启停共用局部 confirmOperation。未确认时取消或触发 afterClose 返回 false；确认只执行一次，请求及自定义回调或默认刷新全部完成后返回 true；创建弹窗、请求或后续处理失败会拒绝 API Promise。
- 弹窗契约：确认失败通过 API Promise 传播，onOk 回调结束以关闭弹窗，避免在原调用已结束后再次确认；确认后关闭不会取消已发出的请求，操作结果仍由请求及后续处理决定。自定义消息适配器须透传 onOk/onCancel/afterClose 并等待确认回调，当前 createConfirm 适配器符合该流程。
- 后续处理：afterDelete、afterUserYn 支持同步或异步返回，忽略返回值但等待 Promise；未配置回调时 await query()，不再将操作响应误作为查询参数。保留请求成功时的提示及 proxyDelete 事件，因此后续刷新失败时请求本身可能已成功。
- 查询失败：本地 VXE 的 commitProxy 会将查询异常转换为 `{ status: false }`；query 现在检测该状态并抛出 `SmartTable 查询失败`，finally 仍释放 loading。原始异常仍由 VXE 的 queryError 回调接收；直接调用 api.query 也会拒绝失败状态。
- 验证：包级 vue-tsc、修改文件 ESLint、格式和差异空白检查通过；源码核对 createConfirm、Modal 的取消/afterClose/异步确认路径及 VXE commitProxy 的失败返回。包内未发现适用的现有测试；未新增测试，未执行浏览器取消、请求失败、异步回调或刷新失败交互验证及完整应用构建。
- 状态：已完成。ST-15 的数组分支 params 透传问题已单独修复。

### ST-04 [P1] 权限禁用约束在配置合并后应用

- 位置：[SmartVxeTableAction.vue](./src/components/SmartVxeTableAction.vue)，getActions。
- 原问题：action 或 popConfirm 的 disabled: false 可以覆盖先计算的权限禁用结果。
- 实现：每个行按钮只计算一次 hasAuth，合并 action/popConfirm 后设置 `disabled: !hasAuth || action.disabled`；无权限时始终禁用，有权限时保留业务禁用状态。
- 路径核对：普通和确认按钮都将最终 disabled 传给 PopConfirmVxeButton，后者同时透传给 VxeButton 和 Popconfirm；下拉菜单原本已在配置合并后设置禁用状态，无需修改。自定义插槽收到修正后的 action.disabled，但仍须由插槽内容使用该状态。本项约束前端交互，不替代后端权限校验。
- 验证：包级 vue-tsc、组件 ESLint、格式和差异空白检查通过；未新增测试，未执行无权限按钮、确认弹窗、下拉菜单或自定义插槽的浏览器验证及完整应用构建。
- 状态：已完成。

### ST-05 [P2] 统一弹窗数据与异步操作结果

- 位置：[SmartTableAddEditModal.vue](./src/components/SmartTableAddEditModal.vue)、[useSmartTableModalAddEdit.ts](./src/hooks/useSmartTableModalAddEdit.ts)、[SmartTableAddEditType.ts](./src/types/SmartTableAddEditType.ts)、[SmartTableActionType.ts](./src/types/SmartTableActionType.ts)、[smart-table-api.ts](./src/smart-table-api.ts)；同步更新组件使用文档。
- 数据契约：afterLoadData 接收 editData 和原 selectData；新增、编辑均将 formData 展开到表单顶层，编辑时按 editData → formData → isAdd 的顺序覆盖。afterSave 类型统一为实际的 `{ isAdd, saveResult, insertRecords, updateRecords }` 数据。
- 打开流程：等待 saveUpdateValidate，并等待弹窗的 nextTick、表单 reset、数据加载、afterLoadData 和 setValues。ModalApi.open 不等待异步生命周期，因此通过初始化结果通知连接 API Promise；初始化成功返回 true，校验失败、关闭或被后续打开取代返回 false，加载和初始化错误向 API 调用方传播。自定义 openModalHandler 同样被等待，返回 false 表示未打开。
- 公开行为：showAddModal 明确返回 Promise<boolean>；editByRowModal 和有效选中的 editByCheckbox 返回同样的初始化结果。addEditModalShow 调整为初始化成功后触发；失败或取消不会发出显示事件。工具栏新增/编辑 onClick 返回操作 Promise。
- 竞态与保存：打开前校验采用请求序号，组件关闭、重开、卸载会使旧加载失效；只有当前流程可应用加载结果和释放 loading。初始化完成前及保存过程中禁止重复确认；旧保存流程不会关闭新打开的弹窗。移除保存后错误调用 onOpened，保留正常打开生命周期回调。
- 保存后处理：默认新增/无 keyField 时 await query，编辑有 keyField 时 await updateRowByIdProxy 并保留行更新失败结果。完成回调后才发出 afterSaveUpdate、提示和关闭；返回 false 时保留弹窗，失败在当前弹窗反馈，finally 释放确认状态。ModalApi 不等待 onConfirm，因此保存错误由组件处理，不承诺通过 modalApi.onConfirm 获得 Promise。自定义回调内部未返回或未等待的异步工作仍需业务自行修正。
- 验证：包级 vue-tsc、修改文件 ESLint、相关 Vue SFC script/template 编译、格式和差异空白检查通过；核对本地 ModalApi、useVbenModal、FormApi 的生命周期及等待行为。未新增测试，未执行浏览器加载失败、异步校验、快速关闭重开、保存刷新失败和业务应用构建。
- 状态：已完成。ST-14 的尺寸映射保持独立待修复。

### ST-06 [P2] 列级编辑规则接入 VXE

- 位置：[useSmartTableColumn.ts](./src/hooks/useSmartTableColumn.ts)、[smart-table.vue](./src/smart-table.vue)、[SmartTableColumnType.ts](./src/types/SmartTableColumnType.ts)；同步更新组件使用文档。
- 实现：computedEditRules 递归收集分组子列规则并绑定到 VxeGrid.editRules；children 声明为 SmartTableColumn[]，子列支持相同扩展。
- 优先级：列内显式 rules 优先于 required 自动生成规则；表格级 editRules 覆盖同字段的列级规则，包括显式空数组。不拼接同字段规则，避免覆盖意图失效或重复校验；无规则且无表格配置时保持 undefined。配置变化由 computed 重新计算。
- 验证：包级 vue-tsc、修改文件 ESLint、表格 SFC 编译、格式和差异空白检查通过；未新增测试，未执行必填、自定义异步校验、同名规则覆盖、分组列或动态列的浏览器验证及完整应用构建。
- 状态：已完成。

### ST-07 [P2] 保留普通工具栏与下拉按钮配置

- 位置：[useSmartTableToolbar.ts](./src/hooks/useSmartTableToolbar.ts)、[SmartTableButtonType.ts](./src/types/SmartTableButtonType.ts)。
- 实现：默认分支保留原按钮及转换后的 props，不再返回空对象；原生 export/reload/save 等 code、name、buttonRender、事件、权限及其他配置交由 VXE 按原配置处理。业务、slot、customRender 的现有转换分支保留。
- 下拉与权限：dropdowns 支持 SmartTableButton[] 并递归执行配置转换及权限处理。禁用模式同时设置顶层 disabled 和 props.disabled，分别覆盖原生 VXE 与自定义渲染器；隐藏模式也适用于下拉项。
- 验证：包级 vue-tsc、修改文件 ESLint、格式和差异空白检查通过；未新增测试，未执行原生 code、仅 name、显式 renderer、插槽及下拉按钮的浏览器交互验证或完整应用构建。
- 状态：已完成。ST-14 的按钮 loading ref 稳定性仍属于独立评估项。

### ST-08 [P2] 默认权限配置不再遮蔽用户配置

- 位置：[smart-table.vue](./src/smart-table.vue)，computedTableProps、tableInnerAction.hasPermission；[use-smart-table.ts](./src/use-smart-table.ts)。
- 原问题：包装层提前注入默认 authConfig，按转发优先级覆盖 Store 中的用户配置。
- 实现：在最终配置合并后补齐默认权限处理器；内部权限方法每次读取最终配置，避免 setup 时固定处理器。直接使用组件且不传 api 的路径仍保留原有默认权限行为。
- 验证：类型检查、ESLint、SFC 编译通过；未执行权限切换的浏览器验证。
- 状态：已完成。ST-04 的 disabled 合并问题也已单独修复。

### ST-10 收敛为两层组件

- 实现：将桥接层的 Store 接入、配置合并和 API 注册合并进 smart-table.vue；use-smart-table.ts 直接渲染该组件并透传插槽。
- 保留：直接使用 SmartTable、现有功能 hooks、公开组件导出及 useSmartTable 调用方式。
- 配置约束：外部传入值优先于 Store，显式组件默认值兜底，内部交互配置继续保持最高优先级；api 不透传到 VxeGrid。
- 边界处理：只补齐 id、size、useSearchForm 等显式默认值，避免 Vue 对未传入 Boolean props 的隐式 false 覆盖 VXE 默认配置。
- 验证：类型检查、相关文件 ESLint、SFC 编译和差异空白检查通过；未执行完整应用构建和业务交互验证。
- 状态：已完成。ST-12 的多来源状态问题没有因此全部解决。

### ST-11 固定 API 方法与生命周期

- 位置：[smart-table-api.ts](./src/smart-table-api.ts)、[types/index.ts](./src/types/index.ts)、[smart-table.vue](./src/smart-table.vue)。
- 实现：SmartTableApi 实现 SmartTableAction，所有公开操作和 useStore 在类中定义并在构造时绑定。mount 只保存当前操作对象，不再 Object.assign 公开方法。
- 生命周期：组件先连接 API 再发出 register/initialized；卸载时清空操作引用。提前解构的方法在重新挂载后仍转发到当前实例。
- 错误契约：未挂载或已卸载的实例操作明确报错；async 方法返回 rejected Promise，同步方法抛出错误。setState 可在挂载前调用。
- 保留约束：setLoading、setPagerConfig 等当前仍通过组件操作转发，需要挂载；没有引入等待挂载队列。
- 类型与清理：ExtendSmartTableApi 保留为 SmartTableApi 类型别名，移除无实际作用的 StateHandler 和空 updateState。
- 验证：类型检查、ESLint 和组件编译通过；未新增生命周期测试，未执行浏览器卸载/重新挂载验证。
- 状态：已完成。此调整仅负责 API 转发；底层 Ajax 操作的失败和刷新契约已在 ST-02 中单独修复。

### ST-09 [P2] 下拉初始值与异步数据可靠匹配

- 位置：[smart-pulldown-table.vue](./src/components/smart-pulldown-table/smart-pulldown-table.vue)、[SmartPulldownTable.ts](./src/types/SmartPulldownTable.ts)；同步更新下拉表格使用文档。
- 实现：立即监听 value、完整候选数据和 valueField，加载后重新匹配选中行；只将 null/undefined 视为清空，支持 0 和空字符串。保留数值与字符串按文本匹配的兼容行为，跳过候选行中的空字段。无匹配时清空显示，不修改绑定值，不发出 change/select。
- 加载契约：immediate 默认 true，挂载后加载；false 延迟至首次展开。alwaysLoad 默认 false，成功后复用数据；true 每次展开刷新。初始化和展开共用进行中的请求，避免重复加载及结果覆盖；失败不标记已加载，下次展开可重试，finally 释放 loading。
- 生命周期：同步当前行前检查 API 是否挂载；下拉表格 initialized 后再次同步，兼容延迟挂载或销毁重建。loading 传给内部表格；清空后展开返回 Promise，使加载失败进入 Vue 事件错误处理。
- 边界：immediate 为 false 且尚未展开时，未加载的候选数据不能用于回显。未加入独立的按 ID 回显接口，也未改变业务的加载函数。
- 验证：包级 vue-tsc、修改文件 ESLint、下拉组件 SFC script/template 编译、格式和差异空白检查通过；未新增测试，未执行初始值、0、异步加载、刷新及清空的浏览器交互验证或完整应用构建。
- 状态：已完成。

### ST-15 [P2] 数组启停操作透传额外参数

- 位置：[useSmartTableAjax.ts](./src/hooks/useSmartTableAjax.ts)，setUseYnByRow。
- 实现：数组分支同样传入 params，单行、数组和勾选启停操作均由 doSetUseYn 将第三个参数传给 proxyConfig.ajax.useYn；保留现有确认、失败和后续刷新契约。
- 验证：包级 vue-tsc、修改文件 ESLint、格式和差异空白检查通过；源码核对参数沿调用链透传，未新增测试，未执行浏览器确认及实际接口请求验证或完整应用构建。
- 状态：已完成。

### ST-16 [P2] 保留列组件的显式假值默认值

- 位置：[useSmartTableColumn.ts](./src/hooks/useSmartTableColumn.ts)、[SmartTableColumnType.ts](./src/types/SmartTableColumnType.ts)；同步更新列配置使用文档。
- 实现：booleanTag、useYnTag、button、tag 的显示值由逻辑或改为 ??，仅在 default 为 null/undefined 时回退到行字段。静态和动态 componentProps 均保留 false、0、空字符串；布尔标签继续仅接受布尔值，不增加隐式类型转换。
- 验证：包级 vue-tsc、修改文件 ESLint、格式和差异空白检查通过；未新增测试，未执行四种组件及动态 props 的浏览器渲染验证或完整应用构建。
- 状态：已完成。

## 后续结构优化

### ST-12 收敛配置与状态覆盖规则

- 位置：smart-table.vue 的 innerPropsRef，以及 loading、pager、searchForm hooks 和 SmartTableSizeSetting。
- 现状：Store、外部 props、内部配置及多个局部 ref 同时参与最终状态。尺寸菜单写入 innerPropsRef.size 后，后续 api.setState 的 size 仍会被内部值遮蔽。
- 建议：逐项明确状态归属、优先级和恢复外部控制的方式。优先处理 size、loading、pagerConfig、搜索可见性；配置与运行状态不必全部强行放进一个对象。
- 验证要点：内部交互后外部更新、关闭功能后重新启用，以及直接组件和 Hook 组件行为的一致性。
- 状态：建议评估。

### ST-13 减少 hooks 对完整上下文的依赖

- 位置：smart-table.vue 的空 smartTableContext 和后续 Object.assign，以及各 hooks 的 getSmartTableContext。
- 现状：先创建空对象，再初始化 hooks，最后补齐操作，依赖隐含初始化顺序和类型断言。
- 建议：逐步传入各 hook 实际需要的操作、引用或延迟获取函数。保留确有跨组件用途的 provide/inject，避免为这次调整引入通用事件总线或新的大型抽象。
- 验证要点：初始化期间的访问顺序，搜索、Ajax、弹窗和工具栏的依赖是否完整。
- 状态：建议评估。

### ST-17 区分 query 与 reload

- 位置：[useSmartTableSearchForm.ts](./src/hooks/useSmartTableSearchForm.ts)，提交与重置处理；[useSmartTableAjax.ts](./src/hooks/useSmartTableAjax.ts)，query。
- 对比：现有 VXE 插件区分 query 和 reload，搜索提交使用 reload。SmartTable 初始化后使用 query，通常保留当前页。
- 建议：明确刷新当前条件、提交新搜索条件和首次查询的语义。评估搜索条件变化时回到第一页，并等待表单重置完成后再查询；不要未经评估把 reload 的其他清理行为套到所有刷新场景。
- 验证要点：高页码提交新条件、重置表单、保留排序/勾选状态的业务需求。
- 状态：建议评估。

### ST-18 稳定列引用并明确首次查询时序

- 位置：smart-table.vue 的配置合并、useSmartTableColumn、useSmartTableAjax。
- 对比：现有 VXE 插件在无关配置变化时保留 columns 引用，控制 autoLoad 和首次 initial 查询顺序，已有对应测试。
- 建议：核对 SmartTable 的配置合并与列转换在 loading、分页、尺寸等变更时是否不必要地重建列；明确搜索表单默认值、API 挂载、VXE 配置生效和首次查询的先后顺序。
- 验证要点：默认排序、无关状态更新后的列引用和排序保持、自动查询是否使用正确的初始表单值。
- 限制：尚未做性能测量，不能把当前转换逻辑直接定性为已确认的性能瓶颈。
- 状态：建议评估。

## VXE 插件对比与实施顺序

参考目录：`packages/effects/plugins/src/vxe-table`。

值得借鉴的是两层组件、gridOptions/gridEvents/formOptions 的配置边界、稳定 API 方法、内部事件处理后显式调用用户回调，以及列引用与首次查询时序管理。

SmartTable 提供了额外的 CRUD 弹窗、启停、权限、搜索符号和列组件转换能力，部分复杂度具有业务价值，不能仅按代码行数判断。建议保留已有功能 hooks，先修复契约，再局部简化。

VXE 插件本身也有集中职责较多、StateHandler 未用于等待操作、query/reload 捕获异常后仅打印日志等局限，不宜整套照搬。暂不建议将 SmartTable 直接套在该插件之上：两者配置、初始化与查询契约不同，叠加会增加协调成本；也应遵守 core 与 effects 的依赖层级。

推荐顺序：

1. 处理局部明确缺陷：ST-14 的尺寸映射。
2. 根据业务需求评估 ST-12、ST-13、ST-14 的按钮状态管理、ST-17、ST-18。
3. 已完成项通过记录中的静态检查，仍需实际业务交互验证。

后续每完成一项，更新本文件状态和实际验证结果。需要新增测试用例时，应先获得用户对新增测试的明确授权。

## 类型整理 P3（已完成）

- 删除无效字段：公共属性 `abc`、内部弹窗属性 `tableId`、弹窗初始化数据中的 `afterSave`；实际保存回调 `SmartTableAddEditConfig.afterSave` 保留。
- 类型去重：列的 `autoClass` 统一使用 `SmartTableColumnAutoClass`；`SmartTableProps` 统一定义表格属性，`SmartTableRenderProps` 作为兼容别名；删除结果由事件参数类型统一描述。
- `types/index.ts` 只负责公共导出；保留已有公共类型名称，`SmartTableLayoutProps` 标记为内部用途并保留兼容导出。
- `SmartTablePropsType.ts` 聚合表格属性及尺寸、选择、序号配置；`SmartTableToolbarType.ts` 合并按钮、工具及列/尺寸设置配置。
- `SmartTableFormType.ts` 提供搜索和新增编辑表单共享的基础配置，解除原 Common 与搜索/新增编辑配置之间的循环依赖。
- `SmartTableEventType.ts` 管理事件声明；`SmartTableAdapterType.ts` 管理初始化、权限和消息适配配置。
- `SmartTableInnerType.ts` 管理上下文、内部操作、布局和内部弹窗类型；公开新增编辑配置与 API 操作文件只保留各自的公共契约。
- 工具栏渲染器名称移至 `renderer/constants.ts`，不再将运行时常量放在类型目录；内部引用同步调整，不通过公共 barrel 绕回自身。
- 验证范围：包级 vue-tsc、修改文件 ESLint/Oxlint、格式及差异检查；涉及的 Vue 组件单独编译比较修改前后结果。`smart-table.vue` 存在既有 `Failed to resolve extends base type` 错误，本次未解决；其他涉及组件编译通过，布局组件原有同类错误随类型迁移消除。未新增/修改测试，未执行完整应用构建或浏览器交互验证。
