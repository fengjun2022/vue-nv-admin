<template>
  <div class="home-page">
    <n-card :bordered="false" class="hero-card">
      <div class="hero-copy">
        <p class="eyebrow">Admin Console</p>
        <h1>管理入口</h1>
        <p class="description">
          首页只保留常用入口。用户、角色、权限、安全与业务日志统一从左侧菜单和下面的快捷按钮进入。
        </p>
      </div>
    </n-card>

    <n-card :bordered="false" class="entry-card">
      <div class="entry-title">快速进入</div>
      <div class="entry-actions">
        <n-button v-if="canReadUsers" type="primary" @click="goTo('system_users')">用户管理</n-button>
        <n-button v-if="canReadRoles" secondary type="primary" @click="goTo('system_roles')">角色管理</n-button>
        <n-button v-if="canReadPermissions" secondary type="primary" @click="goTo('system_permissions')">权限管理</n-button>
        <n-button v-if="canReadFrontendRoutes" secondary type="primary" @click="goTo('system_frontend_routes')">
          前端资源
        </n-button>
        <n-button v-if="canReadSecurityCenter" secondary type="primary" @click="goTo('system_security_center')">
          安全中心
        </n-button>
        <n-button v-if="canReadAuditCenter" secondary type="primary" @click="goTo('system_audit_center')">
          业务日志
        </n-button>
      </div>
      <div class="entry-note">菜单、页面和按钮可见性仍然由后端前端资源与权限动态控制。</div>
    </n-card>
  </div>
</template>

<script lang="ts" setup>
  import { computed } from 'vue';
  import { useRouter } from 'vue-router';
  import { usePermission } from '@/hooks/auth/usePermission';

  const router = useRouter();
  const { hasPermission } = usePermission();

  const canReadUsers = computed(() => hasPermission('iam:user:read'));
  const canReadRoles = computed(() => hasPermission('iam:role:read'));
  const canReadPermissions = computed(() => hasPermission('iam:permission:read'));
  const canReadFrontendRoutes = computed(() => hasPermission('iam:frontend-route:read'));
  const canReadSecurityCenter = computed(
    () => hasPermission('security:settings:read') || hasPermission('threat:admin:read')
  );
  const canReadAuditCenter = computed(() => hasPermission('audit:log:read') || hasPermission('audit:log:manage'));

  function goTo(name: string) {
    void router.push({ name });
  }
</script>

<style lang="less" scoped>
  .home-page {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .hero-card,
  .entry-card {
    border-radius: 16px;
  }

  .hero-card {
    padding: 14px;
    background:
      radial-gradient(circle at top left, rgba(14, 165, 233, 0.14), transparent 36%),
      linear-gradient(135deg, #f8fbff 0%, #eef6ff 42%, #fbfdff 100%);
  }

  .eyebrow {
    margin: 0 0 8px;
    font-size: 12px;
    font-weight: 700;
    letter-spacing: 0.18em;
    text-transform: uppercase;
    color: #2563eb;
  }

  h1 {
    margin: 0;
    font-size: 34px;
    line-height: 1.1;
    color: #0f172a;
  }

  .description {
    margin: 14px 0 0;
    max-width: 760px;
    color: #475569;
    line-height: 1.8;
  }

  .entry-card {
    padding: 8px;
  }

  .entry-title {
    font-size: 20px;
    font-weight: 700;
    color: #0f172a;
  }

  .entry-actions {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
    margin-top: 18px;
  }

  .entry-note {
    margin-top: 16px;
    color: #64748b;
    line-height: 1.7;
  }
</style>
