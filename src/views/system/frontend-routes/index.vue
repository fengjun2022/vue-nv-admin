<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">前端资源管理</div>
          <div class="page-desc">
            后端维护页面、菜单和按钮资源，前端通过 `/iam/frontend-routes/me` 动态拉取并渲染可访问路由。
          </div>
        </div>
        <div class="page-actions">
          <n-button @click="loadData">刷新</n-button>
          <n-button v-if="canCreateRoute" type="primary" @click="openCreateModal()">新增资源</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadRoutes" type="warning" :show-icon="false" class="page-alert">
        当前账号没有 `iam:frontend-route:read` 权限，无法读取前端资源列表。
      </n-alert>

      <n-data-table
        v-else
        :loading="loading"
        :columns="columns"
        :data="routes"
        :row-key="rowKey"
        :bordered="false"
        children-key="children"
        default-expand-all
      />
    </n-card>

    <n-modal v-model:show="showRouteModal" preset="card" :style="modalStyle" :title="modalTitle">
      <n-form ref="routeFormRef" :model="routeForm" :rules="routeRules" label-placement="top">
        <n-alert v-if="routeForm.resourceType === 'BUTTON'" type="info" :show-icon="false" class="form-alert">
          按钮资源只需要配置按钮名称、所属页面、权限编码和排序，其他页面路由字段会自动隐藏。
        </n-alert>

        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="资源名称" path="routeName">
              <n-input v-model:value="routeForm.routeName" placeholder="例如 system_frontend_routes" />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="资源标题" path="title">
              <n-input v-model:value="routeForm.title" placeholder="例如 前端资源管理" />
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid cols="1 s:1 m:3" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="资源类型" path="resourceType">
              <n-select v-model:value="routeForm.resourceType" :options="resourceTypeOptions" />
            </n-form-item>
          </n-grid-item>
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="资源模板">
              <n-select
                v-model:value="selectedTemplateKey"
                clearable
                filterable
                :options="routeTemplateOptions"
                placeholder="选择模板后自动带入路径、组件、图标"
                @update:value="handleTemplateSelect"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="父级资源">
              <n-select
                v-model:value="routeForm.parentId"
                clearable
                filterable
                :options="parentOptions"
                :placeholder="routeForm.resourceType === 'BUTTON' ? '请选择按钮所属页面' : '顶级资源可留空'"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="排序">
              <n-input-number v-model:value="routeForm.sort" :min="0" :precision="0" class="full-width" />
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid v-if="routeForm.resourceType !== 'BUTTON'" cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="路由路径" path="routePath">
              <n-input
                v-model:value="routeForm.routePath"
                :placeholder="routeForm.parentId ? '例如 frontend-routes' : '例如 /system'"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="组件标识" path="component">
              <n-input
                v-model:value="routeForm.component"
                :placeholder="routeForm.resourceType === 'DIRECTORY' ? 'LAYOUT' : 'views/system/frontend-routes/index'"
              />
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid cols="1 s:1 m:3" responsive="screen" :x-gap="16">
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="图标">
              <n-select
                v-model:value="routeForm.icon"
                clearable
                filterable
                :options="iconOptions"
                placeholder="选择图标"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="权限编码" path="permissionCode">
              <n-select
                v-model:value="routeForm.permissionCode"
                clearable
                filterable
                :options="permissionOptions"
                placeholder="可绑定到一个权限点"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="高亮菜单">
              <n-input v-model:value="routeForm.activeMenu" placeholder="例如 system_frontend_routes" />
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="重定向路径">
              <n-select
                v-model:value="routeForm.redirectPath"
                clearable
                filterable
                :options="redirectPathOptions"
                placeholder="选择已有页面路由作为重定向"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="备注">
              <n-input v-model:value="routeForm.remark" placeholder="资源用途说明" />
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid cols="1 s:2 m:4" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="状态">
              <n-radio-group v-model:value="routeForm.status">
                <n-space>
                  <n-radio :value="1">启用</n-radio>
                  <n-radio :value="0">禁用</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="菜单显示">
              <n-radio-group v-model:value="routeForm.visible">
                <n-space>
                  <n-radio :value="1">显示</n-radio>
                  <n-radio :value="0">隐藏</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="页面缓存">
              <n-radio-group v-model:value="routeForm.keepAlive">
                <n-space>
                  <n-radio :value="1">开启</n-radio>
                  <n-radio :value="0">关闭</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
          <n-grid-item v-if="routeForm.resourceType !== 'BUTTON'">
            <n-form-item label="忽略鉴权">
              <n-radio-group v-model:value="routeForm.ignoreAuth">
                <n-space>
                  <n-radio :value="1">是</n-radio>
                  <n-radio :value="0">否</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
        </n-grid>

        <n-grid v-if="routeForm.resourceType !== 'BUTTON'" cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="总是展示父菜单">
              <n-radio-group v-model:value="routeForm.alwaysShow">
                <n-space>
                  <n-radio :value="1">是</n-radio>
                  <n-radio :value="0">否</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
        </n-grid>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showRouteModal = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="submitRoute">保存</n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref, watch } from 'vue';
  import type { DataTableColumns, FormInst, FormRules, SelectMixedOption, SelectOption } from 'naive-ui';
  import { NButton, NTag, useMessage } from 'naive-ui';
  import {
    createFrontendRoute,
    listFrontendRoutes,
    listPermissions,
    updateFrontendRoute,
    type FrontendRoutePayload,
    type FrontendRouteResource,
    type PermissionItem,
  } from '@/api/system/iam';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useAsyncRouteStore } from '@/store/modules/asyncRoute';

  type ResourceType = FrontendRoutePayload['resourceType'];
  type FrontendRouteTemplate = {
    key: string;
    label: string;
    resourceType: ResourceType;
    routeName: string;
    title: string;
    routePath?: string;
    component?: string;
    redirectPath?: string;
    icon?: string;
    permissionCode?: string | null;
    activeMenu?: string;
    keepAlive?: number;
    alwaysShow?: number;
    visible?: number;
    ignoreAuth?: number;
  };

  const message = useMessage();
  const { hasPermission, hasButtonPermission } = usePermission();
  const asyncRouteStore = useAsyncRouteStore();

  const loading = ref(false);
  const submitting = ref(false);
  const showRouteModal = ref(false);
  const editingRouteId = ref<number | null>(null);
  const selectedTemplateKey = ref<string | null>(null);
  const routes = ref<FrontendRouteResource[]>([]);
  const permissions = ref<PermissionItem[]>([]);
  const routeFormRef = ref<FormInst | null>(null);

  const routeForm = reactive<FrontendRoutePayload>({
    parentId: null,
    routeName: '',
    routePath: '',
    component: '',
    redirectPath: '',
    title: '',
    icon: '',
    resourceType: 'MENU',
    permissionCode: null,
    status: 1,
    visible: 1,
    sort: 0,
    keepAlive: 0,
    alwaysShow: 0,
    ignoreAuth: 0,
    activeMenu: '',
    remark: '',
  });

  const modalStyle = {
    width: '880px',
    maxWidth: 'calc(100vw - 32px)',
  };

  const resourceTypeOptions = [
    { label: '目录', value: 'DIRECTORY' },
    { label: '页面', value: 'MENU' },
    { label: '按钮', value: 'BUTTON' },
  ];

  const iconOptions = [
    'AppstoreOutlined',
    'CheckCircleOutlined',
    'DashboardOutlined',
    'HomeOutlined',
    'KeyOutlined',
    'SafetyCertificateOutlined',
    'StopOutlined',
    'TeamOutlined',
  ].map((icon) => ({
    label: icon,
    value: icon,
  }));

  const routeTemplates: FrontendRouteTemplate[] = [
    {
      key: 'dashboard',
      label: '首页目录',
      resourceType: 'DIRECTORY',
      routeName: 'dashboard',
      title: '首页',
      routePath: '/dashboard',
      component: 'LAYOUT',
      redirectPath: '/dashboard/home',
      icon: 'DashboardOutlined',
      visible: 1,
    },
    {
      key: 'system',
      label: '权限中心目录',
      resourceType: 'DIRECTORY',
      routeName: 'system',
      title: '权限中心',
      routePath: '/system',
      component: 'LAYOUT',
      redirectPath: '/system/users',
      icon: 'SafetyCertificateOutlined',
      visible: 1,
    },
    {
      key: 'dashboard_home',
      label: '首页工作台',
      resourceType: 'MENU',
      routeName: 'dashboard_home',
      title: 'Home',
      routePath: 'home',
      component: 'views/home/index',
      icon: 'DashboardOutlined',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_users',
      label: '用户管理页',
      resourceType: 'MENU',
      routeName: 'system_users',
      title: '用户管理',
      routePath: 'users',
      component: 'views/system/users/index',
      icon: 'TeamOutlined',
      permissionCode: 'iam:user:read',
      activeMenu: 'system_users',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_roles',
      label: '角色管理页',
      resourceType: 'MENU',
      routeName: 'system_roles',
      title: '角色管理',
      routePath: 'roles',
      component: 'views/system/roles/index',
      icon: 'SafetyCertificateOutlined',
      permissionCode: 'iam:role:read',
      activeMenu: 'system_roles',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_permissions',
      label: '权限管理页',
      resourceType: 'MENU',
      routeName: 'system_permissions',
      title: '权限管理',
      routePath: 'permissions',
      component: 'views/system/permissions/index',
      icon: 'KeyOutlined',
      permissionCode: 'iam:permission:read',
      activeMenu: 'system_permissions',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_frontend_routes',
      label: '前端资源页',
      resourceType: 'MENU',
      routeName: 'system_frontend_routes',
      title: '前端资源',
      routePath: 'frontend-routes',
      component: 'views/system/frontend-routes/index',
      icon: 'AppstoreOutlined',
      permissionCode: 'iam:frontend-route:read',
      activeMenu: 'system_frontend_routes',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_security_center',
      label: '安全中心目录',
      resourceType: 'DIRECTORY',
      routeName: 'system_security_center',
      title: '安全中心',
      routePath: '/security-center',
      component: 'LAYOUT',
      icon: 'SafetyCertificateOutlined',
      redirectPath: '/security-center/security-logs',
      permissionCode: null,
      activeMenu: 'system_security_center',
      keepAlive: 0,
      visible: 1,
    },
    {
      key: 'system_security_settings',
      label: '安全设置页',
      resourceType: 'MENU',
      routeName: 'system_security_settings',
      title: '安全设置',
      routePath: 'settings',
      component: 'views/system/security-center/index',
      icon: 'SafetyCertificateOutlined',
      permissionCode: 'security:settings:read',
      activeMenu: 'system_security_center',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_security_banned_users',
      label: '封禁用户页',
      resourceType: 'MENU',
      routeName: 'system_security_banned_users',
      title: '封禁用户',
      routePath: 'banned-users',
      component: 'views/system/security-center/banned-users/index',
      icon: 'StopOutlined',
      permissionCode: 'security:settings:read',
      activeMenu: 'system_security_center',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_security_blacklist',
      label: '黑名单页',
      resourceType: 'MENU',
      routeName: 'system_security_blacklist',
      title: '黑名单',
      routePath: 'blacklist',
      component: 'views/system/security-center/blacklist/index',
      icon: 'StopOutlined',
      permissionCode: 'threat:admin:read',
      activeMenu: 'system_security_center',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_security_whitelist',
      label: '白名单页',
      resourceType: 'MENU',
      routeName: 'system_security_whitelist',
      title: '白名单',
      routePath: 'whitelist',
      component: 'views/system/security-center/whitelist/index',
      icon: 'CheckCircleOutlined',
      permissionCode: 'threat:admin:read',
      activeMenu: 'system_security_center',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_security_logs',
      label: '安全日志页',
      resourceType: 'MENU',
      routeName: 'system_security_logs',
      title: '安全日志',
      routePath: 'security-logs',
      component: 'views/system/security-center/security-logs/index',
      icon: 'SafetyCertificateOutlined',
      permissionCode: 'threat:admin:read',
      activeMenu: 'system_security_center',
      keepAlive: 1,
      visible: 1,
    },
    {
      key: 'system_audit_center',
      label: '审计中心目录',
      resourceType: 'DIRECTORY',
      routeName: 'system_audit_center',
      title: '审计中心',
      routePath: '/audit-center',
      component: 'LAYOUT',
      icon: 'KeyOutlined',
      redirectPath: '/audit-center/business-logs',
      permissionCode: null,
      activeMenu: 'system_audit_center',
      keepAlive: 0,
      visible: 1,
    },
    {
      key: 'system_audit_business_logs',
      label: '业务日志页',
      resourceType: 'MENU',
      routeName: 'system_audit_business_logs',
      title: '业务日志',
      routePath: 'business-logs',
      component: 'views/system/audit-center/business-logs/index',
      icon: 'KeyOutlined',
      permissionCode: 'audit:log:read',
      activeMenu: 'system_audit_center',
      keepAlive: 1,
      visible: 1,
    },
  ];

  const canReadRoutes = computed(() => hasPermission('iam:frontend-route:read'));
  const canCreateRoute = computed(() => hasButtonPermission('iam:frontend-route:create'));
  const canUpdateRoute = computed(() => hasButtonPermission('iam:frontend-route:update'));
  const modalTitle = computed(() => (editingRouteId.value ? '编辑前端资源' : '新增前端资源'));

  const routeTemplateOptions = computed<SelectMixedOption[]>(() => {
    const templates = routeTemplates.filter((item) => item.resourceType === routeForm.resourceType);
    const groups = new Map<string, FrontendRouteTemplate[]>();
    templates.forEach((item) => {
      const groupName = item.resourceType === 'DIRECTORY' ? '目录模板' : '页面模板';
      const group = groups.get(groupName) || [];
      group.push(item);
      groups.set(groupName, group);
    });
    return Array.from(groups.entries()).map(([groupName, items]) => ({
      label: groupName,
      type: 'group',
      key: groupName,
      children: items.map((item) => ({
        label: `${item.label} (${item.component || item.routePath})`,
        value: item.key,
      })),
    }));
  });

  const permissionOptions = computed<SelectOption[]>(() =>
    permissions.value.map((item) => ({
      label: `${item.permName} (${item.permCode})`,
      value: item.permCode,
    }))
  );

  const routeRules: FormRules = {
    routeName: {
      required: true,
      message: '请输入资源名称',
      trigger: ['input', 'blur'],
    },
    title: {
      required: true,
      message: '请输入资源标题',
      trigger: ['input', 'blur'],
    },
    routePath: {
      validator: () => {
        if (routeForm.resourceType !== 'BUTTON' && !routeForm.routePath?.trim()) {
          return new Error('请输入路由路径');
        }
        return true;
      },
      trigger: ['input', 'blur'],
    },
    component: {
      validator: () => {
        if (routeForm.resourceType !== 'BUTTON' && !routeForm.component?.trim()) {
          return new Error('请输入组件标识');
        }
        return true;
      },
      trigger: ['input', 'blur'],
    },
    permissionCode: {
      validator: () => {
        if (routeForm.resourceType === 'BUTTON' && !routeForm.permissionCode) {
          return new Error('按钮资源必须绑定权限编码');
        }
        return true;
      },
      trigger: ['change', 'blur'],
    },
  };

  watch(
    () => routeForm.resourceType,
    (value) => {
      selectedTemplateKey.value = null;
      if (value === 'BUTTON') {
        routeForm.routePath = '';
        routeForm.component = '';
        routeForm.redirectPath = '';
        routeForm.icon = '';
        routeForm.visible = 0;
        routeForm.keepAlive = 0;
        routeForm.alwaysShow = 0;
        routeForm.ignoreAuth = 0;
      }
      if (value === 'DIRECTORY') {
        routeForm.component = routeForm.component || 'LAYOUT';
      }
    }
  );

  watch(
    () => routeForm.parentId,
    (parentId) => {
      if (routeForm.resourceType !== 'BUTTON') {
        return;
      }
      const parent = parentId ? findRouteById(routes.value, parentId) : null;
      routeForm.activeMenu = parent?.routeName || '';
    }
  );

  function rowKey(row: FrontendRouteResource) {
    return row.id;
  }

  function handleTemplateSelect(templateKey: string | null) {
    if (!templateKey) {
      return;
    }
    const template = routeTemplates.find((item) => item.key === templateKey);
    if (!template) {
      return;
    }
    routeForm.routeName = template.routeName;
    routeForm.title = template.title;
    routeForm.routePath = template.routePath || '';
    routeForm.component = template.component || '';
    routeForm.redirectPath = template.redirectPath || '';
    routeForm.icon = template.icon || '';
    routeForm.permissionCode = template.permissionCode || null;
    routeForm.activeMenu = template.activeMenu || '';
    routeForm.keepAlive = template.keepAlive ?? routeForm.keepAlive;
    routeForm.alwaysShow = template.alwaysShow ?? routeForm.alwaysShow;
    routeForm.visible = template.visible ?? routeForm.visible;
    routeForm.ignoreAuth = template.ignoreAuth ?? routeForm.ignoreAuth;
  }

  function flattenRoutes(
    nodes: FrontendRouteResource[],
    depth = 0,
    bucket: Array<FrontendRouteResource & { depth: number }> = []
  ) {
    nodes.forEach((node) => {
      bucket.push({ ...node, depth });
      if (node.children?.length) {
        flattenRoutes(node.children, depth + 1, bucket);
      }
    });
    return bucket;
  }

  function collectDescendantIds(node: FrontendRouteResource, bucket = new Set<number>()) {
    bucket.add(node.id);
    (node.children || []).forEach((child) => collectDescendantIds(child, bucket));
    return bucket;
  }

  const parentOptions = computed<SelectOption[]>(() => {
    const editingNode = editingRouteId.value ? findRouteById(routes.value, editingRouteId.value) : null;
    const excludedIds = editingNode ? collectDescendantIds(editingNode) : new Set<number>();
    return flattenRoutes(routes.value)
      .filter((item) => {
        if (excludedIds.has(item.id)) {
          return false;
        }
        if (routeForm.resourceType === 'BUTTON') {
          return item.resourceType === 'MENU';
        }
        return item.resourceType !== 'BUTTON';
      })
      .map((item) => ({
        label: `${'　'.repeat(item.depth)}${item.title} (${item.routeName})`,
        value: item.id,
      }));
  });

  const redirectPathOptions = computed<SelectOption[]>(() =>
    flattenRoutes(routes.value)
      .filter((item) => item.resourceType !== 'BUTTON' && item.routePath)
      .map((item) => ({
        label: `${buildFullRoutePath(item)} (${item.title})`,
        value: buildFullRoutePath(item),
      }))
  );

  function renderTypeTag(type: ResourceType) {
    const typeMap = {
      DIRECTORY: { label: '目录', type: 'info' as const },
      MENU: { label: '页面', type: 'success' as const },
      BUTTON: { label: '按钮', type: 'warning' as const },
    };
    const current = typeMap[type] || typeMap.MENU;
    return h(
      NTag,
      {
        bordered: false,
        type: current.type,
      },
      { default: () => current.label }
    );
  }

  function renderStatusTag(enabled?: number) {
    return h(
      NTag,
      {
        bordered: false,
        type: enabled === 1 ? 'success' : 'error',
      },
      { default: () => (enabled === 1 ? '启用' : '禁用') }
    );
  }

  const columns = computed<DataTableColumns<FrontendRouteResource>>(() => [
    {
      title: '标题',
      key: 'title',
      minWidth: 180,
    },
    {
      title: '资源名称',
      key: 'routeName',
      minWidth: 180,
    },
    {
      title: '类型',
      key: 'resourceType',
      width: 100,
      render: (row) => renderTypeTag(row.resourceType),
    },
    {
      title: '路径',
      key: 'routePath',
      minWidth: 180,
      render: (row) => row.routePath || '-',
    },
    {
      title: '组件/权限',
      key: 'component',
      minWidth: 240,
      render: (row) => row.component || row.permissionCode || '-',
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row) => renderStatusTag(row.status),
    },
    {
      title: '显示',
      key: 'visible',
      width: 90,
      render: (row) => (row.visible === 1 ? '是' : '否'),
    },
    {
      title: '排序',
      key: 'sort',
      width: 80,
    },
    {
      title: '操作',
      key: 'actions',
      width: 220,
      render: (row) =>
        h('div', { class: 'table-actions' }, [
          canCreateRoute.value && row.resourceType !== 'BUTTON'
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  onClick: () => openCreateModal(row),
                },
                { default: () => '新增下级' }
              )
            : null,
          canUpdateRoute.value
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  type: 'primary',
                  onClick: () => openEditModal(row),
                },
                { default: () => '编辑' }
              )
            : null,
        ]),
    },
  ]);

  function findRouteById(nodes: FrontendRouteResource[], routeId: number): FrontendRouteResource | null {
    for (const node of nodes) {
      if (node.id === routeId) {
        return node;
      }
      if (node.children?.length) {
        const match = findRouteById(node.children, routeId);
        if (match) {
          return match;
        }
      }
    }
    return null;
  }

  function buildFullRoutePath(node: FrontendRouteResource) {
    const segments: string[] = [];
    let current: FrontendRouteResource | null = node;
    while (current) {
      const currentPath = (current.routePath || '').trim();
      if (currentPath) {
        segments.unshift(currentPath.replace(/^\/+|\/+$/g, ''));
      }
      current = current.parentId ? findRouteById(routes.value, current.parentId) : null;
    }
    return `/${segments.filter(Boolean).join('/')}`.replace(/\/+/g, '/');
  }

  function buildChildRouteName(parent: FrontendRouteResource) {
    const baseName = (parent.routeName || '').trim().replace(/_+$/g, '');
    return baseName ? `${baseName}_` : '';
  }

  function resetForm() {
    selectedTemplateKey.value = null;
    routeForm.parentId = null;
    routeForm.routeName = '';
    routeForm.routePath = '';
    routeForm.component = '';
    routeForm.redirectPath = '';
    routeForm.title = '';
    routeForm.icon = '';
    routeForm.resourceType = 'MENU';
    routeForm.permissionCode = null;
    routeForm.status = 1;
    routeForm.visible = 1;
    routeForm.sort = 0;
    routeForm.keepAlive = 0;
    routeForm.alwaysShow = 0;
    routeForm.ignoreAuth = 0;
    routeForm.activeMenu = '';
    routeForm.remark = '';
  }

  function openCreateModal(parent?: FrontendRouteResource) {
    editingRouteId.value = null;
    resetForm();
    if (parent) {
      routeForm.parentId = parent.id;
      routeForm.routeName = buildChildRouteName(parent);
      routeForm.resourceType = parent.resourceType === 'DIRECTORY' ? 'MENU' : 'BUTTON';
      routeForm.activeMenu = parent.routeName;
      routeForm.sort = (parent.sort || 0) + 1;
      if (routeForm.resourceType === 'BUTTON') {
        routeForm.visible = 0;
      }
    }
    showRouteModal.value = true;
  }

  function openEditModal(row: FrontendRouteResource) {
    editingRouteId.value = row.id;
    selectedTemplateKey.value = routeTemplates.find((item) => item.routeName === row.routeName)?.key || null;
    routeForm.parentId = row.parentId ?? null;
    routeForm.routeName = row.routeName;
    routeForm.routePath = row.routePath || '';
    routeForm.component = row.component || '';
    routeForm.redirectPath = row.redirectPath || '';
    routeForm.title = row.title;
    routeForm.icon = row.icon || '';
    routeForm.resourceType = row.resourceType;
    routeForm.permissionCode = row.permissionCode || null;
    routeForm.status = row.status ?? 1;
    routeForm.visible = row.visible ?? 1;
    routeForm.sort = row.sort ?? 0;
    routeForm.keepAlive = row.keepAlive ?? 0;
    routeForm.alwaysShow = row.alwaysShow ?? 0;
    routeForm.ignoreAuth = row.ignoreAuth ?? 0;
    routeForm.activeMenu = row.activeMenu || '';
    routeForm.remark = row.remark || '';
    showRouteModal.value = true;
  }

  async function loadData() {
    if (!canReadRoutes.value) {
      return;
    }
    loading.value = true;
    try {
      const requests = [
        listFrontendRoutes(),
        hasPermission('iam:permission:read') ? listPermissions() : Promise.resolve({ result: [] }),
      ];
      const [routeResponse, permissionResponse] = await Promise.all(requests);
      routes.value = routeResponse.result || [];
      permissions.value = permissionResponse.result || [];
    } finally {
      loading.value = false;
    }
  }

  function buildPayload(): FrontendRoutePayload {
    return {
      parentId: routeForm.parentId ?? null,
      routeName: routeForm.routeName.trim(),
      routePath: routeForm.routePath?.trim() || null,
      component: routeForm.component?.trim() || null,
      redirectPath: routeForm.redirectPath?.trim() || null,
      title: routeForm.title.trim(),
      icon: routeForm.icon?.trim() || null,
      resourceType: routeForm.resourceType,
      permissionCode: routeForm.permissionCode || null,
      status: routeForm.status,
      visible: routeForm.visible,
      sort: routeForm.sort ?? 0,
      keepAlive: routeForm.keepAlive,
      alwaysShow: routeForm.alwaysShow,
      ignoreAuth: routeForm.ignoreAuth,
      activeMenu: routeForm.activeMenu?.trim() || null,
      remark: routeForm.remark?.trim() || null,
    };
  }

  async function submitRoute() {
    await routeFormRef.value?.validate();
    submitting.value = true;
    try {
      const payload = buildPayload();
      if (editingRouteId.value) {
        await updateFrontendRoute(editingRouteId.value, payload);
        message.success('前端资源已更新');
      } else {
        await createFrontendRoute(payload);
        message.success('前端资源已创建');
      }
      await asyncRouteStore.generateRoutes();
      showRouteModal.value = false;
      await loadData();
    } finally {
      submitting.value = false;
    }
  }

  onMounted(async () => {
    try {
      await loadData();
    } catch (error: any) {
      message.error(error?.message || '前端资源初始化失败');
    }
  });
</script>

<style lang="less" scoped>
  .admin-page {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .page-card {
    border-radius: 16px;
  }

  .page-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 16px;
    margin-bottom: 20px;
  }

  .page-title {
    font-size: 22px;
    font-weight: 700;
    color: #0f172a;
  }

  .page-desc {
    margin-top: 6px;
    color: #64748b;
    line-height: 1.7;
  }

  .page-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .page-alert {
    margin-bottom: 16px;
  }

  .form-alert {
    margin-bottom: 16px;
  }

  .table-actions {
    display: flex;
    gap: 8px;
    flex-wrap: wrap;
  }

  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .full-width {
    width: 100%;
  }

  @media (max-width: 768px) {
    .page-header {
      flex-direction: column;
    }
  }
</style>
