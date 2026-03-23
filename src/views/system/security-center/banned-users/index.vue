<template>
  <div class="admin-page">
    <n-card :bordered="false" class="page-card">
      <div class="page-header">
        <div>
          <div class="page-title">封禁用户</div>
          <div class="page-desc">集中查看当前被系统禁用的账号，便于排查封禁状态与账号风险。</div>
        </div>
        <div class="page-actions">
          <n-button @click="loadBannedUsers">刷新</n-button>
        </div>
      </div>

      <n-alert v-if="!canReadPage" type="warning" :show-icon="false" class="page-alert">
        当前账号没有封禁用户查看权限。
      </n-alert>

      <template v-else>
        <n-card :bordered="false" class="section-card">
          <div class="toolbar">
            <n-input v-model:value="filters.keyword" clearable placeholder="搜索用户名" />
            <n-button @click="handleSearch">查询</n-button>
          </div>
          <n-data-table
            remote
            :loading="loading"
            :columns="columns"
            :data="records"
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
  import { pageBannedUsers, type BannedUserItem } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useUserStore } from '@/store/modules/user';

  const { hasPermission } = usePermission();
  const userStore = useUserStore();

  const loading = ref(false);
  const records = ref<BannedUserItem[]>([]);
  const filters = reactive({ keyword: '', page: 1, size: 10, total: 0 });

  const isSuperAdmin = computed(() =>
    (userStore.getUserInfo?.roles || []).some((role) => String(role).toUpperCase() === 'SUPER_ADMIN')
  );
  const canReadPage = computed(
    () => hasPermission('security:settings:read') || hasPermission('threat:admin:read') || isSuperAdmin.value
  );

  const columns = computed<DataTableColumns<BannedUserItem>>(() => [
    { title: '用户ID', key: 'userId', width: 180 },
    { title: '用户名', key: 'username', minWidth: 180 },
    {
      title: '状态',
      key: 'status',
      width: 120,
      render: () => h(NTag, { bordered: false, type: 'warning' }, { default: () => '已禁用' }),
    },
  ]);

  const pagination = computed<PaginationProps>(() => ({
    page: filters.page,
    pageSize: filters.size,
    itemCount: filters.total,
    onUpdatePage: (page) => {
      filters.page = page;
      void loadBannedUsers();
    },
  }));

  async function loadBannedUsers() {
    if (!canReadPage.value) {
      return;
    }
    loading.value = true;
    try {
      const response = await pageBannedUsers({
        page: filters.page,
        size: filters.size,
        keyword: filters.keyword || undefined,
      });
      records.value = response.result?.records || [];
      filters.total = response.result?.total || 0;
    } finally {
      loading.value = false;
    }
  }

  function handleSearch() {
    filters.page = 1;
    void loadBannedUsers();
  }

  onMounted(() => {
    void loadBannedUsers();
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
