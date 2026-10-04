# SmartPulldownTable下拉表格组件

::: tip

SmartPulldownTable 在[SmartTable](./smart-table.md)的基础上二次封装，支持所有SmartTable属性

:::

## 一、Usage

```typescript
{
  fieldName: 'packageId',
  label: t('system.views.tenant.manager.title.subscribe.packageId'),
  component: 'SmartPulldownTable',
  dependencies: {
    triggerFields: ['packageId'],
    disabled: (value) => {
      const isAdd = value.isAdd;
      return isAdd === false;
    }
  }
  componentProps: () => {
    return {
      alwaysLoad: false,
      immediate: false,
      showFunction: (row: any) => `${row.packageCode}-${row.packageName}`,
      valueField: 'id',
      pulldownProps: {
        destroyOnClose: false,
      },
      async api() {
        const tenantId = unref(tenantIdRef);
        if (!tenantId) {
          return [];
        }
        return listNoBindPackageByTenantIdApi({
          id: tenantId,
        });
      },
      tableProps: {
        border: true,
        columns: [
          {
            field: 'packageCode',
            sortable: true,
            title: '123',
            width: 120,
          },
          {
            field: 'packageName',
            title: '{system.views.tenant.package.title.packageName}',
            width: 120,
          },
          {
            field: 'effectTime',
            sortable: true,
            title: '{system.views.tenant.package.title.effectTime}',
            width: 165,
          },
          {
            field: 'expireTime',
            sortable: true,
            title: '{system.views.tenant.package.title.expireTime}',
            width: 165,
          },
          {
            field: 'remark',
            title: '{common.table.remark}',
            minWidth: 120,
          },
          {
            ...getTableUseYnColumnClass(),
            width: 120,
          },
        ],
      },
    };
  }
}
```

![image-20250407092305844](images\image-20250407092305844.png)

## 二、Props

| 属性 | 说明 | 类型/返回类型 | 可选值 | 默认值/参数 |
| --- | --- | --- | --- | --- |
| allowClear | 是否允许输入框清除 | boolean |  | true |
| alwaysLoad | 每次展开重新加载；进行中的请求会被复用 | boolean |  | false |
| api | 无参数加载完整候选数组，非数组响应会报错 | () => PromiseLike<T[]> |  |  |
| dropdownHeight | 下拉表格高度 px | number |  |  |
| dropdownWidth | 下拉表格宽度 px | number |  | 600 |
| filterOption | 自定义搜索过滤函数 | (searchValue: string, row: T) => boolean |  |  |
| immediate | 挂载后立即加载候选数据；false 时延迟至首次展开 | boolean |  | true |
| pulldownProps | VxePulldownProps，参考VxePulldown | VxePulldownProps |  |  |
| searchIgnoreCase | 搜索是否忽略大小写 | boolean |  | true |
| showField | select回显字段，优先级比showFunction低 | string |  |  |
| showFunction | select回显函数，优先级高 | (row: T) => string |  |  |
| showSearch | select是否可搜索 | boolean |  | true |
| tableProps | 下拉表格配置，沿用候选行类型 | SmartTableProps<T> |  |  |
| value | select值；null/undefined 表示清空 | number \| string \| null |  |  |
| valueField | select值字段 | string |  |  |

选中行同时根据当前 `value`、加载后的候选数据和 `valueField` 匹配，支持初始值、数值 `0` 和空字符串；保留数值与字符串按文本匹配的兼容行为。刷新数据后重新匹配，清空或未找到对应行时清空显示，不修改绑定值。回显和数据刷新不会触发 `change`、`select`。

`T` 为候选行类型，可使用从 `@vben/common-ui` 导出的 `SmartPulldownTableProps<T>` 声明配置；API、过滤、回显和选中事件共用该类型。`SmartPulldownTableValue` 包含 `number | string | null | undefined`。

`immediate: true` 且 `alwaysLoad: false` 时，成功完成的初始化请求会被首次展开复用；`alwaysLoad: true` 时每次展开刷新，若初始化请求仍在进行则等待该请求。加载失败不会标记为已加载，下次展开可重试。配置 `immediate: false` 时，在首次展开之前尚未加载的候选行无法用于回显。

## 三、Events

| 事件名        | 说明                 | 函数                               |
| ------------- | -------------------- | ---------------------------------- |
| change        | 绑定值发生变化时触发 | (value: SmartPulldownTableValue) => void |
| select        | 选中行或清空时触发   | (row: T \| undefined) => void |
| visibleChange | 下拉表格显示隐藏触发 | (visible: boolean) => void         |
| value         | 支持v-model:value    |                                    |
