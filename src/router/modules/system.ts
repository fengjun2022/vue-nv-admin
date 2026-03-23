import { RouteRecordRaw } from 'vue-router';
import { Layout } from '@/router/constant';
import { KeyOutlined, SafetyCertificateOutlined, TeamOutlined } from '@vicons/antd';
import { renderIcon } from '@/utils';

const routeName = 'system';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/system',
    name: routeName,
    redirect: '/system/users',
    component: Layout,
    meta: {
      title: '权限中心',
      icon: renderIcon(SafetyCertificateOutlined),
      sort: 10,
    },
    children: [
      {
        path: 'users',
        name: `${routeName}_users`,
        meta: {
          title: '用户管理',
          icon: renderIcon(TeamOutlined),
        },
        component: () => import('@/views/system/users/index.vue'),
      },
      {
        path: 'roles',
        name: `${routeName}_roles`,
        meta: {
          title: '角色管理',
          icon: renderIcon(SafetyCertificateOutlined),
        },
        component: () => import('@/views/system/roles/index.vue'),
      },
      {
        path: 'permissions',
        name: `${routeName}_permissions`,
        meta: {
          title: '权限管理',
          icon: renderIcon(KeyOutlined),
        },
        component: () => import('@/views/system/permissions/index.vue'),
      },
      {
        path: 'frontend-routes',
        name: `${routeName}_frontend_routes`,
        meta: {
          title: '前端资源',
          icon: renderIcon(KeyOutlined),
        },
        component: () => import('@/views/system/frontend-routes/index.vue'),
      },
      {
        path: 'api-endpoints',
        name: `${routeName}_api_endpoints`,
        meta: {
          title: '接口管理',
          icon: renderIcon(KeyOutlined),
        },
        component: () => import('@/views/system/api-endpoints/index.vue'),
      },
    ],
  },
  {
    path: '/security-center',
    name: `${routeName}_security_center`,
    redirect: '/security-center/security-logs',
    component: Layout,
    meta: {
      title: '安全中心',
      icon: renderIcon(SafetyCertificateOutlined),
      sort: 20,
    },
    children: [
      {
        path: 'security-logs',
        name: `${routeName}_security_logs`,
        meta: {
          title: '安全日志',
        },
        component: () => import('@/views/system/security-center/security-logs/index.vue'),
      },
      {
        path: 'banned-users',
        name: `${routeName}_security_banned_users`,
        meta: {
          title: '封禁用户',
        },
        component: () => import('@/views/system/security-center/banned-users/index.vue'),
      },
      {
        path: 'blacklist',
        name: `${routeName}_security_blacklist`,
        meta: {
          title: '黑名单',
        },
        component: () => import('@/views/system/security-center/blacklist/index.vue'),
      },
      {
        path: 'whitelist',
        name: `${routeName}_security_whitelist`,
        meta: {
          title: '白名单',
        },
        component: () => import('@/views/system/security-center/whitelist/index.vue'),
      },
      {
        path: 'settings',
        name: `${routeName}_security_settings`,
        meta: {
          title: '安全设置',
        },
        component: () => import('@/views/system/security-center/index.vue'),
      },
    ],
  },
  {
    path: '/audit-center',
    name: `${routeName}_audit_center`,
    redirect: '/audit-center/business-logs',
    component: Layout,
    meta: {
      title: '审计中心',
      icon: renderIcon(KeyOutlined),
      sort: 30,
    },
    children: [
      {
        path: 'business-logs',
        name: `${routeName}_audit_business_logs`,
        meta: {
          title: '业务日志',
        },
        component: () => import('@/views/system/audit-center/business-logs/index.vue'),
      },
    ],
  },
];

export default routes;
