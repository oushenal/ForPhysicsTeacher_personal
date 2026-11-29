/* ============================================================
   physics · 作业登记 · 页面小件（apps/hwlog/ui.js）
   ------------------------------------------------------------
   为什么要有这个文件：
     pageHead / notice / button / fmtDate 原本在 hwlog.js 和
     import.js 里**各写了一份**，再加抽人页、表扬页就是四份。
     项目已经因为「重复实现公共小件」踩过两次（section 漏样式、
     toast 漏定义导致改名后整页停在编辑态）。

   凡是作业登记内部跨文件要用的，都从这里 import。
   ⚠️ 和 assets/dom.js 的分工：dom.js 放**全站**通用的（el/toast），
      这里放**作业登记内部**的（带业务味道的页面骨架件）。
   ============================================================ */
import { el } from '../../assets/dom.js?v=63';

export function pageHead(title, sub) {
  const h = el('div', 'page-head');
  h.appendChild(el('h1', null, title));
  if (sub) h.appendChild(el('p', 'page-sub', sub));
  return h;
}

export function notice(text, kind) {
  const n = el('div', 'notice');
  if (kind) n.dataset.kind = kind;
  n.appendChild(el('span', 'mk', kind === 'bad' ? '○' : '●'));
  n.appendChild(el('span', 'notice-txt', text));
  return n;
}

export function button(text, cls) {
  const b = el('button', 'btn' + (cls ? ' ' + cls : ''));
  b.type = 'button';
  b.textContent = text;
  return b;
}

/** '2026-09-17' → '9月17日'（只取月日，年份对日常没意义） */
export const fmtDate = (d) => (d ? d.slice(5).replace('-', '月') + '日' : '');

/**
 * 分析页外壳（连续缺交 / 随机抽人 / 表扬名单共用）：
 * 标题 + 「← 作业登记」工具栏。
 * @returns {{ frag:DocumentFragment, bar:HTMLElement }}
 *          bar 已经放进 frag，页面可以继续往里加自己的按钮。
 */
export function analysisShell(title, sub) {
  const frag = document.createDocumentFragment();
  frag.appendChild(pageHead(title, sub));

  const bar = el('div', 'toolbar');
  const back = el('a', 'btn', '← 作业登记');
  back.href = '#/hwlog';
  bar.appendChild(back);
  frag.appendChild(bar);

  return { frag, bar };
}

/** 全量记录还没到位时的占位（三个分析页共用同一句话） */
export function loadingLine(frag, text = '正在读取作业记录…') {
  frag.appendChild(el('p', 'page-sub', text));
  return frag;
}
