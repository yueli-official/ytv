# 2026-12-12 TV 页面样式与广告截图框

TV Web 批次 `tailwind-20261212` 已上线。页面和播放器的常规样式统一使用 Tailwind。广告处理入口和截图框移除了会被广告拦截规则隐藏的类名。

上线源码为 `29088a50272f1fd33d50832ffb4316d317f10800`。部署快照 SHA256 为 `baab9fc09e0068143faf92cdfc6e45a89d4b30615d58f2773cf5171a09e53dba`，Web 制品 SHA256 为 `01d27263d05efd274480155dc789ce9b0ddda85d218f578e62c3abcf67e6eb4e`。Web 镜像使用固定 Node 基础镜像和两层发布内容，大小为 238848636 字节。沿用 `wheel-20261209` API 实例，无数据库变更。

候选和公网均在 Windows Chrome 桌面与手机模拟视口使用演示数据走查首页、历史、搜索、详情、播放、手动遮挡和帮助。另在公网实播《仙剑奇侠传》第 2 集，在 28 分 21 秒模拟原类名被屏蔽，确认仍能拖选、保存、刷新后读取及删除截图规则。未在 macOS 真机验证。

## 恢复

生产回执位于 `/projects/yuelili.com/ytv/deployment-release.json`。本次源码、制品、镜像校验及恢复索引位于 `/projects/yuelili.com/releases/ytv/tailwind-20261212/`。恢复上一版时按该目录的 `restore-web.json` 重建 `ad-copy-20261211`，配合 `/projects/yuelili.com/backups/ytv-tailwind-20261212/` 中的配置切换 Web。

已回收候选容器、解包目录和上一版无引用的 Web 镜像。清理窗口内生产分区可用空间净增约 8.7 MiB，余 42.7 GiB。共享镜像层未重复计入释放量。清理后 Web 和 API 均健康，公网首页返回 200。
