# 2026-12-11 TV 广告跳过规则跨片源共用

TV Web 已上线 `global-ads-20261211`。当前浏览器里保存的广告截图可跨影片、来源和线路使用，规则支持直接编辑。播放页新增「打开广告处理」入口。

候选版与公网均使用桌面和 390px 手机视口验证。在非凡《仙剑奇侠传》第 2 集 28:21 截图，在魔都片源编辑同一条规则，设为跳过 17 秒。两个公网视口均验证了实际跳过、撤销和跨标签页停用、删除。手机第一次等待魔都页入口超时，使用相同制品、片源和视口单独复测通过。Web、API 健康，API 复用原实例。

## 发布与恢复

工作区基于 `6174202`，源码快照 SHA256 为 `81614d76f879457db1aead58102e471605224179ce711e2667475a0d120e2f15`，Web 制品 SHA256 为 `c6d437a7472b7751d5fc5bc056ffee9d95cd949c84ca70f70dfccf7085275da1`。本次部署未创建 Git 提交。

当前回执为 `/projects/yuelili.com/ytv/deployment-release.json`。本版源码和制品归档在 `/projects/yuelili.com/releases/ytv/global-ads-20261211/`。恢复时按其中的 `restore-web.json` 定位上一版 `viewer-copy-20261211` 的制品与构建指令，配合 `/projects/yuelili.com/backups/ytv-global-ads-20261211/` 中的配置切换 Web。

候选、解包目录和上一版无引用的 Web 镜像已回收。清理窗口内生产分区可用空间净增 8.4 MiB，余 42.7 GiB。
