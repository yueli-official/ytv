# 2026-12-11 TV 播放页广告提醒

TV Web 批次 `ad-copy-20261211` 已上线。播放页先提醒观众「请勿按视频广告提示转账或下载软件」，再提供广告处理入口。广告跳过面板在截图按钮上方说明如何框选广告标志和自动跳过。

上线源码提交为 `6413a8dfcb009aaa3887aa373c5665571e277539`。相较于上一版 `global-ads-20261211`，本次更新播放页与广告跳过设置两个前端文件。Web 源码与提交已核对，制品使用批准的依赖构建。部署快照 SHA256 为 `7e1bdf3099dbcc40e55895d0e6002ff674f6822946bd5db88174d67e4ae738ff`，Web 制品 SHA256 为 `ba41d1204790827eb7c29b394e368c2b576abbd18c259a6adbcfb1fee836aa05`。

候选与公网均以桌面及手机视口打开《仙剑奇侠传》播放页，核对提醒顺序，点击「打开广告处理」，在 28:21 截图并保存，刷新后检查说明和删除操作。Web 与原 API 实例均健康。

## 恢复

生产回执位于 `/projects/yuelili.com/ytv/deployment-release.json`。本次源码、制品及恢复索引归档在 `/projects/yuelili.com/releases/ytv/ad-copy-20261211/`。恢复时按该目录的 `restore-web.json` 重建 `global-ads-20261211`，配合 `/projects/yuelili.com/backups/ytv-ad-copy-20261211/` 中的配置切换 Web。

候选容器、解包目录及上一版无引用的 Web 镜像已回收。清理窗口内生产分区可用空间净增 8.4 MiB，余 42.7 GiB。
