# 音乐收藏搬家

为 QQ 音乐和网易云音乐用户提供收藏清单比对。导入歌曲或专辑清单后，可查看共同收藏和各平台缺少的项目，导出待补充清单，并逐项前往网易云搜索。

## 网页使用

打开网站，分别上传 CSV / JSON 或粘贴清单，点击读取。清单保留在当前页面内存，刷新后需要重新导入。空收藏可导入 `[]`。匹配依据类型、名称和歌手，忽略大小写及多余空格，保留版本标记。请在收藏前核对录音版本。

CSV 首行为 `type,title,artist,album`，类型为 `song` 或 `album`。JSON 使用同名字段组成对象数组。示例见 `example.csv`。目前需要自行准备有权使用的清单。

## GitHub Pages

本分支的 GitHub Actions 工作流会测试并发布静态网页。仓库的 Settings → Pages → Build and deployment → Source 需选 GitHub Actions。推送分支后可在 Actions 的 Publish static website 运行结果中查看网址。部署成功后可把该网址分享给朋友。

本地生成静态文件使用 `npm run build`，输出到 `dist/`。静态网页支持导入、比对、导出和网易云搜索链接。静态托管无法运行 Node 服务或本机 CLI。

## Node 服务

需要 Node.js 18 或更新版本。

```powershell
npm test
npm start
```

默认以托管模式运行，监听环境变量 `PORT` 指定的端口（默认 3000），可部署到支持 Node 的网页服务。也可使用仓库中的 Dockerfile 构建容器。配置 `QQMUSIC_API_KEY` 后，页面可使用该凭据读取有权访问的 QQ 歌单；未配置时使用清单导入。接入资格和接口权限由 QQ 音乐平台决定。

## 本地网易云操作

网易云本地功能使用运行服务的电脑上已登录的官方 `@music163/ncm-cli`。安装并完成 `ncm-cli configure`、`ncm-cli login` 后，在 PowerShell 中执行

```powershell
$env:APP_MODE = 'local'
npm start
```

打开 http://127.0.0.1:3000 。本地模式可读取红心与收藏专辑，并搜索、核对和收藏歌曲。批量操作只处理名称与歌手唯一匹配的歌曲。专辑写入和 QQ 收藏写入尚未接入。

公网模式不会使用服务器的网易云登录账号。要让每位访客直接读取和写入自己的收藏，需要平台提供适用的个人授权及收藏读写接口，并完成相应应用接入。参考 [网易云开放平台](https://developer.music.163.com/) 和 [QQ 音乐开放接口示例](https://github.com/tencentmusic/QQMusic_Innovation_QPlay_OpenAPI_Demo)。
