# YTV production release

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

Current deployment evidence: [2026-10-23 movie upgrade](../docs/deployment-20261023-movie.md).
