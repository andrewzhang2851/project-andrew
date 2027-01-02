# 音乐收藏搬家

这个网页帮助 QQ 音乐用户对比网易云音乐收藏，找出需要补充的歌曲和专辑，减少逐首核对的工作。网页支持清单导入、比对、导出和跳转网易云搜索。

## 使用网页

访问 [音乐收藏搬家](https://andrewzhang2851.github.io/project-andrew/)。

1. 准备两边有权使用的收藏清单，格式为 CSV 或 JSON。
2. 在 QQ 音乐和网易云音乐区域分别上传文件或粘贴内容，点击读取。
3. 查看共同收藏、仅 QQ 和仅网易云的数量。可通过筛选框查看对应项目。
4. 在仅 QQ 的项目旁点击“在网易云搜索”，核对歌手和版本后在网易云自行收藏。
5. 点击导出按钮可下载待补充的 JSON 清单。导出文件供核对使用，尚不能直接写入平台。

空收藏可输入 `[]`。读取失败时原清单保持不变。刷新页面会清除本次导入的清单。

### 清单格式

CSV 首行需要 `type,title,artist,album`。例如

```csv
type,title,artist,album
song,示例歌曲甲,示例歌手,示例专辑
album,示例专辑,示例歌手,
```

JSON 使用对象数组，例如

```json
[{"type":"song","title":"示例歌曲甲","artist":"示例歌手","album":"示例专辑"}]
```

`type` 为 `song` 或 `album`，名称和歌手必填，专辑字段可留空。程序按类型、名称和歌手比对，忽略大小写和多余空格，保留版本标记。相同名称和歌手仍可能对应不同录音，请在收藏前核对。

## 功能边界

GitHub Pages 版本在浏览器内处理清单，不提供账号登录或自动收藏。清单需自行准备。搜索链接会打开网易云页面。

本地 Node 服务可配合已配置并登录的网易云官方 CLI 读取本机账号的红心和收藏专辑，搜索并确认后收藏歌曲。该功能使用本机 CLI 账号，不能作为多用户公网登录方案。专辑写入和 QQ 收藏写入尚未接入。

公开网页直接操作每位访客的账号，需要两个平台允许的个人授权、收藏读写能力和应用接入资格。目前项目尚未完成这类接入。网易云提供需入驻配置的官方 CLI，QQ 音乐提供面向接入方的接口示例，具体权限需向平台确认。参考 [网易云官方工具说明](https://github.com/NetEase/skills)、[网易云开放平台](https://developer.music.163.com/) 和 [QQ 音乐开放接口示例](https://github.com/tencentmusic/QQMusic_Innovation_QPlay_OpenAPI_Demo)。

## 本地运行

需要 Node.js 18 或更新版本。

```powershell
npm test
npm start
```

打开 http://127.0.0.1:3000 。默认启动仅本机可访问的本地模式。可用 `PORT` 指定端口。Dockerfile 默认使用托管模式。QQ 歌单读取需配置本机 `QQMUSIC_API_KEY`。

如需使用本机网易云 CLI，先安装官方 `@music163/ncm-cli` 并运行 `ncm-cli configure` 和 `ncm-cli login`，然后执行

```powershell
$env:APP_MODE = 'local'
npm start
```

本地模式的批量收藏会先搜索唯一匹配结果，再由用户核对确认。接口权限和请求频率由平台决定。

## 发布

`npm run build` 生成 `dist/` 静态文件。GitHub Actions 会运行测试和构建，合并到 `main` 后将 `dist/` 内容发布到 GitHub Pages。仓库 Pages 的发布来源为 GitHub Actions。部署结果可在 Actions 中查看。
