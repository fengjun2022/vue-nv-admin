<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">权限管理</div>
          <div class="page-desc">维护权限编码、名称和模块分组，并在本页完成对应 API 接口绑定。</div>
        </div>
        <div class="page-actions">
          <n-input
            v-model:value="keyword"
            clearable
            placeholder="搜索权限编码 / 名称 / 模块"
            class="search-input"
          />
          <n-button @click="loadPermissions">刷新</n-button>
          <n-button v-if="canCreatePermission" type="primary" @click="openCreateModal">
            新增权限
          </n-button>
        </div>
      </div>

      <n-alert v-if="!canReadPermissions" type="warning" :show-icon="false" class="page-alert">
        当前账号没有 `iam:permission:read` 权限，无法读取权限列表。
      </n-alert>

      <n-data-table
        v-else
        :loading="loading"
        :columns="columns"
        :data="filteredPermissions"
        :pagination="{ pageSize: 10 }"
        :bordered="false"
      />
    </n-card>

    <n-modal
      v-model:show="showPermissionModal"
      preset="card"
      :style="modalStyle"
      :title="permissionModalTitle"
    >
      <n-form ref="permissionFormRef" :model="permissionForm" :rules="permissionRules" label-placement="top">
        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="权限编码" path="permCode">
              <n-input
                v-model:value="permissionForm.permCode"
                placeholder="例如 iam:user:read"
                :disabled="Boolean(editingPermissionId)"
              />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="权限名称" path="permName">
              <n-input v-model:value="permissionForm.permName" placeholder="请输入权限名称" />
            </n-form-item>
          </n-grid-item>
        </n-grid>
        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16">
          <n-grid-item>
            <n-form-item label="模块分组">
              <n-input v-model:value="permissionForm.moduleGroup" placeholder="例如 iam" />
            </n-form-item>
          </n-grid-item>
          <n-grid-item>
            <n-form-item label="状态">
              <n-radio-group v-model:value="permissionForm.status">
                <n-space>
                  <n-radio :value="1">启用</n-radio>
                  <n-radio :value="0">禁用</n-radio>
                </n-space>
              </n-radio-group>
            </n-form-item>
          </n-grid-item>
        </n-grid>
        <n-alert
          v-if="!canReadEndpoints"
          type="warning"
          :show-icon="false"
          class="page-alert"
        >
          当前账号缺少 `api:endpoint:read` 权限，无法加载可绑定接口列表。
        </n-alert>
        <n-form-item label="绑定接口">
          <n-select
            v-model:value="selectedEndpointIds"
            multiple
            clearable
            filterable
            :filter="filterEndpointOption"
            :max-tag-count="'responsive'"
            :options="endpointOptions"
            :loading="loadingEndpoints"
            :disabled="!canReadEndpoints"
            placeholder="输入请求方法、路径、描述或模块搜索接口"
          />
        </n-form-item>
        <n-form-item label="备注">
          <n-input
            v-model:value="permissionForm.remark"
            type="textarea"
            placeholder="填写备注"
            :autosize="{ minRows: 2, maxRows: 4 }"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showPermissionModal = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="submitPermission">保存</n-button>
        </div>
      </template>
    </n-modal>

    <n-modal
      v-model:show="showEndpointModal"
      preset="card"
      :style="modalStyle"
      :title="endpointModalTitle"
    >
      <n-form label-placement="top">
        <n-alert
          v-if="!canReadEndpoints"
          type="warning"
          :show-icon="false"
          class="page-alert"
        >
          当前账号缺少 `api:endpoint:read` 权限，无法加载可绑定接口列表。
        </n-alert>
        <n-form-item label="绑定接口">
          <n-select
            v-model:value="selectedEndpointIds"
            multiple
            clearable
            filterable
            :filter="filterEndpointOption"
            :max-tag-count="'responsive'"
            :options="endpointOptions"
            :loading="loadingEndpoints"
            :disabled="!canReadEndpoints"
            placeholder="输入请求方法、路径、描述或模块搜索接口"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showEndpointModal = false">取消</n-button>
          <n-button
            type="primary"
            :loading="endpointSubmitting"
            :disabled="!canReadEndpoints"
            @click="submitEndpoints"
          >
            保存绑定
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
    createPermission,
    listAvailableEndpoints,
    listPermissionEndpoints,
    listPermissions,
    replacePermissionEndpoints,
    updatePermission,
    type ApiEndpointItem,
    type PermissionItem,
  } from '@/api/system/iam';
  import { usePermission } from '@/hooks/auth/usePermission';

  const message = useMessage();
  const { hasPermission, hasButtonPermission } = usePermission();

  const loading = ref(false);
  const submitting = ref(false);
  const endpointSubmitting = ref(false);
  const loadingEndpoints = ref(false);
  const showPermissionModal = ref(false);
  const showEndpointModal = ref(false);
  const editingPermissionId = ref<number | null>(null);
  const endpointPermissionId = ref<number | null>(null);
  const endpointPermissionName = ref('');
  const permissions = ref<PermissionItem[]>([]);
  const allEndpoints = ref<ApiEndpointItem[]>([]);
  const selectedEndpointIds = ref<number[]>([]);
  const keyword = ref('');
  const permissionFormRef = ref<FormInst | null>(null);

  const permissionForm = reactive({
    permCode: '',
    permName: '',
    moduleGroup: '',
    status: 1,
    remark: '',
  });

  const modalStyle = {
    width: '720px',
    maxWidth: 'calc(100vw - 32px)',
  };

  const canReadPermissions = computed(() => hasPermission('iam:permission:read'));
  const canReadEndpoints = computed(() => hasPermission('api:endpoint:read'));
  const canCreatePermission = computed(() => hasButtonPermission('iam:permission:create'));
  const canUpdatePermission = computed(() => hasButtonPermission('iam:permission:update'));
  const canBindEndpoints = computed(() => hasButtonPermission('iam:endpoint:permission:bind'));

  const permissionModalTitle = computed(() =>
    editingPermissionId.value ? '编辑权限' : '新增权限'
  );
  const endpointModalTitle = computed(() =>
    endpointPermissionName.value ? `绑定接口: ${endpointPermissionName.value}` : '绑定接口'
  );

  const permissionRules: FormRules = {
    permCode: {
      required: true,
      message: '请输入权限编码',
      trigger: ['input', 'blur'],
    },
    permName: {
      required: true,
      message: '请输入权限名称',
      trigger: ['input', 'blur'],
    },
  };

  const endpointOptions = computed<SelectOption[]>(() =>
    allEndpoints.value.map((ep) => ({
      label: `[${ep.method?.toUpperCase() || '?'}] ${ep.path}${ep.description ? '（' + ep.description + '）' : ''}`,
      value: ep.id,
      method: ep.method?.toUpperCase() || '',
      path: ep.path || '',
      description: ep.description || '',
      moduleGroup: ep.moduleGroup || '',
    }))
  );

  const filteredPermissions = computed(() => {
    const search = keyword.value.trim().toLowerCase();
    if (!search) {
      return permissions.value;
    }
    return permissions.value.filter((item) =>
      [item.permCode, item.permName, item.moduleGroup]
        .filter(Boolean)
        .some((value) => String(value).toLowerCase().includes(search))
    );
  });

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

  const columns = computed<DataTableColumns<PermissionItem>>(() => [
    {
      title: '权限编码',
      key: 'permCode',
      minWidth: 220,
    },
    {
      title: '权限名称',
      key: 'permName',
      minWidth: 180,
    },
    {
      title: '模块分组',
      key: 'moduleGroup',
      width: 160,
      render: (row) => row.moduleGroup || '-',
    },
    {
      title: '状态',
      key: 'status',
      width: 100,
      render: (row) => renderStatusTag(row.status === 1),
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
      width: 220,
      render: (row) =>
        h('div', { class: 'table-actions' }, [
          canUpdatePermission.value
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
          canBindEndpoints.value
            ? h(
                NButton,
                {
                  size: 'small',
                  tertiary: true,
                  onClick: () => openEndpointModal(row),
                },
                { default: () => '绑定接口' }
              )
            : null,
        ]),
    },
  ]);

  function resetPermissionForm() {
    permissionForm.permCode = '';
    permissionForm.permName = '';
    permissionForm.moduleGroup = '';
    permissionForm.status = 1;
    permissionForm.remark = '';
    selectedEndpointIds.value = [];
  }

  async function loadAvailableEndpoints(permissionId?: number | null) {
    loadingEndpoints.value = true;
    try {
      const response = await listAvailableEndpoints(permissionId);
      allEndpoints.value = response.result || [];
    } catch {
      allEndpoints.value = [];
    } finally {
      loadingEndpoints.value = false;
    }
  }

  function openCreateModal() {
    editingPermissionId.value = null;
    resetPermissionForm();
    showPermissionModal.value = true;
    if (canReadEndpoints.value) {
      void loadAvailableEndpoints();
    }
  }

  async function openEditModal(row: PermissionItem) {
    editingPermissionId.value = row.id;
    permissionForm.permCode = row.permCode;
    permissionForm.permName = row.permName;
    permissionForm.moduleGroup = row.moduleGroup || '';
    permissionForm.status = row.status ?? 1;
    permissionForm.remark = row.remark || '';
    selectedEndpointIds.value = [];
    showPermissionModal.value = true;

    if (!canReadEndpoints.value) {
      return;
    }

    await loadAvailableEndpoints(row.id);
    try {
      const response = await listPermissionEndpoints(row.id);
      selectedEndpointIds.value = (response.result || []).map((ep) => ep.id);
    } catch {
      // ignore
    }
  }

  async function openEndpointModal(row: PermissionItem) {
    endpointPermissionId.value = row.id;
    endpointPermissionName.value = row.permName || row.permCode;
    selectedEndpointIds.value = [];
    showEndpointModal.value = true;

    if (!canReadEndpoints.value) {
      return;
    }

    await loadAvailableEndpoints(row.id);
    try {
      const response = await listPermissionEndpoints(row.id);
      selectedEndpointIds.value = (response.result || []).map((ep) => ep.id);
    } catch {
      // ignore
    }
  }

  function filterEndpointOption(pattern: string, option: any) {
    const search = pattern.trim().toLowerCase();
    if (!search) {
      return true;
    }
    const label = String(option?.label || '').toLowerCase();
    const method = String(option?.method || '').toLowerCase();
    const path = String(option?.path || '').toLowerCase();
    const description = String(option?.description || '').toLowerCase();
    const moduleGroup = String(option?.moduleGroup || '').toLowerCase();
    return [label, method, path, description, moduleGroup].some((item) => item.includes(search));
  }

  async function loadPermissions() {
    if (!canReadPermissions.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await listPermissions();
      permissions.value = response.result || [];
    } finally {
      loading.value = false;
    }
  }

  async function submitPermission() {
    await permissionFormRef.value?.validate();
    submitting.value = true;
    try {
      if (editingPermissionId.value) {
        await updatePermission(editingPermissionId.value, {
          permName: permissionForm.permName,
          moduleGroup: permissionForm.moduleGroup,
          status: permissionForm.status,
          remark: permissionForm.remark,
        });
        if (canReadEndpoints.value) {
          await replacePermissionEndpoints(editingPermissionId.value, selectedEndpointIds.value);
        }
        message.success('权限已更新');
      } else {
        const response = await createPermission({
          permCode: permissionForm.permCode,
          permName: permissionForm.permName,
          moduleGroup: permissionForm.moduleGroup,
          status: permissionForm.status,
          remark: permissionForm.remark,
        });
        if (canReadEndpoints.value && response.result?.id) {
          await replacePermissionEndpoints(response.result.id, selectedEndpointIds.value);
        }
        message.success('权限已创建');
      }
      showPermissionModal.value = false;
      await loadPermissions();
    } catch (e: any) {
      message.error(e?.message || '保存失败');
    } finally {
      submitting.value = false;
    }
  }

  async function submitEndpoints() {
    if (!endpointPermissionId.value) {
      return;
    }
    endpointSubmitting.value = true;
    try {
      await replacePermissionEndpoints(endpointPermissionId.value, selectedEndpointIds.value);
      message.success('接口绑定已更新');
      showEndpointModal.value = false;
    } catch (e: any) {
      message.error(e?.message || '绑定失败');
    } finally {
      endpointSubmitting.value = false;
    }
  }

  onMounted(async () => {
    try {
      await loadPermissions();
    } catch (error: any) {
      message.error(error?.message || '权限管理初始化失败');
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
    align-items: center;
  }

  .search-input {
    width: 280px;
  }

  .page-alert {
    margin-bottom: 16px;
  }

  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  .table-actions {
    display: flex;
    gap: 8px;
  }

  @media (max-width: 768px) {
    .page-header {
      flex-direction: column;
    }

    .search-input {
      width: 100%;
    }
  }
</style>
