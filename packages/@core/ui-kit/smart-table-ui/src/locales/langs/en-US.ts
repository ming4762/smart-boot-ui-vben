import vxeEnUS from 'vxe-pc-ui/es/language/en-US';

export default {
  // es 入口提供类型声明，默认导出即为语言词条对象。
  ...vxeEnUS,
  smartTable: {
    button: {
      add: 'Add',
      delete: 'Delete',
      edit: 'Edit',
      more: 'More',
      search: 'Search',
    },
    common: {
      no: 'No',
      noUse: 'Disabled',
      use: 'Enabled',
      yes: 'Yes',
    },
    message: {
      choseOne: 'Please select one record',
      confirm: 'Confirm',
      deleteChoose: 'Please select the record to delete',
      deleteConfirm: 'Are you sure you want to delete?',
      deleteSuccess: 'Delete successful',
      editSuccess: 'Edit successful',
      needSelect: 'Please select',
      noPermission: 'No permission',
      OperationSucceeded: 'Operation successful',
      saveSuccess: 'Save successful',
      useYnFalseConfirm:
        'Are you sure you want to disable the selected record?',
      useYnTrueConfirm: 'Are you sure you want to enable the selected record?',
    },
    title: {
      add: 'Add',
      edit: 'Edit',
      sizeMiddle: 'Large',
      sizeMini: 'Compact',
      sizeSmall: 'Medium',
      sizeTiny: 'Tiny',
      useYn: 'Enabled',
    },
    toolbar: {
      sizeSetting: 'Size',
    },
  },
};
