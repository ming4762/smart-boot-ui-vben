import { ApiServiceEnum, requestClient } from '../request';

enum Api {
  readFrontI18n = 'public/i18n/readFrontI18n',
}

/**
 * 读取前台国际化信息。
 *
 * @param lang 目标语言标识；切换语言预加载阶段需显式传入，避免请求头仍携带切换前的旧语言
 * @returns 服务端返回的前台国际化词条映射，请求失败时返回空对象
 */
export const readFrontI18nApi = async (
  lang?: string,
): Promise<Record<string, unknown>> => {
  try {
    return await requestClient.post(
      Api.readFrontI18n,
      {},
      {
        errorMessageMode: 'none',
        headers: lang ? { 'Accept-Language': lang } : undefined,
        service: ApiServiceEnum.SMART_SYSTEM,
      },
    );
  } catch (error) {
    console.error(error);
    return {};
  }
};
