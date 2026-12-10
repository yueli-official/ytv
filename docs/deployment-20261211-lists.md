# 2026-12-11 共享界面更新

[tv.yuelili.com](https://tv.yuelili.com) 已上线。来源管理接入共享操作菜单，保留已上线的切集修复。仅更新 Web，原 API 容器保持不变，无数据库迁移。

构建提交为 `f31967132b9d921622a63a65451d48ad7bc9e431`，共享界面固定在 Foundation `ee4a2a1d0e00c5b8a278c1d4eac142e95b142284`。Linux 冻结安装、类型检查与构建通过。已检查候选和生产入口、资源与服务健康。登录后的验证范围见[站群发布记录](../../workspace/docs/deployments.md)。

## 回执与恢复

本次批次为 `lists-20261210`，上一批次为 `switch-20261209`。生产回执位于 `/projects/yuelili.com/ytv/deployment-release.json`。制品、源码、镜像核验和恢复索引保存在 `/projects/yuelili.com/releases/ytv/lists-20261210/`，切换前配置与回执保存在 `/projects/yuelili.com/backups/ytv-lists-20261210/`。

恢复时按 restore-web.json 核对旧版归档并重新组装镜像，恢复对应配置，仅切换 Web 并复查入口、资源和运行回执。
