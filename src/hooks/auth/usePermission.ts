import type { FrontendRouteResource } from '@/api/system/iam';
import { useAsyncRouteStore } from '@/store/modules/asyncRoute';
import { useUserStore } from '@/store/modules/user';

export function usePermission() {
  const userStore = useUserStore();
  const asyncRouteStore = useAsyncRouteStore();

  function isSuperAdmin() {
    const roles = userStore.getUserInfo?.roles || [];
    return roles.some((role) => String(role).toUpperCase() === 'SUPER_ADMIN');
  }

  function findResourceByRouteName(
    resources: FrontendRouteResource[],
    routeName?: string | null
  ): FrontendRouteResource | null {
    if (!routeName) {
      return null;
    }
    for (const resource of resources) {
      if (resource.routeName === routeName) {
        return resource;
      }
      if (resource.children?.length) {
        const match = findResourceByRouteName(resource.children, routeName);
        if (match) {
          return match;
        }
      }
    }
    return null;
  }

  function hasPermission(permissionCode?: string | null) {
    if (isSuperAdmin()) {
      return true;
    }
    if (!permissionCode) {
      return true;
    }
    const permissions = userStore.getPermissions || [];
    return permissions.includes(permissionCode);
  }

  function hasButtonPermission(permissionCode?: string | null) {
    if (!hasPermission(permissionCode)) {
      return false;
    }
    if (!permissionCode) {
      return true;
    }
    const buttonCodes = asyncRouteStore.getButtonCodes || [];
    return buttonCodes.length === 0 || buttonCodes.includes(permissionCode);
  }

  function getPageButtonResources(pageRouteName?: string | null) {
    const resources = asyncRouteStore.getResources || [];
    const pageResource = findResourceByRouteName(resources, pageRouteName);
    if (!pageResource?.children?.length) {
      return [];
    }
    return pageResource.children.filter((resource) => resource.resourceType === 'BUTTON');
  }

  function hasPageButton(
    pageRouteName?: string | null,
    options: {
      routeName?: string | null;
      permissionCode?: string | null;
    } = {}
  ) {
    const pageButtons = getPageButtonResources(pageRouteName);
    const matchedButton = pageButtons.find((button) => {
      if (options.routeName && button.routeName === options.routeName) {
        return true;
      }
      if (options.permissionCode && button.permissionCode === options.permissionCode) {
        return true;
      }
      return false;
    });
    if (!matchedButton) {
      return false;
    }
    return hasButtonPermission(matchedButton.permissionCode || options.permissionCode || null);
  }

  function hasAnyPermission(permissionCodes: string[] = []) {
    if (!permissionCodes.length) {
      return true;
    }
    return permissionCodes.some((permissionCode) => hasPermission(permissionCode));
  }

  function hasAllPermissions(permissionCodes: string[] = []) {
    if (!permissionCodes.length) {
      return true;
    }
    return permissionCodes.every((permissionCode) => hasPermission(permissionCode));
  }

  return {
    hasPermission,
    hasButtonPermission,
    getPageButtonResources,
    hasPageButton,
    hasAnyPermission,
    hasAllPermissions,
  };
}
