# YTV production release

## 站点意见反馈

反馈入口覆盖桌面账号菜单与页脚、移动端「我的」、搜索结果和播放器的帮助、设置、失败恢复。反馈由 Web 同源转发给 Admin。现有片源评价、广告处理和播放记录各自独立。

同批次固定并验证 Foundation 的反馈组件、网关与 [Identity 反馈入口](../../identity/nuxt/README.md#意见反馈)后再构建。按 [Admin 接入说明](../../admin/docs/site-feedback.md) 注册 `tv`，确认身份受众和回调地址与当前环境匹配。将 TV 专用凭据放在服务端 `web.env` 的 `YUELI_FEEDBACK_SITE_TOKEN`，反向代理入口按真实代理地址设置 `YUELI_FEEDBACK_TRUSTED_PROXY_IPS`，由可信代理覆盖 `X-Real-IP`。公开地址 `NUXT_PUBLIC_YTV_BASE` 与登记 origin 一致。

部署配置同时使用 `-f compose.production.yaml -f compose.feedback.yaml`，将 `FEEDBACK_NETWORK` 指向与 Admin 约定的内部网络。仅 Web 加入该网络，服务基址由覆盖文件设置。反向代理允许同源 POST 的 JSON 请求体达到 21 MiB，提交超时超过 120 秒。禁止缓存、记录请求体、查询码或授权头。

验收应在播放中打开面板，检查播放时间冻结、全屏不退出、无勾选时不发送详情。搜索不发送搜索词。匿名回执与账号历史分离，登录在新标签完成，回到草稿后手动确认署名。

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

当前发布与恢复记录见 [2026-12-15 月离TV 搜索测速与手机播放](../docs/deployment-20261215-probe.md)。
