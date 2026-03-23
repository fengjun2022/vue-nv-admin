<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">白名单</div>
          <div class="page-desc">维护可信 IP / CIDR 白名单，降低误拦截并控制可信来源放行。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadWhitelist">刷新</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadPage" type="warning" :show-icon="false" class="page-alert">
        当前账号没有白名单查看权限。
      </n-alert>

      <template v-else>
        <div class="summary-grid">
          <div
            v-for="item in summaryItems"
            :key="item.label"
            class="summary-card"
            :class="item.tone"
          >
            <div class="summary-label">{{ item.label }}</div>
            <div class="summary-value">{{ item.value }}</div>
            <div class="summary-note">{{ item.note }}</div>
          </div>
        </div>

        <div class="panel-grid">
          <n-card :bordered="false" class="section-card filter-card">
            <div class="section-head">
              <div>
                <div class="section-title">检索条件</div>
                <div class="section-desc">按 IP、CIDR 或备注筛选当前可信来源。</div>
              </div>
            </div>
            <n-grid cols="1 s:1 m:4" responsive="screen" :x-gap="12" :y-gap="12">
              <n-grid-item :span="2">
                <n-input
                  v-model:value="filters.keyword"
                  clearable
                  placeholder="搜索 IP/CIDR / 备注"
                  @keyup.enter="handleSearch"
                />
              </n-grid-item>
              <n-grid-item>
                <n-select
                  v-model:value="filters.status"
                  clearable
                  :options="statusFilterOptions"
                  placeholder="状态"
                />
              </n-grid-item>
              <n-grid-item>
                <div class="action-row">
                  <n-button type="primary" @click="handleSearch">查询</n-button>
                  <n-button secondary @click="handleResetFilters">重置</n-button>
                </div>
              </n-grid-item>
            </n-grid>
          </n-card>

          <n-card v-if="canManageThreat" :bordered="false" class="section-card action-card">
            <div class="section-head">
              <div>
                <div class="section-title">新增白名单</div>
                <div class="section-desc">录入可信 IP 或网段，降低误拦截并为固定来源放行。</div>
              </div>
              <div class="hint-badge">支持单个 IP / CIDR</div>
            </div>
            <n-grid cols="1 s:1 m:4" responsive="screen" :x-gap="12" :y-gap="12">
              <n-grid-item :span="2">
                <n-input v-model:value="form.ipOrCidr" placeholder="例如 10.0.0.8 或 10.0.0.0/24" />
              </n-grid-item>
              <n-grid-item :span="2">
                <n-input v-model:value="form.remark" placeholder="例如 办公网出口、运维 VPN、可信服务网段" />
              </n-grid-item>
            </n-grid>
            <div class="helper-row">
              <span>推荐对固定出口网段使用 CIDR，对单机来源使用精确 IP，便于后续审计和维护。</span>
              <n-button type="primary" @click="handleAddWhitelist">添加白名单</n-button>
            </div>
          </n-card>
        </div>

        <n-card :bordered="false" class="section-card table-card">
          <div class="section-head table-head">
            <div>
              <div class="section-title">白名单列表</div>
              <div class="section-desc">
                共 {{ filters.total }} 条记录，当前页启用 {{ enabledCount }} 条，CIDR 网段 {{ cidrCount }} 条。
              </div>
            </div>
          </div>
          <n-data-table
            remote
            :loading="loading"
            :columns="columns"
            :data="records"
            :pagination="pagination"
            :bordered="false"
            :scroll-x="1000"
          />
        </n-card>
      </template>
    </n-card>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, PaginationProps } from 'naive-ui';
  import { NButton, NTag, useMessage } from 'naive-ui';
  import { addWhitelist, pageWhitelist, removeWhitelist, type WhitelistItem } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useUserStore } from '@/store/modules/user';
  import { formatTime } from '@/utils';

  const message = useMessage();
  const { hasPermission } = usePermission();
  const userStore = useUserStore();

  const loading = ref(false);
  const records = ref<WhitelistItem[]>([]);
  const filters = reactive({ keyword: '', status: null as number | null, page: 1, size: 10, total: 0 });
  const form = reactive({
    ipOrCidr: '',
    remark: '',
  });

  const isSuperAdmin = computed(() =>
    (userStore.getUserInfo?.roles || []).some((role) => String(role).toUpperCase() === 'SUPER_ADMIN')
  );
  const canReadPage = computed(
    () => hasPermission('security:settings:read') || hasPermission('threat:admin:read') || isSuperAdmin.value
  );
  const canManageThreat = computed(() => hasPermission('threat:admin:manage') || isSuperAdmin.value);
  const enabledCount = computed(() => records.value.filter((item) => item.status === 1).length);
  const cidrCount = computed(() => records.value.filter((item) => String(item.ipOrCidr || '').includes('/')).length);
  const exactIpCount = computed(() => records.value.length - cidrCount.value);
  const summaryItems = computed(() => [
    {
      label: '记录总数',
      value: String(filters.total),
      note: '当前白名单分页查询总量',
      tone: 'tone-safe',
    },
    {
      label: '当前页启用',
      value: String(enabledCount.value),
      note: '正在生效的可信来源',
      tone: 'tone-primary',
    },
    {
      label: 'CIDR 网段',
      value: String(cidrCount.value),
      note: '适合办公出口或固定网段',
      tone: 'tone-neutral',
    },
    {
      label: '精确 IP',
      value: String(exactIpCount.value),
      note: '适合单机或精确来源放行',
      tone: 'tone-light',
    },
  ]);

  const statusFilterOptions = [
    { label: '启用', value: 1 },
    { label: '禁用', value: 0 },
  ];

  function renderEnabledTag(enabled?: number) {
    return h(
      NTag,
      { bordered: false, type: enabled === 1 ? 'success' : 'error' },
      { default: () => (enabled === 1 ? '启用' : '禁用') }
    );
  }

  const columns = computed<DataTableColumns<WhitelistItem>>(() => [
    {
      title: 'IP/CIDR',
      key: 'ipOrCidr',
      minWidth: 240,
      render: (row) => h('code', { class: 'code-pill' }, row.ipOrCidr || '-'),
    },
    {
      title: '类型',
      key: 'type',
      width: 100,
      render: (row) =>
        h(
          NTag,
          {
            bordered: false,
            size: 'small',
            type: String(row.ipOrCidr || '').includes('/') ? 'warning' : 'info',
          },
          { default: () => (String(row.ipOrCidr || '').includes('/') ? 'CIDR' : 'IP') }
        ),
    },
    { title: '备注', key: 'remark', minWidth: 200, render: (row) => row.remark || '-' },
    { title: '状态', key: 'status', width: 100, render: (row) => renderEnabledTag(row.status) },
    {
      title: '更新时间',
      key: 'updateTime',
      minWidth: 180,
      render: (row) => (row.updateTime ? formatTime(row.updateTime) : '-'),
    },
    {
      title: '操作',
      key: 'actions',
      width: 120,
      fixed: 'right',
      render: (row) =>
        canManageThreat.value
          ? h(
              NButton,
              { size: 'small', tertiary: true, type: 'primary', onClick: () => handleRemoveWhitelist(row.ipOrCidr) },
              { default: () => '移除' }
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
    onUpdatePage: (page) => {
      filters.page = page;
      void loadWhitelist();
    },
    onUpdatePageSize: (size) => {
      filters.size = size;
      filters.page = 1;
      void loadWhitelist();
    },
  }));

  async function loadWhitelist() {
    if (!canReadPage.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await pageWhitelist({
        page: filters.page,
        size: filters.size,
        keyword: filters.keyword || undefined,
        status: filters.status,
      });
      records.value = response.result?.records || [];
      filters.total = response.result?.total || 0;
    } finally {
      loading.value = false;
    }
  }

  function handleSearch() {
    filters.page = 1;
    void loadWhitelist();
  }

  function handleResetFilters() {
    filters.keyword = '';
    filters.status = null;
    filters.page = 1;
    void loadWhitelist();
  }

  async function handleAddWhitelist() {
    if (!form.ipOrCidr.trim()) {
      message.error('请输入IP或CIDR');
      return;
    }
    try {
      await addWhitelist({
        ipOrCidr: form.ipOrCidr.trim(),
        remark: form.remark.trim() || undefined,
      });
      message.success('白名单已添加');
      form.ipOrCidr = '';
      form.remark = '';
      filters.page = 1;
      await loadWhitelist();
    } catch (error: any) {
      message.error(error?.message || '添加失败');
    }
  }

  async function handleRemoveWhitelist(ipOrCidr: string) {
    try {
      await removeWhitelist(ipOrCidr);
      message.success('白名单已移除');
      await loadWhitelist();
    } catch (error: any) {
      message.error(error?.message || '移除失败');
    }
  }

  onMounted(() => {
    void loadWhitelist();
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

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: 16px;
    margin-top: 16px;
  }

  .summary-card {
    padding: 18px 20px;
    border-radius: 16px;
    background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
    border: 1px solid #e2e8f0;
  }

  .summary-card.tone-safe {
    background: linear-gradient(180deg, #f0fdf4 0%, #dcfce7 100%);
  }

  .summary-card.tone-primary {
    background: linear-gradient(180deg, #f0f9ff 0%, #dbeafe 100%);
  }

  .summary-card.tone-neutral {
    background: linear-gradient(180deg, #f8fbff 0%, #eef6ff 100%);
  }

  .summary-card.tone-light {
    background: linear-gradient(180deg, #ffffff 0%, #f8fafc 100%);
  }

  .summary-label {
    font-size: 12px;
    color: #64748b;
  }

  .summary-value {
    margin-top: 10px;
    font-size: 28px;
    line-height: 1;
    font-weight: 700;
    color: #0f172a;
  }

  .summary-note {
    margin-top: 8px;
    font-size: 12px;
    color: #64748b;
    line-height: 1.6;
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

  .page-actions,
  .toolbar {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
  }

  .panel-grid {
    display: grid;
    grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
    gap: 16px;
    margin-top: 16px;
  }

  .section-card {
    margin-top: 16px;
    border-radius: 16px;
  }

  .filter-card,
  .action-card,
  .table-card {
    background: #fff;
  }

  .section-head {
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: flex-start;
    margin-bottom: 16px;
  }

  .section-title {
    font-size: 16px;
    font-weight: 700;
    color: #0f172a;
  }

  .section-desc {
    margin-top: 6px;
    color: #64748b;
    font-size: 13px;
    line-height: 1.6;
  }

  .table-head {
    margin-bottom: 12px;
  }

  .action-row {
    display: flex;
    gap: 12px;
    justify-content: flex-end;
  }

  .helper-row {
    margin-top: 14px;
    display: flex;
    justify-content: space-between;
    gap: 16px;
    align-items: center;
    color: #64748b;
    font-size: 12px;
    line-height: 1.6;
  }

  .hint-badge {
    padding: 8px 12px;
    border-radius: 999px;
    background: #ecfdf5;
    color: #047857;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  :deep(.code-pill) {
    display: inline-block;
    padding: 4px 8px;
    border-radius: 8px;
    background: #f8fafc;
    border: 1px solid #e2e8f0;
    color: #0f172a;
    font-size: 12px;
    font-family: 'SFMono-Regular', Consolas, 'Liberation Mono', Menlo, monospace;
  }

  .page-alert {
    margin-top: 16px;
  }

  @media (max-width: 1200px) {
    .summary-grid,
    .panel-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 768px) {
    .page-header,
    .summary-grid,
    .panel-grid,
    .helper-row {
      grid-template-columns: 1fr;
      flex-direction: column;
    }

    .action-row {
      justify-content: flex-start;
    }
  }
</style>
