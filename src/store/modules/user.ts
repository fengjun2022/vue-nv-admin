import { defineStore } from 'pinia';
import { store } from '@/store';
import { ACCESS_TOKEN, CURRENT_USER, PACKET_SECRET } from '@/store/mutation-types';
import { ResultEnum } from '@/enums/httpEnum';

import { getUserInfo as getUserInfoApi, login } from '@/api/system/user';
import { storage } from '@/utils/Storage';
import type { CurrentUser } from '@/api/system/iam';

export type UserInfoType = {
  username: string;
  email?: string;
  phone?: string;
  userId?: number;
  status?: number;
  token?: string;
  roles?: string[];
  permissions?: string[];
  packetSecret?: string;
};

const LOCAL_DEV_USER = {
  userId: 1,
  username: 'superadmin',
  email: 'admin@example.com',
  phone: '',
  avatar:
    'https://api.dicebear.com/7.x/initials/svg?seed=superadmin',
  token: 'local-dev-token',
  roles: ['SUPER_ADMIN'],
  permissions: [
    'iam:user:read',
    'iam:user:create',
    'iam:user:update',
    'iam:user:status:update',
    'iam:user:role:assign',
    'iam:user:role:revoke',
    'iam:role:read',
    'iam:role:create',
    'iam:role:update',
    'iam:role:permission:bind',
    'iam:permission:read',
    'iam:permission:create',
    'iam:permission:update',
    'security:settings:read',
    'audit:log:read',
    'audit:log:manage',
    'threat:admin:read',
    'threat:admin:manage',
  ],
  packetSecret: 'local-dev-packet-secret',
  status: 0,
};

function resolveAvatar(username?: string) {
  return `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
    username || 'Admin'
  )}`;
}

function extractPermissionCodes(rawPermissions: any): string[] {
  if (!Array.isArray(rawPermissions)) {
    return [];
  }
  return rawPermissions
    .map((permission) => {
      if (typeof permission === 'string') {
        return permission;
      }
      return permission?.value || permission?.code || permission?.permCode || permission?.label;
    })
    .filter((permission): permission is string => Boolean(permission));
}

function normalizeUserInfo(user?: Partial<CurrentUser> | null): UserInfoType {
  const normalizedUser = user || {};
  const fallbackPacketSecret = storage.get(PACKET_SECRET, '');
  return {
    username: normalizedUser.username || '',
    email: normalizedUser.email || '',
    phone: normalizedUser.phone || '',
    userId: normalizedUser.userId,
    status: normalizedUser.status,
    token: normalizedUser.token,
    roles: Array.isArray(normalizedUser.roles) ? [...normalizedUser.roles] : [],
    permissions: extractPermissionCodes(normalizedUser.permissions),
    packetSecret: normalizedUser.packetSecret || fallbackPacketSecret,
  };
}

function isLocalMockMode() {
  return (
    import.meta.env.DEV &&
    !import.meta.env.VITE_GLOB_API_URL &&
    !import.meta.env.VITE_GLOB_API_URL_PREFIX
  );
}

export interface IUserState {
  token: string;
  username: string;
  welcome: string;
  avatar: string;
  permissions: string[];
  info: UserInfoType;
  packetSecret: string;
}

const cachedUser = normalizeUserInfo(storage.get(CURRENT_USER, {}));

export const useUserStore = defineStore({
  id: 'app-user',
  state: (): IUserState => ({
    token: storage.get(ACCESS_TOKEN, ''),
    username: cachedUser.username,
    welcome: '',
    avatar: resolveAvatar(cachedUser.username),
    permissions: cachedUser.permissions || [],
    info: cachedUser,
    packetSecret: storage.get(PACKET_SECRET, ''),
  }),
  getters: {
    getToken(): string {
      return this.token;
    },
    getAvatar(): string {
      return this.avatar;
    },
    getNickname(): string {
      return this.info?.username || this.username;
    },
    getPermissions(): string[] {
      return this.permissions;
    },
    getUserInfo(): UserInfoType {
      return this.info;
    },
    getPacketSecret(): string {
      return this.packetSecret;
    },
  },
  actions: {
    setToken(token: string) {
      this.token = token;
    },
    setAvatar(avatar: string) {
      this.avatar = avatar;
    },
    setPermissions(permissions) {
      this.permissions = permissions;
    },
    setPacketSecret(packetSecret: string) {
      this.packetSecret = packetSecret;
    },
    setUserInfo(info: UserInfoType) {
      this.info = info;
      this.username = info.username || '';
      this.avatar = resolveAvatar(info.username);
      this.packetSecret = info.packetSecret || '';
    },
    // 登录
    async login(params: any) {
      if (isLocalMockMode()) {
        const result = {
          ...LOCAL_DEV_USER,
          username: params?.username || LOCAL_DEV_USER.username,
        };
        const ex = 7 * 24 * 60 * 60;
        storage.set(ACCESS_TOKEN, result.token, ex);
        storage.set(CURRENT_USER, result, ex);
        storage.set(PACKET_SECRET, result.packetSecret, ex);
        this.setToken(result.token);
        this.setUserInfo(result);
        this.setPermissions(result.permissions);
        this.setPacketSecret(result.packetSecret);
        this.setAvatar(result.avatar);
        return {
          code: ResultEnum.SUCCESS,
          message: 'ok',
          result,
        };
      }

      const response = await login(params);
      const { result, code } = response;
      if (code === ResultEnum.SUCCESS) {
        const normalizedResult = normalizeUserInfo(result);
        const ex = 7 * 24 * 60 * 60;
        storage.set(ACCESS_TOKEN, result.token, ex);
        storage.set(CURRENT_USER, normalizedResult, ex);
        storage.set(PACKET_SECRET, normalizedResult.packetSecret || '', ex);
        this.setToken(result.token);
        this.setUserInfo(normalizedResult);
        this.setPermissions(normalizedResult.permissions || []);
      }
      return response;
    },

    // 获取用户信息
    async getInfo() {
      if (isLocalMockMode()) {
        const result = {
          ...LOCAL_DEV_USER,
          ...this.info,
          username: this.info?.username || LOCAL_DEV_USER.username,
        };
        this.setPermissions(result.permissions);
        this.setUserInfo(result);
        return result;
      }

      const data = await getUserInfoApi();
      const { result } = data;
      const normalizedResult = normalizeUserInfo(result);
      this.setPermissions(normalizedResult.permissions || []);
      this.setUserInfo(normalizedResult);
      this.setPacketSecret(normalizedResult.packetSecret || '');
      storage.set(CURRENT_USER, normalizedResult);
      storage.set(PACKET_SECRET, normalizedResult.packetSecret || '');
      return normalizedResult;
    },

    // 登出
    async logout() {
      this.setPermissions([]);
      this.setUserInfo({ username: '', email: '' });
      this.setToken('');
      this.setPacketSecret('');
      storage.remove(ACCESS_TOKEN);
      storage.remove(CURRENT_USER);
      storage.remove(PACKET_SECRET);
    },
  },
});

// Need to be used outside the setup
export function useUser() {
  return useUserStore(store);
}
