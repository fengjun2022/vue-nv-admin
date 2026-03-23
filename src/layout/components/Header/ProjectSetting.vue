<template>
  <n-drawer v-model:show="show" :width="360" placement="right">
    <n-drawer-content title="系统配置" closable>
      <div class="setting-panel">
        <section class="setting-group">
          <div class="setting-group-title">布局模式</div>
          <div class="setting-field">
            <label>导航布局</label>
            <n-select v-model:value="projectStore.navMode" :options="navModeOptions" />
          </div>
          <div class="setting-field">
            <label>导航风格</label>
            <n-select v-model:value="projectStore.navTheme" :options="navThemeOptions" />
          </div>
          <div class="setting-row">
            <span>固定顶部</span>
            <n-switch v-model:value="projectStore.headerSetting.fixed" />
          </div>
        </section>

        <section class="setting-group">
          <div class="setting-group-title">显示模式</div>
          <div class="setting-row">
            <span>深色模式</span>
            <n-switch v-model:value="designStore.darkTheme" />
          </div>
          <div class="setting-row">
            <span>页面动画</span>
            <n-switch v-model:value="projectStore.isPageAnimate" />
          </div>
          <div class="setting-field">
            <label>动画类型</label>
            <n-select
              v-model:value="projectStore.pageAnimateType"
              :disabled="!projectStore.isPageAnimate"
              :options="pageAnimateOptions"
            />
          </div>
        </section>

        <section class="setting-group">
          <div class="setting-group-title">导航设置</div>
          <div class="setting-row">
            <span>显示面包屑</span>
            <n-switch v-model:value="projectStore.crumbsSetting.show" />
          </div>
          <div class="setting-row">
            <span>显示图标</span>
            <n-switch v-model:value="projectStore.crumbsSetting.showIcon" />
          </div>
          <div class="setting-row">
            <span>显示刷新</span>
            <n-switch v-model:value="projectStore.headerSetting.isReload" />
          </div>
          <div class="setting-field">
            <label>侧边栏宽度</label>
            <n-input-number
              v-model:value="projectStore.menuSetting.menuWidth"
              :min="180"
              :max="320"
              :step="10"
              style="width: 100%"
            />
          </div>
          <div class="setting-field">
            <label>收起宽度</label>
            <n-input-number
              v-model:value="projectStore.menuSetting.minMenuWidth"
              :min="56"
              :max="100"
              :step="4"
              style="width: 100%"
            />
          </div>
        </section>

        <section class="setting-group">
          <div class="setting-group-title">主题色</div>
          <div class="theme-grid">
            <button
              v-for="color in designStore.appThemeList"
              :key="color"
              :aria-label="`theme-${color}`"
              class="theme-swatch"
              :class="{ active: designStore.appTheme === color }"
              :style="{ backgroundColor: color }"
              type="button"
              @click="designStore.appTheme = color"
            />
          </div>
        </section>
      </div>
    </n-drawer-content>
  </n-drawer>
</template>

<script lang="ts" setup>
  import { ref } from 'vue';
  import { useDesignSettingStore } from '@/store/modules/designSetting';
  import { useProjectSettingStore } from '@/store/modules/projectSetting';

  const show = ref(false);
  const designStore = useDesignSettingStore();
  const projectStore = useProjectSettingStore();

  const navModeOptions = [
    { label: '左侧菜单', value: 'vertical' },
    { label: '顶部菜单', value: 'horizontal' },
    { label: '混合菜单', value: 'horizontal-mix' },
  ];

  const navThemeOptions = [
    { label: '暗色侧栏', value: 'dark' },
    { label: '亮色侧栏', value: 'light' },
    { label: '暗色顶栏', value: 'header-dark' },
  ];

  const pageAnimateOptions = [
    { label: '缩放淡入', value: 'zoom-fade' },
    { label: '淡入淡出', value: 'fade-slide' },
    { label: '底部滑入', value: 'fade-bottom' },
    { label: '侧边滑入', value: 'fade-side' },
  ];

  function openDrawer() {
    show.value = true;
  }

  defineExpose({
    openDrawer,
  });
</script>

<style lang="less" scoped>
  .setting-panel {
    display: flex;
    flex-direction: column;
    gap: 24px;
  }

  .setting-group {
    display: flex;
    flex-direction: column;
    gap: 12px;
  }

  .setting-group-title {
    font-size: 14px;
    font-weight: 600;
    color: #111827;
  }

  .setting-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    color: #4b5563;
  }

  .setting-field {
    display: flex;
    flex-direction: column;
    gap: 8px;

    label {
      font-size: 13px;
      color: #4b5563;
    }
  }

  .theme-grid {
    display: grid;
    grid-template-columns: repeat(6, 1fr);
    gap: 10px;
  }

  .theme-swatch {
    width: 100%;
    aspect-ratio: 1;
    border: 2px solid transparent;
    border-radius: 10px;
    cursor: pointer;
    transition: transform 0.15s ease, border-color 0.15s ease;

    &:hover {
      transform: translateY(-1px);
    }

    &.active {
      border-color: #111827;
    }
  }
</style>
