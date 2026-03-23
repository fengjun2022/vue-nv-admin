import { Alova } from '@/utils/http/alova/index';

const rawResponseMeta = {
  meta: {
    isReturnNativeResponse: true,
  },
};

export interface CurrentUser {
  userId: number;
  username: string;
  email?: string;
  phone?: string;
  status: number;
  token?: string;
  loginType?: string;
  roles?: string[];
  permissions?: string[];
  packetSecret?: string;
  avatar?: string;
  createTime?: string;
  updateTime?: string;
}

export interface RoleItem {
  id: number;
  roleCode: string;
  roleName: string;
  status: number;
  isSystem: number;
  allowSelfRegister: number;
  remark?: string;
  createTime?: string;
  updateTime?: string;
}

export interface PermissionItem {
  id: number;
  permCode: string;
  permName: string;
  moduleGroup?: string;
  status: number;
  remark?: string;
  createTime?: string;
  updateTime?: string;
}

export interface FrontendRouteResource {
  id: number;
  parentId?: number | null;
  routeName: string;
  routePath?: string | null;
  component?: string | null;
  redirectPath?: string | null;
  title: string;
  icon?: string | null;
  resourceType: 'DIRECTORY' | 'MENU' | 'BUTTON';
  permissionCode?: string | null;
  status: number;
  visible?: number;
  sort?: number;
  keepAlive?: number;
  alwaysShow?: number;
  ignoreAuth?: number;
  activeMenu?: string | null;
  remark?: string | null;
  createTime?: string;
  updateTime?: string;
  children?: FrontendRouteResource[];
}

export interface FrontendRoutePayload {
  parentId?: number | null;
  routeName: string;
  routePath?: string | null;
  component?: string | null;
  redirectPath?: string | null;
  title: string;
  icon?: string | null;
  resourceType: 'DIRECTORY' | 'MENU' | 'BUTTON';
  permissionCode?: string | null;
  status: number;
  visible: number;
  sort: number;
  keepAlive: number;
  alwaysShow: number;
  ignoreAuth: number;
  activeMenu?: string | null;
  remark?: string | null;
}

export interface CreateUserPayload {
  username: string;
  password: string;
  roleCodes: string[];
  status: number;
}

export interface UpdateUserPayload {
  username: string;
  password?: string;
  status: number;
}

export interface CreateRolePayload {
  roleCode: string;
  roleName: string;
  status: number;
  isSystem: number;
  allowSelfRegister: number;
  remark?: string;
}

export interface UpdateRolePayload {
  roleName: string;
  status: number;
  allowSelfRegister: number;
  remark?: string;
}

export interface CreatePermissionPayload {
  permCode: string;
  permName: string;
  moduleGroup?: string;
  status: number;
  remark?: string;
}

export interface UpdatePermissionPayload {
  permName: string;
  moduleGroup?: string;
  status: number;
  remark?: string;
}

export function listUsers(limit = 100) {
  return Alova.Get<InResult<CurrentUser[]>>('/iam/users', {
    params: { limit },
    ...rawResponseMeta,
  });
}

export function getCurrentFrontendRoutes() {
  return Alova.Get<InResult<FrontendRouteResource[]>>('/iam/frontend-routes/me', rawResponseMeta);
}

export function listFrontendRoutes() {
  return Alova.Get<InResult<FrontendRouteResource[]>>('/iam/frontend-routes', rawResponseMeta);
}

export function createFrontendRoute(payload: FrontendRoutePayload) {
  return Alova.Post<InResult<FrontendRouteResource>>('/iam/frontend-routes', payload, rawResponseMeta);
}

export function updateFrontendRoute(routeId: number, payload: FrontendRoutePayload) {
  return Alova.Put<InResult<FrontendRouteResource>>(
    `/iam/frontend-routes/${routeId}`,
    payload,
    rawResponseMeta
  );
}

export function createUser(payload: CreateUserPayload) {
  return Alova.Post<InResult<CurrentUser>>('/iam/users', payload, rawResponseMeta);
}

export function updateUser(userId: number, payload: UpdateUserPayload) {
  return Alova.Put<InResult<CurrentUser>>(`/iam/users/${userId}`, payload, rawResponseMeta);
}

export function updateUserStatus(userId: number, status: number) {
  return Alova.Patch<InResult<CurrentUser>>(
    `/iam/users/${userId}/status`,
    { status },
    rawResponseMeta
  );
}

export function replaceUserRoles(userId: number, roleCodes: string[]) {
  return Alova.Put<InResult<CurrentUser>>(
    `/iam/users/${userId}/roles`,
    { roleCodes },
    rawResponseMeta
  );
}

export function listRoles() {
  return Alova.Get<InResult<RoleItem[]>>('/iam/roles', rawResponseMeta);
}

export function createRole(payload: CreateRolePayload) {
  return Alova.Post<InResult<RoleItem>>('/iam/roles', payload, rawResponseMeta);
}

export function updateRole(roleId: number, payload: UpdateRolePayload) {
  return Alova.Put<InResult<RoleItem>>(`/iam/roles/${roleId}`, payload, rawResponseMeta);
}

export function listRolePermissions(roleId: number) {
  return Alova.Get<InResult<PermissionItem[]>>(`/iam/roles/${roleId}/permissions`, rawResponseMeta);
}

export function replaceRolePermissions(roleId: number, permissionCodes: string[]) {
  return Alova.Put<InResult<PermissionItem[]>>(
    `/iam/roles/${roleId}/permissions`,
    { permissionCodes },
    rawResponseMeta
  );
}

export function listPermissions() {
  return Alova.Get<InResult<PermissionItem[]>>('/iam/permissions', rawResponseMeta);
}

export function createPermission(payload: CreatePermissionPayload) {
  return Alova.Post<InResult<PermissionItem>>('/iam/permissions', payload, rawResponseMeta);
}

export function updatePermission(permissionId: number, payload: UpdatePermissionPayload) {
  return Alova.Put<InResult<PermissionItem>>(
    `/iam/permissions/${permissionId}`,
    payload,
    rawResponseMeta
  );
}

// ─── API Endpoint Management ─────────────────────────────────────────────────

export interface ApiEndpointItem {
  id: number;
  path: string;
  method: string;
  controllerClass?: string;
  controllerMethod?: string;
  basePath?: string;
  description?: string;
  threatMonitorEnabled?: number;
  requireAuth?: number;
  moduleGroup?: string;
  status?: number;
  createTime?: string;
  updateTime?: string;
  remark?: string;
  auth?: string;
}

export interface ApiEndpointPageResult {
  records: ApiEndpointItem[];
  total: number;
  page: number;
  size: number;
  totalPages: number;
}

export interface UpdateApiEndpointPayload {
  description?: string;
  threatMonitorEnabled?: number;
  requireAuth?: number;
  moduleGroup?: string;
  status?: number;
  remark?: string;
}

export function pageApiEndpoints(params: {
  page?: number;
  size?: number;
  keyword?: string;
  moduleGroup?: string;
}) {
  return Alova.Get<InResult<ApiEndpointPageResult>>('/api/endpoints/page', {
    params: {
      ...params,
      moduleGroup: params.moduleGroup || undefined,
    },
    ...rawResponseMeta,
  });
}

export function getApiEndpointModules() {
  return Alova.Get<InResult<string[]>>('/api/endpoints/modules', rawResponseMeta);
}

export function updateApiEndpoint(id: number, payload: UpdateApiEndpointPayload) {
  return Alova.Put<InResult<string>>(`/api/endpoints/${id}`, payload, rawResponseMeta);
}

export function scanApiEndpoints() {
  return Alova.Post<InResult<string>>('/api/endpoints/scan', {}, rawResponseMeta);
}

// ─── Endpoint-Permission Binding ────────────────────────────────────────────

export function listEndpointPermissions(endpointId: number) {
  return Alova.Get<InResult<PermissionItem[]>>(
    `/iam/endpoints/${endpointId}/permissions`,
    rawResponseMeta
  );
}

export function replaceEndpointPermissions(endpointId: number, permissionCodes: string[]) {
  return Alova.Put<InResult<PermissionItem[]>>(
    `/iam/endpoints/${endpointId}/permissions`,
    { permissionCodes },
    rawResponseMeta
  );
}

// ─── Permission-Endpoint Binding (from permission side) ─────────────────────

export function listAllEndpoints() {
  return Alova.Get<InResult<ApiEndpointItem[]>>('/api/endpoints/list', rawResponseMeta);
}

export function listAvailableEndpoints(permissionId?: number | null) {
  return Alova.Get<InResult<ApiEndpointItem[]>>('/iam/endpoints/available', {
    params: {
      permissionId: permissionId ?? undefined,
    },
    ...rawResponseMeta,
  });
}

export function listPermissionEndpoints(permissionId: number) {
  return Alova.Get<InResult<ApiEndpointItem[]>>(
    `/iam/permissions/${permissionId}/endpoints`,
    rawResponseMeta
  );
}

export function replacePermissionEndpoints(permissionId: number, endpointIds: number[]) {
  return Alova.Put<InResult<ApiEndpointItem[]>>(
    `/iam/permissions/${permissionId}/endpoints`,
    { endpointIds },
    rawResponseMeta
  );
}
