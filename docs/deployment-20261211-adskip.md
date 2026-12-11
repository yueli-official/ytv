# 2026-12-11 播放器广告自动跳过

播放器设置支持截取广告角标并指定跳过秒数。选区图保存在当前浏览器，同影片、同线路可跨集复用。用户可以修改、停用、删除模板或撤销一次自动跳转。

TV Web 已部署批次 `adskip-20261211`。候选与公网各用桌面和移动视口播放《仙剑奇侠传》第 2 集，验证模板保存、刷新、自动跳过、撤销与删除。公网桌面实测从 28:21 跳到 28:37。API 复用原实例，本次无数据库迁移。

## 来源与恢复

在 `6174202` 工作区基础上发布播放器改动，共享 UI 固定在 Foundation `afe48414c3`。部署快照为 `a29e2c9f700a911f8eacc3591dc6d29556fccd78f2ec4362953ba49391b9eb9e`，Web 制品 SHA256 为 `eab7c5a0e3290d23e3882561bea358be18d8e75a123632937a51c1dd7d97eaf7`。

生产回执为 `/projects/yuelili.com/ytv/deployment-release.json`。精确源码、Web 制品与回执保存在 `/projects/yuelili.com/releases/ytv/adskip-20261211/`。恢复时用其中的 `restore-web.json` 定位上一版 `lists-20261210` 的归档，配合 `/projects/yuelili.com/backups/ytv-adskip-20261211/` 的配置重建并切换 Web。

候选容器、解包副本与上一版无引用镜像已清理。清理窗口内生产分区可用空间净增 8.4 MiB，余 42.8 GiB。源码与制品归档保留用于同版重建。
