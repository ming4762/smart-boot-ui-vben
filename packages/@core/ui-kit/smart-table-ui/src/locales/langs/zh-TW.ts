import vxeZhTW from 'vxe-pc-ui/es/language/zh-TW';

/** 繁體中文詞條：沿用 vxe-pc-ui 內建翻譯，補充 smartTable 專用文案。 */
export default {
  // es 入口提供类型声明，默认导出即为语言词条对象。
  ...vxeZhTW,
  smartTable: {
    button: {
      add: '新增',
      delete: '刪除',
      edit: '修改',
      more: '更多',
      search: '搜尋',
    },
    common: {
      no: '否',
      noUse: '停用',
      use: '啟用',
      yes: '是',
    },
    message: {
      choseOne: '請選擇一筆資料',
      confirm: '確認',
      deleteChoose: '請選擇要刪除的資料',
      deleteConfirm: '確定要刪除嗎？',
      deleteSuccess: '刪除成功',
      editSuccess: '修改成功',
      needSelect: '請選擇',
      noPermission: '沒有權限',
      OperationSucceeded: '操作成功',
      saveSuccess: '儲存成功',
      useYnFalseConfirm: '確定要停用所選資料嗎？',
      useYnTrueConfirm: '確定要啟用所選資料嗎？',
    },
    title: {
      add: '新增',
      edit: '修改',
      sizeMiddle: '大',
      sizeMini: '緊湊',
      sizeSmall: '中等',
      sizeTiny: '極小',
      useYn: '啟用狀態',
    },
    toolbar: {
      sizeSetting: '尺寸',
    },
  },
};
