# 快捷入口发布

2026-11-30 发布 `quick-links-20261130-2`。Web 已切换，沿用原 API 容器。

快捷入口在展开时匿名读取 [WWW 公开目录](https://www.yuelili.com/shared/site-launcher/v1.json)。候选和公网已通过浏览器核对链接、图标与关闭交互。

公网桌面端通过匿名来源偏好检查。手机测试直接寻找“来源设置”按钮时超时。隔离环境缺少平台地址配置，完整本地播放、登录和管理流程未验证。

部署回执为 `/projects/yuelili.com/ytv/deployment-release.json`，制品与浏览器记录位于 `/projects/yuelili.com/releases/ytv/quick-links-20261130-2/`，恢复配置位于 `/projects/yuelili.com/backups/ytv-quick-links-20261130-2`。清理前后服务器 Docker 分区可用空间净变化 +40.6 MiB，清理后可用 62.2 GiB。
