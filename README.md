# operation_platform

Vue 3 多平台运营台账，支持作品记录、数据快照、预算、采购和复盘。

## 本地开发

使用 Node.js 22.19 或更高的 22.x 版本，运行 npm ci 和 npm run dev，浏览器访问 http://localhost:5173/ 。没有本机数据时使用空模板。修改写入 data/ledger.md，旧版本在 data/history。npm test 运行单元测试。

## Cloudflare Pages

连接 GitHub 仓库，生产分支 master，根目录为仓库根目录，构建命令 npm run build:cloud，输出 dist。绑定独立的 D1 数据库，变量名 DB，修改绑定后重新部署。仅允许指定的正式域名访问，其他主机名返回 403。发布前检查主机名与扩展允许列表。不要向不受信任的预览分支绑定生产数据库。

新环境首次部署由管理员在本机运行 node cloud/setup.js 生成随机密码和校验值。只提交校验值，密码保存在 data/site-password.txt。重新部署沿用现有校验值，不能在 CI 中重新生成。云端首次登录后通过私有迁移文件初始化空台账。界面修改保存到 D1，保留历史版本。本地与线上分别存储。

运行 npm run build:cloud 后可在持有本机访问密码时执行 node cloud/check.js，使用内存 SQLite 检查认证和保存冲突。

## 可选浏览器扩展

加载 extension 目录，打开小红书、抖音或 B 站的作品管理页，选择固定账号别名后开始采集。切换账号前请停止采集。在台账勾选自动同步，保持两个页面打开。只采集当前已加载且可识别的作品，不自动翻页。扩展停止采集和台账暂停导入是两个独立操作。
