import { toRaw } from 'vue';
import { defineStore } from 'pinia';
import { RouteRecordRaw } from 'vue-router';
import { store } from '@/store';
import { asyncRoutes, constantRouter } from '@/router/index';
import { FrontendRouteResource, getCurrentFrontendRoutes } from '@/api/system/iam';
import { transformBackendRoutes } from '@/router/dynamic';
import dashboardRoutes from '@/router/modules/dashboard';
import systemRoutes from '@/router/modules/system';

const fallbackAsyncRoutes = [...dashboardRoutes, ...systemRoutes];

function sortRoutes(routes: RouteRecordRaw[]) {
  return [...routes].sort((left, right) => {
    const leftSort = Number(left.meta?.sort ?? 0);
    const rightSort = Number(right.meta?.sort ?? 0);
    return leftSort - rightSort;
  });
}

function mergeRouteTree(primaryRoutes: RouteRecordRaw[], fallbackRoutes: RouteRecordRaw[]) {
  const merged = [...primaryRoutes];
  const indexMap = new Map<string, RouteRecordRaw>();

  merged.forEach((route) => {
    if (route.name) {
      indexMap.set(String(route.name), route);
    }
  });

  fallbackRoutes.forEach((fallbackRoute) => {
    const routeName = fallbackRoute.name ? String(fallbackRoute.name) : '';
    const existing = routeName ? indexMap.get(routeName) : undefined;
    if (!existing) {
      merged.push(fallbackRoute);
      return;
    }
    if (fallbackRoute.children?.length) {
      existing.children = mergeRouteTree(existing.children || [], fallbackRoute.children);
    }
  });

  return sortRoutes(merged);
}

export interface IAsyncRouteState {
  menus: RouteRecordRaw[];
  routers: RouteRecordRaw[];
  routersAdded: RouteRecordRaw[];
  resources: FrontendRouteResource[];
  keepAliveComponents: string[];
  buttonCodes: string[];
  isDynamicRouteAdded: boolean;
}

export const useAsyncRouteStore = defineStore({
  id: 'app-async-route',
  state: (): IAsyncRouteState => ({
    menus: mergeRouteTree(asyncRoutes, fallbackAsyncRoutes),
    routers: constantRouter,
    routersAdded: mergeRouteTree(asyncRoutes, fallbackAsyncRoutes),
    resources: [],
    keepAliveComponents: [],
    buttonCodes: [],
    isDynamicRouteAdded: false,
  }),
  getters: {
    getMenus(): RouteRecordRaw[] {
      return this.menus;
    },
    getButtonCodes(): string[] {
      return this.buttonCodes;
    },
    getResources(): FrontendRouteResource[] {
      return this.resources;
    },
    getIsDynamicRouteAdded(): boolean {
      return this.isDynamicRouteAdded;
    },
  },
  actions: {
    getRouters() {
      return toRaw(this.routersAdded);
    },
    setDynamicRouteAdded(added: boolean) {
      this.isDynamicRouteAdded = added;
    },
    setRouters(routers: RouteRecordRaw[]) {
      this.routersAdded = routers;
      this.routers = [...constantRouter, ...routers];
    },
    setMenus(menus: RouteRecordRaw[]) {
      this.menus = menus;
    },
    setResources(resources: FrontendRouteResource[]) {
      this.resources = resources;
    },
    setKeepAliveComponents(compNames: string[]) {
      this.keepAliveComponents = compNames;
    },
    setButtonCodes(codes: string[]) {
      this.buttonCodes = codes;
    },
    async generateRoutes() {
      const response = await getCurrentFrontendRoutes();
      const resources = response.result || [];
      const { routes, buttonCodes, keepAliveComponents } = transformBackendRoutes(resources);
      const mergedRoutes = mergeRouteTree(routes, fallbackAsyncRoutes);
      this.setRouters(mergedRoutes);
      this.setMenus(mergedRoutes);
      this.setResources(resources);
      this.setButtonCodes(buttonCodes);
      this.setKeepAliveComponents(keepAliveComponents);
      this.setDynamicRouteAdded(true);
      return toRaw(mergedRoutes);
    },
  },
});

export function useAsyncRoute() {
  return useAsyncRouteStore(store);
}
