# Admin Console

`Admin Console` 是当前仓库使用的内部后台前端工程，基于 `Vue 3`、`Vite`、`TypeScript` 与 `Naive UI` 维护。

## 项目定位

- 用于企业内部管理平台的前端基础壳
- 当前保留首页、登录与基础布局
- 适合作为后续业务模块的接入起点

## 运行环境

- Node.js `>= 16`
- pnpm `>= 8`

## 本地启动

```bash
pnpm install
pnpm run dev
```

默认访问地址：

```text
http://localhost:5173
```

## 构建

```bash
pnpm run build
```

## 目录说明

```text
src/
  config/        站点基础配置
  layout/        后台布局
  router/        路由配置
  store/         状态管理
  views/         页面视图
```

## 当前保留页面

- `/login` 登录页
- `/dashboard/home` 首页

## 二次开发建议

1. 在 `src/config/website.config.ts` 中调整站点名称、描述与品牌图。
2. 在 `src/router/modules` 中新增业务路由。
3. 在 `src/views` 中扩展业务页面。
4. 将开发态本地登录替换为真实鉴权接口。

## 说明

当前仓库已经移除了原模板的外链入口、公开展示文案和无关演示页面。

如果代码中仍包含第三方开源组件或历史代码片段，使用时仍应遵守对应许可证要求；根目录 `LICENSE` 文件未被移除。
