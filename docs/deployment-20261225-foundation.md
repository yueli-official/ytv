# tv.yuelili.com 共享前端更新

2026-12-25 北京时间 00:44:04 切换 [Web 服务](https://tv.yuelili.com/)。本次沿用后端运行镜像及数据库，无迁移。YTV 只使用现行 web 和 api，旧版 Vue 工程与根目录静态服务不参与交付。

## 发布证据

- 产品提交 `8c82148737894776251af26234baddf58c415398`，Foundation `a1df10bc8459b67750fae3ff66c1af5c991ad0b9`。Workspace 以 `77bf1cee9b8c` 为基础，发布时的固定版本保存在制品目录的 `repos.lock.yaml`，SHA-256 为 `3b9a60a3ea225518b7ec711f3768f52791b8d834b75844b45bdc1be995625b4e`。
- 源码归档 SHA-256 为 `c92973032c3362b1322026be144dc384311339e1493bd921f573e6ef0541e3d0`，Web 归档为 `a2862d473bc327f0b529bb16b89ed86a70fecf1ca165bdba6bf7f3f3c9adff3a`，复用 API 制品为 `814e657282f5cd4a8642e702de62fc341959202980eb9b5e0f37f25448d5a18e`。
- 冻结安装 62.6 秒，复用 682 个包，下载 0 个包。隔离构建总计 151.97 秒。传输 44472250 字节用时 199.36 秒，远端已有 0 个相同文件。组装镜像 5.31 秒，候选校验 6.8 秒，切换 14.06 秒。
- 候选浏览器核验 42 个加载的脚本和样式。公网浏览器加载正常，服务端核对 8 个关键资源摘要。匿名会话接口返回 HTTP 200。未使用真实用户身份或执行交易。

| 服务 | 动作 | 运行镜像 |
| --- | --- | --- |
| api | 复用 | `sha256:25c4c06b92fe2cba209244206a2ff437b5fd60f45cfe22441979ddddc7850ae8` |
| web | 切换 | `sha256:a12270a27380feb2133fc8feaaec8b5892ff1fe59d0aab9f751bb02f494b00e8` |

## 恢复

线上回执为 `/projects/yuelili.com/ytv/deployment-release.json`。本次制品和验证证据保存在 `/projects/yuelili.com/releases/ytv/foundation-20261225/`，配置备份与 `rebuild.json` 位于 `/projects/yuelili.com/backups/foundation-20261225/ytv/`。已核实旧 Web 镜像不再被引用并回收。如需恢复，核对上一版 `sso-deps-20261224` 的 Web 制品、运行时和配置摘要，重建并在隔离环境验证，按原 Compose 入口仅切换 Web。
