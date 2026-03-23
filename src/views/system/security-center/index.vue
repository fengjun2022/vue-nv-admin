<template>
  <div class="settings-page">
    <n-card :bordered="false" class="hero-card">
      <div class="hero-copy">
        <p class="eyebrow">Security Control</p>
        <h1>安全设置</h1>
      </div>
      <div class="hero-actions">
        <n-button @click="loadOverview">刷新</n-button>
        <n-button v-if="canManageThreat" secondary type="primary" @click="handleRefreshThreatCache">
          刷新安全缓存
        </n-button>
        <n-button v-if="canManageThreat" type="primary" :loading="savingThreat" @click="submitThreatConfig">
          保存配置
        </n-button>
      </div>
    </n-card>

    <n-alert v-if="!canReadSecurityCenter" type="warning" :show-icon="false" class="page-alert">
      当前账号没有安全设置查看权限。
    </n-alert>
    <n-alert v-if="backendMissing" type="error" :show-icon="false" class="page-alert">
      {{ backendMissingMessage }}
    </n-alert>

    <template v-else>
      <n-grid cols="1 s:2 m:4" responsive="screen" :x-gap="16" :y-gap="16" class="summary-grid">
        <n-grid-item>
          <n-card :bordered="false" class="summary-card">
            <div class="summary-label">总开关</div>
            <div class="summary-value">{{ threatForm.enabled ? '开启' : '关闭' }}</div>
            <div class="summary-note">异常识别与拦截主开关</div>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card :bordered="false" class="summary-card">
            <div class="summary-label">未知接口监控</div>
            <div class="summary-value">{{ threatForm.monitorUnknownEndpoints ? '开启' : '关闭' }}</div>
            <div class="summary-note">识别接口扫描与越权探测</div>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card :bordered="false" class="summary-card">
            <div class="summary-label">设备信誉引擎</div>
            <div class="summary-value">{{ threatForm.deviceRiskEnabled ? '开启' : '关闭' }}</div>
            <div class="summary-note">登录设备风险评分</div>
          </n-card>
        </n-grid-item>
        <n-grid-item>
          <n-card :bordered="false" class="summary-card">
            <div class="summary-label">验证码阈值</div>
            <div class="summary-value">{{ threatForm.deviceRiskCaptchaScoreThreshold || '-' }}</div>
            <div class="summary-note">达到后触发图片验证码</div>
          </n-card>
        </n-grid-item>
      </n-grid>

      <n-grid cols="1 s:1 m:2" responsive="screen" :x-gap="16" :y-gap="16" class="content-grid">
        <n-grid-item>
          <n-card :bordered="false" title="威胁监控策略" class="section-card">
            <n-form :model="threatForm" label-placement="top">
              <n-grid cols="1 s:2" responsive="screen" :x-gap="16">
                <n-grid-item>
                  <n-form-item label="总开关">
                    <n-radio-group v-model:value="threatForm.enabled">
                      <n-space>
                        <n-radio :value="true">开启</n-radio>
                        <n-radio :value="false">关闭</n-radio>
                      </n-space>
                    </n-radio-group>
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="未知接口监控">
                    <n-radio-group v-model:value="threatForm.monitorUnknownEndpoints">
                      <n-space>
                        <n-radio :value="true">开启</n-radio>
                        <n-radio :value="false">关闭</n-radio>
                      </n-space>
                    </n-radio-group>
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="全局窗口毫秒数">
                    <n-input-number v-model:value="threatForm.globalWindowMs" :min="1000" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="全局窗口限制">
                    <n-input-number v-model:value="threatForm.globalWindowLimit" :min="1" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="接口窗口毫秒数">
                    <n-input-number v-model:value="threatForm.endpointWindowMs" :min="1000" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="接口窗口限制">
                    <n-input-number v-model:value="threatForm.endpointWindowLimit" :min="1" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="自动拉黑秒数">
                    <n-input-number v-model:value="threatForm.autoBlockSeconds" :min="0" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="403 自动拉黑阈值">
                    <n-input-number
                      v-model:value="threatForm.auth403AutoBlockThreshold"
                      :min="1"
                      class="full-width"
                    />
                  </n-form-item>
                </n-grid-item>
              </n-grid>
            </n-form>
          </n-card>
        </n-grid-item>

        <n-grid-item>
          <n-card :bordered="false" title="设备信誉策略" class="section-card">
            <n-form :model="threatForm" label-placement="top">
              <n-grid cols="1 s:2" responsive="screen" :x-gap="16">
                <n-grid-item>
                  <n-form-item label="设备信誉引擎">
                    <n-radio-group v-model:value="threatForm.deviceRiskEnabled">
                      <n-space>
                        <n-radio :value="true">开启</n-radio>
                        <n-radio :value="false">关闭</n-radio>
                      </n-space>
                    </n-radio-group>
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="触发图片验证码风险阈值">
                    <n-input-number
                      v-model:value="threatForm.deviceRiskCaptchaScoreThreshold"
                      :min="1"
                      class="full-width"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="设备封禁风险阈值">
                    <n-input-number
                      v-model:value="threatForm.deviceRiskBlockScoreThreshold"
                      :min="1"
                      class="full-width"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="新设备附加分">
                    <n-input-number v-model:value="threatForm.deviceRiskNewDeviceScore" :min="0" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="切换 IP 附加分">
                    <n-input-number v-model:value="threatForm.deviceRiskIpDriftScore" :min="0" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="切换浏览器附加分">
                    <n-input-number v-model:value="threatForm.deviceRiskUaDriftScore" :min="0" class="full-width" />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="多账号切换附加分">
                    <n-input-number
                      v-model:value="threatForm.deviceRiskMultiAccountScore"
                      :min="0"
                      class="full-width"
                    />
                  </n-form-item>
                </n-grid-item>
                <n-grid-item>
                  <n-form-item label="单次失败附加分">
                    <n-input-number v-model:value="threatForm.deviceRiskFailurePenalty" :min="1" class="full-width" />
                  </n-form-item>
                </n-grid-item>
              </n-grid>
            </n-form>
          </n-card>
        </n-grid-item>
      </n-grid>
    </template>
  </div>
</template>

<script lang="ts" setup>
  import { computed, onMounted, reactive, ref } from 'vue';
  import { useMessage } from 'naive-ui';
  import {
    getSecurityConsoleConfig,
    refreshThreatCache,
    updateThreatConfig,
    type ThreatConfig,
  } from '@/api/system/security';
  import { usePermission } from '@/hooks/auth/usePermission';
  import { useUserStore } from '@/store/modules/user';

  const message = useMessage();
  const { hasPermission } = usePermission();
  const userStore = useUserStore();

  const savingThreat = ref(false);
  const backendMissing = ref(false);
  const backendMissingMessage = ref('');

  const threatForm = reactive<Partial<ThreatConfig>>({
    enabled: true,
    monitorUnknownEndpoints: true,
    trustForwardHeaders: true,
    captureBodySample: true,
    maxInspectBodyBytes: 4096,
    globalWindowMs: 10000,
    globalWindowLimit: 300,
    endpointWindowMs: 10000,
    endpointWindowLimit: 120,
    autoBlockSeconds: 600,
    autoBlockMultiplier: 3,
    authFeedbackWindowMs: 60000,
    auth401FeedbackThreshold: 8,
    auth403FeedbackThreshold: 5,
    auth403AutoBlockThreshold: 12,
    eventQueueCapacity: 4096,
    blacklistQueueCapacity: 1024,
    deviceRiskEnabled: true,
    deviceRiskCaptchaScoreThreshold: 45,
    deviceRiskBlockScoreThreshold: 90,
    deviceRiskNewDeviceScore: 8,
    deviceRiskIpDriftScore: 24,
    deviceRiskUaDriftScore: 24,
    deviceRiskMultiAccountScore: 32,
    deviceRiskFailurePenalty: 8,
    deviceRiskAccountSwitchWindowMs: 900000,
    deviceRiskAccountSwitchThreshold: 2,
  });

  const isSuperAdmin = computed(() =>
    (userStore.getUserInfo?.roles || []).some((role) => String(role).toUpperCase() === 'SUPER_ADMIN')
  );
  const canReadSecurityCenter = computed(
    () => hasPermission('security:settings:read') || hasPermission('threat:admin:read') || isSuperAdmin.value
  );
  const canManageThreat = computed(() => hasPermission('threat:admin:manage') || isSuperAdmin.value);

  function markBackendMissing(error: any) {
    const status = error?.status || error?.response?.status || error?.cause?.status;
    const errorText = String(error?.message || error || '');
    if (status === 404 || errorText.includes('404')) {
      backendMissing.value = true;
      backendMissingMessage.value = '当前后端实例未包含安全中心接口。请确认后端已重启到最新代码。';
      return true;
    }
    return false;
  }

  async function loadOverview() {
    if (!canReadSecurityCenter.value) {
      return;
    }
    backendMissing.value = false;
    backendMissingMessage.value = '';
    const configRes = await getSecurityConsoleConfig();
    const config = configRes.result;
    if (config?.threatDetection) {
      Object.assign(threatForm, config.threatDetection);
    }
  }

  async function submitThreatConfig() {
    if (!canManageThreat.value) {
      return;
    }
    savingThreat.value = true;
    try {
      await updateThreatConfig(threatForm);
      message.success('异常监控配置已更新');
      await loadOverview();
    } finally {
      savingThreat.value = false;
    }
  }

  async function handleRefreshThreatCache() {
    await refreshThreatCache();
    message.success('安全缓存已刷新');
    await loadOverview();
  }

  onMounted(() => {
    void loadOverview().catch((error) => {
      if (markBackendMissing(error)) {
        message.error('安全中心接口不存在，请重启后端并确认已更新到最新代码');
      }
    });
  });
</script>

<style lang="less" scoped>
  .settings-page {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .hero-card,
  .section-card,
  .summary-card {
    border-radius: 16px;
  }

  .hero-card {
    display: flex;
    justify-content: space-between;
    gap: 20px;
    padding: 8px;
    background:
      radial-gradient(circle at top left, rgba(59, 130, 246, 0.18), transparent 38%),
      linear-gradient(135deg, #f8fbff 0%, #eef6ff 48%, #f9fcff 100%);
  }

  .hero-copy {
    max-width: 760px;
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
    font-size: 30px;
    line-height: 1.15;
    color: #0f172a;
  }

  .hero-actions,
  .page-alert {
    display: flex;
    gap: 12px;
    flex-wrap: wrap;
  }

  .summary-card {
    min-height: 148px;
    background: linear-gradient(180deg, #f8fbff 0%, #ffffff 100%);
  }

  .summary-label {
    color: #64748b;
    font-size: 14px;
  }

  .summary-value {
    margin-top: 18px;
    font-size: 36px;
    font-weight: 700;
    color: #0f172a;
  }

  .summary-note {
    margin-top: 10px;
    color: #94a3b8;
  }

  .full-width {
    width: 100%;
  }

  @media (max-width: 768px) {
    .hero-card {
      flex-direction: column;
    }
  }
</style>
