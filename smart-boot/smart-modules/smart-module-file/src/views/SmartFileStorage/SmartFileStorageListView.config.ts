import type {
  SmartSearchFormSchema,
  SmartTableColumn,
  VbenFormFieldSchema,
  VbenFormSchema,
} from '@vben/common-ui';

import {
  getTableBooleanColumnClass,
  getTableUseYnColumnClass,
} from '@vben/common-ui';
import { $t as t } from '@vben/locales';

/**
 * 凭证只展示配置状态，留空时由后端保留原值；切换类型后需填写新凭证。
 *
 * @param storageType 适用的存储器类型
 * @param field 凭证字段名
 * @param required 新配置是否必填
 * @returns 不回填凭证明文或掩码的表单字段
 */
const getSecretFieldSchema = (
  storageType: string,
  field: string,
  required = true,
): VbenFormSchema => ({
  fieldName: `storageConfig.${storageType}.${field}`,
  component: 'InputPassword',
  label: t(`smart.file.storage.title.${field}`),
  dependencies: {
    triggerFields: [
      'storageType',
      'configuredSecrets',
      'configuredSecretStorageType',
    ],
    resolve({ values }) {
      // 已配置状态只属于加载时的类型，不能让新类型误用旧凭证。
      const configured =
        values.configuredSecretStorageType === storageType &&
        values.configuredSecrets?.[field] === true;
      return {
        show: values.storageType === storageType,
        required: values.storageType === storageType && required && !configured,
        componentProps: {
          placeholder: configured ? '已配置，留空保持不变' : '请输入凭证',
        },
      };
    },
  },
});

/**
 * 表格列表
 */
export const getTableColumns = (): SmartTableColumn[] => {
  return [
    {
      type: 'checkbox',
      width: 60,
      align: 'center',
      fixed: 'left',
    },
    {
      field: 'storageCode',
      title: '{smart.file.storage.title.storageCode}',
      width: 160,
      fixed: 'left',
    },
    {
      field: 'storageName',
      title: '{smart.file.storage.title.storageName}',
      width: 160,
      fixed: 'left',
    },
    {
      field: 'storageType',
      sortable: true,
      title: '{smart.file.storage.title.storageType}',
      width: 120,
      slots: {
        default: 'table-storageType',
      },
    },
    {
      field: 'versionNo',
      title: '配置版本',
      width: 120,
      slots: { default: 'table-version' },
    },
    {
      field: 'seq',
      sortable: true,
      title: '{common.table.seq}',
      width: 120,
    },
    {
      field: 'remark',
      title: '{common.table.remark}',
      width: 120,
    },
    {
      ...getTableBooleanColumnClass('defaultStorage'),
      title: '{smart.file.storage.title.defaultStorage}',
      align: 'center',
      width: 140,
    },
    {
      ...getTableBooleanColumnClass('encryptedYn'),
      title: '{smart.file.storage.title.encryptedYn}',
      align: 'center',
      width: 140,
    },
    // {
    //   field: 'storageConfig',
    //   title: '{smart.file.storage.title.storageConfig}',
    //   width: 120,
    // },
    {
      field: 'createTime',
      title: '{common.table.createTime}',
      width: 160,
      sortable: true,
      formatter: 'datetime',
    },
    {
      field: 'createBy',
      title: '{common.table.createUser}',
      width: 120,
    },
    {
      field: 'updateTime',
      title: '{common.table.updateTime}',
      width: 160,
      sortable: true,
      formatter: 'datetime',
    },
    {
      field: 'updateBy',
      title: '{common.table.updateUser}',
      width: 120,
    },
    {
      ...getTableUseYnColumnClass(),
      title: '{common.title.useYn}',
      width: 100,
      align: 'center',
    },
    {
      title: '{common.table.operation}',
      field: 'operation',
      width: 150,
      fixed: 'right',
      slots: {
        default: 'table-operation',
      },
    },
  ];
};

/**
 * 获取阿里云OSS表单配置
 */
const getAliyunOssFormSchemas = (): VbenFormSchema[] => {
  return [
    {
      fieldName: 'storageConfig.ALIYUN_OSS.endpoint',
      component: 'Input',
      label: t('smart.file.storage.title.endpoint'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'ALIYUN_OSS',
            required: values.storageType === 'ALIYUN_OSS',
          };
        },
      },
    },
    getSecretFieldSchema('ALIYUN_OSS', 'accessKey'),
    getSecretFieldSchema('ALIYUN_OSS', 'secretKey'),
    {
      fieldName: 'storageConfig.ALIYUN_OSS.bucketName',
      component: 'Input',
      label: t('smart.file.storage.title.bucketName'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'ALIYUN_OSS',
            required: values.storageType === 'ALIYUN_OSS',
          };
        },
      },
    },
  ];
};

const getQiniuFormSchemas = (): VbenFormSchema[] => {
  return [
    getSecretFieldSchema('QINIU', 'accessKey'),
    getSecretFieldSchema('QINIU', 'secretKey'),
    {
      fieldName: 'storageConfig.QINIU.bucketName',
      component: 'Input',
      label: t('smart.file.storage.title.bucketName'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'QINIU',
            required: values.storageType === 'QINIU',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.QINIU.region',
      component: 'Input',
      label: t('smart.file.storage.title.region'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'QINIU',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.QINIU.url',
      component: 'Input',
      label: t('smart.file.storage.title.url'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'QINIU',
            required: values.storageType === 'QINIU',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.QINIU.useHttps',
      component: 'Switch',
      label: t('smart.file.storage.title.useHttps'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'QINIU',
          };
        },
      },
    },
  ];
};

const getFtpFormSchemas = (): VbenFormSchema[] => {
  return [
    {
      fieldName: 'storageConfig.FTP.host',
      component: 'Input',
      label: t('smart.file.storage.title.host'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'FTP',
            required: values.storageType === 'FTP',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.FTP.port',
      component: 'InputNumber',
      label: t('smart.file.storage.title.port'),
      controlClass: 'w-full',
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'FTP',
            required: values.storageType === 'FTP',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.FTP.basePath',
      component: 'Input',
      label: t('smart.file.storage.title.basePath'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'FTP',
            required: values.storageType === 'FTP',
          };
        },
      },
    },
    getSecretFieldSchema('FTP', 'username'),
    getSecretFieldSchema('FTP', 'password'),
  ];
};

/**
 * 添加修改表单
 */
export const getFormSchemas = (): VbenFormSchema[] => {
  const schemas: VbenFormSchema[] = [
    // 保留服务端的配置状态供凭证校验使用，不参与 storageConfig 提交。
    ...[
      'configuredSecrets',
      'configuredSecretStorageType',
      'revision',
      'historyYn',
    ].map((fieldName): VbenFormSchema => ({
      fieldName,
      component: 'Input',
      hide: true,
    })),
    {
      fieldName: 'id',
      label: t('smart.file.storage.title.id'),
      component: 'Input',
      componentProps: {},
      dependencies: {
        triggerFields: ['id'],
        resolve() {
          return {
            show: false,
          };
        },
      },
    },
    {
      fieldName: 'storageCode',
      label: t('smart.file.storage.title.storageCode'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    {
      fieldName: 'storageName',
      label: t('smart.file.storage.title.storageName'),
      component: 'Input',
      componentProps: {},
      rules: 'required',
    },
    // {
    //   fieldName: 'defaultStorage',
    //   label: t('smart.file.storage.title.defaultStorage'),
    //   component: 'Switch',
    //   componentProps: {},
    //   colProps: {
    //     span: 12,
    //   },
    // },
    {
      fieldName: 'useYn',
      label: t('common.title.useYn'),
      component: 'Switch',
      componentProps: {},
      defaultValue: true,
    },
    {
      fieldName: 'seq',
      label: t('common.table.seq'),
      component: 'InputNumber',
      componentProps: {},
      rules: 'required',
      defaultValue: 1,
      controlClass: 'w-full',
    },
    {
      fieldName: 'remark',
      label: t('common.table.remark'),
      component: 'Textarea',
      componentProps: {},
    },
    {
      fieldName: 'storageType',
      label: t('smart.file.storage.title.storageType'),
      component: 'ApiDictSelect',
      controlClass: 'w-full',
      componentProps: {
        dictCode: 'FILE_STORAGE_TYPE',
      },
      rules: 'required',
    },
    // --------------自定义配置信息
    // 磁盘存储配置
    {
      fieldName: 'storageConfig.DISK.basePath',
      component: 'Input',
      label: t('smart.file.storage.title.basePath'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'DISK',
            required: values.storageType === 'DISK',
          };
        },
      },
    },
    // ---------- minio配置
    {
      fieldName: 'storageConfig.MINIO.endpoint',
      component: 'Input',
      label: t('smart.file.storage.title.endpoint'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'MINIO',
            required: values.storageType === 'MINIO',
          };
        },
      },
    },
    getSecretFieldSchema('MINIO', 'accessKey'),
    getSecretFieldSchema('MINIO', 'secretKey'),
    {
      fieldName: 'storageConfig.MINIO.bucketName',
      component: 'Input',
      label: t('smart.file.storage.title.bucketName'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'MINIO',
            required: values.storageType === 'MINIO',
          };
        },
      },
    },
    // ------------- sftp
    {
      fieldName: 'storageConfig.SFTP.host',
      component: 'Input',
      label: t('smart.file.storage.title.host'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'SFTP',
            required: values.storageType === 'SFTP',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.SFTP.port',
      component: 'InputNumber',
      label: t('smart.file.storage.title.port'),
      controlClass: 'w-full',
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'SFTP',
            required: values.storageType === 'SFTP',
          };
        },
      },
    },
    {
      fieldName: 'storageConfig.SFTP.basePath',
      component: 'Input',
      label: t('smart.file.storage.title.basePath'),
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === 'SFTP',
            required: values.storageType === 'SFTP',
          };
        },
      },
    },
    getSecretFieldSchema('SFTP', 'username'),
    getSecretFieldSchema('SFTP', 'password'),
    getSecretFieldSchema('SFTP', 'privateKey', false),
    // 两种 SFTP 均显式指定可信公钥文件，不提供自动接受远端公钥的开关。
    ...['SFTP', 'SFTP_SSHJ'].map((storageType): VbenFormSchema => ({
      fieldName: `storageConfig.${storageType}.knownHostsPath`,
      component: 'Input',
      label: '可信主机文件路径',
      componentProps: {
        placeholder: '应用服务器上 known_hosts 文件的绝对路径',
      },
      dependencies: {
        triggerFields: ['storageType'],
        resolve({ values }) {
          return {
            show: values.storageType === storageType,
            required: values.storageType === storageType,
          };
        },
      },
    })),
    // --------------- 阿里云OSS
    ...getAliyunOssFormSchemas(),
    // --------------- 七牛云
    ...getQiniuFormSchemas(),
    ...getFtpFormSchemas(),
  ];
  // 历史位置和管理状态固定，只开放凭证及不影响对象位置的访问参数。
  const historyEditableFields = new Set([
    'accessKey',
    'connectTimeout',
    'knownHostsPath',
    'password',
    'privateKey',
    'privateKeyPath',
    'secretKey',
    'url',
    'useHttps',
    'username',
  ]);
  return schemas.map((schema): VbenFormSchema => {
    if ('children' in schema) {
      return schema;
    }
    const field = schema.fieldName.split('.').at(-1) ?? '';
    // 登录用户及七牛账号可能改变对象命名空间，后端也会按位置变更拒绝历史修改。
    const editable =
      historyEditableFields.has(field) &&
      field !== 'username' &&
      schema.fieldName !== 'storageConfig.QINIU.accessKey';
    if (editable || schema.hide) {
      return schema;
    }
    const dependencies: NonNullable<VbenFormFieldSchema['dependencies']> = {
      triggerFields: [
        ...(schema.dependencies?.triggerFields ?? []),
        'historyYn',
      ],
      async resolve(context) {
        const original = await schema.dependencies?.resolve?.(context);
        return {
          ...original,
          disabled: context.values.historyYn === true || original?.disabled,
        };
      },
    };
    return { ...schema, dependencies };
  });
};

export const getSearchFormSchemas = (): SmartSearchFormSchema[] => {
  return [
    {
      fieldName: 'historyYn',
      label: '配置状态',
      component: 'RadioGroup',
      searchSymbol: '=',
      defaultValue: false,
      componentProps: {
        options: [
          { label: '当前版本', value: false },
          { label: '历史版本', value: true },
        ],
      },
    },
    {
      fieldName: 'storageCode',
      label: t('smart.file.storage.title.storageCode'),
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'storageName',
      label: t('smart.file.storage.title.storageName'),
      component: 'Input',
      searchSymbol: 'like',
    },
    {
      fieldName: 'storageType',
      label: t('smart.file.storage.title.storageType'),
      component: 'ApiDictSelect',
      componentProps: {
        dictCode: 'FILE_STORAGE_TYPE',
        style: { width: '140px' },
      },
      searchSymbol: '=',
    },
  ];
};
