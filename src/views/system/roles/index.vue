<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">角色管理</div>
          <div class="page-desc">维护角色定义，并将权限批量绑定到角色上，直接对接后端 `/iam/roles`。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadRoles">刷新</n-button>
          <n-button v-if="canCreateRole" type="primary" @click="openCreateModal">新增角色</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadRoles" type="warning" :show-icon="false" class="page-alert">
        当前账号没有 `iam:role:read` 权限，无法读取角色列表。
      </n-alert>

      <n-data-table
        v-else
        :loading="loading"
        :columns="columns"
        :data="roles"
        :pagination="{ pageSize: 10 }"
        :bordered="false"
      />
    </n-card>

    <n-modal v-model:show="showRoleModal" preset="card" :style="modalStyle" :title="roleModalTitle">
      <n-form ref="roleFormRef" :model="roleForm" :rules="roleRules" label-placement="top">
        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="角色编码" path="roleCode">
              <n-input
                v-model:value="roleForm.roleCode"
                placeholder="例如 ADMIN"
                :disabled="Boolean(editingRoleId)"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="角色名称" path="roleName">
              <n-input v-model:value="roleForm.roleName" placeholder="请输入角色名称" />
            </n-form-item>
          </n-grid-item>
        </n-grid>
        <n-grid cols="1 s:1 m:3" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="状态" path="status">
              <n-radio-group v-model:value="roleForm.status">
                <n-space>
                  <n-radio :value="1">启用</n-radio>
                  <n-radio :value="0">禁用</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="系统角色">
              <n-radio-group v-model:value="roleForm.isSystem" :disabled="Boolean(editingRoleId)">
                <n-space>
                  <n-radio :value="1">是</n-radio>
                  <n-radio :value="0">否</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="允许自注册">
              <n-radio-group v-model:value="roleForm.allowSelfRegister">
                <n-space>
                  <n-radio :value="1">允许</n-radio>
                  <n-radio :value="0">禁止</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
        </n-grid>
        <n-form-item label="备注">
          <n-input
            v-model:value="roleForm.remark"
            type="textarea"
            placeholder="填写备注"
            :autosize="{ minRows: 3, maxRows: 5 }"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showRoleModal = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="submitRole">保存</n-button>
        </div>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showPermissionModal"
      preset="card"
      :style="modalStyle"
      :title="permissionModalTitle"
    >
      <n-form label-placement="top">
        <n-alert v-if="permissionRoleCode === 'SUPER_ADMIN'" type="info" :show-icon="false" class="page-alert">
          SUPER_ADMIN 默认拥有全部启用权限。这里展示的是当前系统全部权限，用于检索和确认，不需要手动全选。
        </n-alert>
        <n-form-item label="权限分类">
          <n-select
            v-model:value="selectedPermissionCategory"
            clearable
            filterable
            :options="permissionCategoryOptions"
            placeholder="先选择一个权限分类"
          />
        </n-form-item>
        <n-form-item label="绑定权限">
          <n-select
            v-model:value="selectedPermissionCodes"
            multiple
            clearable
            filterable
            :options="permissionOptions"
            :filter="filterPermissionOption"
            :max-tag-count="'responsive'"
            placeholder="再选择该分类下的权限"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showPermissionModal = false">取消</n-button>
          <n-button type="primary" :loading="permissionSubmitting" @click="submitPermissions">
            保存权限
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, FormInst, FormRules, SelectOption } from 'naive-ui';
  import { NButton, NTag, useMessage } from 'naive-ui';
  import {
    createRole,
    listPermissions,
    listRolePermissions,
    listRoles,
    replaceRolePermissions,
    updateRole,
    type PermissionItem,
    type RoleItem,
  } from '@/api/system/iam';
  import { usePermission } from '@/hooks/auth/usePermission';

  const message = useMessage();
  const { hasPermission, hasButtonPermission } = usePermission();

  const loading = ref(false);
  const submitting = ref(false);
  const permissionSubmitting = ref(false);
  const showRoleModal = ref(false);
  const showPermissionModal = ref(false);
  const editingRoleId = ref<number | null>(null);
  const permissionRoleId = ref<number | null>(null);
  const permissionRoleCode = ref('');
  const selectedPermissionCategory = ref<string | null>(null);
  const roles = ref<RoleItem[]>([]);
  const permissions = ref<PermissionItem[]>([]);
  const selectedPermissionCodes = ref<string[]>([]);
  const roleFormRef = ref<FormInst | null>(null);

  const roleForm = reactive({
    roleCode: '',
    roleName: '',
    status: 1,
    isSystem: 0,
    allowSelfRegister: 0,
    remark: '',
  });

  const modalStyle = {
    width: '720px',
    maxWidth: 'calc(100vw - 32px)',
  };

  const canReadRoles = computed(() => hasPermission('iam:role:read'));
  const canCreateRole = computed(() => hasButtonPermission('iam:role:create'));
  const canUpdateRole = computed(() => hasButtonPermission('iam:role:update'));
  const canBindPermissions = computed(() => hasButtonPermission('iam:role:permission:bind'));

  const roleModalTitle = computed(() => (editingRoleId.value ? '编辑角色' : '新增角色'));
  const permissionModalTitle = computed(() => {
    const currentRole = roles.value.find((item) => item.id === permissionRoleId.value);
    return currentRole ? `配置角色权限: ${currentRole.roleName}` : '配置角色权限';
  });

  const permissionCategoryOptions = computed<SelectOption[]>(() => {
    const groups = new Map<string, number>();
    permissions.value.forEach((item) => {
      const groupName = item.moduleGroup || '未分组';
      groups.set(groupName, (groups.get(groupName) || 0) + 1);
    });
    return Array.from(groups.entries()).map(([groupName, count]) => ({
      label: `${groupName} (${count})`,
      value: groupName,
    }));
  });

  const permissionOptions = computed<SelectOption[]>(() => {
    const currentCategory = selectedPermissionCategory.value;
    return permissions.value
      .filter((item) => {
        const groupName = item.moduleGroup || '未分组';
        return !currentCategory || groupName === currentCategory || selectedPermissionCodes.value.includes(item.permCode);
      })
      .map((item) => ({
        label: `${item.permName} (${item.permCode})`,
        value: item.permCode,
        rawLabel: item.permName,
        groupName: item.moduleGroup || '未分组',
      }));
  });

  const roleRules: FormRules = {
    roleCode: {
      required: true,
      message: '请输入角色编码',
      trigger: ['input', 'blur'],
    },
    roleName: {
      required: true,
      message: '请输入角色名称',
      trigger: ['input', 'blur'],
    },
  };

  function renderStatusTag(enabled?: boolean) {
    return h(
      NTag,
      {
        type: enabled ? 'success' : 'error',
        bordered: false,
      },
      { default: () => (enabled ? '启用' : '禁用') }
    );
  }

  const columns = computed<DataTableColumns<RoleItem>>(() => [
    {
      title: '角色编码',
      key: 'roleCode',
      minWidth: 180,
    },
    {
      title: '角色名称',
      key: 'roleName',
      minWidth: 160,
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row) => renderStatusTag(row.status === 1),
    },
    {
      title: '系统角色',
      key: 'isSystem',
      width: 100,
      render: (row) => (row.isSystem === 1 ? '是' : '否'),
    },
    {
      title: '允许自注册',
      key: 'allowSelfRegister',
      width: 120,
      render: (row) => (row.allowSelfRegister === 1 ? '允许' : '禁止'),
    },
    {
      title: '备注',
      key: 'remark',
      minWidth: 180,
      render: (row) => row.remark || '-',
    },
    {
      title: '操作',
      key: 'actions',
      width: 240,
      render: (row) =>
        h('div', { class: 'table-actions' }, [
          canUpdateRole.value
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
          canBindPermissions.value
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  onClick: () => openPermissionModal(row),
                },
                { default: () => '分配权限' }
              )
            : null,
        ]),
    },
  ]);

  function resetRoleForm() {
    roleForm.roleCode = '';
    roleForm.roleName = '';
    roleForm.status = 1;
    roleForm.isSystem = 0;
    roleForm.allowSelfRegister = 0;
    roleForm.remark = '';
  }

  function openCreateModal() {
    editingRoleId.value = null;
    resetRoleForm();
    showRoleModal.value = true;
  }

  function openEditModal(row: RoleItem) {
    editingRoleId.value = row.id;
    roleForm.roleCode = row.roleCode;
    roleForm.roleName = row.roleName;
    roleForm.status = row.status ?? 1;
    roleForm.isSystem = row.isSystem ?? 0;
    roleForm.allowSelfRegister = row.allowSelfRegister ?? 0;
    roleForm.remark = row.remark || '';
    showRoleModal.value = true;
  }

  async function openPermissionModal(row: RoleItem) {
    permissionRoleId.value = row.id;
    permissionRoleCode.value = row.roleCode;
    selectedPermissionCategory.value = null;
    showPermissionModal.value = true;
    const response = await listRolePermissions(row.id);
    selectedPermissionCodes.value = (response.result || []).map((item) => item.permCode);
  }

  function filterPermissionOption(pattern: string, option: any) {
    const search = pattern.trim().toLowerCase();
    if (!search) {
      return true;
    }
    const label = String(option?.label || '').toLowerCase();
    const rawLabel = String(option?.rawLabel || '').toLowerCase();
    const value = String(option?.value || '').toLowerCase();
    const groupName = String(option?.groupName || '').toLowerCase();
    return [label, rawLabel, value, groupName].some((item) => item.includes(search));
  }

  async function loadPermissions() {
    const response = await listPermissions();
    permissions.value = response.result || [];
  }

  async function loadRoles() {
    if (!canReadRoles.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await listRoles();
      roles.value = response.result || [];
    } finally {
      loading.value = false;
    }
  }

  async function submitRole() {
    await roleFormRef.value?.validate();
    submitting.value = true;
    try {
      if (editingRoleId.value) {
        await updateRole(editingRoleId.value, {
          roleName: roleForm.roleName,
          status: roleForm.status,
          allowSelfRegister: roleForm.allowSelfRegister,
          remark: roleForm.remark,
        });
        message.success('角色已更新');
      } else {
        await createRole({
          roleCode: roleForm.roleCode,
          roleName: roleForm.roleName,
          status: roleForm.status,
          isSystem: roleForm.isSystem,
          allowSelfRegister: roleForm.allowSelfRegister,
          remark: roleForm.remark,
        });
        message.success('角色已创建');
      }
      showRoleModal.value = false;
      await loadRoles();
    } finally {
      submitting.value = false;
    }
  }

  async function submitPermissions() {
    if (!permissionRoleId.value) {
      return;
    }
    permissionSubmitting.value = true;
    try {
      await replaceRolePermissions(permissionRoleId.value, selectedPermissionCodes.value);
      message.success('角色权限已更新');
      showPermissionModal.value = false;
    } finally {
      permissionSubmitting.value = false;
    }
  }

  onMounted(async () => {
    try {
      await loadPermissions();
      await loadRoles();
    } catch (error: any) {
      message.error(error?.message || '角色管理初始化失败');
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

  @media (max-width: 768px) {
    .page-header {
      flex-direction: column;
    }
  }
</style>
