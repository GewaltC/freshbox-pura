# 鲜匣 FreshBox V2 · 冰箱食材与保质期管家

专为 **华为 Pura 70 Pro+**（HarmonyOS 4.2 原生 APK + HarmonyOS NEXT PWA 双形态支持）打造的离线优先冰箱管理应用。

## V2 核心升级亮点
- **原生 APK 封装 + 云端自动出包**：已集成 Capacitor Android 工程与 `.github/workflows/build-apk.yml`，推送到 GitHub Actions 即可自动编译 `app-debug.apk` 下载安装，无需在本机配置 Android Studio。
- **极速录入四合一**：
  - **扫码录入 + 本地记忆库**：后置镜头扫描商品条形码，内置高频库与 Open Food Facts 识别，保存一次后断网也能秒出。
  - **语音一句话快录**：支持语音听写或小艺键盘语音输入（如 `“买了两盒鲜牛奶5天过期，一斤草莓放保鲜层”`），本地自动拆分成多件入库。
  - **常买一键 +1**：首页常买收藏栏一键补货。
  - **超市批量速录**：多选常见食材一键放入冰箱。
- **单手滑动手势 + 线性马达震感**：卡片 **右滑「吃完了」**、**左滑「数量 -1 / 丢弃」**，搭配 Capacitor 原生震动反馈与撤销提示。
- **每日定时汇总推送 + 华为日历 `.ics`**：支持自定义每日提醒时间（默认 `09:00`）发送汇总通知，同时保留 `.ics` 导出到华为日历。
- **自定义冰箱分区 + IndexedDB 高容量隐私库**：自由新增/改名冰箱隔层（如 `母婴变温抽屉`），自动从旧版 `localStorage` 平滑迁移到 IndexedDB，支持上百张高清实拍图与一键生成微信文字清单。

---

## 方式一：GitHub Actions 云端打包 APK（装到华为 Pura 70 Pro+）

1. 将 `freshbox-pura` 目录推送至你的 GitHub 仓库（`main` 或 `master` 分支）。
2. 打开 GitHub 仓库的 **Actions** 页面，等待 `Build Huawei Pura 70 Pro+ APK` 工作流跑完（或手动点击 `Run workflow`）。
3. 在构建产物 **Artifacts** 中下载 `FreshBox-Pura70ProPlus-APK` 解压获得 `app-debug.apk`，发送到华为 Pura 70 Pro+ 安装。
4. **HarmonyOS 4.2 定时推送防杀后台建议**：安装后打开手机 `设置 → 应用 → 应用启动管理`，找到「鲜匣 FreshBox」，关闭自动管理，开启「允许自启动」和「允许后台活动」。

---

## 方式二：电脑/手机浏览器直接预览（PWA 模式）

```bash
npm install
npm test
npm run build
npm run preview
```

保持手机与电脑同一 Wi-Fi，用华为浏览器访问终端输出的局域网地址即可实时预览并「添加到桌面」。
