# 2026-12-08 列表搜索、筛选和分页

[tv.yuelili.com](https://tv.yuelili.com) 已更新前端。列表采用共享工具栏和紧凑分页，窄屏筛选和排序使用底部抽屉。后端容器保持不变，无数据库迁移。

构建提交为 `0fc878f109b2b2a869ab1968a586783295bb7950`，共享界面源码固定在 Foundation `583c33a85a`。Linux 冻结安装、类型检查和构建通过，候选与公网均已验证浏览器入口、静态资源和服务健康。登录后的功能检查范围见[站群记录](../../workspace/docs/deployments.md)。

沿用已上线的播放器遮挡设置和对应的 API。

## 回执与恢复

本次批次为 `controls-20261208`，上一批次为 `bands-20261208`。当前生产回执位于 `/projects/yuelili.com/ytv/deployment-release.json`。本次源码、制品、镜像校验和恢复索引保存在 `/projects/yuelili.com/releases/ytv/controls-20261208/`，切换前配置和回执保存在 `/projects/yuelili.com/backups/ytv-controls-20261208/`。需要恢复时，按恢复索引核对上一版归档并重新组装 Web 镜像，恢复对应配置，仅切换 Web 并复查公网与运行回执。
