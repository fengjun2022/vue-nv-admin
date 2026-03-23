<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">黑名单</div>
          <div class="page-desc">集中管理被封禁 IP，支持查询、拉黑与解封。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadBlacklist">刷新</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadPage" type="warning" :show-icon="false" class="page-alert">
        当前账号没有黑名单查看权限。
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
                <div class="section-desc">按 IP、封禁原因或状态筛选当前黑名单记录。</div>
              </div>
            </div>
            <n-grid cols="1 s:1 m:4" responsive="screen" :x-gap="12" :y-gap="12">
              <n-grid-item :span="2">
                <n-input
                  v-model:value="filters.keyword"
                  clearable
                  placeholder="搜索 IP / 原因 / 来源"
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
                <div class="section-title">新增封禁</div>
                <div class="section-desc">录入恶意 IP，并设置封禁原因与失效时间。</div>
              </div>
              <div class="hint-badge">{{ expireHint }}</div>
            </div>
            <n-grid cols="1 s:1 m:4" responsive="screen" :x-gap="12" :y-gap="12">
              <n-grid-item>
                <n-input v-model:value="form.ip" placeholder="例如 192.168.1.10" />
              </n-grid-item>
              <n-grid-item :span="2">
                <n-input v-model:value="form.reason" placeholder="例如 暴力破解、扫描探测、异常访问" />
              </n-grid-item>
              <n-grid-item>
                <n-input-number
                  v-model:value="form.expireSeconds"
                  :min="0"
                  :step="600"
                  class="full-width"
                  placeholder="0 表示永久"
                />
              </n-grid-item>
            </n-grid>
            <div class="helper-row">
              <span>封禁时长单位为秒，推荐短期封禁使用 `3600`，永久封禁使用 `0`。</span>
              <n-button type="primary" @click="handleBlockIp">拉黑 IP</n-button>
            </div>
          </n-card>
        </div>

        <n-card :bordered="false" class="section-card table-card">
          <div class="section-head table-head">
            <div>
              <div class="section-title">黑名单列表</div>
              <div class="section-desc">
                共 {{ filters.total }} 条记录，当前页启用 {{ enabledCount }} 条，永久封禁 {{ permanentCount }} 条。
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
            :scroll-x="1180"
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
  import { blockIp, pageBlacklist, unblockIp, type BlacklistItem } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useUserStore } from '@/store/modules/user';
  import { formatTime } from '@/utils';

  const message = useMessage();
  const { hasPermission } = usePermission();
  const userStore = useUserStore();

  const loading = ref(false);
  const records = ref<BlacklistItem[]>([]);
  const filters = reactive({ keyword: '', status: null as number | null, page: 1, size: 10, total: 0 });
  const form = reactive({
    ip: '',
    reason: '',
    expireSeconds: 3600,
  });

  const isSuperAdmin = computed(() =>
    (userStore.getUserInfo?.roles || []).some((role) => String(role).toUpperCase() === 'SUPER_ADMIN')
  );
  const canReadPage = computed(
    () => hasPermission('security:settings:read') || hasPermission('threat:admin:read') || isSuperAdmin.value
  );
  const canManageThreat = computed(() => hasPermission('threat:admin:manage') || isSuperAdmin.value);
  const enabledCount = computed(() => records.value.filter((item) => item.status === 1).length);
  const permanentCount = computed(() => records.value.filter((item) => !item.expireTime).length);
  const expireHint = computed(() => {
    const seconds = Number(form.expireSeconds || 0);
    if (!seconds) return '永久封禁';
    return `封禁 ${formatDuration(seconds)}`;
  });
  const summaryItems = computed(() => [
    {
      label: '记录总数',
      value: String(filters.total),
      note: '当前黑名单分页查询总量',
      tone: 'tone-danger',
    },
    {
      label: '当前页启用',
      value: String(enabledCount.value),
      note: '仍处于生效状态的 IP',
      tone: 'tone-warning',
    },
    {
      label: '永久封禁',
      value: String(permanentCount.value),
      note: '未设置过期时间的条目',
      tone: 'tone-dark',
    },
    {
      label: '默认封禁时长',
      value: formatDuration(Number(form.expireSeconds || 0)),
      note: '新增封禁时将按此时长生效',
      tone: 'tone-neutral',
    },
  ]);

  const statusFilterOptions = [
    { label: '启用', value: 1 },
    { label: '禁用', value: 0 },
  ];

  function formatDuration(seconds: number) {
    if (!seconds) return '永久';
    if (seconds < 60) return `${seconds} 秒`;
    if (seconds < 3600) return `${Math.floor(seconds / 60)} 分钟`;
    if (seconds < 86400) return `${Math.floor(seconds / 3600)} 小时`;
    return `${Math.floor(seconds / 86400)} 天`;
  }

  function renderEnabledTag(enabled?: number) {
    return h(
      NTag,
      { bordered: false, type: enabled === 1 ? 'success' : 'error' },
      { default: () => (enabled === 1 ? '启用' : '禁用') }
    );
  }

  const columns = computed<DataTableColumns<BlacklistItem>>(() => [
    {
      title: 'IP',
      key: 'ip',
      minWidth: 180,
      render: (row) => h('code', { class: 'code-pill' }, row.ip || '-'),
    },
    {
      title: '来源',
      key: 'source',
      width: 120,
      render: (row) =>
        row.source
          ? h(NTag, { bordered: false, type: 'info', size: 'small' }, { default: () => row.source as string })
          : '-',
    },
    { title: '原因', key: 'reason', minWidth: 180, render: (row) => row.reason || '-' },
    { title: '命中次数', key: 'hitCount', width: 100, render: (row) => row.hitCount ?? 0 },
    {
      title: '最近命中',
      key: 'lastHitTime',
      minWidth: 180,
      render: (row) => (row.lastHitTime ? formatTime(row.lastHitTime) : '-'),
    },
    { title: '状态', key: 'status', width: 100, render: (row) => renderEnabledTag(row.status) },
    {
      title: '到期时间',
      key: 'expireTime',
      minWidth: 180,
      render: (row) => (row.expireTime ? formatTime(row.expireTime) : '永久'),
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
              { size: 'small', tertiary: true, type: 'primary', onClick: () => handleUnblockIp(row.ip) },
              { default: () => '解封' }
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
      void loadBlacklist();
    },
    onUpdatePageSize: (size) => {
      filters.size = size;
      filters.page = 1;
      void loadBlacklist();
    },
  }));

  async function loadBlacklist() {
    if (!canReadPage.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await pageBlacklist({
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
    void loadBlacklist();
  }

  function handleResetFilters() {
    filters.keyword = '';
    filters.status = null;
    filters.page = 1;
    void loadBlacklist();
  }

  async function handleBlockIp() {
    if (!form.ip.trim()) {
      message.error('请输入要封禁的IP');
      return;
    }
    try {
      await blockIp({
        ip: form.ip.trim(),
        reason: form.reason.trim() || undefined,
        expireSeconds: form.expireSeconds || 0,
      });
      message.success('IP已拉黑');
      form.ip = '';
      form.reason = '';
      form.expireSeconds = 3600;
      filters.page = 1;
      await loadBlacklist();
    } catch (error: any) {
      message.error(error?.message || '拉黑失败');
    }
  }

  async function handleUnblockIp(ip: string) {
    try {
      await unblockIp(ip);
      message.success('IP已解封');
      await loadBlacklist();
    } catch (error: any) {
      message.error(error?.message || '解封失败');
    }
  }

  onMounted(() => {
    void loadBlacklist();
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

  .summary-card.tone-danger {
    background: linear-gradient(180deg, #fff7f7 0%, #fff1f2 100%);
  }

  .summary-card.tone-warning {
    background: linear-gradient(180deg, #fffaf0 0%, #fef3c7 100%);
  }

  .summary-card.tone-dark {
    background: linear-gradient(180deg, #f8fafc 0%, #e2e8f0 100%);
  }

  .summary-card.tone-neutral {
    background: linear-gradient(180deg, #f8fbff 0%, #eef6ff 100%);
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
    background: #fff7ed;
    color: #c2410c;
    font-size: 12px;
    font-weight: 600;
    white-space: nowrap;
  }

  .full-width {
    width: 100%;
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
