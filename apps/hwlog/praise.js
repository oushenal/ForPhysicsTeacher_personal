/* ============================================================
   physics · 作业登记 · 表扬名单（apps/hwlog/praise.js）
   ------------------------------------------------------------
   列出**从未欠交**的学生：
     · 补交（补）算已交 —— 不影响
     · 请假（假）**不算**从未欠交 —— 那次确实没交，只是豁免了
     · 未交（○）自然也不算

   显示「共 N 次作业，全部上交」+「含补交 k 次」。
   按学号排（这是名单，不是排行榜 —— 老师点名找人方便）。
   ============================================================ */
import { el } from '../../assets/dom.js?v=63';
import { computePraise } from './streak.js?v=63';
import { analysisShell, loadingLine, notice } from './ui.js?v=63';

export function renderPraise(cohorts, marks) {
  const { frag: f } = analysisShell('表扬名单', '从未欠交作业的学生。');

  if (!marks) return loadingLine(f);

  const rule = el('div', 'howto');
  rule.innerHTML =
    `<p>判定：只要出现过 <b>○ 未交</b> 或 <b>假 请假</b>，就不算「从未欠交」——`
    + `请假那次他确实没交，只是豁免了。</p>
     <p><b>补交</b>算已交，不淘汰；但会在后面标出补了几次。</p>`;
  f.appendChild(rule);

  let grand = 0;

  for (const c of cohorts) {
    const asg = (c.assignments || []).slice().sort((x, y) => (x.sort ?? 0) - (y.sort ?? 0));
    const list = computePraise(c.students || [], asg, marks);
    grand += list.length;

    const sec = el('div', 'sect');
    sec.appendChild(el('h2', null, c.name));
    sec.appendChild(el('span', 'cnt', list.length ? `${list.length} 人` : '无'));
    sec.appendChild(el('span', 'rule'));
    f.appendChild(sec);

    if (!asg.length) {
      f.appendChild(notice('这个班还没有登记过作业，谈不上全勤。'));
      continue;
    }

    if (!list.length) {
      const box = el('div', 'linklist');
      const head = el('div', 'linkadd');
      head.appendChild(el('span', 'mk', '○'));
      head.appendChild(el('span', 'why', '还没有学生做到从未欠交。'));
      box.appendChild(head);
      f.appendChild(box);
      continue;
    }

    const box = el('div', 'linklist');
    for (const r of list) {
      const row = el('div', 'praiserow');
      row.appendChild(el('span', 'stuno', r.student_no));
      row.appendChild(el('span', 'stuname', r.name));

      const cnt = el('span', 'praise-cnt', `${r.total} 次全交`);
      row.appendChild(cnt);

      if (r.redo > 0) {
        row.appendChild(el('span', 'praise-redo', `含补交 ${r.redo} 次`));
      }
      box.appendChild(row);
    }
    f.appendChild(box);
  }

  if (!grand) {
    f.appendChild(notice('两个班都还没有学生做到从未欠交。'));
  }

  return f;
}
