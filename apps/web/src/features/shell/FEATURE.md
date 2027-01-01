---
feature_id: app-shell
name: 移动端应用外壳
status: active
last_reviewed: 2027-01-01
---

# 移动端应用外壳

为 Mainline 提供移动端优先的游戏化应用外壳、都市漫画视觉主题、全局角色 HUD 遥测条与一级导航，使 Today、目标与成长档案拥有统一、可扩展的入口。

## 实现流程图

```mermaid
flowchart LR
    Browser["浏览器"] --> App["AppShell"]
    App --> Theme["油墨黑、纸白、朱红与明黄"]
    Theme --> Board["今天、目标、我的及资料问卷共用纸色分镜"]
    Board --> Dialog["弹窗覆盖导航，长表单内部滚动"]
    App --> Nav["桌面顶栏 / 手机底部操作坞"]
    App --> Workspace["独立工作区"]
    Workspace --> Toolbar["GameHudBar（等级/经验/积分）· 音效 · 主题 · 记录"]
    Workspace --> Toast["MissionToast 庆祝反馈与轻音效"]
    Workspace --> Screen["今天 / 目标 / 我的"]
    Screen --> Events["hud-events（仅在 API 确认后刷新）"]
    Events --> Toolbar
    Events --> Toast
    Screen --> Avatar["今天与我的共享漫画姿态或自定义图"]
```

## 能力边界

### 目标

- 展示全中文、移动端优先的应用外壳。
- 支持深色和亮色主题。
- 支持作为 PWA 安装到手机主屏幕，并以独立窗口打开。
- 提供今天、目标和我的三个一级入口。桌面宽屏使用顶部导航，移动端使用底部操作坞。
- 在 API 未连接时展示可理解的本地提示。
- 将“记录”作为任务录入动作，而不是没有内容的独立页面。

### 非目标

- 不保存业务任务或用户资料。
- 不提供具体的 Today、目标或设置业务页面。
- 不读取浏览器中的 API 密钥。

## 核心规则

1. 主导航只承载一级页面，二级流程使用独立路由或抽屉。切换一级页面时回到顶部，并退出个人资料编辑。
2. 宽度达到 860px 时主导航位于顶栏，工作区顶部保留记录、主题和本机连接。移动端操作坞为底部安全区域预留空间。
3. 主题使用语义变量，业务组件不得直接写颜色常量。
4. 图标控件具有中文无障碍名称，所有点击目标至少为 44×44px。
5. Today、目标和我的业务事实各自归属功能模块，App 只负责将其挂入一级入口。
6. 应用壳可以挂载跨页的浏览器能力；每日提醒只在用户显式授权后、网页保持打开时运行。
7. 首次运行读取本机人生资料后进入主导航，问卷可在“我的”打开或继续填写。
8. 应用壳保留 Today 最近读取到的当前逻辑日角色姿态，供“我的”展示。服装和自定义图片来自本机资料。
9. 任务、目标、奖励、复盘、备份、睡前和角色编辑弹窗均覆盖固定底栏。父面板不使用会使固定定位相对卡片生效的滤镜或布局隔离。弹窗按视口限高，长表单内部滚动。
10. 桌面端固定预留滚动条轨道（`scrollbar-gutter: stable`），顶栏主导航锚定在品牌字标右侧固定间距，不随右侧 HUD 加载、积分位数变化或页面高度跨越视口阈值而左右抖动。
11. 已访问的一级页面与成长档案子页签保持挂载状态并通过 `hidden` 切换，返回时在后台静默刷新最新 API 事实，避免反复卸载/加载闪烁与冗余 `/api/stats` 请求；同时去除全屏模态模糊、字体路径描边与全树过渡以保持交互流畅。

## 代码地图

### 主要实现

- `apps/web/src/app/App.tsx`：应用壳、页面状态、音效开关、庆祝 Toast 订阅与离线降级。
- `apps/web/src/app/api.ts`：浏览器 API 响应读取与契约验证。
- `apps/web/src/features/shell/GameHudBar.tsx`、`hud-events.ts`：实时角色 HUD（等级、EXP 进度条、状态星级、可用积分），仅在服务端状态确认变化后同步刷新。
- `apps/web/src/components/GameIcon.tsx`、`MissionToast.tsx`、`game-sfx.ts`：Game-Icons 矢量纹章组件（零 Emoji）、任务完成庆祝横幅、可选静音 Web Audio 轻音效。
- `apps/web/src/styles/waterfront-tokens.css`、`comic-shell.css`、`waterfront-screens.css`、`waterfront-panels.css`、`waterfront-progress.css`：依次维护配色与分镜间距、漫画页头和导航、共用纸面与弹窗、接续和日常、人生地图和页签。成长档案的具体布局在 `apps/web/src/features/tasks/progress-design.css`。
- `apps/web/src/styles/global.css`、`apps/web/src/styles/quiet.css`：基础布局与响应式兼容样式。
- `apps/web/src/styles/fonts/smiley-sans-oblique.woff2`、`barlow-condensed-700-latin.woff2`：得意黑（SIL OFL 1.1）与 Barlow Condensed 本地字体。
- `apps/web/public/game-assets/`：Kenney CC0 9-slice 玻璃面板、Game-Icons（CC BY 3.0）33 枚矢量图标与 `LICENSES.md` 许可说明。
- `apps/web/src/main.tsx`、`apps/web/public/manifest.webmanifest`、`apps/web/public/service-worker.js`：生产构建下的 PWA 安装信息和应用壳缓存。

### 主要测试

- `apps/web/src/app/App.test.tsx`：一级导航、角色换装和 API 离线提示。
- `apps/web/src/features/shell/GameHudBar.test.tsx`：全局 HUD 遥测展示与事件同步刷新。

## 变更记录

| 日期 | 变更 | 验证 |
| --- | --- | --- |
| 2026-08-14 | 完成第一阶段应用外壳 | `pnpm check` |
| 2026-08-14 | 接入 Today，记录入口改为打开任务录入 | `pnpm check` |
| 2026-08-14 | 接入真实目标页与章节目标入口 | `pnpm check` |
| 2026-08-14 | 调整目标行信息层级，容纳关联任务数的低密度展示 | `pnpm check` |
| 2026-08-14 | 增加本机凭据缩略图和已选文件的语义样式 | `pnpm check` |
| 2026-08-14 | 挂载跨页的本机每日提醒 Provider，不引入后台推送 | `pnpm check` |
| 2026-08-14 | 挂载首次问卷资料 Provider，顶部阶段名改为用户本机资料 | `pnpm check` |
| 2026-08-14 | 增加可安装 PWA 外壳和离线应用壳回退，不缓存本地 API 数据 | `pnpm check` |
| 2026-12-23 | 今天与我的共享像素小人姿态和服装，修复移动端底栏挡住表单 | `pnpm check` |
| 2026-12-23 | 更新双主题与宽屏导航，保持手机安全区域和页面切换行为 | `pnpm check`，移动及桌面 Playwright |
| 2026-12-23 | 统一都市游戏主题、原创街区插画与角色档案颜色 | `pnpm check`，移动及桌面 Playwright |
| 2026-12-23 | 独立桌面侧边菜单与移动操作坞，重组行动、任务和角色三个工作区 | `pnpm check`，移动及桌面 Playwright |
| 2026-12-27 | 升级为 GTA VI × 滨海夜城微 3D 游戏化 UI：接入 Kenney CC0 9-slice 玻璃框、Game-Icons 矢量图标、得意黑字体、全局 GameHudBar、可选音效与 MissionToast | `pnpm check` |
| 2026-12-27 | 按 60-30-10 暮夜黑曜石与香槟落日金配色体系重塑全站视觉、合并顶栏统一 HUD 胶囊，并重排 Today 为复盘横条 + 平衡两栏工作台 | `pnpm check`，浏览器四屏实机视觉验证 |
| 2026-12-27 | 完成 v0.1.0 发版终检：修复手机 390px 顶栏横向溢出、隔离 3D `perspective` 包含块以防弹窗截断、修正浅色 HUD 星级对比度与 PWA 主题色 | `pnpm check`，桌面浅/深色 + 390px 手机端实机验收 |
| 2026-12-29 | 桌面顶栏与手机底栏共享导航，移除指针视差 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 移除接续和复盘的旧玻璃底色，统一今天页两种主题的纸面样式 | `pnpm check`、本地浏览器回归 |
| 2026-12-29 | 统一页面与弹窗样式，修复窄屏新增奖励面板被挡住的问题 | `pnpm check`、浏览器桌面及窄屏回归 |
| 2026-12-31 | 修复桌面顶栏点击横向抖动（`scrollbar-gutter: stable` + 固定主导航锚点）、已访问页签保活静默刷新并移除全屏模糊与文本描边重绘开销 | `pnpm check`、本地浏览器回归 |
| 2027-01-01 | 隔离 `MissionToastHost` 与 `memo` 页面容器消除全树重渲染、缓存音效开关读取、将 PWA 缓存升级至 `v2` 覆盖 `/avatar/` 与 `/game-assets/` 静态媒体，并在 Vite 8 生产构建拆分 `vendor-react`/`vendor-contracts`/`vendor-icons` 长效缓存分包 | `pnpm check` |
