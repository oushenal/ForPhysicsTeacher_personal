/* ============================================================
   physics · 物理过程演示（apps/physics）
   ------------------------------------------------------------
   现在有**两个来源**，列表合并显示：
     ① GitHub 仓库 apps/physics/demos/  —— 自动列目录，扔进去就出现（老文件还在这儿）
     ② Supabase 公开桶 demos/{uid}/     —— 页面里直接上传，立刻能用

   2026-11-24：**上传只存 Supabase，不再往仓库写**（原来的 GitHub 同步已去掉）。
   原因：GitHub 改完要等 Pages 部署（几十秒到几分钟），课前传个演示等不起；
   而且同步要额外维护一个 PAT。仓库那条路仍然保留**只读** —— 早先放在
   仓库里的演示继续列得出来，不会因为这次改动消失。

   🔑 加载方式不同，是故意的：
     · 仓库文件 → 同源相对路径（现状不变）
     · 上传文件 → Supabase 的**跨域**直链 ——
       演示 HTML 在不透明源里跑，读不到本域的 localStorage。

   三层兜底（顺序固定，不能颠倒）：
     ① GitHub API    最新，能发现刚上传的文件
     ② demos.json    同源，跟站点同寿命（GitHub 连不上时顶上）
     ③ localStorage  上次成功的结果（断网时还能看清单）
   ① 必须排第一 —— 否则新加的文件会被旧清单挡住，
   "放进去就能看"这个承诺就废了。

   开关与路径在 assets/config.js 的 repo 段。
   ============================================================ */
import { el, safeDecode, toast } from '../../assets/dom.js?v=63';
import { isSignedIn, currentUser, currentEmail, sbStore } from '../../assets/supabase.js?v=63';

export const DEMO_DIR = 'apps/physics/demos';
const INDEX_JSON = 'apps/physics/demos.json';
const CACHE_KEY = 'physics.demos.v1';

export const DEMO_BUCKET = 'demos';

const state = { items: [], source: 'idle', detail: '', tried: false, loading: false };

/* ------------------------------------------------------------
   文件名 → 标题：'2.7追及相遇问题演示.html' → '2.7 追及相遇问题演示'
   🔴 别用 /^([\d.]+)(?=\S)/ —— 正则会**回溯**：对 "2.7 追及" 先试 "2.7"，
      后面是空格不满足 (?=\S)，于是退一步只匹配 "2"，刚好满足，
      结果插成 "2 .7 追及"（踩过）。这里改成先整段取数字，再看边界。
   ------------------------------------------------------------ */
export function prettify(file) {
  const name = String(file).replace(/\.html?$/i, '');
  const m = name.match(/^[\d.]+/);
  if (!m) return name.trim();
  const num = m[0].replace(/\.+$/, '');      // "2." → "2"
  const rest = name.slice(m[0].length);
  if (!num || !rest || /^\s/.test(rest)) return name.trim();   // 已有空格就别动
  return (num + ' ' + rest).trim();
}

/* ------------------------------------------------------------
   ① GitHub Contents API
   ------------------------------------------------------------ */
async function listViaApi(repo) {
  const url = `https://api.github.com/repos/${repo.owner}/${repo.name}/contents/`
            + `${repo.demosPath}${repo.branch ? `?ref=${encodeURIComponent(repo.branch)}` : ''}`;
  const res = await fetch(url, { headers: { Accept: 'application/vnd.github+json' } });

  if (res.status === 404) throw new Error('仓库或目录还不存在');
  if (res.status === 403) throw new Error('GitHub 限流或仓库不可读');
  if (!res.ok) throw new Error('GitHub 返回 ' + res.status);

  const j = await res.json();
  if (!Array.isArray(j)) throw new Error('返回值不是文件列表');

  const items = j
    .filter((f) => f.type === 'file' && /\.html?$/i.test(f.name))
    .map((f) => ({ file: f.name, title: prettify(f.name), desc: '', size: f.size || 0, src: 'repo' }));

  if (!items.length) throw new Error('目录里还没有 .html 文件');
  return items;
}

/* ------------------------------------------------------------
   ①b Supabase 公开桶里「我上传的」
   ------------------------------------------------------------ */
async function listViaStorage() {
  if (!isSignedIn()) throw new Error('未登录');
  const uid = currentUser()?.id;
  if (!uid) throw new Error('未登录');
  const rows = await sbStore.listPublic(DEMO_BUCKET, `${uid}/`);
  return rows
    .filter((r) => /\.html?$/i.test(r.name))
    .map((r) => ({
      file: r.name,
      title: prettify(r.name),
      desc: '',
      size: r.size || 0,
      src: 'upload',
      url: sbStore.publicUrl(DEMO_BUCKET, `${uid}/${r.name}`),
    }));
}

/* ------------------------------------------------------------
   ② 同源 demos.json
   ------------------------------------------------------------ */
async function listViaIndex() {
  const res = await fetch(INDEX_JSON, { cache: 'no-cache' });
  if (!res.ok) throw new Error('demos.json 读不到');
  const j = await res.json();
  const raw = Array.isArray(j) ? j : (j.items || []);
  const items = raw
    .filter((it) => it && it.file)
    .map((it) => ({ file: it.file, title: it.title || prettify(it.file), desc: it.desc || '', size: 0 }));
  if (!items.length) throw new Error('demos.json 是空的');
  return items;
}

/* ------------------------------------------------------------
   ③ 本地缓存
   ------------------------------------------------------------ */
function listViaCache() {
  let raw = null;
  try { raw = localStorage.getItem(CACHE_KEY); } catch { /* 隐私模式 */ }
  if (!raw) throw new Error('没有缓存');
  const items = JSON.parse(raw);
  if (!Array.isArray(items) || !items.length) throw new Error('缓存为空');
  return items;
}

function saveCache(items) {
  try { localStorage.setItem(CACHE_KEY, JSON.stringify(items)); } catch { /* ignore */ }
}

/* ------------------------------------------------------------
   加载：① → ② → ③
   ------------------------------------------------------------ */
export async function loadDemos(repo, { force = false } = {}) {
  if (state.tried && !force) return state;
  state.loading = true;

  const tried = [];
  const ok = (items, source, detail) => {
    state.items = items;
    state.source = source;
    state.detail = detail;
    state.tried = true;
    state.loading = false;
    return state;
  };

  // ① GitHub 目录（必须先试 —— 见文件头注释）
  let repoItems = null;
  if (repo && repo.owner && repo.name) {
    try { repoItems = await listViaApi(repo); }
    catch (e) { tried.push('GitHub 自动发现：' + e.message); }
  } else {
    tried.push('config.js 里还没填 repo.owner / repo.name');
  }

  // ①b 自己上传的（没登录 / 没建桶都只是空数组，不打断流程）
  let upItems = [];
  try { upItems = await listViaStorage(); } catch { /* 未登录很正常，不必写进排查记录 */ }

  if (repoItems || upItems.length) {
    // 同名以仓库的为准（说明同步过了，同源加载更快）
    const seen = new Set((repoItems || []).map((i) => i.file));
    const merged = [...(repoItems || []), ...upItems.filter((i) => !seen.has(i.file))];
    return ok(merged, 'merge', tried.join('；'));
  }

  try { return ok(await listViaIndex(), 'index', tried.join('；')); }
  catch (e) { tried.push('本地清单：' + e.message); }

  try { return ok(listViaCache(), 'cache', tried.join('；')); }
  catch (e) { tried.push('本机缓存：' + e.message); }

  state.items = [];
  state.source = 'none';
  state.detail = tried.join('；');
  state.tried = true;
  state.loading = false;
  return state;
}

/* ------------------------------------------------------------
   列表页
   ------------------------------------------------------------ */
const SOURCE_TEXT = {
  merge: () => '仓库 + 自己上传',
  index: () => '本地清单兜底（GitHub 未连上）',
  cache: () => '上次缓存（网络不通）',
  none: () => '没有取到清单',
};

function demoRow(item) {
  const a = el('a', 'linkrow');
  a.href = `#/physics/${encodeURIComponent(item.file)}`;
  a.appendChild(el('span', 'link-name', item.title));
  a.appendChild(el('span', 'link-desc', item.desc || ''));
  a.appendChild(el('span', 'link-url', item.size ? `${Math.round(item.size / 1024)} KB` : item.file));
  if (item.src === 'upload') {
    const tag = el('span', 'demosrc', '上传');
    tag.title = '存在 Supabase，仓库里还没有';
    a.appendChild(tag);
  }
  a.appendChild(el('span', 'link-go', '→'));
  return a;
}

function emptyBox(detail, onRetry) {
  const box = el('div', 'linklist');
  const head = el('div', 'linkadd');
  head.appendChild(el('span', 'mk', '○'));
  // 简洁一句 —— 详细说明收进下面「帮助」折叠区，别把空页面堆成说明书
  head.appendChild(el('span', 'why', '这里还空着，等待添砖加瓦中…'));
  box.appendChild(head);

  // 「帮助」折叠区：点开才看到怎么加演示
  const repoName = 'oushenal/teacher-workbench';
  const help = el('details', 'authtips empty-help');
  help.appendChild(el('summary', null, '帮助 · 怎么往这里加演示'));
  const body = el('div');
  body.innerHTML =
    `<p>演示文件放在 GitHub 仓库的 <code>apps/physics/demos/</code> 目录里，放进去刷新就自动出现。</p>
     <p class="howto-step"><span class="step-no">1</span>浏览器打开 <code>github.com/${repoName}/tree/main/apps/physics/demos</code></p>
     <p class="howto-step"><span class="step-no">2</span>点 <b>Add file → Upload files</b></p>
     <p class="howto-step"><span class="step-no">3</span>把 .html 拖进去 → 点 <b>Commit changes</b></p>`;
  help.appendChild(body);
  box.appendChild(help);

  const more = el('p', 'howto-detail');
  more.textContent = detail ? `排查记录 —— ${detail}` : '';
  if (detail) box.appendChild(more);

  const foot = el('div', 'linkadd');
  const btn = el('button', 'btn', '重试');
  btn.type = 'button';
  btn.addEventListener('click', () => onRetry && onRetry());
  foot.appendChild(btn);
  box.appendChild(foot);

  return box;
}

/* ------------------------------------------------------------
   上传区
   ------------------------------------------------------------
   存两处：
     · Supabase 公开桶 demos/{uid}/ —— 立刻可用（主存）
     · GitHub 仓库 demos/           —— 配了 Token 才同步（备份 + 换设备仍可用）
   同步失败**不回滚** —— 文件已经能用了，没必要因为备份失败让人重传。
   ------------------------------------------------------------ */
const MAX_BYTES = 10 * 1024 * 1024;

function badName(name) {
  if (!/\.html?$/i.test(name)) return '只支持 .html / .htm';
  if (/[/\\]/.test(name)) return '文件名里不能带斜杠';
  if (name.includes('..')) return '文件名里不能有 ..';
  return '';
}

/* ------------------------------------------------------------
   环境自检
   ------------------------------------------------------------
   上传不通时，最怕"只报一 sentence 看不出哪一环断了"。
   这里把整条链路按顺序探一遍，每项给出 ✅ / ❌ + 原因：
     ① 登录态（Storage 写入要用户身份）
     ② 桶 demos 可读（第 ⑨ 段 SQL 建了没）
     ③ 桶 demos 可写（RLS 策略对不对 —— 真传一个几十字节的探针再删掉）
     ④ GitHub Token（有没有配、仓库能不能写）
   ③ 会真的上传一个 .probe-*.txt 然后立刻删，别担心留垃圾。
   ------------------------------------------------------------ */
async function checkEnv(out) {
  const line = (state, text, why) => {
    const p = el('p', 'upload-line upload-line--' + state, text + (why ? `：${why}` : ''));
    out.appendChild(p);
    return p;
  };

  out.innerHTML = '';

  // ① 登录态
  const uid = currentUser()?.id;
  if (!uid) {
    line('bad', '① 没登录', '存储桶写入需要用户身份，先去「作业登记」登录一次');
    return;
  }
  line('ok', `① 已登录（${currentEmail() || uid.slice(0, 8)}）`);

  // ② 桶可读
  try {
    const rows = await sbStore.listPublic(DEMO_BUCKET, `${uid}/`);
    line('ok', `② 存储桶 ${DEMO_BUCKET} 可读（已有 ${rows.length} 个文件）`);
  } catch (e) {
    line('bad', '② 存储桶读不到', e.message);
    return;
  }

  // ③ 桶可写 —— 真传一个探针
  const probeName = `.probe-${Date.now()}.txt`;
  try {
    const probe = new Blob(['ok'], { type: 'text/plain' });
    await sbStore.uploadPublic(DEMO_BUCKET, `${uid}/${probeName}`, probe);
    line('ok', '③ 可以写入（已传一个探针文件）');
    try {
      await sbStore.removePublic(DEMO_BUCKET, [`${uid}/${probeName}`]);
      line('ok', '④ 可以删除（探针已清掉）');
    } catch (e) {
      line('warn', '④ 删除失败（不影响上传）', e.message);
    }
  } catch (e) {
    line('bad', '③ 写不进去', e.message);
  }

  // ⑤ GitHub 同步已取消（2026-11-24 用户决定：只用 Supabase，不再往仓库写）
}

function uploadPanel(onDone) {
  const box = el('details', 'uploadbox');
  box.appendChild(el('summary', null, '＋ 上传演示文件'));

  const body = el('div', 'uploadbody');
  const signed = isSignedIn();

  const hint = el('p', 'upload-hint');
  hint.innerHTML = signed
    ? `选 <code>.html</code> 文件，上传后<b>立刻能用</b>（存在 Supabase，换设备也在）。`
    : `上传需要先登录（作业登记页那个账号）。<br>
       ⚠️ 本地地址（<code>127.0.0.1</code>）和线上地址是两个<b>不同的网站</b>，
       登录状态存在浏览器里、<b>不互通</b> —— 换一个地址打开要各自登录一次。`;
  body.appendChild(hint);

  if (!signed) {
    const go = el('a', 'btn', '去登录');
    go.href = '#/hwlog';
    body.appendChild(go);
    box.appendChild(body);
    return box;
  }

  const picker = document.createElement('input');
  picker.type = 'file';
  picker.accept = '.html,.htm,text/html';
  picker.multiple = true;
  picker.className = 'upload-pick';
  body.appendChild(picker);

  const bar = el('div', 'uploadbar');
  const go = el('button', 'btn btn-primary', '上传');
  go.type = 'button';
  const check = el('button', 'btn', '检查环境');
  check.type = 'button';
  check.title = '列出登录 / 存储桶 / Token 的实际状态，上传不通时点这个';
  const status = el('span', 'uploadstatus', '');
  bar.appendChild(go);
  bar.appendChild(check);
  bar.appendChild(status);
  body.appendChild(bar);

  const results = el('div', 'uploadresults');
  body.appendChild(results);

  check.addEventListener('click', () => {
    check.disabled = true;
    checkEnv(results).finally(() => { check.disabled = false; });
  });

  const addLine = (text, kind) => {
    const p = el('p', 'upload-line' + (kind ? ' upload-line--' + kind : ''), text);
    results.appendChild(p);
    return p;
  };

  go.addEventListener('click', async () => {
    const files = [...(picker.files || [])];
    if (!files.length) { toast('先选文件'); return; }

    // 先整体校验，别传一半才发现有问题
    const problems = [];
    for (const f of files) {
      const bad = badName(f.name);
      if (bad) problems.push(`${f.name}：${bad}`);
      else if (f.size > MAX_BYTES) problems.push(`${f.name}：超过 10 MB`);
    }
    if (problems.length) {
      results.innerHTML = '';
      for (const p of problems) addLine(p, 'bad');
      return;
    }

    go.disabled = true;
    results.innerHTML = '';
    const uid = currentUser()?.id;

    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      status.textContent = `上传 ${i + 1} / ${files.length}…`;
      const line = addLine(`${f.name} · 上传中…`, '');

      try {
        await sbStore.uploadPublic(DEMO_BUCKET, `${uid}/${f.name}`, f);
        line.textContent = `${f.name} · 已上传`;
        line.className = 'upload-line upload-line--ok';
      } catch (e) {
        line.textContent = `${f.name} · 上传失败：${e.message}`;
        line.className = 'upload-line upload-line--bad';
        toast('上传失败 —— 点「检查环境」看是哪一环');
      }
    }

    status.textContent = '完成';
    go.disabled = false;
    picker.value = '';
    onDone && onDone();
  });

  box.appendChild(body);
  return box;
}

export function renderPhysicsList(repo) {
  const f = document.createDocumentFragment();

  const head = el('div', 'page-head');
  head.appendChild(el('h1', null, '物理过程演示'));
  const sub = el('p', 'page-sub', '正在连 GitHub 列目录…');
  head.appendChild(sub);
  f.appendChild(head);

  // 上传区放列表上面：折叠时只占一行，需要时才展开
  const box = el('div');
  f.appendChild(uploadPanel(() => {
    loadDemos(repo, { force: true }).then(paint);
  }));
  f.appendChild(box);

  const paint = () => {
    box.innerHTML = '';

    if (state.loading) {
      sub.textContent = '正在连 GitHub 列目录…';
      return;
    }

    const uploads = state.items.filter((x) => x.src === 'upload').length;
    const src = (SOURCE_TEXT[state.source] || SOURCE_TEXT.none)();
    sub.textContent = `共 ${state.items.length} 个 · ${src}`
      + (uploads ? ` · 其中 ${uploads} 个是自己上传的` : '');

    if (!state.items.length) {
      box.appendChild(emptyBox(state.detail, () => {
        state.loading = true;
        paint();
        loadDemos(repo, { force: true }).then(paint);
      }));
      return;
    }

    const list = el('div', 'linklist');
    for (const it of state.items) list.appendChild(demoRow(it));
    box.appendChild(list);

    // 连不上仓库时，把原因摊开说 —— 不让人猜
    if (state.source !== 'merge' && state.detail) {
      const note = el('p', 'howto-detail');
      note.textContent = `兜底原因 —— ${state.detail}`;
      box.appendChild(note);
    }
  };

  paint();
  if (!state.tried || state.loading) loadDemos(repo).then(paint);

  return f;
}

/* ------------------------------------------------------------
   演示页（站内 iframe）
   ------------------------------------------------------------ */
export function renderDemoStage(repo, rawFile) {
  const file = safeDecode(rawFile);
  const known = state.items.find((x) => x.file === file);
  // 上传的文件走 Supabase 跨域直链（读不到本域 localStorage）；
  // 仓库里的走同源相对路径（现状不变）
  const src = known && known.url
    ? known.url
    : `${DEMO_DIR}/${encodeURIComponent(file)}`;

  const stage = el('div', 'demo-stage');

  const bar = el('div', 'demo-bar');
  const back = el('a', 'btn', '← 演示列表');
  back.href = '#/physics';
  bar.appendChild(back);
  bar.appendChild(el('span', 'demo-title', prettify(file)));
  bar.appendChild(el('span', 'spacer'));

  // 全屏：课堂上要的就是这个 —— 把门户外壳让开，演示占满整屏
  const fullBtn = el('button', 'btn', '全屏');
  fullBtn.type = 'button';
  const setFull = (on) => {
    stage.classList.toggle('demo-full', on);
    fullBtn.textContent = on ? '退出全屏' : '全屏';
    fullBtn.setAttribute('aria-pressed', String(on));
  };
  fullBtn.addEventListener('click', () => setFull(!stage.classList.contains('demo-full')));
  bar.appendChild(fullBtn);

  const open = el('a', 'btn', '新窗口打开 ↗');
  open.href = src;
  open.target = '_blank';
  open.rel = 'noopener';
  bar.appendChild(open);
  stage.appendChild(bar);

  // 清单里找不到就提示一声（例如链接过期 / 文件被改名）
  if (state.tried && state.items.length && !state.items.some((x) => x.file === file)) {
    const warn = el('p', 'demo-warn');
    warn.textContent = '这个文件不在当前清单里 —— 可能已改名或还没上传。下面仍然按原地址尝试加载。';
    stage.appendChild(warn);
  }

  const frame = el('iframe', 'demo-frame');
  frame.src = src;
  frame.title = prettify(file);
  frame.setAttribute('loading', 'eager');
  stage.appendChild(frame);

  /* 清单还没加载好就点了进来（或直接输地址）：探一下 Supabase 里有没有这个文件。
     有就换过去 —— 否则上传的文件会 404（仓库里确实没有它）。 */
  if (!known && isSignedIn()) {
    const uid = currentUser()?.id;
    if (uid) {
      const alt = sbStore.publicUrl(DEMO_BUCKET, `${uid}/${file}`);
      fetch(alt, { method: 'HEAD' })
        .then((r) => { if (r.ok) frame.src = alt; })
        .catch(() => { /* 探不到就算了，保持原地址 */ });
    }
  }

  // 顺手把清单加载起来，好让返回按钮和提示有数据
  if (!state.tried) loadDemos(repo);

  return stage;
}

/* Esc 退出全屏 —— 在模块作用域只注册一次，避免每开一个演示就挂一个监听 */
document.addEventListener('keydown', (e) => {
  if (e.key !== 'Escape') return;
  document.querySelectorAll('.demo-stage.demo-full').forEach((s) => {
    s.classList.remove('demo-full');
    const b = s.querySelector('.demo-bar button');
    if (b) { b.textContent = '全屏'; b.setAttribute('aria-pressed', 'false'); }
  });
});

/** 供 shell.js 判断某个 hash 片段是不是演示文件 */
export function isDemoFile(segments) {
  return segments[0] === 'physics' && segments.length > 1 && segments[1];
}
