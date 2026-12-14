# Yujie Tu · 涂宇杰

[个人主页](https://alextyj.github.io/) 的静态网站。默认英文，支持中文和深色模式。根目录的 `index.html` 可以直接打开。GitHub Pages 使用 `.nojekyll` 发布生成好的文件。

## 编辑内容

| 内容 | 文件 |
| --- | --- |
| 中英文简介 | `_src/content/about.zh.md` 和 `_src/content/about.en.md` |
| 联系方式、头像和访客服务地址 | `_src/data/profile.yml` |
| 教育与实习 | `_src/data/history.yml` |
| Fun Facts | `_src/data/funfacts.yml` |
| 近期动态 | `_src/data/news.yml` |
| 论文、摘要与首页代表性工作 | `_src/content/papers/`，其中 `featured_order` 控制代表性工作的顺序 |
| 项目与离线统计 | `_src/data/projects.yml` 和 `_src/data/project_stats.yml` |
| 模板、样式和交互 | `_src/templates/`、`assets/css/` 和 `assets/js/` |

修改内容后在项目根目录运行以下命令，提交源码和重新生成的页面。

```sh
python3 -m pip install -r _src/requirements.txt
python3 _src/build.py
python3 -m http.server 8000 --bind 127.0.0.1
```

浏览器打开 [本地首页](http://127.0.0.1:8000/)。原 Academic Pages 版本保留在 [c110439](https://github.com/AlexTYJ/AlexTYJ.github.io/tree/c1104392ecd4c6045a301ddaf912d6a0eaf52fe1)。旧版 Jekyll 模板不参与新版生成。

## 访客地图

地图的累计访问次数是各地区已记录访问次数之和。首页先显示带日期的真实统计，收到实时数据后更新红点和总数。首次访问的 POST 失败时，浏览器自动改用只读 GET，避免重复计数。网络恢复或切回页面时可以重新读取。接口确实返回空列表时显示 0。

发布前可运行 `python3 _src/build.py --refresh-visitors`，从公开接口读取最新汇总，更新 `_src/data/visitors.json` 和首页。普通构建可以离线完成。统计域名不可达时，地图保留当前标签页或发布时最近一次成功读取的结果，标注 UTC 日期。未能送达统计服务的访问无法计入。

地图数据来自 [Natural Earth](https://www.naturalearthdata.com/about/terms-of-use/)，使用 [world-atlas](https://github.com/topojson/world-atlas) 的陆地轮廓和 [d3-geo](https://github.com/d3/d3-geo) 的 Natural Earth I 投影。字体、图标和地图相关许可见 `assets/licenses/`。

在 [Cloudflare Workers & Pages](https://dash.cloudflare.com/?to=/:account/workers-and-pages) 从 GitHub 导入此仓库，选择 `master` 分支，根目录用 `/`，Worker 名称填 `alextyj-github-io`，构建命令留空，部署命令用 `npx wrangler deploy`。也可以在仓库根目录运行 `npx wrangler login` 和 `npx wrangler deploy`。配置文件会创建 SQLite Durable Object。默认只接受来自 `https://alextyj.github.io` 的网页写入。自定义域名时同步调整根目录和 `_visitor/` 下两份 `wrangler.jsonc` 的 `SITE_ORIGIN`。

将部署后的完整 HTTPS 地址加上 `/visits`，作为 `_src/data/profile.yml` 的 `visitors_api` 重新生成并发布。留空关闭采集。无需客户端密钥。直接访问接口使用 GET，只读不计数。

[Worker 的 IP 地理信息](https://developers.cloudflare.com/workers/runtime-apis/request/) 只用于估算位置。应用数据库只存整度经纬网格和累计访问次数。无法定位的访问不记点。浏览器通过 sessionStorage 在同一标签页会话内去重，尊重 DNT 和 GPC。地图表现相对访问密度，密集区域的点数会压缩。访问次数不等同于独立访客人数，代理、网络出口和自动化流量都可能影响分布。

配色参考 [NIPPON COLORS](https://nipponcolors.com/#mizuasagi) 的水浅葱、青碧和藍。

Fun Facts 中的《无畏契约》超凡段位图标来自 [VALORANT-API](https://media.valorant-api.com/competitivetiers/03621f52-342b-cf4e-4f86-9350a49c6d04/21/largeicon.png)，版权归 Riot Games 所有。
