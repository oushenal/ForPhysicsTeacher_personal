/* 连续缺交 / 表扬名单 / 抽人候选池的断言（改 streak.js 必须跑）
   node scripts/test-streak.mjs */
import {
  computeStreaks, streakJobsText, streakOf, computePraise, pickCandidates,
} from '../apps/hwlog/streak.js';

let pass = 0;
let fail = 0;
const eq = (name, got, want) => {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  ok ? pass++ : fail++;
  console.log(`${ok ? '✅' : '❌'} ${name}  →  ${JSON.stringify(got)}${ok ? '' : `（期望 ${JSON.stringify(want)}）`}`);
};

/* 5 次作业，sort 1..5（旧→新） */
const A = [1, 2, 3, 4, 5].map((n) => ({ id: 'a' + n, title: `${n}月作业`, assign_date: null, sort: n }));

const st = (no, name) => ({ id: 's' + no, student_no: String(no), name, sort: 0 });

/** marks: { 学号: [第1次, 第2次, ...] } —— 值是 mark 或 null(=√) */
function build(spec) {
  const m = new Map();
  for (const [no, list] of Object.entries(spec)) {
    list.forEach((mk, i) => {
      if (!mk) return;
      const aid = A[i]?.id;
      if (!aid) return;
      if (!m.has(aid)) m.set(aid, new Map());
      m.get(aid).set('s' + no, mk);
    });
  }
  return m;
}

const students = [st(41401, '甲'), st(41402, '乙'), st(41403, '丙'), st(41404, '丁'), st(41405, '戊'), st(41406, '己')];

const marks = build({
  41401: [null, null, 'missing', 'missing', 'missing'],   // 连续 3
  41402: [null, null, null, null, 'missing'],             // 只 1 次
  41403: [null, 'missing', 'redo', 'missing', 'missing'], // 连续 2（补交打断）
  41404: ['missing', 'missing', 'leave', 'missing', 'missing'], // 连续 2（请假打断）
  41405: ['missing', 'missing', 'missing', 'missing', null],    // 最近交了
  41406: ['missing', 'missing', 'missing', 'missing', 'missing'], // 连续 5
});

/* ---------------- 连续缺交 ---------------- */
console.log('—— 连续缺交 ——');
const r = computeStreaks(students, A, marks);
eq('人数', r.length, 4);
eq('排序', r.map((x) => x.student_no), ['41406', '41401', '41403', '41404']);
const by = (no) => r.find((x) => x.student_no === String(no));
eq('己 5 次', by(41406)?.streak, 5);
eq('甲 3 次', by(41401)?.streak, 3);
eq('丙 2 次（补交打断）', by(41403)?.streak, 2);
eq('丁 2 次（请假打断）', by(41404)?.streak, 2);
eq('乙 只缺 1 次不列', !!by(41402), false);
eq('戊 最近交了不列', !!by(41405), false);
eq('丙的作业是最近两次', by(41403)?.jobs.map((j) => j.title), ['5月作业', '4月作业']);

eq('空作业表', computeStreaks(students, [], marks), []);
eq('空学生表', computeStreaks([], A, marks), []);
eq('marks 为 null 不崩', computeStreaks(students.slice(0, 1), A, null), []);
eq('min=1 时乙也列出', computeStreaks(students, A, marks, 1).some((x) => x.student_no === '41402'), true);

/* ---------------- 单人连续次数（抽人页要显示 0/1） ---------------- */
console.log('\n—— streakOf（含 0 和 1） ——');
const ONE = build({ 41401: [null, null, 'missing', 'missing', 'missing'] });
eq('甲=3', streakOf('s41401', A, ONE), 3);
eq('乙=0（全交）', streakOf('s41402', A, ONE), 0);
const ONE1 = build({ 41402: [null, null, null, null, 'missing'] });
eq('乙=1（只缺最近一次）', streakOf('s41402', A, ONE1), 1);
eq('未知名=0', streakOf('s99999', A, ONE), 0);

/* ---------------- 表扬名单 ---------------- */
console.log('\n—— 表扬名单 ——');
const P = build({
  41401: [null, null, 'redo', 'redo', null],        // 有补交，没缺没假 → 表扬，含补交 2
  41402: [null, null, null, null, 'missing'],       // 缺过 → 淘汰
  41403: [null, 'leave', null, null, null],         // 请过假 → 淘汰
  41404: [null, null, null, null, null],            // 全勤 → 表扬
  41405: ['redo', 'redo', 'redo', 'redo', 'redo'],  // 全补交、从未缺/假 → 表扬，含补交 5
  41406: ['missing', 'leave', 'missing', 'missing', 'missing'], // 淘汰
});
const pr = computePraise(students, A, P);
console.log('  结果:', JSON.stringify(pr.map((x) => `${x.student_no}(${x.total}次/补${x.redo})`)));
eq('表扬 3 人', pr.length, 3);
eq('含补交次数（甲 2 次）', pr.find((x) => x.student_no === '41401')?.redo, 2);
eq('全勤学生 redo=0', pr.find((x) => x.student_no === '41404')?.redo, 0);
eq('每人 total = 作业总数', pr.every((x) => x.total === A.length), true);
eq('按学号排序', pr.map((x) => x.student_no), ['41401', '41404', '41405']);
eq('请假过的被淘汰', pr.some((x) => x.student_no === '41403'), false);
eq('缺交过的被淘汰', pr.some((x) => x.student_no === '41402'), false);
eq('空作业表不表扬', computePraise(students, [], P), []);
eq('空学生表', computePraise([], A, P), []);

/* ---------------- 抽人候选池 ---------------- */
console.log('\n—— 抽人候选池 ——');
const pc = pickCandidates(students, A, marks);
eq('基准是最后一次', pc.last?.title, '5月作业');
/* 41402 最近一次未交（连续只有 1 次）—— 抽人范围只看「这次没交」，不筛连续次数 */
eq('候选=最近一次未交的人', pc.list.map((x) => x.student_no), ['41401', '41402', '41403', '41404', '41406']);
eq('候选带连续次数（甲 3）', pc.list.find((x) => x.student_no === '41401')?.streak, 3);
eq('候选带连续次数（丙 2）', pc.list.find((x) => x.student_no === '41403')?.streak, 2);
eq('全员交齐时为空', pickCandidates(students, A, build({})).list, []);
eq('没有作业', pickCandidates(students, [], marks), { last: null, list: [] });

/* ---------------- 文案 ---------------- */
console.log('\n—— 文案 ——');
eq('jobs 文案', streakJobsText([{ title: 'A' }, { title: 'B' }, { title: 'C' }]), 'A、B、C');
eq('截断文案', streakJobsText([{ title: 'A' }, { title: 'B' }, { title: 'C' }], 2), 'A、B 等 3 次');

console.log(`\n合计 ${pass} 通过 / ${fail} 失败`);
process.exit(fail ? 1 : 0);
