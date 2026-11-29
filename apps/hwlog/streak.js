/* ============================================================
   physics · 作业登记 · 连续缺交统计（纯计算）
   ------------------------------------------------------------
   规则（按老师要求）：
     · 从**最近一次**作业往回数，连续「○ 未交」的次数
     · 一遇到不是 ○ 的就停 —— √ 交了、补 补交、假 请假都算「中断」
       （补交说明交了、请假不算缺交，两个都该打断连续）
     · 连续达到 2 次才列出；只缺 1 次的不显示
     · 显示连续次数，以及具体是哪几次

   🔴 这里不碰 DOM、不碰网络 —— 要能在 Node 里直接断言
      （scripts/test-streak.mjs）。
   ============================================================ */

/**
 * 单人的连续缺交详情（内部共用，别在外面重复写一遍循环）
 * @returns {{ n:number, jobs:Array<{title, assign_date}> }}
 */
function streakDetail(studentId, assignments, marks) {
  let n = 0;
  const jobs = [];
  for (let i = assignments.length - 1; i >= 0; i--) {
    const a = assignments[i];
    const m = marks?.get(a.id)?.get(studentId) || 'ok';
    if (m !== 'missing') break;            // √ / 补 / 假 都算中断
    n += 1;
    jobs.push({ title: a.title, assign_date: a.assign_date || null });
  }
  return { n, jobs };
}

/** 单人连续缺交次数（可能为 0 或 1 —— 随机抽人要显示「连着几次」） */
export function streakOf(studentId, assignments, marks) {
  return streakDetail(studentId, assignments, marks).n;
}

/**
 * @param {Array} students   [{ id, student_no, name, sort }]
 * @param {Array} assignments [{ id, title, assign_date, sort }] **必须 sort 升序（旧→新）**
 * @param {Map}   marks      Map<assignmentId, Map<studentId, mark>>
 * @param {number} min       至少连续几次才算（默认 2）
 * @returns {Array} [{ ...student, streak, jobs:[{title, assign_date}…] }]
 *                  jobs[0] 是最近的那一次（因为从最新往回推）
 */
export function computeStreaks(students, assignments, marks, min = 2) {
  if (!students || !students.length || !assignments || !assignments.length) return [];

  const out = [];
  for (const st of students) {
    const { n, jobs } = streakDetail(st.id, assignments, marks);
    if (n >= min) out.push({ ...st, streak: n, jobs });
  }

  // 缺得多的排前面；同样多按学号
  return out.sort((x, y) => y.streak - x.streak
    || String(x.student_no).localeCompare(String(y.student_no)));
}

/**
 * 表扬名单：**从未欠交**的学生。
 *   · 补交（补）算已交 —— 不淘汰
 *   · 请假（假）**不算**从未欠交 —— 淘汰（那次他确实没交，只是豁免了）
 *   · 未交（○）淘汰
 * 一个批次都没有时不表扬任何人（0 次作业谈不上全勤）。
 * @returns [{ ...student, total, redo }]  按学号排序
 */
export function computePraise(students, assignments, marks) {
  if (!students || !students.length || !assignments || !assignments.length) return [];

  const out = [];
  for (const st of students) {
    let dirty = false;
    let redo = 0;
    for (const a of assignments) {
      const m = marks?.get(a.id)?.get(st.id) || 'ok';
      if (m === 'missing' || m === 'leave') { dirty = true; break; }
      if (m === 'redo') redo += 1;
    }
    if (!dirty) out.push({ ...st, total: assignments.length, redo });
  }
  return out.sort((x, y) => String(x.student_no).localeCompare(String(y.student_no)));
}

/**
 * 随机抽人的候选池 = **最近一次作业**的未交名单，附每人连续缺交次数。
 * @returns {{ last:{title, assign_date}|null, list:Array }}
 */
export function pickCandidates(students, assignments, marks) {
  const last = assignments && assignments.length ? assignments[assignments.length - 1] : null;
  if (!last || !students || !students.length) return { last: null, list: [] };
  const list = students
    .filter((s) => (marks?.get(last.id)?.get(s.id) || 'ok') === 'missing')
    .map((s) => ({ ...s, streak: streakOf(s.id, assignments, marks) }));
  return { last: { title: last.title, assign_date: last.assign_date || null }, list };
}

/** 「连续缺交」的作业标题拼成一行（最新在前，中间用顿号） */
export function streakJobsText(jobs, limit = 99) {
  const list = (jobs || []).slice(0, limit).map((j) => j.title);
  return list.join('、') + (jobs.length > limit ? ` 等 ${jobs.length} 次` : '');
}
