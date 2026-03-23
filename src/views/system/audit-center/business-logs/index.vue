<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">业务日志</div>
          <div class="page-desc">查看业务变更日志，并展示对应 API 的接口描述。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadLogs">刷新</n-button>
          <n-button v-if="canManageAudit" secondary type="primary" @click="configVisible = true">配置</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadAuditCenter" type="warning" :show-icon="false" class="page-alert">
        当前账号没有业务日志查看权限。
      </n-alert>

      <template v-else>
        <n-card :bordered="false" class="section-card">
          <div class="toolbar">
            <n-input v-model:value="filters.keyword" clearable placeholder="搜索用户名 / 路径 / 详情" />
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

    <n-modal v-model:show="configVisible" preset="card" title="审计配置" class="config-modal">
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
      <template #footer>
        <div class="modal-footer">
          <n-button @click="configVisible = false">取消</n-button>
          <n-button v-if="canManageAudit" type="primary" :loading="savingAudit" @click="submitAuditConfig">
            保存配置
          </n-button>
        </div>
      </template>
    </n-modal>
  </div>
</template>

<script lang="ts" setup>
  import { computed, h, onMounted, reactive, ref } from 'vue';
  import type { DataTableColumns, PaginationProps } from 'naive-ui';
  import { NTag, useMessage } from 'naive-ui';
  import {
    getAuditConfig,
    listAuditLogs,
    updateAuditConfig,
    type AuditConfig,
    type AuditLogRecord,
  } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { formatTime } from '@/utils';

  const message = useMessage();
  const { hasPermission } = usePermission();

  const loading = ref(false);
  const savingAudit = ref(false);
  const configVisible = ref(false);
  const logs = ref<AuditLogRecord[]>([]);
  const auditForm = reactive<Partial<AuditConfig>>({
    enabled: 1,
    retentionDays: 90,
    maxRowsPerTable: 20_000_000,
    queueCapacity: 4096,
  });
  const filters = reactive({ keyword: '', page: 1, size: 10, total: 0 });

  const canReadAuditCenter = computed(() => hasPermission('audit:log:read') || hasPermission('audit:log:manage'));
  const canManageAudit = computed(() => hasPermission('audit:log:manage'));

  // 字段名中文映射
  const FIELD_LABELS: Record<string, string> = {
    // SQL 审计
    mode: '执行模式',
    mappedStatementId: '操作方法',
    sqlCommandType: 'SQL类型',
    tableName: '数据表',
    sql: 'SQL语句',
    params: '参数',
    affectedRows: '影响行数',
    // 用户
    username: '用户名',
    password: '密码',
    status: '状态',
    roleCodes: '角色列表',
    // 角色
    roleCode: '角色编码',
    roleName: '角色名称',
    isSystem: '系统角色',
    allowSelfRegister: '允许自注册',
    // 权限
    permCode: '权限编码',
    permName: '权限名称',
    moduleGroup: '所属模块',
    remark: '备注',
    // 审计配置
    enabled: '启用状态',
    retentionDays: '保留天数',
    maxRowsPerTable: '单表上限',
    queueCapacity: '队列容量',
    // 通用
    id: 'ID',
    createTime: '创建时间',
    updateTime: '更新时间',
    ip: 'IP地址',
    reason: '封禁原因',
    expireTime: '到期时间',
    description: '接口描述',
    path: '接口路径',
    method: '请求方法',
    requireAuth: '需要认证',
  };

  // SQL命令类型中文映射
  const SQL_CMD_LABELS: Record<string, string> = {
    INSERT: '插入',
    UPDATE: '更新',
    DELETE: '删除',
    SELECT: '查询',
    UNKNOWN: '未知',
  };

  function renderResultTag(success?: number) {
    return h(
      NTag,
      { bordered: false, type: success === 1 ? 'success' : 'error' },
      { default: () => (success === 1 ? '成功' : '失败') }
    );
  }

  // 将 ext_json 字段名转为中文标签展示
  function extractDiffKeys(extJson?: string) {
    if (!extJson) return '-';
    try {
      const parsed = JSON.parse(extJson);
      const keys = Object.keys(parsed || {});
      if (!keys.length) return '-';
      return keys.map((k) => FIELD_LABELS[k] || k).join('、');
    } catch {
      return '-';
    }
  }

  // 将 ext_json 格式化为中文 label: value（用于 tooltip 悬浮显示）
  function formatDiffDetail(extJson?: string) {
    if (!extJson) return '-';
    try {
      const parsed = JSON.parse(extJson);
      const entries = Object.entries(parsed || {});
      if (!entries.length) return '-';
      return entries
        .map(([k, v]) => {
          const label = FIELD_LABELS[k] || k;
          let val = String(v ?? '-');
          if (k === 'sqlCommandType') val = SQL_CMD_LABELS[val] || val;
          if (k === 'sql' && val.length > 60) val = val.substring(0, 60) + '…';
          if (k === 'params' && val.length > 40) val = val.substring(0, 40) + '…';
          if (k === 'mappedStatementId') {
            const parts = val.split('.');
            val = parts.length >= 2 ? parts.slice(-2).join('.') : val;
          }
          return `${label}: ${val}`;
        })
        .join('\n');
    } catch {
      return '-';
    }
  }

  // 操作名：裁剪 Java 全限定类名，只显示 ClassName.methodName
  function formatOperationName(name?: string) {
    if (!name) return '-';
    const parts = name.split('.');
    if (parts.length >= 4) {
      return parts.slice(-2).join('.');
    }
    return name;
  }

  const columns = computed<DataTableColumns<AuditLogRecord>>(() => [
    { title: '时间', key: 'createTime', minWidth: 170, render: (row) => formatTime(row.createTime) },
    { title: '用户', key: 'username', width: 110, render: (row) => row.username || h('span', { style: 'color:#94a3b8' }, '（系统）') },
    {
      title: '操作',
      key: 'operationName',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row) => formatOperationName(row.operationName),
    },
    {
      title: '接口描述',
      key: 'apiDescription',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row) => row.apiDescription || '-',
    },
    {
      title: '请求路径',
      key: 'requestUri',
      minWidth: 200,
      ellipsis: { tooltip: true },
      render: (row) =>
        row.requestUri
          ? h('code', { style: 'font-size:12px;background:#f1f5f9;padding:2px 6px;border-radius:4px' }, row.requestUri)
          : h('span', { style: 'color:#94a3b8' }, '（自动执行）'),
    },
    {
      title: '变更字段',
      key: 'extJson',
      minWidth: 200,
      ellipsis: { tooltip: { style: 'white-space:pre' } },
      render: (row) => h('span', { title: formatDiffDetail(row.extJson) }, extractDiffKeys(row.extJson)),
    },
    { title: '状态', key: 'success', width: 80, render: (row) => renderResultTag(row.success) },
    {
      title: '详情',
      key: 'detailText',
      minWidth: 160,
      ellipsis: { tooltip: true },
      render: (row) => row.detailText || '-',
    },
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

  async function loadConfig() {
    const response = await getAuditConfig();
    const config = response.result;
    if (config) {
      auditForm.enabled = config.enabled;
      auditForm.retentionDays = config.retentionDays;
      auditForm.maxRowsPerTable = config.maxRowsPerTable;
      auditForm.queueCapacity = config.queueCapacity;
    }
  }

  async function loadLogs() {
    if (!canReadAuditCenter.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await listAuditLogs('BUSINESS', filters.page, filters.size, filters.keyword);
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

  async function submitAuditConfig() {
    savingAudit.value = true;
    try {
      await updateAuditConfig(auditForm);
      message.success('审计配置已更新');
      configVisible.value = false;
      await loadConfig();
    } finally {
      savingAudit.value = false;
    }
  }

  onMounted(() => {
    void loadConfig();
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
  .toolbar,
  .modal-footer {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    align-items: center;
  }

  .page-alert,
  .section-card {
    margin-top: 16px;
  }

  .full-width {
    width: 100%;
  }

  .config-modal {
    width: min(720px, calc(100vw - 32px));
  }
</style>
