# physics · 个人工作台

> 高中物理教师的个人工作台：把日常真正在用的几件事——看成绩、查作业、讲物理过程、发作业——
> 收进**一个网址、一套导航、一种视觉**里。

**当前状态：S6 —— 五个模块都已可用**（物理演示 / 作业发布 / 作业登记 / 成绩归档 / 杂项）

📘 动手前先读：
- [`产品说明书.md`](./产品说明书.md) —— 架构、数据表、部署方案
- [`可行性讨论.md`](./可行性讨论.md) —— 下一步几个设想能不能做、怎么做
- [`docs/Supabase接入步骤.md`](./docs/Supabase接入步骤.md) —— **你这边要照着做的操作清单**

## 模块

| 模块 | 数据存放 | 状态 |
|---|---|---|
| 物理过程演示 | GitHub 仓库目录（运行时自动列目录） | ✅ 加文件不用改代码 |
| 作业发布 | **不搬进来**，跳转现有网址 | ✅ 学生书签和二维码继续有效 |
| 作业登记 | Supabase | ✅ 打钩录入 + 导出 CSV |
| 成绩归档 | Supabase 私有存储 | ✅ 多级目录 + 重命名 / 移动 |
| 杂项 | `config.js` 外链 + Supabase 私有桶 | ✅ 上传 HTML / 加外链 |
| 首页「＋ 添加板块」 | Supabase `custom_links` | ✅ 限站外跳转型 |

## 目录

```
index.html          门户外壳（顶栏 / 页脚）
assets/
  config.js         🔴 全站地址与连接配置（改网址只改这里）
  supabase.js       Supabase 薄封装（不引 SDK）+ 私有桶读写
  authcard.js       登录卡（作业登记 / 成绩归档 / 杂项共用同一份）
  links.js          自己加的板块（custom_links 表）+ 网址规范化
  tokens.css        结构令牌：字体 / 字号 / 圆角 / 尺度
  themes.css        配色（纸质档）
  style.css         布局与组件
  dom.js            极简 DOM 工具（el / $）
  shell.js          模块清单 + 导航 + 路由 + 登录态 + 首页加板块
  vendor/
    xlsx.full.min.js  SheetJS 0.18.5（MIT）—— Excel 导入用，**懒加载**（881KB，只在进导入页时下载）
apps/
  physics/
    demos.js        物理演示：列目录（仓库 + 上传）+ 上传 + iframe 舞台
    demos.json      兜底清单（见下文）
    demos/          ⭐ 演示文件放这里 —— 加文件不用改代码
  hwlog/
    hwlog.js        作业登记：班级 / 批次 / 打钩录入（自动保存）/ 删除 / 导出 CSV
    ui.js           作业登记内部共用小件：pageHead / notice / button / analysisShell …
    streak.js       🔴 连续缺交 / 表扬名单 / 抽人候选池 —— 全是**纯函数**
    pick.js         随机抽人：滚动动画 + 本轮不重复
    praise.js       表扬名单
    import.js       导入 Excel：选文件 → 预览 → 执行（SheetJS 懒加载）
    xlsx-parse.js   🔴 解析器是**纯函数**（不碰 DOM / 网络），配套 Node 断言脚本
  score/
    score.js        成绩归档：多级目录 + 重命名 / 移动 + 私有存储 + sandbox 预览
  misc/
    misc.js         杂项：固定外链（config）+ 上传的 HTML / 外链（Supabase）
scripts/
  test-xlsx-parse.mjs  🔴 改解析逻辑必须跑：node scripts/test-xlsx-parse.mjs
                       （backup 里的真实 xlsx 断言 + 合成边界用例）
  test-streak.mjs      🔴 改连续缺交/表扬/抽人规则必须跑：node scripts/test-streak.mjs
                       （34 条：连续次数、补交/请假打断、表扬淘汰规则、候选池）
  syntax-check.mjs     ⭐ 语法检查用这个，别用 node --check（对 ESM 漏检，见下）
                       node scripts/syntax-check.mjs
docs/
  Supabase接入步骤.md          ⭐ 你要照着做的那一份
  supabase-schema-1-建表.sql
  supabase-schema-2-RLS策略.sql
  supabase-schema-3-导入现有数据.sql   自动生成，别手改
  supabase-schema-4-成绩归档.sql       表 + 私有桶 grades + 桶的 RLS
  supabase-schema-5-重命名与移动.sql   两个 RPC 函数
  supabase-schema-6-加板块与杂项上传.sql  修函数权限 + custom_links + misc_items + misc 桶
backup/             你的原件备份（不要动）
产品说明书.md
可行性讨论.md
```

## ⭐ 物理演示怎么加新文件（不用改任何代码）

1. 浏览器打开 `github.com/oushenal/teacher-workbench/tree/main/apps/physics/demos`
   —— 仓库还没建的话，先建一个公开仓库，把这整个 `教师工作台/` 的内容推上去
2. 点 **Add file → Upload files**
3. 把 `.html` 拖进去 → **Commit changes**

刷新工作台，它就在列表里了。**文件名就是标题**（`2.7追及相遇问题演示.html` → `2.7 追及相遇问题演示`）。

### 它是怎么工作的

页面打开 `#/physics` 时，按**固定顺序**取三次：

| 顺序 | 来源 | 说明 |
|---|---|---|
| ① | **GitHub Contents API** | 实时列 `apps/physics/demos/` 目录 —— 能发现刚上传的文件 |
| ② | `apps/physics/demos.json` | 同源，跟站点同寿命（GitHub 连不上时顶上） |
| ③ | `localStorage` 缓存 | 上次成功的结果（断网时至少还能看清单） |

> 🔴 **①必须排第一，不能颠倒。** 如果先读 `demos.json`，新传的文件会被旧清单挡住，
> 「放进去就能看」这个承诺就废了。

`demos.json` **可以落后**，不用手动同步 —— API 通了就自动发现。
它只在仓库还没建 / 网络不通时顶上，也顺便让你能自定义标题、说明和顺序。

界面上会明写当前用的是哪一层（`共 3 个 · 本地清单兜底（GitHub 未连上）`），
并把失败原因摊开在一行「兜底原因 —— …」里，不让你猜。

### 已知的正常现象

- 仓库还没建 / 目录还不存在时，控制台会有**一条 404** —— 那是 API 探目录的正常响应，不是 bug
- 用 GitHub 网页传完文件后，Pages 重新构建约 1 分钟；列表是实时读 API 的，不用等构建

## 三条红线

1. **隐私优先** —— 学生姓名成绩只进带 RLS 的私有库，绝不进公开仓库或聊天记录。
2. **零构建、零外部请求** —— 不用框架/打包工具，依赖全部下载进 `vendor/`。
3. **不动已有项目** —— `记账网站*`、`原课件`、`新课件*`、`作业发布页` 一律不碰。

---

## 作业登记（`#/hwlog`）

数据在 Supabase。**首次使用照着 [`docs/Supabase接入步骤.md`](./docs/Supabase接入步骤.md) 做**：
跑三段 SQL → 在控制台建一个账号 → 登录。大约 5 分钟。

### 语义（与本地版 `backup/作业登记系统/` 完全一致）

| | 含义 | 存哪 |
|---|---|---|
| √ | 按时交（默认） | **不落库** —— 没有记录就是 √ |
| ○ | 未交 | `hw_marks.mark = 'missing'` |
| 补 | 补交 | `'redo'` |
| 假 | 请假 | `'leave'` |

**只存异常**：一次作业 45 人最多写几条，而不是 45 行。
**一个批次存在 = 已登记；没有行 = 按时交。**

### 能干什么

| | |
|---|---|
| **录入** | 点一下学生切换标记：√ 按时交 → ○ 未交 → 补 补交 → 假 请假。改动 **700ms 防抖自动保存** |
| **全部已交** | 一键把全班重置为 √，再单独点掉没交的人（老师实际姿势，不是逐个点 50 下） |
| **复制未交名单** | 逐行 `学号 姓名`，可直接贴群里 |
| **删除作业** | 作业列表每行右边，和录入页工具栏都有。**两步确认**（点「删除」→ 变「确认删除 / 取消」），6 秒不点自动收回 |
| **调整次序** | 每行右侧 ↑↓，交换相邻批次的 sort 并写库。补录 / 延后录入时用。显示顺序 = 最新在前 |
| **改作业名称** | 两处入口：班级列表行的「改名」（行内改）、录入页工具栏「改名」（展开表单）。重名会被拦下 |
| **按学号批量标记** | 录入页面板：输入学号（可只输后两位）批量打 ○ / 补 / 假，其余自动 √。见下 |
| **连续缺交名单** | 概览页「分析」入口：两个班谁连续 2 次以上没交，连着几次、哪几次。见下 |
| **随机抽人** | 概览页「分析」入口：从最近一次未交名单里滚动抽取，定格显示姓名 + 连续缺交次数。见下 |
| **表扬名单** | 概览页「分析」入口：从未欠交的学生 + 上交次数。见下 |
| **班级管理** | 改名 / 归档 / 恢复；「＋ 新建班级」= 上传花名册建新班。见下 |
| **班上传演示** | 物理演示页「＋ 上传演示文件」：传完立刻能用，配 Token 会同步回仓库。见下 |
| **导出表格** | 整个班导成 CSV：行=学生、列=每次作业 + 按时交/补交/未交/请假/合计。**结构和旧版 `作业登记总表.xlsx` 一致**，Excel / WPS 双击就能开 |
| **导入 Excel** | 班级页工具栏「⬆ 导入 Excel」。把旧表整个导进来（见下） |

> CSV 带 **UTF-8 BOM** —— 不加的话 Excel 打开中文是乱码。
> 导出走的是纯前端 `Blob` + `URL.createObjectURL`，不经过任何服务器。

### 班级管理（概览页）

- **新建班级**：工具栏「＋ 新建班级」→ `#/hwlog/~import`（导入页，不预设班名）。
  班级名可从工作表名 / 文件名猜，也能手填；不存在的班会自动创建。
- **改名**：卡片右上角 ✎ → 整张卡变输入框。表上有 `unique (user_id, name)`，
  先查内存给人话提示（「已经有班级叫「X」了」），失败保持编辑态。
- **归档**：卡片右上角 ⬒ → 写 `cohorts.archived_at`。归档只是收进「已归档」折叠区，
  **不删任何数据**；点 ↺ 可随时恢复。归了档的班仍能打开看历史作业。
- **按用户隔离**：`cohorts` 的 RLS 是 `user_id = auth.uid()`，
  不同账号天然只看到自己的班，不用额外做。
- ⚠️ **名字就是路由**（`#/hwlog/2班`）。改名后旧地址会显示「班级不存在」，
  回列表点一下即可 —— 没改成用 id 做路由，因为改名是低频操作，改路由要动所有链接。
- 🔴 **必须跑第 ⑧ 段 SQL**（`docs/supabase-schema-8-班级归档.sql`）。
  没跑时 `archived_at` 列不存在，整条 select 会 400、作业登记直接打不开 ——
  所以 `loadCohorts` 做了**降级**：捕获该错误后退回不带该列的查询，
  页面顶部提示「归档功能还没开通」，归档按钮隐藏，改名照常可用。

### 改作业名称

两处入口，共用 `renameAssignment()`（校验与写库只有一份）：

| 入口 | 形态 |
|---|---|
| 班级列表每行 | 点「改名」→ **整行就地变输入框**，回车保存 / Esc 取消（`S.editing` 记录哪一行在编辑） |
| 录入页工具栏 | 点「改名」→ 下方展开小表单（`S.renaming`），改完标题、`<h1>` 立刻跟着变 |

- 🔴 表上有 `unique (cohort_id, title)`：**先查内存给出人话提示**（「这个班已经有一次叫「X」了」），
  真撞库再把 23505 的英文错误翻译一遍 —— 不能让老师看 `duplicate key value violates...`
- 失败时**保持编辑态**（不清空输入），方便就地改掉再存
- 进/出页面会清对方的状态：`renderCohort` 清 `S.renaming`、`renderEntry` 清 `S.editing`，
  否则切页回来还停在编辑状态

### 连续缺交名单（`#/hwlog/~streak`，计算在 `apps/hwlog/streak.js`）

概览页底部的「○ 连续缺交名单」进去，两个班分节列出。

**规则**（纯函数 `computeStreaks`，不碰 DOM）：

- 从**最近一次**作业往回数，连续 `○ 未交` 的次数
- 一遇到不是 ○ 的就停：**√ 交了、补 补交、假 请假都会打断**
  （补交说明交了，请假不算缺交 —— 两个都不该算进连续缺交）
- 连续 **≥2 次**才列出；只缺 1 次不显示
- 显示「连续 N 次」+ 具体是哪几次（最新在前，超长省略，`title` 里有完整列表）
- 按次数降序、同次按学号排

- 🔴 **统计基准 = 每个班 sort 最大的那次作业**，页面顶部会写出基准作业标题。
  如果某个批次「建了但还没录」，它会被当成全员 √，**把所有人的连续记录打断** ——
  所以基准必须显眼，让人能立刻发现"基准不对"。
- 全量异常记录一次性拉（`loadAllMarks`，200 条量级），离开页面就丢缓存（`S.streakMarks = null`），
  保证从录入页回来看到的是最新数据。
- 断言：`node scripts/test-streak.mjs`（34 条，三个分析的规则一网打尽）。**改 streak.js 必须跑。**
- 三个分析页共用一份全量缓存：`ensureMarks()` 幂等加载一次，
  离开任一分析页（`S.streakMarks = null`）下次重新拉 —— 录入改了标记不会看到旧数据。

### 随机抽人（`#/hwlog/~pick`）

抽的是**最近一次作业的未交名单** —— 让没交作业的人回答问题，这个设计本身就是提醒。

- 顶部切班；显示基准作业标题与未交人数
- 点「随机抽取」→ 名字快速滚动（55ms 起）→ 逐步放慢（270ms）→ 定格
- 定格后显示 **姓名 + 学号 + 连续缺交 N 次**：
  ≥2 次用身份色加粗；只有 1 次则中性写「本次未交（连续 1 次）」——
  一上来就红字吓人不合适
- **本轮内不重复抽同一人**；抽完按钮变「再来一轮」，点了自动重置
- 🔴 滚动过程**只改 DOM 节点，绝不调 `rerender()`** —— 整页重绘会打断动画、节点引用失效
- 🔴 滚动时"撞到同一个名字"要**直接重抽**，不要"撞了就延时重试"：
  那样每次重试都不推进步数，实测总时长会从 1.4s 漂到 3.5s

### 表扬名单（`#/hwlog/~praise`）

- **从未欠交** = 所有作业里没出现过 `○ 未交`，也**没出现过 `假 请假`**
  （请假那次确实没交，只是豁免了 —— 所以不算"从未欠交"）
- **补交算已交**，不淘汰；但会标出「含补交 N 次」
- 每人显示「共 N 次全交」，按学号排（这是名单，不是排行榜 —— 老师找名字方便）

### 物理演示 · 上传（`apps/physics/demos.js`）

列表是**两个来源合并**的：

| 来源 | 存哪 | 加载方式 | 说明 |
|---|---|---|---|
| 仓库 | `apps/physics/demos/` | **同源**相对路径 | 早先放进去的还在，继续列得出来 |
| 上传 | Supabase 公开桶 `demos/{uid}/` | **跨域**直链 | 页面里直接传，立刻能用 |

- 上传：`＋ 上传演示文件` → 选 .html（可多选，≤10 MB）→ 上传，**立刻出现在列表里**。
- 列表里只在 Supabase 的文件带「上传」小标签；两边同名时**以仓库为准**（同源更快）。
- 🔑 **加载方式不同是故意的**：上传的文件走 Supabase 跨域直链，演示 HTML 在
  不透明源里跑，读不到本域的 localStorage。仓库文件仍是同源
  （避免破坏依赖 localStorage 存参数的演示）。
- 🔴 **要跑第 ⑨ 段 SQL**（建 `demos` 公开桶 + 策略）。没跑时列表照常（仓库部分），
  上传会报「存储桶 demos 不存在」。

> **2026-11-24 决定：不再同步到 GitHub。** 原来做过「同时写回仓库」，
> 需要额外的 Fine-grained PAT，收益抵不上维护成本。现在上传一律只存 Supabase。
> `assets/github.js` 与设置页的「GitHub 同步」区块已删除；
> 浏览器里残留的旧 PAT 由 `boot()` 顺手清掉（`physics.gh.token`）。
> 仓库那条路**仍保留只读** —— 老演示不会消失。

**上传不通怎么办**：上传区有「检查环境」按钮，按顺序探
（① 登录态 ② 桶可读 ③ 能写入 ④ 能删除），每项给 ✅/❌ + 原因。
③ 会真传一个 `.probe-*.txt` 再立刻删掉，不会留垃圾。

🔴 **本地地址和线上地址是两个不同的网站**（`127.0.0.1` ≠ `oushenal.github.io`），
localStorage 按域名隔离 —— **登录状态不互通**，本地打开要重新登录一次。

### 按学号批量标记（移植自本地版右侧栏）

录入页右侧面板（手机端在名单**上方**），三组输入框：○ 未交 / 补 补交 / 假 请假。

- **只写学号**，空格 / 逗号 / 换行分隔；没写的人自动 √
- **可只输后两位**：2班学号 41401…41445 的最长公共前缀 414 会自动补上，输 `05` = 41405
- 三层识别（`resolveNo`）：完整学号 → 补前缀 → **后缀唯一匹配**；认不出的 token 标红提示原因
- 打开时把**已有标记反显到框里** —— 能看到谁没交，也能就地改
- 与名单双向同步：点名单后重写输入框；**正在打字的那一格跳过**（不打断光标）
- 点 chip 可去掉某人；改动仍走原来的 700ms 防抖自动保存

纯函数：`noPrefix` / `resolveNo` / `parseNos`（不碰 DOM，可单独测）。

### 导入 Excel（`apps/hwlog/import.js` + `xlsx-parse.js`）

**拖文件 → 预览 → 确认**，三步。解析在浏览器里做（SheetJS 懒加载，`assets/vendor/`），
**文件不上传到任何服务器**。

- 认表方式：前 15 行里找同时含「学号」「姓名」的行做表头；学号、姓名之外的列 = 作业列；
  「合计/按时交/补交/未交/请假/备注」列自动跳过；格子认 `√ ○ 补 假`（全角半角都认）。
- **每个工作表可以选不同的目标班级**（默认从表名/文件名猜），也能新建。
- 预览页写清**会发生什么**：新增几个学生、几次作业、**哪几次已存在会被覆盖**。
- ⚠️ 已存在作业会被覆盖（这是导入的本意），预览页用粗体标出，不要悄悄合并。
- 🔴 **导入是幂等的**：学生按学号、作业按标题匹配；标记「先 upsert 再删多余」。
  同一份文件重导结果一样。中途断了可以原样重跑。
- 🔴 **空格子按「按时交」处理**，预览页会提示有几个 —— 旧表本来应该每格都有值。
- 解析器是**纯函数**（`xlsx-parse.js`），配套 `scripts/test-xlsx-parse.mjs`：
  `node scripts/test-xlsx-parse.mjs`，用 backup 里的真实 xlsx 断言
  （94 学生 / 18 批次 / 216 异常 / ○206·假8·补2），backup 不在时只跑合成用例。
  **改解析逻辑必须跑这个。**

### 🔴 改这块之前必须知道的

- **RLS 是唯一的安全边界**。anon key 是公开的（写在 `config.js`、随网页发出去），
  没有 RLS 就等于把学生名册挂公网。四张表每张 4 条策略，条件都是 `auth.uid() = user_id`。
- **视图必须带 `security_invoker = true`**。Postgres 视图默认以创建者权限运行，
  在 Supabase 里创建者通常是 postgres 超级角色 → **会绕过 RLS** → 全库可读。
- **`primeHwlog` 里那个 `primed` 闸门不能去掉**。只靠「数据为空就再拉一次」判断，
  一旦失败就会变成「失败 → 重绘 → 又拉 → 又失败」的**无限重试循环**
  （实测假令牌下刷出 11 条 401）。失败后必须由用户点「重试」。
- **登录用邮箱 + 密码**（2026-10-17 从 Magic Link 换过来）。
  原因：Supabase 的 Site URL 默认是 `localhost:3000`，邮件里的链接指向 localhost 打不开。
  密码登录不涉及跳转，整个绕开。`captureSessionFromUrl()` 留着备用（恢复密码的链接会用到）。
- **401/403 要清会话**，否则用户卡在一个永远失败的重试按钮上。权限不足必须给出口。
- 🔴 **`[hidden]` 会被作者样式盖掉**。`[hidden] { display: none }` 来自浏览器 UA 样式表，
  而作者样式优先级更高 —— `.btn { display: inline-flex }` 就让 hidden 的按钮照样显示。
  两步确认的「确认删除 / 取消」是靠 hidden 藏的，**实测三个按钮一起露在屏幕上**。
  全局加了一条 `[hidden] { display: none !important; }` 兜底。**加带 display 的按钮样式时都要当心。**
- 🔴 **导入页必须在「班级不存在」判定之前**。从零开始（库里还没有班）正是最需要导入的时候，
  先判 `!c` 会把入口堵死，变成「想建班得先进班」的死循环（实测踩过）。
- 🔴 **compare 类函数的参数类型要对**。`compare(sheet, cohorts)` 需要班级**对象**数组
  （要读 `c.students` / `c.assignments`），第一版传了名字**字符串**数组 →
  `x.name` 永远 undefined → 已有班级永远判成「新建」，而且**不报错**。
  传对象就传对象，传名字就传名字，别混。
- **SheetJS 的 `readFile()` 在浏览器 bundle 里不可用**（没有 fs）：浏览器里
  `File.arrayBuffer()` + `XLSX.read(buf, { type: 'array' })`；
  Node 里 `readFileSync` + `{ type: 'buffer' }`。
- **测解析器别在浏览器里点**：解析写成纯函数（`xlsx-parse.js` 不碰 DOM / 网络），
  Node 直接 import + `require(vendor 的 UMD)` 跑真实文件断言。改一行逻辑 2 秒出结果。
- 🔴 **写新函数前先想局部变量名**。`moveAssignment` 里第一版写了
  `const sb = b.sort ?? 0` —— **遮蔽了模块顶部 import 的 Supabase 客户端 `sb`**，
  报 `sb.update is not a function`，而且 `--check` 语法检查完全查不出来
  （遮蔽是合法的）。这是这个项目第二次栽在同名遮蔽上（上一次是 `el`）。
  红线：模块顶层的 import 名（`sb` / `el` / `$` / `XLSX`）不许当局部变量名。
- 🧪 **验交互别只截屏**。删除/导出这类逻辑用 CDP 一步步点、断言 DOM；
  纯计算（如 CSV 拼装）抽成 `buildCsv()` 导出，用 `_t.mjs` 在 Node 里跑断言，
  更快也更准。导出更硬的一招：**劫持 `URL.createObjectURL` 把 Blob 内容读出来**。

## 要改的几处都在哪

| 想改什么 | 改哪个文件 |
|---|---|
| **作业发布的跳转网址** | `assets/config.js` → `publish.url` |
| **杂项里的外链** | `assets/config.js` → `links` 数组，加一项就多一行 |
| 物理演示的仓库目录 | `assets/config.js` → `repo` |
| Supabase 连接（还没填） | `assets/config.js` → `supabase` |
| 配色 | `assets/themes.css` |
| 加/减模块、改卡片文案 | `assets/shell.js` → `MODULES` 数组（导航和卡片都从它生成） |
| 字号、圆角、间距 | `assets/tokens.css` |

## 设置（`apps/settings/settings.js`）

五个区块：**连接状态**（本机存储 / Supabase / 作业发布 —— 从首页挪来的）、**外观**
（主题 + 身份色色相）、**账户**（显示名 / 邮箱 / 改密码 / 注销）、**数据**（自检）、**关于**。

- **显示名**存 Supabase `auth.users.user_metadata.display_name`，
  顶栏 `paintLogin()` 优先读它，没有才回落到邮箱前缀。`currentDisplayName()` 统一取值。
- **改密码**走 `PUT /auth/v1/user`，返回的新 token 直接续上会话（用户不会被登出）。
- **注销账户**走 `DELETE /auth/v1/user`，会连带删掉名下全部数据（外键级联）。
  两步确认，**第一步不用 danger 样式** —— 别让人一进设置就被一个红按钮吓到。
- **外观**：`assets/theme.js` 统一管理，切换写 `<html data-theme>` +
  `localStorage['physics.theme']` + `colorScheme`（原生控件跟着变）。
  boot() 在第一次渲染**之前**恢复主题，否则会闪一下默认浅色。

## 外观

**两个独立维度**（都在设置页切换，`assets/theme.js` 管理）：

### ① 明暗主题（`setTheme('paper'|'ink')`）

| | 调性 |
|---|---|
| **paper** 纸质档（默认） | 暖米白纸底 + 深墨字 + **赭红**身份色 + 冷蓝次强调 |
| **ink** 墨夜 | 深墨底 + 米白字，赭红提亮 —— 课堂投屏 / 夜间 |

### ② 身份色色相（`setHue(11~280)`）—— 只转色环，饱和度/亮度不变

身份色系列用 `hsl(var(--brand-hue) …)` 表达，换色系只改一个数字：

| 预设 | hue | 效果 |
|---|---|---|
| 赭红（默认） | 11 | 暖砖红 |
| 琥珀 | 32 | 橙黄 |
| 苔绿 | 140 | 绿色系 |
| 青碧 | 175 | 青绿 |
| 靛蓝 | 215 | 蓝色系 |
| 紫棠 | 280 | 紫色系 |

持久化在 `localStorage['physics.hue']`。冷蓝次强调（`--accent`）**不随身份色转**
—— 它是数据与链接色，转了会让全站链接跟着变，视觉会乱。

### 板块卡片可编辑标题 / 描述

- **内建 5 个**：卡片右上角 ✎，只改 `name` / `desc` 两个文案字段，
  存 `localStorage['physics.module-overrides.v1']`（`assets/overrides.js`）。
  **换设备或清浏览器缓存会还原** —— 它是本机偏好，不是云端数据。
  id / 路径 / 跳转目标**不可改**（否则导航和路由全乱）。
- **自定义板块**：同样 ✎ 编辑，存 Supabase（`renameLink`）。
- 编辑按钮（✎）和删除（×）都是卡片的**兄弟**节点（卡片是 `<a>`，不能嵌交互元素）。
- 更多页的模块清单、首页卡片都会应用覆盖（`applyOverride`）。

---

## 成绩归档（`#/score`）

自建目录，层级不限。**只做「存 · 找 · 看」**，分析过程不在这里做。

```
成绩归档 / 2026-2027 上学期 / 第一次阶段性测试 / 2班 ……
```

### 目录结构：`path text[]`，层级不限

| kind | 含义 | `path` 装什么 |
|---|---|---|
| `folder` | 一个目录 | 它的**父**目录；完整路径 = `path + title` |
| `file` | 上传的 HTML | 所在的**完整**目录路径 |
| `url` | 只填一个外链 | 同上 |

**加一层新目录 = 用更长的 path，不改表、不改代码。**
整个表一次取回（条目量很小），树在前端拼 —— 比写递归查询简单得多，也不容易错。

### 能干什么

| | |
|---|---|
| **自建目录** | 「＋ 新建目录」，层级不限 |
| **上传 HTML** | 「⬆ 上传 HTML」，可多选；**自动从文件名猜班级**（`2班_…` → 2班）|
| **添加外链** | 报告在别的站上时用，只存一个网址 |
| **班级筛选** | 列表上方胶囊：2班 / 6班 / 全部 |
| **目录排序** | 目录行右边 ↑↓（同级手动排）|
| **重命名** | 目录行 / 条目行都有；原地改，回车保存、Esc 取消 |
| **移动** | 单条走行内「移动」；批量勾选后上面出现「已选 N 项 · 移动到…」|
| **打开** | 站内全屏预览（sandbox）+ 下载 |

### 🔴 重命名目录为什么走数据库函数

`archive_items` 的 `path` 是**数组**，子项里存的是**完整路径**。
目录改名时，所有子孙的 `path` 前缀都得跟着换 —— 在前端就是「查出来 → 逐个算 → 逐个发请求」，
**中途失败会留下一半新前缀、一半旧前缀的孤儿数据**（看不见，但确实在库里）。

所以第 ⑤ 段 SQL 里写了 `rename_archive_folder()`：一条语句、一个事务，
要么全成要么全不成，顺手还能查重名。移动同理走 `move_archive_items()`。

> 函数用默认的 `SECURITY INVOKER` → RLS 照常生效，不会因为包了个函数就绕过权限。
> 另外 `revoke ... from public` + `grant ... to authenticated`，anon 调不了。

**目录本身不支持移动**（只能改名）—— 移动目录会牵扯整棵子树的路径重写 + 环检测，
风险大、用得少，先不做。

### 🔴 改这块之前必须知道的

- **报告里有真实姓名和分数 → 存储桶必须是私有的**（`grades`，`public = false`）。
  第 ④ 段 SQL 里有一句 `on conflict do update set public = false` 会把误改成公开的桶纠回来。
- **预览用 `srcdoc` + `sandbox`，绝不能加 `allow-same-origin`**。
  不加它就是独立源，报告碰不到本站的 localStorage 和登录令牌。
  实测断言：`iframe.contentDocument === null`（能读到就说明隔离失效了）。
- **`storage.objects` 的 RLS 必须手动建**。Supabase 默认不给存储对象开策略 ——
  漏了的话登录用户之间会互相看得到。条件用 `auth.uid() = owner`。
- **上传的 key 用纯 ASCII**（`{uid}/{时间戳36进制}-{随机}.html`），
  避免中文文件名在 URL 编码上出幺蛾子 —— 显示名另存在表的 `title` 里。
- **删目录要手动级联**：`archive_items` 的 `path` 是数组，**没有外键关系**，
  删 `folder` 行不会带走子项。`removeItem()` 里手动按 `path` 前缀连带删。
- **登录卡别写第二份**：抽在 `assets/authcard.js`。作业登记和成绩归档共用同一个
  Supabase 会话，两处说法不一致最容易被当成"又坏了"。

---

## 首页「＋ 添加板块」（`custom_links`）

登录后，首页网格**下面**有一行 `＋ 添加板块`。填「板块名 + 网址 + 说明」，保存即在网格里多一张卡。

- 数据在 Supabase 的 `custom_links` 表（第 ⑥ 段 SQL）
- 读写在 `assets/links.js`：`loadLinks / addLink / removeLink / renameLink`
- 卡片复用 `cardView()`，只是外面包一层 `.card-wrap` 放右上角的 `×`（两步确认）
- 编号接着内建模块往下排（`06`、`07`…）
- **幽灵格按「卡片总数」补**：`ghostCells(MODULES.length + mine.length)`
  —— 只按内建数量补就会补错，最后一行会露网格底色（踩过）

### 🔴 改这块之前必须知道的

- **只能加「站外跳转」型板块。** 站内应用是代码写出来的，
  「点一下添加按钮就长出一个应用」做不到。内建 5 个模块永远在 `shell.js` 的 `MODULES` 里。
- **自定义板块不占手机底栏。** `tabbarNav()` 只取 `MODULES`，
  超过 `TAB_MAX`(4) 就折叠成「更多」。自己加的板块出现在首页和「更多」页。
- **删按钮必须是卡片的兄弟，不能塞进卡片里。**
  `.card` 本身是 `<a>`，HTML 不允许交互元素嵌套（塞 `<button>` 进去 DOM 会被改坏）。
  所以结构是 `<div class="card-wrap"><a class="card">…</a><button class="card-del">×</button></div>`。
- **不能只靠 `:hover` 显示删除按钮**：手机上永远 hover 不到，按钮等于不存在。
  默认给 `opacity: 0.5`（淡但看得见），hover/聚焦/举起手时变实。
- **`normalizeUrl()` 会补 `https://`**。老师手输一般只敲 `example.com/x`，
  不补就是相对路径，点开变 404。
- **登录态一变就 `resetLinks()`**（在 `render()` 开头比对 `lastSignedState`），
  否则换账号还会挂着上一个人的板块。
- 🔴 **说明列叫 `note`，不叫 `desc`。** `desc` 是 SQL **保留字**（`ORDER BY … DESC`），
  当列名会直接报 `42601: syntax error at or near "desc"`，整段 SQL 一句都不执行。
  想用也不是不行，但得处处写成 `"desc"` 加双引号 —— 查询串里更难看，不如换名字。
  数据流：DB 列 `note` → `links.js` → `shell.js` 里转成卡片的 `desc`（UI 层字段，与数据库无关）。

---

## 杂项（`#/misc`）

两块内容，来源不同：

| | 存在哪 | 谁能看 | 怎么加 |
|---|---|---|---|
| **站外链接** | `assets/config.js` 的 `links` 数组 | 所有人（含未登录） | 改代码 |
| **我上传的** | Supabase：`misc_items` + 私有桶 `misc` | 只有登录后你自己 | 页面上点「＋ 上传 HTML」/「＋ 添加外链」 |

住宿生大巴点名表放在「站外链接」里 —— 它是自己的独立站点，不必占存储。

### 🔴 改这块之前必须知道的

- **私有桶的读法**：`sbStore.download()` 拿到 Blob → `.text()` → 塞进 `iframe srcdoc`。
  **不能直接给 iframe 一个 `/object/...` 的地址**：那要求登录头，`<iframe src>` 带不上。
- **预览同 `sandbox` 规矩**：`allow-scripts allow-popups allow-modals`，
  **不给 `allow-same-origin`**。上传的 HTML 碰不到本站 localStorage。
- **上传的 key 用纯 ASCII**（复用 `sbStore.upload`），标题单独存在 `title` 里。
- **直接刷新到 `#/misc/~view/<id>` 时记录还没拉回来**：
  `primed` 为 false 时显示「正在打开…」而不是「找不到」，
  `render()` 那边会触发 `primeMisc()` 并重绘。**别在这里自己发请求**。
- **`primed` 闸门不能去掉**（同上：失败 → 重绘 → 再拉 → 无限重试）。

---

## 部署

| | |
|---|---|
| **仓库** | `oushenal/ForPhysicsTeacher_personal`（public） |
| **线上** | https://oushenal.github.io/ForPhysicsTeacher_personal/ |
| **Pages 源** | 分支 `main`，根目录 |

仓库根目录 = **`教师工作台/` 里的内容**（`index.html` / `assets/` / `apps/` / `README.md`）。
本地这个目录**不是** git 仓库 —— 推送靠手动上传覆盖。

### 🔴 往 GitHub 推的时候，这些绝对不能推

仓库是 public 的：

| 可以推 | ❌ 不能推 |
|---|---|
| `index.html`、`assets/`、`apps/`、`README.md` | **`backup/`** —— 里面有学生名单 `名单.json` 和作业总表 xlsx |
| | **`docs/supabase-schema-3-导入现有数据.sql`** —— 里面有 94 个学生的真实姓名 |
| | 其余 `docs/`、`产品说明书.md`、`可行性讨论.md` —— 无学生数据，但也没必要放网上 |

站点**不依赖** `docs/` 和 `backup/`，不放上去完全不影响运行。

### 推完之后

- Pages 重新构建约 1 分钟
- **物理演示的列表是实时读 GitHub API 的**，不用等构建 —— 传个 .html 进
  `apps/physics/demos/` 刷新就能看到
- `index.html` 本身会被 GitHub Pages / 浏览器缓存，看不到新版本时等等或强刷

---

## 本地预览

**必须用 HTTP 打开，不能双击 `index.html`。**
`<script type="module">` 在 `file://` 下会被浏览器的 CORS 策略直接拦掉，页面一片空白。

```bash
cd "D:/AI相关/workbuddy储存路径/课件制作/教师工作台"
python -m http.server 8412
# 然后开 http://127.0.0.1:8412/
```

## 改动纪律

**改了 `assets/` 或 `apps/` 里任何文件，都要升 `?v=N`（一处都不能漏）：**

```bash
grep -rn "v=[0-9]" index.html assets/*.js apps/*/*.js
```

一处都不能漏 —— 包括 **JS 之间的 import**。别手数「一共几处」，直接跑：

```bash
sed -i 's/?v=25/?v=26/g' index.html assets/*.js apps/*/*.js
grep -rho "v=[0-9]*" index.html assets/*.js apps/*/*.js | sort -u   # 应该只剩一个新的
```

漏改 = 浏览器（以及日后的 CDN）拿旧缓存，而且**不报错**，你会以为改动没生效。
这条在 `作业发布页` 项目上真踩过（改了 `store.js` 线上没变）。

## 已验证的尺寸基线

| 视口 | 卡片列数 | 横向溢出 |
|---|---|---|
| 1280 / 1366 / 1440 / 1600 / 1920 | **4 列** | 无 |
| 768 / 900 / 1024 / 1100 | **2 列** | 无 |
| 390 | **1 列** | 无 |

> ⚠️ **列数必须能整除 4 或 2，否则最后一行会缺格。**
> `.grid` 是「1px 缝隙连成的一张台账表格」，底色是**线色** ——
> 缺格时那块底色会**糊成一大块土黄**（踩过）。
> 解法：`ghostCells()` 自动补**幽灵格**到 4 的倍数（4 的倍数一定也能被 2 整除），
> ≤700px（1 列）时由 CSS 隐藏。
> **改卡片数量不用动断点，幽灵格会自己算。**

## 已踩过的坑

- 🔴 **ES Module 重复声明会让整页白屏**：`shell.js` 里既 `import { el }` 又在下面
  `function el(...)` → `SyntaxError: Identifier 'el' has already been declared`，
  **整个模块不执行，首页一片空白且没有任何可视提示**。抽出 `assets/dom.js` 时踩过一次。
  ⚠️ 同一个文件里还有 `toast()` 的 `const el = $('#toast')` —— 合法但会**遮蔽**同名导入，
  已改名成 `box`。**凡是抽出公共函数，都要 grep 一遍同名局部变量。**
- 🔴 **「有专页的模块」会被路由注册循环覆盖成占位页。**
  `#/misc`、`#/physics` 有专门的渲染函数，但后面那个
  `for (m of MODULES) ROUTES['/'+m.id] = () => renderPlaceholder(m)` 又把它盖掉了，
  表现是**点进去显示「尚未开始实现」**。
  修法：注册占位页前先 `if (m.external || ROUTES['/'+m.id]) continue;`。
  凡是「先单独注册、再循环批量注册」的地方都要当心这个。
- 🔴 **`flex-direction: column` 下 `flex-basis` 作用于「高度」**。状态条在手机端改成竖排后，
  `.status-item { flex: 1 1 190px }` 把每一项撑成了 190px 高的巨块（实测 190 → 44 才正常）。
  竖排容器必须重置为 `flex: 0 0 auto`。
- 🔴 **Chrome 直接命令行启动会被沙箱静默拦掉**：`chrome --version` 无任何输出、退出码 0、
  **不报错、也不生成截图**（表现极具误导性，像浏览器坏了）。加 `--no-sandbox` 会报
  `sandbox-center cmd decisionRecord missing actual resource subject`。
  ✅ 可行路径：**从 Node 里 `spawn`** Chrome（`--headless=new --remote-debugging-port=…`）+ 自写 CDP，
  并给那次 Bash 调用加 `dangerouslyDisableSandbox`。
- 🧪 **验证布局别靠截图目测** —— 用 CDP 把 `getBoundingClientRect()` 的数字打出来，
  一次看清列数、溢出、各项高度。截图只用来确认「好不好看」。
  （「5 张卡露出网格底色」这个问题截图能看出来，但「1366 变 3 列」只能靠量。）
- 🎨 **`--font-title` 那条回退链在本机只会落到 SimSun**（思源宋体 / Noto Serif SC / Songti SC 都没装）。
  用 canvas 量宽度可以快速判断某个字体装没装：宽度等于 `sans-serif` 就是没装。
  ⚠️ 写字体样张 HTML 时，CSS 里的**双引号会截断 `style="..."` 属性**，让整行测试静默失效。
- 📝 **内置预览面板会改写 mtime**。写文件报 "modified since read" 时先
  `grep data-page-node-id` 确认有没有被污染，没污染就重读一遍再写。
- 🐌 **慢操作必须「点下去立刻有反应」。** 成绩归档的「移动到…」是
  RPC + 重新拉列表两个网络往返，慢的时候一两秒界面没动静 ——
  用户会以为没点上，**于是又点一次**，那才真容易出事。
  做法：点击瞬间整块进忙碌态（其它项 `opacity: .32`）、被点的那项改文案
  + 用 `::after` 画一个 CSS 转圈、`pointer-events: none` 挡住重复点击。
  实测断言：点击后 **80ms** 内 `busy === '1'`、`animationName === 'spin'`。
- ↩️ **做完一件事要给出「去了哪」。** 移动完条目从当前目录消失了，
  只弹一句「已移动 2 项」没法确认去向 —— 提示条右侧要带「去看看 →」直接跳到目标目录。
- 🔁 **别让同一行里出现两遍同样的值。** 杂项的行一开始 `link-desc` 和 `link-url`
  都填了 `47 KB · 2026-10-12`，同一行出现了两次。左侧放 `note`，右侧放元信息。
- ⚠️ **状态条不能写死。** 首页「Supabase 未连接」曾经是常量，
  登录之后还那么写 —— 页面状态说假话比不显示更糟。改成 `envStatus()` 按登录态算。
- 🧩 **Supabase 的 `ALTER DEFAULT PRIVILEGES` 会给 anon 显式授权新函数**，
  `revoke ... from public` 收不回来，必须 `revoke ... from public, anon, authenticated`。
  判据：`has_function_privilege('anon', oid, 'execute')` 要是 `false`。
- 🔤 **SQL 列名别用保留字**：`desc` 会让整段脚本报 `42601` 且**一句都不执行**
  （连接权限修复也一起白跑）。同类还有 `order` / `user` / `check` / `limit`。
  表里叫 `note`，前端在 UI 层再映射成 `desc`。
- 🏷️ **小节标题必须用 `<h2>`**：`style.css` 只给 `.sect h2` 定了样式。
  在 `apps/misc/misc.js` 里自己抄了一份 `section()` 却写成 `<span class="sect-t">`，
  结果杂项页两个小节标题一点样式都没有 —— 看着像小字，但不会报错，只能靠截图发现。
  **重复实现公共小件时，复制的是结构不是样式，最容易漏这一层。**
- 🪣 **存储桶错误文案里的桶名要从 path 正确解析**：`object/demos/x` 的桶在 `[1]`，
  但 `object/list/demos` 的 `[1]` 是 `'list'`，桶在 `[2]` —— 一开始只取 `[1]`，
  报错变成「存储桶 list 不存在」，反而误导人。
- 🔤 **正则回溯会把 `2.7` 拆成 `2 .7`**：`/^([\d.]+)(?=\S)/` 对 "2.7 追及" 先试 "2.7"，
  后面是空格不满足 `(?=\S)`，于是**退一步只匹配 "2"**，刚好满足 → 插出 "2 .7 追及"。
  改成先 `match(/^[\d.]+/)` 整段取数字，再单独判断边界（`prettify()`）。
- 🧩 **作业登记的小件已收到 `apps/hwlog/ui.js`**（pageHead / notice / button / fmtDate /
  analysisShell / loadingLine）。`button` 和 `notice` 原本在 hwlog.js 和 import.js
  各写一份，再加抽人页、表扬页就是四份 —— 收拢后再加页面直接 import。
  `analysisShell(title, sub)` 返回 `{ frag, bar }`，三个分析页共用同一套标题 + 返回按钮，
  各自往 `bar` 里加自己的按钮（复制名单 / 班级切换）。
- 🍞 **`toast` 现在只有一份**（`assets/dom.js`）。以前 shell.js 和 settings.js 各写一份，
  hwlog.js 忘了写 —— 改名成功后一调 `toast()` 就 `TypeError`，
  而且**把后面的 `rerender()` 一起带走了**（页面停在编辑态，看起来像保存失败）。
  凡是「页面级小件」（toast / 状态标记 / 小节标题），先看 dom.js 里有没有，没有再新增。
- 🔴 **`node --check` 对含 `import`/`export` 的 ESM 文件会漏检**（实测 2026-10-20：
  同一函数里 `const copyLines` 声明两次，`--check` 退出码 0，浏览器直接 SyntaxError、整页白）。
  原因：它用 CommonJS 的 `wrapSafe` 解析，遇到 ESM 语法就不做完整校验。
  → 改用 **`node scripts/syntax-check.mjs`**（真正 `import()` 每个文件，只报 SyntaxError；
  `window` 未定义的 ReferenceError 属正常，会被忽略）。这个脚本自己也被验证过能抓到重复声明。
- 🥇 **同分选择器会被「后出现的单类规则」盖掉，而且不报错。**
  `.linkadd-btn { color: var(--ink) }` 和后面的 `.linkadd { color: var(--ink-2) }`
  都是 0,1,0 → **后者赢**，可点行的文字没能变深；`.linkadd .mk` 同理把加号的赭红盖成了灰。
  实测办法：改完用 CDP 读 `getComputedStyle` 看真实值，别对着 CSS 推断。
  修法：共用组件一律用**双类前缀**（`.linkadd.linkadd-btn`），并且颜色/hover 集中写在一处。
- 🎨 **hover 只改背景是没用的**：`--surface-2`→`--brand-tint` 只差几个色阶，且子元素
  （`.linkadd .why`）自己钉死了颜色时连文字都不会变。hover 要**同时**改底色 + 文字 + 图标，
  幅度才够被人看见（用户原话：「不确定点没点到，还是系统在反应」）。
