# 2026-12-08 共享源码与访问统计

[tv.yuelili.com](https://tv.yuelili.com) 的 Web 和 API 已更新。前端按固定提交准备共享源码，Linux 冻结安装、类型检查和构建通过。构建提交为 `cbba6a7aa2a94c165a8b82a4b7f92c882d1f1ed5`。候选和公网均通过 Playwright 页面检查，切换后已核对运行镜像和健康状态。

默认分支已切到 main，保留旧 master。平台检查使用 main，GHCR 镜像发布改由 main 手动触发。公网复查首屏九张图片均可加载。旧 API 缺少可核对的同版制品，保留原镜像用于恢复。

## 发布与恢复

本批次为 `sources-20261208`，上一个批次为 `site-recovery-20261203-1`。制品摘要、来源清单和验收结果见 `/projects/yuelili.com/releases/ytv/sources-20261208/deployment-release.json`，当前版本以运行目录的同名回执为准。

恢复前核对在用版本与 `/projects/yuelili.com/backups/ytv-sources-20261208/` 的记录。已移除标签的镜像按本批次目录中对应的 `restore-*.json` 校验旧制品并重建。按上一版配置切换受影响服务，再核对健康状态和公网入口。
