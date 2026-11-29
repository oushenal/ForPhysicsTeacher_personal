/* ============================================================
   physics · 作业登记 · 随机抽人（apps/hwlog/pick.js）
   ------------------------------------------------------------
   抽的是**最近一次作业的未交名单** —— 让没交作业的人回答问题，
   这个设计本身就是提醒。

   交互：点「随机抽取」→ 名字快速滚动 → 减速定格 → 显示
   「连续缺交 N 次」。本轮内不重复抽同一个人，抽完可再来一轮。

   ⚠️ 滚动过程**只改 DOM 节点，绝不调 rerender()** ——
      整页重绘会把动画打断、节点引用失效。
   ============================================================ */
import { el } from '../../assets/dom.js?v=63';
import { pickCandidates } from './streak.js?v=63';
import { analysisShell, loadingLine, fmtDate, notice, button } from './ui.js?v=63';

/* 模块级状态：切换班级时清空本轮 */
const P = { cohort: '', drawn: new Set(), current: null };

/* 滚动节奏：先匀速、再逐步放慢到定格（毫秒） */
const SPEED = [55, 55, 55, 55, 55, 55, 60, 70, 85, 105, 130, 165, 210, 270];

export function resetPick() { P.drawn = new Set(); P.current = null; }

/**
 * @param {Array} cohorts  [{ name, students, assignments }]
 * @param {Map}   marks    Map<assignmentId, Map<studentId, mark>>
 * @param {Function} rerender
 */
export function renderPick(cohorts, marks, rerender) {
  const { frag: f, bar } = analysisShell('随机抽人', '从最近一次作业的未交名单里抽。');

  if (!marks) return loadingLine(f);

  if (!P.cohort || !cohorts.some((c) => c.name === P.cohort)) {
    P.cohort = cohorts[0]?.name || '';
    P.drawn = new Set();
  }
  const c = cohorts.find((x) => x.name === P.cohort);
  const asg = (c?.assignments || []).slice().sort((x, y) => (x.sort ?? 0) - (y.sort ?? 0));
  const { last, list } = pickCandidates(c?.students || [], asg, marks);

  /* ---------- 工具栏里追加班级切换 ---------- */
  const tabs = el('div', 'picktabs');
  for (const x of cohorts) {
    const b = el('button', 'picktab' + (x.name === P.cohort ? ' is-on' : ''), x.name);
    b.type = 'button';
    b.addEventListener('click', () => {
      if (x.name === P.cohort) return;
      P.cohort = x.name;
      P.drawn = new Set();
      P.current = null;
      rerender();
    });
    tabs.appendChild(b);
  }
  bar.appendChild(tabs);

  if (!last) {
    f.appendChild(notice('这个班还没有登记过作业，没得抽。'));
    return f;
  }

  const base = el('p', 'page-sub');
  base.textContent = `基准：最近一次「${last.title}」`
    + (fmtDate(last.assign_date) ? ' · ' + fmtDate(last.assign_date) : '')
    + ` · 未交 ${list.length} 人`;
  f.appendChild(base);

  /* ---------- 舞台 ---------- */
  const stage = el('div', 'pickstage');
  const noEl = el('span', 'pick-no', list.length ? '—' : '');
  const nameEl = el('span', 'pick-name', list.length ? '准备好了' : '全员交齐');
  const metaEl = el('span', 'pick-meta',
    list.length ? '点下面的按钮开始' : '这次没人欠交，不用抽');
  stage.appendChild(noEl);
  stage.appendChild(nameEl);
  stage.appendChild(metaEl);
  f.appendChild(stage);

  if (!list.length) return f;

  /* ---------- 按钮 + 计数 ---------- */
  const ops = el('div', 'pickops');
  const go = button('随机抽取', 'btn-primary');
  const reset = button('重置本轮');
  const counter = el('span', 'pickcount', '');
  ops.appendChild(go);
  ops.appendChild(reset);
  ops.appendChild(counter);
  f.appendChild(ops);

  let rolling = false;
  let timer = null;

  const pool = () => list.filter((s) => !P.drawn.has(s.id));
  const paintCounter = () => {
    const left = pool().length;
    counter.textContent = `本轮已抽 ${P.drawn.size} / ${list.length}`
      + (left ? ` · 还剩 ${left} 人` : '');
    go.textContent = left ? '随机抽取' : '再来一轮';
  };

  const stop = () => {
    rolling = false;
    clearTimeout(timer);
    go.disabled = false;
    stage.classList.remove('is-rolling');
  };

  const settle = (target) => {
    stop();
    P.current = target;
    P.drawn.add(target.id);
    noEl.textContent = target.student_no;
    nameEl.textContent = target.name;
    // 连续缺交 ≥2 才是"惯犯"，1 次就中性表述，别一上来就吓人
    metaEl.textContent = target.streak >= 2
      ? `连续缺交 ${target.streak} 次`
      : '本次未交（连续 1 次）';
    metaEl.dataset.warn = target.streak >= 2 ? '1' : '';
    stage.classList.remove('is-rolling');
    stage.classList.add('is-settled');
    paintCounter();
  };

  const startRoll = () => {
    const avail = pool();
    if (!avail.length) return;

    // 先定人，再滚 —— 滚动只是过场，定格的一定是预先选中的人
    const target = avail[Math.floor(Math.random() * avail.length)];
    rolling = true;
    go.disabled = true;
    stage.classList.add('is-rolling');
    stage.classList.remove('is-settled');
    metaEl.textContent = '正在抽…';
    metaEl.dataset.warn = '';

    let step = 0;
    let prevId = '';
    const tick = () => {
      if (!rolling) return;
      const last = step >= SPEED.length;

      let show = target;
      if (!last) {
        // 换一个和上次不同的名字 —— 直接重抽，**不要**"撞了就延时重试"，
        // 那样每条重试都不推进 step，总时长会从 1.4s 漂到 3.5s（踩过）。
        let guard = 0;
        do {
          show = avail[Math.floor(Math.random() * avail.length)];
          guard += 1;
        } while (avail.length > 1 && show.id === prevId && guard < 24);
      }
      prevId = show.id;
      noEl.textContent = show.student_no;
      nameEl.textContent = show.name;

      if (last) { settle(target); return; }
      timer = setTimeout(tick, SPEED[step]);
      step += 1;
    };
    tick();
  };

  go.addEventListener('click', () => {
    if (!pool().length) {          // 抽完了一轮 → 重置后继续
      P.drawn = new Set();
      paintCounter();
    }
    startRoll();
  });

  reset.addEventListener('click', () => {
    stop();
    P.drawn = new Set();
    P.current = null;
    noEl.textContent = '—';
    nameEl.textContent = '准备好了';
    metaEl.textContent = '点下面的按钮开始';
    metaEl.dataset.warn = '';
    stage.classList.remove('is-settled');
    paintCounter();
  });

  paintCounter();
  return f;
}
