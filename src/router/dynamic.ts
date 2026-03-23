import { RouteRecordRaw } from 'vue-router';
import { FrontendRouteResource } from '@/api/system/iam';
import { renderIcon } from '@/utils';
import {
  AppstoreOutlined,
  CheckCircleOutlined,
  DashboardOutlined,
  HomeOutlined,
  KeyOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  TeamOutlined,
} from '@vicons/antd';
import { Layout } from '@/router/constant';

const viewModules = import.meta.glob('../views/**/*.vue');

const iconMap = {
  DashboardOutlined,
  HomeOutlined,
  KeyOutlined,
  AppstoreOutlined,
  CheckCircleOutlined,
  SafetyCertificateOutlined,
  StopOutlined,
  TeamOutlined,
};

function resolveIcon(iconName?: string | null) {
  if (!iconName) {
    return undefined;
  }
  const iconComponent = iconMap[iconName];
  return iconComponent ? renderIcon(iconComponent) : undefined;
}

function resolveComponent(component?: string | null) {
  if (!component) {
    return undefined;
  }
  if (component === 'LAYOUT') {
    return Layout;
  }
  const normalizedComponent = component.replace(/^\/+/, '').replace(/\.vue$/, '');
  const moduleKey = `../${normalizedComponent}.vue`;
  return viewModules[moduleKey];
}

function collectButtonCodes(
  resources: FrontendRouteResource[],
  bucket: Set<string> = new Set<string>()
): Set<string> {
  resources.forEach((resource) => {
    if (resource.resourceType === 'BUTTON' && resource.permissionCode) {
      bucket.add(resource.permissionCode);
    }
    if (resource.children?.length) {
      collectButtonCodes(resource.children, bucket);
    }
  });
  return bucket;
}

function flattenKeepAliveRoutes(
  routes: RouteRecordRaw[],
  bucket: Set<string> = new Set<string>()
): Set<string> {
  routes.forEach((route) => {
    if (route.meta?.keepAlive && route.name) {
      bucket.add(String(route.name));
    }
    if (route.children?.length) {
      flattenKeepAliveRoutes(route.children, bucket);
    }
  });
  return bucket;
}

function transformResource(resource: FrontendRouteResource): RouteRecordRaw | null {
  if (resource.resourceType === 'BUTTON') {
    return null;
  }

  const component = resolveComponent(resource.component);
  if (!component) {
    console.warn('[dynamic-route] missing component mapping for', resource.component, resource.routeName);
    return null;
  }

  const children = (resource.children || [])
    .map((child) => transformResource(child))
    .filter((child): child is RouteRecordRaw => Boolean(child));

  const route: RouteRecordRaw = {
    path: resource.routePath || '',
    name: resource.routeName,
    component,
    redirect: resource.redirectPath || undefined,
    meta: {
      title: resource.title,
      icon: resolveIcon(resource.icon),
      hidden: resource.visible === 0,
      keepAlive: resource.keepAlive === 1,
      alwaysShow: resource.alwaysShow === 1,
      ignoreAuth: resource.ignoreAuth === 1,
      activeMenu: resource.activeMenu || undefined,
      permissionCode: resource.permissionCode || undefined,
      sort: resource.sort ?? 0,
    },
  };

  if (children.length > 0) {
    route.children = children;
  }

  return route;
}

export function transformBackendRoutes(resources: FrontendRouteResource[]) {
  const routes = resources
    .map((resource) => transformResource(resource))
    .filter((route): route is RouteRecordRaw => Boolean(route));

  return {
    routes,
    buttonCodes: Array.from(collectButtonCodes(resources)),
    keepAliveComponents: Array.from(flattenKeepAliveRoutes(routes)),
  };
}
