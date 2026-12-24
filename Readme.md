# YTV

YTV 提供影片搜索、选集、多来源播放和播放记录。当前站点由 [GoFrame API](api/) 和 [Nuxt 4 Web](web/) 组成。产品范围见 [PRODUCT.md](PRODUCT.md)，来源与播放流程见[播放接入文档](docs/research/playback-integration.md)。

## 开发与部署

在相邻的 Workspace 仓库准备共享源码，然后安装和验证前端。

~~~powershell
./yl.ps1 frontend sync --local ytv
Set-Location ../ytv/web
pnpm install --frozen-lockfile
pnpm test
pnpm typecheck
pnpm build
~~~

本地播放示例位于 [web/test/fixtures/demo](web/test/fixtures/demo/)。需要示例时，在构建 Web 和启动 API 时同时设置 `YTV_DEV_FIXTURE=true`。常规生产构建只包含站点资源。

容器配置和启动步骤见 [Docker 部署文档](docs/deployment/docker.md) 与[环境变量模板](.env.docker.example)。生产部署、来源目录和验收记录见 [部署说明](deploy/README.md)。

## 旧版预览

以下截图记录早期界面。旧版 Vue 客户端保留在 Git 历史中，根目录的旧 Go 入口仅用于历史 API。

### 首页

![首页](./preview/home.png)

### 搜索页面

![搜索](./preview/search.png)

### 视频播放

![播放器](./preview/player.png)

### 播放历史

![历史记录](./preview/history.png)

## 许可

当前 checkout 没有项目根 LICENSE 文件，旧版说明中的 MIT 标记不能作为本仓库的授权依据。规则快照等第三方内容按各自目录保留的许可核对，不据此推断整个产品许可。

## 致谢与反馈

项目灵感来自 [LibreTV](https://github.com/LibreSpark/LibreTV)。感谢所有贡献者。问题和建议请提交到 [Issues](https://github.com/yueli-official/ytv/issues)。
