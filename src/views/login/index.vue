<template>
  <div class="view-account">
    <div class="view-account-header"></div>
    <div class="view-account-background">
      <div class="line line-1"></div>
      <div class="line line-2"></div>
      <div class="line line-3"></div>
      <div class="square square-1"></div>
      <div class="square square-2"></div>
      <div class="triangle"></div>
      <div class="wave wave-1"></div>
      <div class="wave wave-2"></div>
      <div class="wave wave-3"></div>
    </div>
    <div class="view-account-container animate__animated animate__fadeInDown">
      <div class="view-account-top">
        <div class="view-account-top-logo">
          <img :src="websiteConfig.loginImage" alt="" />
        </div>
        <div class="view-account-top-desc">{{ websiteConfig.loginDesc }}</div>
      </div>
      <div class="view-account-form">
        <h2 class="view-account-title">账号登录</h2>
        <div class="login-welcome">欢迎回来，请登录您的账号</div>
        <n-form
          ref="formRef"
          label-placement="left"
          size="large"
          :model="formInline"
          :rules="rules"
          class="login-form"
          @submit.prevent="handleSubmit"
        >
          <n-form-item path="username" class="username-item">
            <n-input
              v-model:value="formInline.username"
              placeholder="请输入用户名"
              class="login-input"
              @blur="refreshCaptchaOnBlur"
            >
              <template #prefix>
                <n-icon size="18" color="#808695">
                  <PersonOutline />
                </n-icon>
              </template>
            </n-input>
          </n-form-item>
          <n-form-item path="password" class="password-item">
            <n-input
              v-model:value="formInline.password"
              type="password"
              showPasswordOn="click"
              placeholder="请输入密码"
              class="login-input"
            >
              <template #prefix>
                <n-icon size="18" color="#808695">
                  <LockClosedOutline />
                </n-icon>
              </template>
            </n-input>
          </n-form-item>
          <n-form-item v-if="captchaState.required" path="captchaCode" class="captcha-item">
            <div class="captcha-wrapper">
              <n-input v-model:value="formInline.captchaCode" placeholder="请输入验证码" class="login-input" />
              <button type="button" class="captcha-preview" @click="refreshCaptcha">
                <img :src="captchaState.svg" alt="captcha" />
              </button>
            </div>
          </n-form-item>
          <n-alert
            v-if="captchaState.deviceRiskEnabled && (captchaState.deviceRiskScore >= 20 || captchaState.blockLogin || captchaState.challengeMessage)"
            class="risk-alert"
            :type="captchaState.blockLogin ? 'error' : 'warning'"
          >
            <div class="risk-title">
              当前设备风险分 {{ captchaState.deviceRiskScore }} / 风险等级 {{ captchaState.riskLevel || 'LOW' }}
            </div>
            <div v-if="captchaState.challengeMessage" class="risk-message">{{ captchaState.challengeMessage }}</div>
            <div v-if="captchaState.riskReasons.length" class="risk-message">
              命中规则：{{ captchaState.riskReasons.join('、') }}
            </div>
          </n-alert>
          <n-form-item class="default-color remember-forgot">
            <div class="flex-between-wrapper">
              <div class="left">
                <n-checkbox v-model:checked="autoLogin">自动登录</n-checkbox>
              </div>
            </div>
          </n-form-item>
          <n-form-item>
            <n-button 
              type="primary" 
              @click="handleSubmit" 
              attr-type="button"
              size="large" 
              :loading="loading" 
              block
              class="login-button"
            >
              登录
            </n-button>
          </n-form-item>
        </n-form>
      </div>
    </div>
  </div>
</template>

<script lang="ts" setup>
  import { reactive, ref, onMounted } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { useUserStore } from '@/store/modules/user';
  import { useMessage } from 'naive-ui';
  import { ResultEnum } from '@/enums/httpEnum';
  import { PersonOutline, LockClosedOutline } from '@vicons/ionicons5';
  import { PageEnum } from '@/enums/pageEnum';
  import { websiteConfig } from '@/config/website.config';
  import { ensureBrowserFingerprint } from '@/utils/browserFingerprint';
  import { getLoginCaptcha } from '@/api/system/user';

  /** 触发验证码的失败次数阈值（与后端 CAPTCHA_THRESHOLD = 5 保持一致） */
  const CAPTCHA_LOCAL_THRESHOLD = 5;

  interface FormState {
    username: string;
    password: string;
    captchaToken?: string;
    captchaCode?: string;
    browserFingerprint?: string;
  }

  const formRef = ref();
  const message = useMessage();
  const loading = ref(false);
  const autoLogin = ref(true);
  const LOGIN_NAME = PageEnum.BASE_LOGIN_NAME;

  /**
   * 客户端本地失败计数器。
   * 不依赖后端状态，避免以下问题：
   *  1. username blur 触发 refreshCaptcha 时后端 30 分钟缓存已过期 → 服务端返回 false → 前端隐藏验证码
   *  2. 不同 username 大小写导致服务端 key 不一致
   */
  const localFailureCount = ref(0);

  const formInline = reactive({
    username: '',
    password: '',
    captchaCode: '',
  });
  const captchaState = reactive({
    required: false,
    token: '',
    svg: '',
    failureCount: 0,
    deviceRiskEnabled: false,
    deviceRiskScore: 0,
    riskLevel: 'LOW',
    riskReasons: [] as string[],
    blockLogin: false,
    challengeMessage: '',
    trustedBrowser: false,
  });

  const rules = {
    username: { required: true, message: '请输入用户名', trigger: 'blur' },
    password: { required: true, message: '请输入密码', trigger: 'blur' },
    captchaCode: { required: false, message: '请输入验证码', trigger: 'blur' },
  };

  const userStore = useUserStore();
  const router = useRouter();
  const route = useRoute();

  /**
   * 将服务端返回的验证码/风险信息同步到本地状态。
   *
   * @param payload 来自登录失败响应或 captcha 接口的 result 对象
   * @param allowHide 是否允许隐藏验证码（默认 true）
   *   设为 false 时：即使服务端返回 captchaRequired=false，若本地计数已达阈值也不隐藏
   */
  function applyChallengePayload(payload?: any, allowHide = true) {
    const serverRequiresCaptcha = Boolean(payload?.captchaRequired);
    // 本地计数已达阈值时强制显示验证码，防止因服务端缓存过期而意外隐藏
    const forceShowCaptcha = localFailureCount.value >= CAPTCHA_LOCAL_THRESHOLD;
    const shouldShowCaptcha = serverRequiresCaptcha || forceShowCaptcha;

    if (!allowHide && captchaState.required && !serverRequiresCaptcha) {
      // Blur 触发时：如果验证码已经在显示中，且服务端返回不需要，
      // 只更新风险信息，不隐藏验证码（本地计数已超阈值，等待用户完成验证）
      if (payload) {
        captchaState.deviceRiskEnabled = Boolean(payload.deviceRiskEnabled);
        captchaState.deviceRiskScore = payload.deviceRiskScore || 0;
        captchaState.riskLevel = payload.riskLevel || captchaState.riskLevel;
        captchaState.riskReasons = Array.isArray(payload.riskReasons) ? payload.riskReasons : captchaState.riskReasons;
        captchaState.blockLogin = Boolean(payload.blockLogin);
        captchaState.challengeMessage = payload.challengeMessage || captchaState.challengeMessage;
      }
      return;
    }

    captchaState.required = shouldShowCaptcha;
    // 仅在服务端明确返回验证码图片时才更新 token/svg（本地强制显示时不覆盖现有 token）
    if (serverRequiresCaptcha) {
      captchaState.token = payload?.captchaToken || '';
      captchaState.svg = payload?.captchaSvg
        ? `data:image/svg+xml;utf8,${encodeURIComponent(payload.captchaSvg)}`
        : '';
    }
    captchaState.failureCount = payload?.failureCount || localFailureCount.value;
    captchaState.deviceRiskEnabled = Boolean(payload?.deviceRiskEnabled);
    captchaState.deviceRiskScore = payload?.deviceRiskScore || 0;
    captchaState.riskLevel = payload?.riskLevel || 'LOW';
    captchaState.riskReasons = Array.isArray(payload?.riskReasons) ? payload.riskReasons : [];
    captchaState.blockLogin = Boolean(payload?.blockLogin);
    captchaState.challengeMessage = payload?.challengeMessage || '';
    captchaState.trustedBrowser = Boolean(payload?.trustedBrowser);
    if (!captchaState.required) {
      formInline.captchaCode = '';
    }
  }

  function notifyLoginFailure(messageText?: string) {
    const text = messageText || '登录失败';
    if (text.includes('验证码') || text.includes('连续失败次数过多')) {
      message.warning(text);
      return;
    }
    message.error(text);
  }

  /**
   * 主动从服务端刷新验证码状态（重新拉取图片）。
   * 当本地失败次数已达阈值且验证码正在显示时，只更新图片（不隐藏）。
   */
  async function refreshCaptcha() {
    const browserFingerprint = await ensureBrowserFingerprint();
    const response = await getLoginCaptcha(formInline.username || undefined, browserFingerprint || undefined);
    applyChallengePayload(response.result);
  }

  /**
   * 由 username input blur 触发的刷新。
   * 使用 allowHide=false 避免在失败次数达阈值后，blur 事件意外隐藏验证码。
   */
  async function refreshCaptchaOnBlur() {
    try {
      const browserFingerprint = await ensureBrowserFingerprint();
      const response = await getLoginCaptcha(formInline.username || undefined, browserFingerprint || undefined);
      applyChallengePayload(response.result, false);
    } catch {
      // blur 触发的刷新失败不影响主流程，静默忽略
    }
  }

  const handleSubmit = async () => {
    formRef.value.validate(async (errors) => {
      if (!errors) {
        const { username, password, captchaCode } = formInline;
        loading.value = true;
        try {
          const browserFingerprint = await ensureBrowserFingerprint();
          const params: FormState = {
            username,
            password,
            captchaCode: captchaState.required ? captchaCode : undefined,
            captchaToken: captchaState.required ? captchaState.token : undefined,
            browserFingerprint,
          };
          const { code, message: msg, result } = await userStore.login(params);
          message.destroyAll();
          if (code == ResultEnum.SUCCESS) {
            // 登录成功：重置本地计数、清空验证码状态
            localFailureCount.value = 0;
            const toPath = decodeURIComponent((route.query?.redirect || '/') as string);
            message.success('登录成功，即将进入系统');
            applyChallengePayload();
            formInline.captchaCode = '';
            if (route.name === LOGIN_NAME) {
              router.replace('/');
            } else router.replace(toPath);
          } else {
            // 登录失败：累加本地计数，应用服务端返回的验证码信息
            localFailureCount.value++;
            applyChallengePayload(result);

            // 若已达阈值但服务端没有返回验证码图片（可能 token 为空），主动拉取一次
            if (localFailureCount.value >= CAPTCHA_LOCAL_THRESHOLD && !captchaState.token) {
              try {
                await refreshCaptcha();
              } catch {
                // 静默失败，不影响错误提示
              }
            }
            notifyLoginFailure(msg);
          }
        } catch (error: any) {
          message.destroyAll();
          // 兼容多种 Alova 错误格式提取 result
          const responsePayload =
            error?.response?.data?.result ?? error?.data?.result ?? error?.result ?? undefined;
          localFailureCount.value++;
          applyChallengePayload(responsePayload);

          // 若已达阈值但验证码 token 为空，主动拉取
          if (localFailureCount.value >= CAPTCHA_LOCAL_THRESHOLD && !captchaState.token) {
            try {
              await refreshCaptcha();
            } catch {
              // 静默失败
            }
          }
          notifyLoginFailure(error?.message || '登录失败，请稍后重试');
        } finally {
          loading.value = false;
        }
      } else {
        message.error('请填写完整的用户名和密码');
      }
    });
  };

  onMounted(() => {
    void ensureBrowserFingerprint();
    void refreshCaptcha();
    setTimeout(() => {
      const usernameInput = document.querySelector('input[placeholder="请输入用户名"]');
      if (usernameInput) {
        (usernameInput as HTMLElement).focus();
      }
    }, 500);
  });
</script>

<style lang="less" scoped>
  .view-account {
    display: flex;
    flex-direction: column;
    height: 100vh;
    overflow: auto;
    background-color: #f0f2f5;
    background: linear-gradient(140deg, #e8f1fa, #c2d9ec, #a1c3e0, #80aed3);
    position: relative;
    
    &::before {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI2MCIgaGVpZ2h0PSI2MCI+CiAgPGNpcmNsZSBjeD0iMTAiIGN5PSIxMCIgcj0iMiIgZmlsbD0icmdiYSg0NSwgMTQwLCAyNDAsIDAuMSkiIC8+Cjwvc3ZnPg==');
      opacity: 0.6;
      z-index: 0;
    }
    
    &::after {
      content: '';
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background-image: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSIxMDAiIGhlaWdodD0iMTAwIj4KICA8cmVjdCB4PSI1MCIgeT0iNTAiIHdpZHRoPSIxMCIgaGVpZ2h0PSIxMCIgdHJhbnNmb3JtPSJyb3RhdGUoNDUgNTUgNTUpIiBmaWxsPSJyZ2JhKDQ1LCAxNDAsIDI0MCwgMC4wNSkiIC8+Cjwvc3ZnPg==');
      opacity: 0.8;
      z-index: 0;
    }

    &-container {
      padding: 32px 40px 20px;
      max-width: 580px;
      min-width: 460px;
      margin: 0 auto;
      background-color: #fff;
      border-radius: 12px;
      box-shadow: 0 15px 35px rgba(0, 0, 0, 0.1);
      margin-top: 10vh;
      position: relative;
      backdrop-filter: blur(10px);
      background: rgba(255, 255, 255, 0.95);
      border: 1px solid rgba(255, 255, 255, 0.18);
      transition: all 0.3s ease;
      
      &:hover {
        box-shadow: 0 20px 40px rgba(0, 0, 0, 0.15);
        transform: translateY(-5px);
      }
      
      // 移除圆形装饰元素
      
      @keyframes float {
        0% {
          transform: translateY(0px);
        }
        50% {
          transform: translateY(-10px);
        }
        100% {
          transform: translateY(0px);
        }
      }
    }

    &-title {
      text-align: center;
      font-size: 22px;
      font-weight: 500;
      color: #333;
      margin-bottom: 8px;
      position: relative;
      
      &::after {
        content: '';
        position: absolute;
        bottom: -10px;
        left: 50%;
        transform: translateX(-50%);
        width: 40px;
        height: 2px;
        background: linear-gradient(to right, #2d8cf0, #0081ff);
        border-radius: 2px;
      }
    }
    
    .login-welcome {
      text-align: center;
      font-size: 14px;
      color: #606266;
      margin-bottom: 30px;
      margin-top: 20px;
    }

    &-top {
      padding: 10px 0;
      text-align: center;

      &-logo {
        margin-bottom: 8px;
        display: flex;
        justify-content: center;
        
        img {
          height: 60px;
        }
      }

      &-desc {
        font-size: 14px;
        color: #606266;
      }
    }

    &-other {
      width: 100%;
      display: flex;
      align-items: center;
    }

    .default-color {
      color: #515a6e;

      .ant-checkbox-wrapper {
        color: #515a6e;
      }
    }

    .login-button {
      margin-top: 10px;
      height: 42px;
      font-size: 16px;
      border-radius: 4px;
      transition: all 0.3s;
      position: relative;
      overflow: hidden;
      
      &:hover {
        transform: translateY(-1px);
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.09);
      }
      
      &::after {
        content: '';
        position: absolute;
        top: 50%;
        left: 50%;
        width: 5px;
        height: 5px;
        background: rgba(255, 255, 255, 0.5);
        opacity: 0;
        border-radius: 100%;
        transform: scale(1, 1) translate(-50%);
        transform-origin: 50% 50%;
      }
      
      &:focus:not(:active)::after {
        animation: ripple 1s ease-out;
      }
      
      @keyframes ripple {
        0% {
          transform: scale(0, 0);
          opacity: 0.5;
        }
        20% {
          transform: scale(25, 25);
          opacity: 0.3;
        }
        100% {
          opacity: 0;
          transform: scale(40, 40);
        }
      }
    }
    
    .remember-forgot {
      margin-bottom: 5px;
      
      .flex-between-wrapper {
        display: flex;
        justify-content: space-between;
        align-items: center;
        width: 100%;
      }
      
      .right {
        text-align: right;
      }
    }
    
    .forgot-link {
      color: #606266;
      transition: all 0.2s;
      
      &:hover {
        color: #2d8cf0;
      }
    }

    .social-login {
      display: flex;
      margin-left: 16px;
    }

    .social-icon {
      display: flex;
      justify-content: center;
      align-items: center;
      width: 36px;
      height: 36px;
      border-radius: 50%;
      margin-right: 12px;
      transition: all 0.3s;
      background-color: rgba(144, 147, 153, 0.1);
      
      &:hover {
        background-color: rgba(45, 140, 240, 0.2);
        transform: scale(1.1);
        
        :deep(svg) {
          color: #2d8cf0 !important;
        }
      }
    }

    .register-link {
      color: #2d8cf0;
      transition: all 0.3s;
      
      &:hover {
        color: #57a3f3;
        text-decoration: underline;
      }
    }
    
    .login-form {
      :deep(.n-form-item-feedback-wrapper) {
        min-height: 18px;
      }
      
      :deep(.n-input) {
        border-radius: 4px;
      }
      
      padding: 0;
    }
    
    .login-input {
      :deep(.n-input__input-el) {
        padding-left: 5px;
      }
      
      :deep(.n-input-wrapper) {
        transition: all 0.3s ease;
      }
      
      &:hover {
        :deep(.n-input-wrapper) {
          box-shadow: 0 0 0 1px rgba(45, 140, 240, 0.2);
        }
      }
    }
    
    .username-item, .password-item, .captcha-item {
      margin-bottom: 24px;
    }

    .risk-alert {
      margin-bottom: 24px;
    }

    .risk-title {
      font-weight: 600;
      margin-bottom: 6px;
    }

    .risk-message {
      font-size: 13px;
      line-height: 1.6;
    }

    .captcha-wrapper {
      display: grid;
      width: 100%;
      grid-template-columns: minmax(0, 1fr) 132px;
      gap: 12px;
      align-items: center;
    }

    .captcha-preview {
      width: 132px;
      height: 44px;
      border: 1px solid rgba(148, 163, 184, 0.35);
      border-radius: 10px;
      overflow: hidden;
      background: #f8fbff;
      padding: 0;
      cursor: pointer;
    }

    .captcha-preview img {
      display: block;
      width: 100%;
      height: 100%;
      object-fit: cover;
    }
    
    .other-text {
      padding-left: 5px;
    }
    
    .other-item {
      margin-bottom: 0;
    }
  }

  @media (min-width: 768px) {
    .view-account {
      background-image: url('../../assets/images/login.svg'), 
                        radial-gradient(circle at 10% 20%, rgba(100, 149, 237, 0.25) 0%, rgba(65, 105, 225, 0.2) 40%, rgba(30, 144, 255, 0.1) 90%);
      background-repeat: no-repeat;
      background-position: 50%;
      background-size: cover;
      position: relative;
      
      &::before {
        content: '';
        position: absolute;
        top: 0;
        left: 0;
        right: 0;
        bottom: 0;
        background: linear-gradient(135deg, rgba(45, 140, 240, 0.1), rgba(45, 140, 240, 0.05));
        backdrop-filter: blur(10px);
        z-index: 0;
      }
      
      &::after {
        content: '';
        position: absolute;
        width: 100%;
        height: 100%;
        top: 0;
        left: 0;
        background-image: url('data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciPgo8ZGVmcz4KICA8cGF0dGVybiBpZD0icGF0dGVybiIgeD0iMCIgeT0iMCIgd2lkdGg9IjYwIiBoZWlnaHQ9IjYwIiBwYXR0ZXJuVW5pdHM9InVzZXJTcGFjZU9uVXNlIiBwYXR0ZXJuVHJhbnNmb3JtPSJyb3RhdGUoNDUpIj4KICAgIDxjaXJjbGUgY3g9IjMwIiBjeT0iMzAiIHI9IjEuNSIgZmlsbD0icmdiYSg0NSwgMTQwLCAyNDAsIDAuMikiIC8+CiAgPC9wYXR0ZXJuPgo8L2RlZnM+CjxyZWN0IHdpZHRoPSIxMDAlIiBoZWlnaHQ9IjEwMCUiIGZpbGw9InVybCgjcGF0dGVybikiIC8+Cjwvc3ZnPg==');
        opacity: 0.3;
        z-index: 0;
        pointer-events: none;
      }
      
      &-container {
        margin-top: 15vh;
        z-index: 1;
        position: relative;
      }
    }
  }

  @media (max-height: 650px) {
    .view-account-container {
      margin-top: 5vh;
    }
  }
  
  .view-account-background {
    position: absolute;
    width: 100%;
    height: 100%;
    top: 0;
    left: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 0;
    
    .line {
      position: absolute;
      background: linear-gradient(90deg, rgba(45, 140, 240, 0.2), rgba(0, 129, 255, 0.1));
      
      &-1 {
        width: 300px;
        height: 2px;
        top: 15%;
        right: 5%;
        transform: rotate(-30deg);
        animation: pulse 8s ease-in-out infinite;
      }
      
      &-2 {
        width: 200px;
        height: 2px;
        bottom: 20%;
        left: 10%;
        transform: rotate(45deg);
        animation: pulse 6s ease-in-out infinite 1s;
      }
      
      &-3 {
        width: 150px;
        height: 2px;
        top: 40%;
        left: 5%;
        transform: rotate(-15deg);
        animation: pulse 7s ease-in-out infinite 2s;
      }
    }
    
    .square {
      position: absolute;
      
      &-1 {
        width: 80px;
        height: 80px;
        top: 10%;
        left: 15%;
        background: linear-gradient(45deg, rgba(45, 140, 240, 0.15), rgba(0, 129, 255, 0.05));
        transform: rotate(30deg);
        animation: rotate 15s linear infinite;
      }
      
      &-2 {
        width: 60px;
        height: 60px;
        bottom: 15%;
        right: 10%;
        border: 2px solid rgba(45, 140, 240, 0.1);
        background: transparent;
        animation: rotate 12s linear infinite reverse;
      }
    }
    
    .triangle {
      position: absolute;
      bottom: 30%;
      right: 20%;
      width: 0;
      height: 0;
      border-left: 50px solid transparent;
      border-right: 50px solid transparent;
      border-bottom: 80px solid rgba(45, 140, 240, 0.08);
      animation: float 10s ease-in-out infinite;
    }
    
    @keyframes pulse {
      0% {
        opacity: 0.3;
      }
      50% {
        opacity: 0.6;
      }
      100% {
        opacity: 0.3;
      }
    }
    
    @keyframes rotate {
      0% {
        transform: rotate(0deg);
      }
      100% {
        transform: rotate(360deg);
      }
    }
    
    .wave {
      position: absolute;
      opacity: 0.3;
      transform-origin: bottom left;
      
      &-1 {
        bottom: 0;
        left: 0;
        width: 100%;
        height: 120px;
        background: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDQwIDMyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZmlsbD0icmdiYSg0NSwgMTQwLCAyNDAsIDAuMikiIGQ9Ik0wLDMyMEMwLDI0MCA0MCwxNjAgODAsMTYwQzEyMCwxNjAgMTYwLDI0MCAyMDAsMjQwQzI0MCwyNDAgMjgwLDE2MCAzMjAsMTYwQzM2MCwxNjAgNDAwLDI0MCA0NDAsMjQwQzQ4MCwyNDAgNTIwLDE2MCA1NjAsMTYwQzYwMCwxNjAgNjQwLDI0MCA2ODAsMjQwQzcyMCwyNDAgNzYwLDE2MCA4MDAsMTYwQzg0MCwxNjAgODgwLDI0MCA5MjAsMjQwQzk2MCwyNDAgMTAwMCwxNjAgMTA0MCwxNjBDMTA4MCwxNjAgMTEyMCwyNDAgMTE2MCwyNDBDMTIwMCwyNDAgMTI0MCwxNjAgMTI4MCwxNjBDMTMyMCwxNjAgMTM2MCwyNDAgMTQwMCwyNDBDMTQ0MCwyNDAgMTQ0MCwxNjAgMTQ0MCwxNjBMMTQ0MCwzMjBMMCwzMjBaIj48L3BhdGg+PC9zdmc+');
        background-size: 100% 120px;
        animation: wave-left-to-right 15s ease-in-out infinite;
        transform: rotate(-2deg);
      }
      
      &-2 {
        bottom: 0;
        left: 0;
        width: 100%;
        height: 100px;
        background: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDQwIDMyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZmlsbD0icmdiYSg0NSwgMTQwLCAyNDAsIDAuMTUpIiBkPSJNMCwzMjBDMCwyNDAgNjAsMTgwIDEyMCwxODBDMTgwLDE4MCAyNDAsMjQwIDMwMCwyNDBDMzYwLDI0MCA0MjAsMTgwIDQ4MCwxODBDNTQwLDE4MCA2MDAsMjQwIDY2MCwyNDBDNzIwLDI0MCA3ODAsMTgwIDg0MCwxODBDOTAwLDE4MCA5NjAsMjQwIDEwMjAsMjQwQzEwODAsMjQwIDExNDAsMTgwIDEyMDAsMTgwQzEyNjAsMTgwIDEzMjAsMjQwIDEzODAsMjQwQzE0NDAsMjQwIDE0NDAsMTgwIDE0NDAsMTgwTDE0NDAsMzIwTDAsMzIwWiI+PC9wYXRoPjwvc3ZnPg==');
        background-size: 100% 100px;
        animation: wave-left-to-right 18s ease-in-out infinite;
        animation-delay: -5s;
        transform: rotate(-1deg);
      }
      
      &-3 {
        bottom: 0;
        left: 0;
        width: 100%;
        height: 80px;
        background: url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHZpZXdCb3g9IjAgMCAxNDQwIDMyMCIgcHJlc2VydmVBc3BlY3RSYXRpbz0ibm9uZSI+PHBhdGggZmlsbD0icmdiYSg0NSwgMTQwLCAyNDAsIDAuMSkiIGQ9Ik0wLDMyMEMwLDI2MCAzMCwyMDAgNjAsMjAwQzkwLDIwMCAxMjAsMjYwIDE1MCwyNjBDMTgwLDI2MCAyMTAsMjAwIDI0MCwyMDBDMjcwLDIwMCAzMDAsMjYwIDMzMCwyNjBDMzYwLDI2MCAzOTAsMjAwIDQyMCwyMDBDNDUwLDIwMCA0ODAsMjYwIDUxMCwyNjBDNTQwLDI2MCA1NzAsMjAwIDYwMCwyMDBDNjMwLDIwMCA2NjAsMjYwIDY5MCwyNjBDNzIwLDI2MCA3NTAsMjAwIDc4MCwyMDBDODEwLDIwMCA4NDAsMjYwIDg3MCwyNjBDOTAwLDI2MCA5MzAsMjAwIDk2MCwyMDBDOTkwLDIwMCAxMDIwLDI2MCAxMDUwLDI2MEMxMDgwLDI2MCAxMTEwLDIwMCAxMTQwLDIwMEMxMTcwLDIwMCAxMjAwLDI2MCAxMjMwLDI2MEMxMjYwLDI2MCAxMjkwLDIwMCAxMzIwLDIwMEMxMzUwLDIwMCAxMzgwLDI2MCAxNDEwLDI2MEMxNDQwLDI2MCAxNDQwLDIwMCAxNDQwLDIwMEwxNDQwLDMyMEwwLDMyMFoiPjwvcGF0aD48L3N2Zz4=');
        background-size: 100% 80px;
        animation: wave-left-to-right 20s ease-in-out infinite;
        animation-delay: -2s;
      }
    }
    
    @keyframes wave-left-to-right {
      0% {
        background-position-x: 0;
        background-position-y: 100%;
      }
      50% {
        background-position-x: 720px;
        background-position-y: 50%;
      }
      100% {
        background-position-x: 1440px;
        background-position-y: 0%;
      }
    }
    
    @keyframes float {
      0% {
        transform: translateY(0);
      }
      50% {
        transform: translateY(-15px);
      }
      100% {
        transform: translateY(0);
      }
    }
  }
</style>
