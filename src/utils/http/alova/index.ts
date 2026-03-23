import { createAlova } from 'alova';
import VueHook from 'alova/vue';
import adapterFetch from 'alova/fetch';
import { isString } from 'lodash-es';
import { useUser } from '@/store/modules/user';
import { storage } from '@/utils/Storage';
import { useGlobSetting } from '@/hooks/setting';
import { PageEnum } from '@/enums/pageEnum';
import { ResultEnum } from '@/enums/httpEnum';
import { isUrl } from '@/utils';
import { getBrowserFingerprint } from '@/utils/browserFingerprint';
import { buildPacketFingerprint } from '@/utils/packetFingerprint';

const { apiUrl, urlPrefix } = useGlobSetting();
let authRedirecting = false;

function normalizeResponse<T = any>(response: Recordable = {}): InResult<T> {
  return {
    ...response,
    code: response.code ?? ResultEnum.ERROR,
    message: response.message ?? response.msg ?? '',
    result: response.result ?? response.data,
  };
}

function normalizePacketSignPath(pathWithQuery: string) {
  if (!pathWithQuery) {
    return pathWithQuery;
  }
  if (urlPrefix && pathWithQuery.startsWith(urlPrefix)) {
    const stripped = pathWithQuery.slice(urlPrefix.length);
    return stripped.startsWith('/') ? stripped : `/${stripped}`;
  }
  return pathWithQuery;
}

function shouldForceLogin(method: any, code?: number, message?: string) {
  if (method?.meta?.ignoreToken) {
    return false;
  }
  const text = String(message || '');
  return (
    code === 912 ||
    code === 401 ||
    text.includes('登录超时') ||
    text.includes('用户未登录') ||
    text.includes('账号已禁用') ||
    text.includes('账号已封禁') ||
    text.includes('用户已禁用') ||
    text.includes('用户已封禁')
  );
}

function redirectToLogin(message?: string) {
  if (authRedirecting) {
    return;
  }
  authRedirecting = true;
  const LoginPath = PageEnum.BASE_LOGIN;
  const Message = (window as any).$message;
  Message?.warning(message || '登录身份已失效，请重新登录');
  storage.clear();
  window.location.replace(LoginPath);
}

export const Alova = createAlova({
  baseURL: apiUrl,
  statesHook: VueHook,
  // 角色/权限等管理页需要实时读取后端最新状态，这里直接关闭全局请求缓存
  cacheFor: null,
  // 全局缓存配置
  // cacheFor: {
  //   POST: {
  //     mode: 'memory',
  //     expire: 60 * 10 * 1000
  //   },
  //   GET: {
  //     mode: 'memory',
  //     expire: 60 * 10 * 1000
  //   },
  //   HEAD: 60 * 10 * 1000 // 统一设置HEAD请求的缓存模式
  // },
  // 在开发环境开启缓存命中日志
  cacheLogger: process.env.NODE_ENV === 'development',
  requestAdapter: adapterFetch(),
  beforeRequest(method) {
    const userStore = useUser();
    const token = userStore.getToken;
    method.config.headers = method.config.headers || {};
    if (!method.config.headers['Content-Type']) {
      method.config.headers['Content-Type'] = 'application/json;charset=UTF-8';
    }
    const browserFingerprint = getBrowserFingerprint();
    if (browserFingerprint) {
      method.config.headers['X-Browser-Fingerprint'] = browserFingerprint;
    }
    // 添加 token 到请求头
    if (!method.meta?.ignoreToken && token) {
      method.config.headers.Authorization = token.startsWith('Bearer ')
        ? token
        : `Bearer ${token}`;
    }
    // 处理 api 请求前缀
    const isUrlStr = isUrl(method.url as string);
    if (!isUrlStr && urlPrefix) {
      method.url = `${urlPrefix}${method.url}`;
    }
    if (!isUrlStr && apiUrl && isString(apiUrl)) {
      method.url = `${apiUrl}${method.url}`;
    }

    const packetSecret = userStore.getPacketSecret;
    if (!method.meta?.ignoreToken && token && packetSecret) {
      const url = new URL(String(method.url), window.location.origin);
      const signUrl = normalizePacketSignPath(`${url.pathname}${url.search}`);
      const packet = buildPacketFingerprint({
        secret: packetSecret,
        method: String(method.type || 'GET'),
        url: signUrl,
        params: method.config.params as Record<string, any>,
        body: (method as any).data,
      });
      method.config.headers['X-Packet-Timestamp'] = packet.timestamp;
      method.config.headers['X-Packet-Nonce'] = packet.nonce;
      method.config.headers['X-Packet-Signature'] = packet.signature;
    }
  },
  responded: {
    onSuccess: async (response, method) => {
      const res = (response.json && (await response.json())) || response.body;
      const normalized = normalizeResponse(res);
      const responseCode = normalized.code ?? response.status;
      const responseMessage = normalized.message;

      if (shouldForceLogin(method, responseCode, responseMessage)) {
        redirectToLogin(responseMessage || '登录身份已失效，请重新登录');
        throw new Error(responseMessage || '登录身份已失效，请重新登录');
      }

      // 是否返回原生响应头 比如：需要获取响应头时使用该属性
      if (method.meta?.isReturnNativeResponse) {
        return normalized;
      }
      // 请根据自身情况修改数据结构
      const { message, code, result } = normalized;

      // 不进行任何处理，直接返回
      // 用于需要直接获取 code、result、 message 这些信息时开启
      if (method.meta?.isTransformResponse === false) {
        return normalized;
      }

      // @ts-ignore
      const Message = window.$message;
      // @ts-ignore
      const Modal = window.$dialog;

      if (ResultEnum.SUCCESS === code) {
        return result;
      }
      // 可按需处理错误 一般情况下不是登录态问题，不一定需要弹出 message
      Message?.error(message);
      throw new Error(message);
    },
  },
});

// 项目，多个不同 api 地址，可导出多个实例
// export const AlovaTwo = createAlova({
//   baseURL: 'http://localhost:9001',
// });
