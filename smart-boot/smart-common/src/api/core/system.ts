import type { AuthProperties } from '@vben/stores';

import { ApiServiceEnum, requestClient } from '../request';

/** 异常反馈输入，对应后端 ExceptionFeedbackDTO。 */
interface FeedBackData {
  exceptionNoList: number[];
  feedBackContent: string;
}

enum Api {
  feedback = '/sys/exception/feedback',
  getAuthProperties = '/public/auth/getAuthProperties',
  getSystemProperties = 'public/system/getSystemProperties',
}

/**
 * 整批保存异常反馈，只有全部编号保存成功时返回 true。
 * @param data 异常编号及用户反馈内容
 * @returns 后端确认的保存结果
 * @throws 请求失败或后端拒绝保存时，由响应拦截器抛出请求错误
 */
export const feedbackExceptionApi = (data: FeedBackData) => {
  return requestClient.post<boolean>(
    Api.feedback,
    {
      idList: data.exceptionNoList,
      feedbackMessage: data.feedBackContent,
    },
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};

/**
 * 获取认证参数
 */
export const getAuthPropertiesApi = () => {
  return requestClient.post<AuthProperties>(
    Api.getAuthProperties,
    {},
    {
      service: ApiServiceEnum.SMART_AUTH,
    },
  );
};

/**
 * 获取系统参数
 */
export const getSystemPropertiesApi = () => {
  return requestClient.post<Record<string, any>>(
    Api.getSystemProperties,
    {},
    {
      service: ApiServiceEnum.SMART_SYSTEM,
    },
  );
};
