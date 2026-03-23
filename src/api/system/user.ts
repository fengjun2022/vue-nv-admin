import { Alova } from '@/utils/http/alova/index';
import type { CurrentUser } from './iam';

export interface LoginCaptchaPayload {
  captchaRequired: boolean;
  captchaToken?: string;
  captchaSvg?: string;
  failureCount?: number;
  deviceRiskEnabled?: boolean;
  deviceRiskScore?: number;
  riskLevel?: string;
  riskReasons?: string[];
  blockLogin?: boolean;
  challengeMessage?: string;
  trustedBrowser?: boolean;
}

/**
 * @description: 获取用户信息
 */
export function getUserInfo() {
  return Alova.Get<InResult<CurrentUser>>('/iam/me', {
    meta: {
      isReturnNativeResponse: true,
    },
  });
}

/**
 * @description: 用户登录
 */
export function login(params) {
  return Alova.Post<InResult<CurrentUser>>(
    '/login',
    params,
    {
      meta: {
        isReturnNativeResponse: true,
        ignoreToken: true,
      },
    }
  );
}

export function getLoginCaptcha(username?: string, browserFingerprint?: string) {
  return Alova.Get<InResult<LoginCaptchaPayload>>('/security-auth/captcha', {
    params: {
      username,
      browserFingerprint,
    },
    meta: {
      isReturnNativeResponse: true,
      ignoreToken: true,
    },
  });
}
