<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">审计中心</div>
          <div class="page-desc">集中查看全局、安全、业务审计日志，并维护审计保留与分表配置。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadAll">刷新</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadAuditCenter" type="warning" :show-icon="false" class="page-alert">
        当前账号没有审计中心查看权限。
      </n-alert>
      <n-alert v-if="backendMissing" type="error" :show-icon="false" class="page-alert">
        {{ backendMissingMessage }}
      </n-alert>

      <template v-else>
        <n-grid cols="1 s:2 m:4" responsive="screen" :x-gap="16" :y-gap="16" class="metric-grid">
          <n-grid-item v-for="item in metricCards" :key="item.label">
            <n-card :bordered="false" class="metric-card">
              <div class="metric-label">{{ item.label }}</div>
              <div class="metric-value">{{ item.value }}</div>
              <div class="metric-note">{{ item.note }}</div>
            </n-card>
          </n-grid-item>
        </n-grid>

        <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16" :y-gap="16">
          <n-grid-item>
            <n-card :bordered="false" title="审计配置">
              <n-form :model="auditForm" label-placement="top">
                <n-grid cols="1 s:2 m:2" responsive="screen" :x-gap="16">
                  <n-grid-item>
                    <n-form-item label="审计开关">
                      <n-radio-group v-model:value="auditForm.enabled">
                        <n-space>
                          <n-radio :value="1">开启</n-radio>
                          <n-radio :value="0">关闭</n-radio>
                        </n-space>
                      </n-radio-group>
                    </n-form-item>
                  </n-grid-item>
                  <n-grid-item>
                    <n-form-item label="日志保留天数">
                      <n-input-number v-model:value="auditForm.retentionDays" :min="1" class="full-width" />
                    </n-form-item>
                  </n-grid-item>
                  <n-grid-item>
                    <n-form-item label="单表最大行数">
                      <n-input-number v-model:value="auditForm.maxRowsPerTable" :min="10000" class="full-width" />
                    </n-form-item>
                  </n-grid-item>
                  <n-grid-item>
                    <n-form-item label="异步队列容量">
                      <n-input-number v-model:value="auditForm.queueCapacity" :min="256" class="full-width" />
                    </n-form-item>
                  </n-grid-item>
                </n-grid>
              </n-form>
              <div class="card-footer">
                <span class="card-tip">支持保留期清理和单表 2000 万行自动分表。</span>
                <n-button v-if="canManageAudit" type="primary" :loading="savingAudit" @click="submitAuditConfig">
                  保存审计配置
                </n-button>
              </div>
            </n-card>
          </n-grid-item>
          <n-grid-item>
            <n-card :bordered="false" title="说明">
              <ul class="info-list">
                <li>全局日志：记录全站请求轨迹与返回结果。</li>
                <li>安全日志：记录安全配置、黑白名单、异常监控相关操作。</li>
                <li>业务日志：记录业务写操作与自动 SQL 审计。</li>
                <li>变更字段优先展示 `before/after` 差异键，无法识别时退化为 SQL 参数记录。</li>
              </ul>
            </n-card>
          </n-grid-item>
        </n-grid>

        <n-card :bordered="false" title="审计日志" class="section-card">
          <div class="toolbar">
            <n-select v-model:value="auditFilters.category" :options="auditCategoryOptions" class="toolbar-select" />
            <n-input v-model:value="auditFilters.keyword" clearable placeholder="搜索用户名 / 路径 / 详情" />
            <n-button @click="loadAuditLogs">查询</n-button>
          </div>
          <n-data-table
            :loading="auditLoading"
            :columns="auditColumns"
            :data="auditLogs"
            :pagination="auditPagination"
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
  import { NTag, useMessage } from 'naive-ui';
  import {
    getAuditConfig,
    getAuditStats,
    listAuditLogs,
    updateAuditConfig,
    type AuditConfig,
    type AuditLogRecord,
  } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useUserStore } from '@/store/modules/user';
  import { formatTime } from '@/utils';

  const message = useMessage();
  const { hasPermission } = usePermission();
  const userStore = useUserStore();

  const savingAudit = ref(false);
  const auditLoading = ref(false);
  const backendMissing = ref(false);
  const backendMissingMessage = ref('');

  const auditStats = reactive({
    tableCount: 0,
    globalRows: 0,
    securityRows: 0,
    businessRows: 0,
  });
  const auditLogs = ref<AuditLogRecord[]>([]);
  const auditForm = reactive<Partial<AuditConfig>>({
    enabled: 1,
    retentionDays: 90,
    maxRowsPerTable: 20_000_000,
    queueCapacity: 4096,
  });
  const auditFilters = reactive({ category: 'GLOBAL', keyword: '', page: 1, size: 10, total: 0 });

  const isSuperAdmin = computed(() =>
    (userStore.getUserInfo?.roles || []).some((role) => String(role).toUpperCase() === 'SUPER_ADMIN')
  );
  const canReadAuditCenter = computed(
    () => hasPermission('audit:log:read') || hasPermission('audit:log:manage') || isSuperAdmin.value
  );
  const canManageAudit = computed(() => hasPermission('audit:log:manage') || isSuperAdmin.value);

  const metricCards = computed(() => [
    { label: '审计分表数', value: String(auditStats.tableCount), note: '全局/安全/业务总分表数' },
    { label: '全局日志', value: String(auditStats.globalRows), note: '访问轨迹日志数' },
    { label: '安全日志', value: String(auditStats.securityRows), note: '安全操作日志数' },
    { label: '业务日志', value: String(auditStats.businessRows), note: '业务变更日志数' },
  ]);

  const auditCategoryOptions = [
    { label: '全局日志', value: 'GLOBAL' },
    { label: '安全日志', value: 'SECURITY' },
    { label: '业务日志', value: 'BUSINESS' },
  ];

  function renderResultTag(success?: number) {
    return h(
      NTag,
      { bordered: false, type: success === 1 ? 'success' : 'error' },
      { default: () => (success === 1 ? '成功' : '失败') }
    );
  }

  function extractDiffKeys(extJson?: string) {
    if (!extJson) {
      return '-';
    }
    try {
      const parsed = JSON.parse(extJson);
      return Object.keys(parsed || {}).join(', ') || '-';
    } catch {
      return '-';
    }
  }

  const auditColumns = computed<DataTableColumns<AuditLogRecord>>(() => [
    { title: '时间', key: 'createTime', minWidth: 160, render: (row) => formatTime(row.createTime) },
    { title: '用户', key: 'username', width: 120, render: (row) => row.username || '-' },
    { title: '操作', key: 'operationName', minWidth: 180, render: (row) => row.operationName || '-' },
    { title: '路径', key: 'requestUri', minWidth: 220, render: (row) => row.requestUri || '-' },
    { title: '变更字段', key: 'extJson', minWidth: 220, render: (row) => extractDiffKeys(row.extJson) },
    { title: '状态', key: 'success', width: 90, render: (row) => renderResultTag(row.success) },
    { title: '详情', key: 'detailText', minWidth: 180, render: (row) => row.detailText || '-' },
  ]);

  const auditPagination = computed<PaginationProps>(() => ({
    page: auditFilters.page,
    pageSize: auditFilters.size,
    itemCount: auditFilters.total,
    onUpdatePage: (page) => {
      auditFilters.page = page;
      void loadAuditLogs();
    },
  }));

  function markBackendMissing(error: any) {
    const status = error?.status || error?.response?.status || error?.cause?.status;
    const errorText = String(error?.message || error || '');
    if (status === 404 || errorText.includes('404')) {
      backendMissing.value = true;
      backendMissingMessage.value = '当前后端实例未包含审计中心接口。请确认后端已重启到最新代码。';
      return true;
    }
    return false;
  }

  async function loadOverview() {
    const [auditConfigRes, auditStatsRes] = await Promise.all([getAuditConfig(), getAuditStats()]);
    const config = auditConfigRes.result;
    if (config) {
      auditForm.enabled = config.enabled;
      auditForm.retentionDays = config.retentionDays;
      auditForm.maxRowsPerTable = config.maxRowsPerTable;
      auditForm.queueCapacity = config.queueCapacity;
    }
    const categories = auditStatsRes.result?.categories || [];
    auditStats.tableCount = categories.reduce((sum, item) => sum + (item.tableCount || 0), 0);
    auditStats.globalRows = categories.find((item) => item.category === 'GLOBAL')?.rowCount || 0;
    auditStats.securityRows = categories.find((item) => item.category === 'SECURITY')?.rowCount || 0;
    auditStats.businessRows = categories.find((item) => item.category === 'BUSINESS')?.rowCount || 0;
  }

  async function loadAuditLogs() {
    auditLoading.value = true;
    try {
      const response = await listAuditLogs(
        auditFilters.category,
        auditFilters.page,
        auditFilters.size,
        auditFilters.keyword
      );
      auditLogs.value = response.result?.records || [];
      auditFilters.total = response.result?.total || 0;
    } finally {
      auditLoading.value = false;
    }
  }

  async function loadAll() {
    if (!canReadAuditCenter.value) {
      return;
    }
    backendMissing.value = false;
    backendMissingMessage.value = '';
    try {
      await Promise.all([loadOverview(), loadAuditLogs()]);
    } catch (error) {
      if (markBackendMissing(error)) {
        message.error('审计中心接口不存在，请重启后端并确认已更新到最新代码');
        return;
      }
      throw error;
    }
  }

  async function submitAuditConfig() {
    if (!canManageAudit.value) {
      return;
    }
    savingAudit.value = true;
    try {
      await updateAuditConfig(auditForm);
      message.success('审计配置已更新');
      await loadOverview();
      auditFilters.page = 1;
      await loadAuditLogs();
    } finally {
      savingAudit.value = false;
    }
  }

  onMounted(() => {
    void loadAll();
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
  .toolbar,
  .card-footer {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
  }

  .page-alert,
  .metric-grid,
  .section-card {
    margin-top: 16px;
  }

  .metric-card {
    background: linear-gradient(135deg, #f8fbff, #eef4ff);
  }

  .metric-label {
    color: #64748b;
    font-size: 13px;
  }

  .metric-value {
    margin-top: 8px;
    font-size: 28px;
    font-weight: 700;
    color: #0f172a;
  }

  .metric-note,
  .card-tip {
    margin-top: 8px;
    color: #64748b;
    line-height: 1.6;
  }

  .info-list {
    margin: 0;
    padding-left: 18px;
    color: #334155;
    line-height: 1.9;
  }

  .full-width,
  .toolbar-select {
    width: 100%;
  }

  @media (min-width: 769px) {
    .toolbar-select {
      width: 160px;
    }
  }

  @media (max-width: 768px) {
    .page-header {
      flex-direction: column;
    }
  }
</style>
