import { PageEnum } from '@/enums/pageEnum';
import { ErrorPageRoute } from '@/router/base';
import { ACCESS_TOKEN } from '@/store/mutation-types';
import { useAsyncRouteStore } from '@/store/modules/asyncRoute';
import { useUserStore } from '@/store/modules/user';
import { storage } from '@/utils/Storage';
import { isNavigationFailure, Router } from 'vue-router';

const LOGIN_PATH = PageEnum.BASE_LOGIN;

const whitePathList = [LOGIN_PATH]; // no redirect whitelist

export function createRouterGuards(router: Router) {
  router.beforeEach(async (to, from, next) => {
    const Loading = window['$loading'] || null;
    Loading && Loading.start();
    const token = storage.get(ACCESS_TOKEN);
    const userStore = useUserStore();
    const asyncRouteStore = useAsyncRouteStore();

    if (from.path === LOGIN_PATH && to.name === 'errorPage') {
      next(PageEnum.BASE_HOME);
      return;
    }

    if (to.path === LOGIN_PATH) {
      if (token) {
        if (!asyncRouteStore.getIsDynamicRouteAdded) {
          try {
            const routes = await asyncRouteStore.generateRoutes();
            routes.forEach((route) => {
              router.addRoute(route);
            });
          } catch (error) {
            await userStore.logout();
            next({ path: LOGIN_PATH, replace: true });
            return;
          }
        }
        next(PageEnum.BASE_HOME_REDIRECT);
        return;
      }
      next();
      return;
    }

    // Whitelist can be directly entered
    if (whitePathList.includes(to.path as PageEnum)) {
      next();
      return;
    }

    if (!token) {
      // You can access without permissions. You need to set the routing meta.ignoreAuth to true
      if (to.meta.ignoreAuth) {
        next();
        return;
      }
      // redirect login page
      const redirectData: { path: string; replace: boolean; query?: Recordable<string> } = {
        path: LOGIN_PATH,
        replace: true,
      };
      if (to.path) {
        redirectData.query = {
          ...redirectData.query,
          redirect: to.path,
        };
      }
      next(redirectData);
      return;
    }

    const permissionsLoaded = userStore.getPermissions?.length > 0;
    const userLoaded = Boolean(userStore.getUserInfo?.username);
    if (!permissionsLoaded || !userLoaded) {
      try {
        await userStore.getInfo();
      } catch (error) {
        await userStore.logout();
        next({
          path: LOGIN_PATH,
          replace: true,
          query: {
            redirect: to.fullPath,
          },
        });
        return;
      }
    }

    if (!asyncRouteStore.getIsDynamicRouteAdded) {
      const routes = await asyncRouteStore.generateRoutes();
      routes.forEach((route) => {
        router.addRoute(route);
      });
      next({ ...to, replace: true });
      return;
    }

    if (!to.matched.length) {
      next(PageEnum.BASE_HOME_REDIRECT);
      return;
    }

    const isErrorPage = router.getRoutes().findIndex((item) => item.name === ErrorPageRoute.name);
    if (isErrorPage === -1) {
      router.addRoute(ErrorPageRoute);
    }

    next();
  });

  router.afterEach((to, _, failure) => {
    document.title = (to?.meta?.title as string) || document.title;
    if (isNavigationFailure(failure)) {
      //console.log('failed navigation', failure)
    }
    const Loading = window['$loading'] || null;
    Loading && Loading.finish();
  });

  router.onError((error) => {
    console.log(error, '路由错误');
  });
}
