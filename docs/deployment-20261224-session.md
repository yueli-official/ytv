# 影视站会话升级上线记录

2026-12-24 北京时间 17:38:25 完成切换。[tv.yuelili.com](https://tv.yuelili.com)。

候选实例接入产品正常的外部依赖网络后，发现和热门接口均返回 200。已核对正式页面，未触发播放。

## 制品与验收

产品提交为 `28c13eba4a361c1475b1143229d82c2916b46efc`，Workspace 固定在 `c2e98b80a3a5`，Foundation Go 固定在 `a57e15ef258a`。源码归档 SHA-256 为 `dce799a55468f7a2a5a65a4196d0361bf88e3bbcb8781add9f9caf74785e4981`。

| 服务 | 生产镜像 | 镜像 ID 前 12 位 | 制品 SHA-256 前 16 位 | 组装耗时 |
| --- | --- | --- | --- | --- |
| ytv-movie-ytv-api-1 | `yueli/ytv-api:session-20261224` | `25c4c06b92fe` | `814e657282f5cd4a` | 208.56 秒 |
| ytv-movie-ytv-web-1 | `yueli/ytv-web:session-20261224` | `8806e410e375` | `fab67f0e0aeca10c` | 3.49 秒 |

已验证基础镜像、候选和在运行的镜像 ID，复查容器健康和重启次数。各组件网络内探测两个会话接口，未知会话均返回 `active=false` 且禁止缓存。用户令牌的退出、授权撤销和会话隔离使用独立测试环境验证，没有借用生产账号。

前端依赖基线为 `e4065438d5a0eaa09c0a4da2e01af00a2efb5c6710cc4f38ea9757492666bca9`。冻结安装用时 25.6s，复用 733 个包，下载 0 个。Web 构建流程耗时 89.22s。候选与公网均使用 Playwright 复查。公网落地路径为 `/`，比对了 8 个关键 JS 和 CSS 文件的摘要。

API 构建用时 57.031 秒。传输记录为 55,850,383 字节、132.94 秒。候选启动至验收耗时 83.39 秒，切换至源站复验耗时 27.06 秒，含等待时间。

## 恢复入口

没有新增待执行的迁移，未重跑初始化或迁移。对照上一版归档中的 26 份 SQL。

- 生产回执在 `/projects/yuelili.com/ytv/deployment-release.json`。
- 发布目录 `/projects/yuelili.com/releases/ytv/session-20261224/` 保存来源、制品、完整摘要、候选校验、会话探测和生产复验结果。
- 恢复目录 `/projects/yuelili.com/backups/session-20261224/ytv/` 保存原配置、完整读取过的数据库归档和 `rebuild.json`。

上一版运行镜像已经退役。需要恢复时，按重建索引核对旧归档、配套配置与基础镜像，在隔离环境复验后只替换对应服务。站群恢复次序见 [Identity 接入合同](../../identity/docs/consumer-integration.md)。保留当前数据库和上线后的新增数据。
