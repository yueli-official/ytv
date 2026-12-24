# tv.yuelili.com 依赖与会话升级

2026-12-24 北京时间 22:02:01 完成 [生产切换](https://tv.yuelili.com/)。中央登录有效时，公开页可以无交互建立本站会话。账户凭据与本站会话仍分别保存。

## 制品和验证

- 产品提交 `66676f5bd04637066254cf4cda8695db9e72872e`，Workspace `33b469b`。来源归档 SHA-256 为 `be0525b514a5defc2c5dd9ccd299ccbe162dd6961508c7b37897d41ef85298d0`。
- Web 包 SHA-256 为 `f41392b1c854f1e0f8808f5b735e0d787468dc95821e9ecd8a503c0b17fdb68d`，配套 API 包 SHA-256 为 `814e657282f5cd4a8642e702de62fc341959202980eb9b5e0f37f25448d5a18e`。
- 安装 44.8s，复用 682 个包，下载 0 个。隔离构建共 140.77 秒，本次交付文件共 45769994 字节，候选验证 16.22 秒，切换 19.64 秒。传输未单独计时。
- 冻结安装、依赖审计、类型检查、候选浏览器水合与资源核验通过。公网比对 8 个关键 JS 和 CSS 文件。匿名会话返回 200。实测无有效中央登录时静默授权返回原页，不循环跳转，更换提示后允许新尝试。现网使用 web，历史 frontend 未加入交付。

| 服务 | 动作 | 运行镜像 |
| --- | --- | --- |
| api | 原镜像复用 | `sha256:25c4c06b92fe2cba209244206a2ff437b5fd60f45cfe22441979ddddc7850ae8` |
| web | 更新 | `sha256:69728799df583afe470c8e5a2830b302c5b75c90bf065424a1253f67b9fd162d` |

## 恢复入口

生产回执位于 `/projects/yuelili.com/ytv/deployment-release.json`。`/projects/yuelili.com/releases/ytv/sso-deps-20261224/` 保存双端清单、运行时校验、上线复验与回收记录。`/projects/yuelili.com/backups/sso-deps-20261224/ytv/` 保存切换前的配置和 `rebuild.json`。旧镜像已回收，恢复时按清单核对归档和基础镜像，重建并在隔离环境复验，只替换本次更新的服务。保留现有数据库。
