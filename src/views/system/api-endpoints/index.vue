<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">接口管理</div>
          <div class="page-desc">
            查看并维护系统 API 接口的中文描述。接口路径和方法由代码定义，权限绑定请前往权限管理页面操作。
          </div>
        </div>
        <div class="page-actions">
          <n-button @click="loadEndpoints">刷新</n-button>
          <n-button v-if="canManage" @click="handleScan">扫描新接口</n-button>
        </div>
      </div>

      <n-alert v-if="!canRead" type="warning" :show-icon="false" class="page-alert">
        当前账号没有 <code>api:endpoint:read</code> 权限，无法查看接口列表。
      </n-alert>

      <template v-else>
        <!-- Toolbar -->
        <div class="toolbar">
          <n-input
            v-model:value="filters.keyword"
            clearable
            placeholder="搜索路径 / 描述 / 控制器"
            style="width: 260px"
            @keyup.enter="handleSearch"
          />
          <n-select
            v-model:value="filters.moduleGroup"
            clearable
            :options="moduleOptions"
            placeholder="全部模块"
            style="width: 180px"
          />
          <n-button type="primary" @click="handleSearch">查询</n-button>
        </div>

        <!-- Table -->
        <n-data-table
          remote
          :loading="loading"
          :columns="columns"
          :data="endpoints"
          :pagination="pagination"
          :bordered="false"
          :scroll-x="1300"
        />
      </template>
    </n-card>

    <!-- Edit Description Modal -->
    <n-modal
      v-model:show="showEditModal"
      preset="card"
      :style="{ width: '560px', maxWidth: 'calc(100vw - 32px)' }"
      title="编辑接口描述"
    >
      <n-form ref="editFormRef" :model="editForm" label-placement="top">
        <n-form-item label="接口路径">
          <n-input :value="editForm.path" readonly class="readonly-input" />
        </n-form-item>
        <n-form-item label="请求方法">
          <n-input :value="editForm.method" readonly class="readonly-input" />
        </n-form-item>
        <n-form-item label="接口描述（中文说明）" path="description">
          <n-input
            v-model:value="editForm.description"
            type="textarea"
            :rows="3"
            placeholder="请输入接口的中文描述，用于审计日志展示"
          />
        </n-form-item>
      </n-form>
      <template #footer>
        <div class="modal-footer">
          <n-button @click="showEditModal = false">取消</n-button>
          <n-button type="primary" :loading="submitting" @click="submitEdit">保存</n-button>
        </div>
      </template>
    </n-modal>

  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, PaginationProps } from 'naive-ui';
  import { NButton, NTag, useMessage } from 'naive-ui';
  import {
    getApiEndpointModules,
    pageApiEndpoints,
    scanApiEndpoints,
    updateApiEndpoint,
    type ApiEndpointItem,
  } from '@/api/system/iam';
  import { usePermission } from '@/hooks/auth/usePermission';

  const message = useMessage();
  const { hasPermission } = usePermission();

  const loading = ref(false);
  const submitting = ref(false);
  const showEditModal = ref(false);
  const endpoints = ref<ApiEndpointItem[]>([]);
  const modules = ref<string[]>([]);

  const filters = reactive({
    keyword: '',
    moduleGroup: null as string | null,
    page: 1,
    size: 20,
    total: 0,
  });

  const editForm = reactive({
    id: 0,
    path: '',
    method: '',
    description: '',
  });

  const canRead = computed(() => hasPermission('api:endpoint:read'));
  const canManage = computed(() => hasPermission('api:endpoint:manage'));

  const moduleOptions = computed(() =>
    modules.value.map((m) => ({ label: m, value: m }))
  );

  // HTTP method color mapping
  function methodType(method: string): 'success' | 'info' | 'warning' | 'error' | 'default' {
    switch (method?.toUpperCase()) {
      case 'GET':
        return 'success';
      case 'POST':
        return 'info';
      case 'PUT':
        return 'warning';
      case 'PATCH':
        return 'warning';
      case 'DELETE':
        return 'error';
      default:
        return 'default';
    }
  }

  const columns = computed<DataTableColumns<ApiEndpointItem>>(() => [
    {
      title: '模块',
      key: 'moduleGroup',
      width: 140,
      ellipsis: { tooltip: true },
      render: (row) =>
        row.moduleGroup
          ? h(NTag, { bordered: false, size: 'small' }, { default: () => row.moduleGroup })
          : h('span', { style: 'color:#94a3b8' }, '-'),
    },
    {
      title: '方法',
      key: 'method',
      width: 90,
      render: (row) =>
        h(
          NTag,
          { type: methodType(row.method), bordered: false, size: 'small' },
          { default: () => row.method?.toUpperCase() || '-' }
        ),
    },
    {
      title: '接口路径',
      key: 'path',
      minWidth: 240,
      ellipsis: { tooltip: true },
      render: (row) => h('code', { class: 'path-text' }, row.path || '-'),
    },
    {
      title: '接口描述',
      key: 'description',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row) =>
        row.description
          ? h('span', row.description)
          : h('span', { style: 'color:#94a3b8;font-style:italic' }, '（未填写）'),
    },
    {
      title: '认证',
      key: 'requireAuth',
      width: 80,
      render: (row) =>
        h(
          NTag,
          {
            type: row.requireAuth === 1 ? 'info' : 'default',
            bordered: false,
            size: 'small',
          },
          { default: () => (row.requireAuth === 1 ? '需认证' : '公开') }
        ),
    },
    {
      title: '状态',
      key: 'status',
      width: 80,
      render: (row) =>
        h(
          NTag,
          {
            type: row.status === 1 ? 'success' : 'error',
            bordered: false,
            size: 'small',
          },
          { default: () => (row.status === 1 ? '启用' : '禁用') }
        ),
    },
    {
      title: '已绑权限',
      key: 'auth',
      minWidth: 140,
      ellipsis: { tooltip: true },
      render: (row) =>
        row.auth
          ? h('span', { style: 'font-size:12px;color:#334155' }, row.auth)
          : h('span', { style: 'color:#94a3b8;font-size:12px' }, '无'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      fixed: 'right',
      render: (row) =>
        canManage.value
          ? h(
              NButton,
              { size: 'small', tertiary: true, type: 'primary', onClick: () => openEditModal(row) },
              { default: () => '编辑' }
            )
          : h('span', { style: 'color:#94a3b8' }, '-'),
    },
  ]);

  const pagination = computed<PaginationProps>(() => ({
    page: filters.page,
    pageSize: filters.size,
    itemCount: filters.total,
    showSizePicker: true,
    pageSizes: [10, 20, 50],
    onUpdatePage: (page: number) => {
      filters.page = page;
      void loadEndpoints();
    },
    onUpdatePageSize: (size: number) => {
      filters.size = size;
      filters.page = 1;
      void loadEndpoints();
    },
  }));

  function openEditModal(row: ApiEndpointItem) {
    editForm.id = row.id;
    editForm.path = row.path || '';
    editForm.method = row.method || '';
    editForm.description = row.description || '';
    showEditModal.value = true;
  }

  async function loadModules() {
    try {
      const response = await getApiEndpointModules();
      modules.value = response.result || [];
    } catch {
      // ignore
    }
  }

  async function loadEndpoints() {
    if (!canRead.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await pageApiEndpoints({
        page: filters.page,
        size: filters.size,
        keyword: filters.keyword || undefined,
        moduleGroup: filters.moduleGroup || undefined,
      });
      endpoints.value = response.result?.records || [];
      filters.total = Number(response.result?.total || 0);
    } finally {
      loading.value = false;
    }
  }

  function handleSearch() {
    filters.page = 1;
    void loadEndpoints();
  }

  async function handleScan() {
    try {
      const response = await scanApiEndpoints();
      message.success(response.result || '扫描完成');
      void loadEndpoints();
    } catch (e: any) {
      message.error(e?.message || '扫描失败');
    }
  }

  async function submitEdit() {
    submitting.value = true;
    try {
      await updateApiEndpoint(editForm.id, { description: editForm.description });
      message.success('接口描述已更新');
      showEditModal.value = false;
      void loadEndpoints();
    } catch (e: any) {
      message.error(e?.message || '保存失败');
    } finally {
      submitting.value = false;
    }
  }

  onMounted(() => {
    void loadModules();
    void loadEndpoints();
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

  .toolbar {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
    margin-bottom: 16px;
  }

  .modal-footer {
    display: flex;
    justify-content: flex-end;
    gap: 12px;
  }

  :deep(.path-text) {
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
    font-size: 12px;
    background: #f1f5f9;
    padding: 2px 6px;
    border-radius: 4px;
    color: #334155;
    word-break: break-all;
  }

  .readonly-input :deep(.n-input__input-el) {
    color: #94a3b8;
    cursor: default;
  }

  @media (max-width: 768px) {
    .page-header {
      flex-direction: column;
    }
  }
</style>
