import { RouteRecordRaw } from 'vue-router';
import { Layout } from '@/router/constant';
import { DashboardOutlined } from '@vicons/antd';
import { renderIcon } from '@/utils/index';

const routeName = 'dashboard';

const routes: Array<RouteRecordRaw> = [
  {
    path: '/dashboard',
    name: routeName,
    redirect: '/dashboard/home',
    component: Layout,
    meta: {
      title: '首页',
      icon: renderIcon(DashboardOutlined),
      sort: 0,
    },
    children: [
      {
        path: 'home',
        name: `${routeName}_home`,
        meta: {
          title: 'Home',
          affix: true,
        },
        component: () => import('@/views/home/index.vue'),
      },
    ],
  },
];

export default routes;
