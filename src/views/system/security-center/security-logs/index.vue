<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">安全日志</div>
          <div class="page-desc">查看攻击特征、来源IP、拦截动作和浏览器指纹命中情况。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadLogs">刷新</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadSecurityLogs" type="warning" :show-icon="false" class="page-alert">
        当前账号没有安全日志查看权限。
      </n-alert>

      <template v-else>
        <n-card :bordered="false" class="section-card">
          <div class="toolbar">
            <n-input v-model:value="filters.ip" clearable placeholder="IP" />
            <n-input v-model:value="filters.attackType" clearable placeholder="攻击类型" />
            <n-button @click="handleSearch">查询</n-button>
          </div>
          <n-data-table
            remote
            :loading="loading"
            :columns="columns"
            :data="logs"
            :pagination="pagination"
            :bordered="false"
          />
        </n-card>
      </template>
    </n-card>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, PaginationProps } from 'naive-ui';
  import { NTag } from 'naive-ui';
  import { pageThreatEvents, type ThreatEvent } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { formatTime } from '@/utils';

  const { hasPermission } = usePermission();
  const loading = ref(false);
  const logs = ref<ThreatEvent[]>([]);
  const filters = reactive({ ip: '', attackType: '', page: 1, size: 10, total: 0 });

  const canReadSecurityLogs = computed(() => hasPermission('threat:admin:read') || hasPermission('threat:admin:manage'));

  function renderTag(text?: string, type: 'success' | 'warning' | 'error' | 'info' = 'info') {
    return h(NTag, { bordered: false, type }, { default: () => text || '-' });
  }

  // 已迁移到 @/utils/index.ts -> formatTime

  function formatDisplayIp(value?: string) {
    if (!value) {
      return '-';
    }
    if (value === '::1' || value === '0:0:0:0:0:0:0:1') {
      return '127.0.0.1';
    }
    if (value.startsWith('::ffff:')) {
      return value.slice(7);
    }
    return value;
  }

  const columns = computed<DataTableColumns<ThreatEvent>>(() => [
    { title: '时间', key: 'createTime', minWidth: 160, render: (row) => formatTime(row.createTime) },
    { title: 'IP', key: 'ip', width: 150, render: (row) => formatDisplayIp(row.ip) },
    { title: '归属地', key: 'locationLabel', minWidth: 180, render: (row) => row.locationLabel || '-' },
    { title: '攻击类型', key: 'attackType', width: 180, render: (row) => renderTag(row.attackTypeLabel || row.attackType || '-', 'error') },
    { title: '可疑工具', key: 'clientTool', minWidth: 160, render: (row) => row.clientTool || '-' },
    { title: '浏览器指纹', key: 'browserTrusted', width: 100, render: (row) => renderTag(row.browserTrusted === 1 ? '可信' : '可疑', row.browserTrusted === 1 ? 'success' : 'warning') },
    { title: '拦截动作', key: 'blockAction', width: 110, render: (row) => row.blockAction || '-' },
    { title: '路径', key: 'path', minWidth: 220, render: (row) => row.path || '-' },
    { title: '原因', key: 'blockReason', minWidth: 220, render: (row) => row.blockReason || '-' },
  ]);

  const pagination = computed<PaginationProps>(() => ({
    page: filters.page,
    pageSize: filters.size,
    itemCount: filters.total,
    onUpdatePage: (page) => {
      filters.page = page;
      void loadLogs();
    },
  }));

  async function loadLogs() {
    if (!canReadSecurityLogs.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await pageThreatEvents({
        page: filters.page,
        size: filters.size,
        ip: filters.ip || undefined,
        attackType: filters.attackType || undefined,
      });
      logs.value = response.result?.records || [];
      filters.total = response.result?.total || 0;
    } finally {
      loading.value = false;
    }
  }

  function handleSearch() {
    filters.page = 1;
    void loadLogs();
  }

  onMounted(() => {
    void loadLogs();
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

  .page-actions,
  .toolbar {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
  }

  .page-alert,
  .section-card {
    margin-top: 16px;
  }
</style>
