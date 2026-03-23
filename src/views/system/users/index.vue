<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">用户管理</div>
          <div class="page-desc">对接后端 `/iam/users`、`/iam/users/{id}/roles`，用于账号维护和角色分配。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadUsers">刷新</n-button>
          <n-button v-if="canCreateUser" type="primary" @click="openCreateModal">新增用户</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadUsers" type="warning" :show-icon="false" class="page-alert">
        当前账号没有 `iam:user:read` 权限，无法读取用户列表。
      </n-alert>

      <n-data-table
        v-else
        :loading="loading"
        :columns="columns"
        :data="users"
        :pagination="{ pageSize: 10 }"
        :bordered="false"
      />
    </n-card>

    <n-modal v-model:show="showUserModal" preset="card" :style="modalStyle" :title="userModalTitle">
      <n-form ref="userFormRef" :model="userForm" :rules="userRules" label-placement="top">
        <n-form-item label="用户名" path="username">
          <n-input v-model:value="userForm.username" placeholder="请输入用户名" />
        </n-form-item>
        <n-form-item label="密码" path="password">
          <n-input
            v-model:value="userForm.password"
            type="password"
            show-password-on="click"
            :placeholder="editingUserId ? '留空则不修改密码' : '请输入初始密码'"
          />
        </n-form-item>
        <n-form-item label="状态" path="status">
          <n-radio-group v-model:value="userForm.status">
            <n-space>
              <n-radio :value="0">启用</n-radio>
              <n-radio :value="1">禁用</n-radio>
            </n-space>
          </n-radio-group>
        </n-form-item>
        <n-form-item label="角色" path="roleCodes">
          <n-select
            v-model:value="userForm.roleCodes"
            multiple
            clearable
            :options="roleOptions"
            placeholder="请选择角色"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showUserModal = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="submitUser">保存</n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, FormInst, FormRules } from 'naive-ui';
  import { NButton, NTag, useDialog, useMessage } from 'naive-ui';
  import {
    createUser,
    listRoles,
    listUsers,
    replaceUserRoles,
    updateUser,
    updateUserStatus,
    type CurrentUser,
    type RoleItem,
  } from '@/api/system/iam';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { formatTime } from '@/utils';

  const message = useMessage();
  const dialog = useDialog();
  const { hasPermission, hasButtonPermission } = usePermission();

  const loading = ref(false);
  const submitting = ref(false);
  const showUserModal = ref(false);
  const editingUserId = ref<number | null>(null);
  const users = ref<CurrentUser[]>([]);
  const roles = ref<RoleItem[]>([]);
  const userFormRef = ref<FormInst | null>(null);

  const userForm = reactive({
    username: '',
    password: '',
    status: 0,
    roleCodes: [] as string[],
  });

  const modalStyle = {
    width: '680px',
    maxWidth: 'calc(100vw - 32px)',
  };

  const canReadUsers = computed(() => hasPermission('iam:user:read'));
  const canCreateUser = computed(() => hasButtonPermission('iam:user:create'));
  const canUpdateUser = computed(() => hasButtonPermission('iam:user:update'));
  const canAssignRole = computed(
    () =>
      hasButtonPermission('iam:user:role:assign') &&
      hasPermission('iam:user:role:revoke')
  );
  const canChangeStatus = computed(() => hasButtonPermission('iam:user:status:update'));

  const userModalTitle = computed(() => (editingUserId.value ? '编辑用户' : '新增用户'));

  const roleOptions = computed(() =>
    roles.value.map((item) => ({
      label: `${item.roleName} (${item.roleCode})`,
      value: item.roleCode,
    }))
  );

  const userRules: FormRules = {
    username: {
      required: true,
      message: '请输入用户名',
      trigger: ['input', 'blur'],
    },
    password: {
      validator: (_rule, value: string) => {
        if (!editingUserId.value && !value) {
          return new Error('请输入密码');
        }
        return true;
      },
      trigger: ['input', 'blur'],
    },
  };

  function renderStatusTag(status?: number) {
    const enabled = status === 0;
    return h(
      NTag,
      {
        type: enabled ? 'success' : 'error',
        bordered: false,
      },
      { default: () => (enabled ? '启用' : '禁用') }
    );
  }

  function formatRoles(row: CurrentUser) {
    return (row.roles || []).join(' / ') || '-';
  }

  const columns = computed<DataTableColumns<CurrentUser>>(() => [
    {
      title: '用户名',
      key: 'username',
      minWidth: 160,
    },
    {
      title: '用户ID',
      key: 'userId',
      width: 120,
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row) => renderStatusTag(row.status),
    },
    {
      title: '角色',
      key: 'roles',
      minWidth: 220,
      render: (row) => formatRoles(row),
    },
    {
      title: '权限数',
      key: 'permissions',
      width: 100,
      render: (row) => (row.permissions || []).length,
    },
    {
      title: '创建时间',
      key: 'createTime',
      minWidth: 180,
      render: (row) => formatTime(row.createTime),
    },
    {
      title: '修改时间',
      key: 'updateTime',
      minWidth: 180,
      render: (row) => formatTime(row.updateTime),
    },
    {
      title: '操作',
      key: 'actions',
      width: 280,
      render: (row) =>
        h('div', { class: 'table-actions' }, [
          canUpdateUser.value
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
          canAssignRole.value
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  onClick: () => openRoleEditor(row),
                },
                { default: () => '分配角色' }
              )
            : null,
          canChangeStatus.value
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  type: row.status === 0 ? 'warning' : 'success',
                  onClick: () => toggleStatus(row),
                },
                { default: () => (row.status === 0 ? '禁用' : '启用') }
              )
            : null,
        ]),
    },
  ]);

  function resetForm() {
    userForm.username = '';
    userForm.password = '';
    userForm.status = 0;
    userForm.roleCodes = roles.value.some((item) => item.roleCode === 'USER') ? ['USER'] : [];
  }

  function openCreateModal() {
    editingUserId.value = null;
    resetForm();
    showUserModal.value = true;
  }

  function openEditModal(row: CurrentUser) {
    editingUserId.value = row.userId;
    userForm.username = row.username || '';
    userForm.password = '';
    userForm.status = typeof row.status === 'number' ? row.status : 0;
    userForm.roleCodes = [...(row.roles || [])];
    showUserModal.value = true;
  }

  function openRoleEditor(row: CurrentUser) {
    editingUserId.value = row.userId;
    userForm.username = row.username || '';
    userForm.password = '';
    userForm.status = typeof row.status === 'number' ? row.status : 0;
    userForm.roleCodes = [...(row.roles || [])];
    showUserModal.value = true;
  }

  async function loadRoles() {
    const response = await listRoles();
    roles.value = response.result || [];
  }

  async function loadUsers() {
    if (!canReadUsers.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await listUsers(200);
      users.value = response.result || [];
    } finally {
      loading.value = false;
    }
  }

  async function submitUser() {
    await userFormRef.value?.validate();
    submitting.value = true;
    try {
      if (editingUserId.value) {
        await updateUser(editingUserId.value, {
          username: userForm.username,
          password: userForm.password || undefined,
          status: userForm.status,
        });
        if (canAssignRole.value) {
          await replaceUserRoles(editingUserId.value, userForm.roleCodes);
        }
        message.success('用户已更新');
      } else {
        const response = await createUser({
          username: userForm.username,
          password: userForm.password,
          status: userForm.status,
          roleCodes: userForm.roleCodes,
        });
        if (response.result?.userId && canAssignRole.value && userForm.roleCodes.length > 0) {
          await replaceUserRoles(response.result.userId, userForm.roleCodes);
        }
        message.success('用户已创建');
      }
      showUserModal.value = false;
      await loadUsers();
    } finally {
      submitting.value = false;
    }
  }

  function toggleStatus(row: CurrentUser) {
    const nextStatus = row.status === 0 ? 1 : 0;
    const actionText = nextStatus === 0 ? '启用' : '禁用';
    dialog.warning({
      title: `${actionText}用户`,
      content: `确认${actionText}用户 ${row.username} 吗？`,
      positiveText: '确认',
      negativeText: '取消',
      onPositiveClick: async () => {
        await updateUserStatus(row.userId, nextStatus);
        message.success(`用户已${actionText}`);
        await loadUsers();
      },
    });
  }

  onMounted(async () => {
    try {
      await loadRoles();
      await loadUsers();
    } catch (error: any) {
      message.error(error?.message || '用户管理初始化失败');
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
