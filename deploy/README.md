# YTV production release

## 2026-12-14 播放页、站点信息与来源

- Web 与 API 一起更新。本站公开地址在构建时由 `NUXT_PUBLIC_YTV_BASE` 指定，运行时可由 `NUXT_PUBLIC_PUBLIC_BASE` 设置，生产默认值为 `https://tv.yuelili.com`。核对首页、影片、分集的原始 HTML 标题、简介、规范链接，以及 `/robots.txt` 和 `/sitemap.xml` 中的域名。站点地图收录首页和首页目录中的公开影片，影片页提供分集入口。保留后台自定义站名和简介，默认缩写 YTV 在搜索和分享中显示为月离TV。
- 备份当前来源定义与数据库设置。将现有 `YTV_SOURCE_DEFINITIONS_JSON` 数组单独送入 [合并工具](merge-source-catalogs.py) 的标准输入，标准输出存为受保护的候选配置。工具合并 12 月 8 日和 [12 月 14 日的目录](source-catalogs-20261214.json)，保留其他来源和已有设置，补齐光速、魔都、金鹰及已核对的海报域名。遇到同名不同端点先人工核实。不要把整个环境文件传给工具或输出到日志。
- 数据库停用状态继续优先。逐个确认浏览器可直连、能显示封面、能播并能拖动后，再由管理员决定是否恢复停用来源。此次无需重跑下方历史恢复 SQL。分集总数不同的版本由观众手动选集。换源测速按需发起，以当前网络和当前分集实测为准。

## 2026-12-08 五家目录和来源评价

1. 先保存原部署配置、数据库备份和五个来源的原设置。用 [目录合并工具](merge-source-catalogs.py) 读取现有 `YTV_SOURCE_DEFINITIONS_JSON` 数组，输出完整候选数组。只把数组值送入标准输入，将标准输出写入受保护的候选配置。不要传整个 env 文件、打印私有配置或直接覆盖输入文件。本地组合将合并结果赋给 `LOCAL_YTV_SOURCE_DEFINITIONS_JSON`。空白实例可用 `[]` 作为输入。
2. 核对[五家定义](source-catalogs-20261208.json)及其他来源未变。新字段 `directMediaOnly` 需要本次 API，旧版无法读取。先应用数据库迁移 0013，再用新配置启动候选 API 和配套 Web。分别检查目录、详情、封面和浏览器直连播放。
3. 已存入数据库的停用状态优先于部署默认值。确认接入时，在切换前对目标库执行一次 [恢复脚本](restore-catalogs-20261208.sql)，核对返回行并重启候选 API 重新加载设置。没有设置行的新来源使用部署默认值。不要在每次启动时执行。检查后台刷新、搜索和评价读写。本批按原先 8 家启用状态预计共 13 家。插播实验见[研究记录](../docs/research/catalog-ads-20261208.md)。
4. 回退应用时同步恢复原配置及来源设置。若已有“广告一般”投票，保留扩展后的数据库约束和数据。降级迁移会拒绝不符合旧约束的记录，禁止清空或改票来强行降级。

## Deployment

Production uses `compose.production.yaml` with the existing `yueli-core-db` PostgreSQL provider. The Web binds only `127.0.0.1:13013`; API stays on its private network. Configure the existing `tv.yuelili.com` HTTPS proxy only after both candidates pass.

Set explicit `YTV_API_IMAGE` and `YTV_WEB_IMAGE` in the release `.env`. Keep private `api.env` and `web.env` mode 0600. Do not use the development fixture or copy a local database. API configuration includes a dedicated database role, stable site key, HTTPS Identity issuer/JWKS and validated source/playback/image allowlists. Web configuration includes the matching HTTPS callback and stable seal secret. Shared Identity is not recreated by this Compose.

Leave `YTV_BOOTSTRAP_ADMIN_SUBS` unset for first deployment. The first signed-in user who explicitly clicks **初始化站点并成为管理员** at `/manage/setup` becomes the administrator through Foundation's atomic, persistent claim. Login alone does not grant privileges. Existing bootstrap deployments remain supported; later upgrades never reopen initial claim.

For an existing database, compare applied migration bytes and back up before applying only new migrations. Do not rerun initial database/client provisioning. Save the paired release manifest, dependency receipt, artifact digests, candidate and live checks, and run `verify_release.py` with the current Workspace baseline. Preserve the previous image IDs and proxy configuration for rollback; do not automatically roll back a database.

Current deployment evidence: [2026-12-15 月离TV 首页与播放升级](../docs/deployment-20261215-cinema.md).
