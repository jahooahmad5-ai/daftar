'use strict';
// دفتر — التقارير
// (جزء من app.js — الملفات بتنحمّل بالترتيب بـ index.html وكلها بتشوف متغيرات بعض)

/* ------------------------- التقارير ------------------------- */
// أرباح كل زبون بفترة: من حركات المستودع (المبيع ناقص المرتجع) — الكلفة بالمتوسط المرجّح وقت البيع
function custProfit(from, to) {
  const agg = {}, debts = sums();
  for (const m of engine().moves) {
    if ((m.kind !== 'sale' && m.kind !== 'saleReturn') || m.date < from || m.date > to) continue;
    const a = acc(m.party), id = a && !isWalkin(a.id) ? a.id : '_cash';
    const c = agg[id] || (agg[id] = { id, acc: id !== '_cash', name: id !== '_cash' ? a.name : 'زباين نقدي', val: 0, cost: 0, qty: 0, refs: new Set() });
    const sg = m.kind === 'sale' ? 1 : -1;
    c.val += sg * m.val; c.cost += sg * m.cost; c.qty += sg * (m.out || m.in);
    if (m.kind === 'sale') c.refs.add(m.ref);
  }
  return Object.values(agg).map(c => {
    const val = r2(c.val), cost = r2(c.cost), profit = r2(val - cost);
    const d = debts[c.id];
    return { id: c.id, acc: c.acc, name: c.name, val, cost, profit, qty: r2(c.qty), n: c.refs.size, margin: val > 0 ? profit / val : 0, debt: d ? d.dr - d.cr : 0 };
  });
}
const REPORTS = {
  statement: { t: 'كشف حساب', d: 'حركة أي حساب أو عميل أو مورد مع الرصيد التراكمي' },
  trial: { t: 'ميزان المراجعة', d: 'مجاميع وأرصدة كل الحسابات خلال فترة' },
  income: { t: 'قائمة الدخل (الأرباح والخسائر)', d: 'الإيرادات والمصاريف وصافي الربح' },
  balance: { t: 'الميزانية العمومية', d: 'الأصول والخصوم وحقوق الملكية بتاريخ معيّن' },
  stock: { t: 'جرد المستودع', d: 'الكميات الحالية وقيمتها بالكلفة وبسعر المبيع' },
  itemcard: { t: 'بطاقة مادة', d: 'كل حركات مادة معيّنة دخولاً وخروجاً' },
  autobuy: { t: 'مواد سعر شرائها مو حقيقي', d: 'المواد اللي سعر شرائها انعبّى لحاله (المبيع − 20٪) أو ما إلها سعر شراء — صلّحها من هون حتى يطلع الربح صح' },
  itemprofit: { t: 'أرباح المواد', d: 'المبيعات والكلفة والربح لكل مادة خلال فترة' },
  daysales: { t: 'مبيعات المواد باليوم', d: 'قديش انباع من كل مادة بيوم معيّن — للكل أو لمندوب لحاله' },
  custprofit: { t: 'أرباح الزباين', d: 'مين الأكثر ربحاً ومين الأكثر سحب بضاعة — ومين بيسحب كتير بربح قليل' },
  parties: { t: 'أرصدة العملاء والموردين', d: 'من له ومن عليه بتاريخ معيّن' },
};
V.reports = (id, q, view) => {
  view.innerHTML = head('التقارير') + `<div class="rep-grid">${Object.entries(REPORTS).map(([k, r]) => `<a href="#/report/${k}"><b>${r.t}</b><span>${r.d}</span></a>`).join('')}</div>`;
};
V.report = (type, q, view) => {
  const R = REPORTS[type]; if (!R) return go('#/reports');
  // التواريخ جاية من الرابط: بس شكل تاريخ صحيح (أي شي تاني منتجاهله — حماية من الروابط الملغومة)
  const okDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d || ''));
  const from = okDate(q.from) ? q.from : db.settings.startDate, to = okDate(q.to) ? q.to : today();
  const F = { from: { k: 'from', l: 'من تاريخ', t: 'date' }, to: { k: 'to', l: 'إلى تاريخ', t: 'date' } };
  let filters = [], body = '', waMsg = null, waAcc = null;
  const vals = { ...q, from, to };

  if (type === 'statement') {
    filters = [{ k: 'acc', l: 'الحساب', t: 'select', opts: [['', '— اختر —'], ...treeOrder().map(({ a, d }) => [a.id, ' '.repeat(d * 3) + a.code + ' - ' + a.name])] }, F.from, F.to];
    const a = acc(q.acc);
    if (!a) body = '<p class="muted">اختر حساباً لعرض كشفه.</p>';
    else {
      const ids = new Set(descendants(a.id)), sign = DEBIT_NATURE.includes(a.type) ? 1 : -1;
      let open = 0, bal, tdr = 0, tcr = 0; const rows = [];
      for (const e of engine().entries) {
        if (e.date > to) break;
        for (const l of e.lines) {
          if (!ids.has(l.acc)) continue;
          const net = (l.dr - l.cr) * sign;
          if (e.date < from) { open += net; continue; }
          rows.push({ e, l, net });
        }
      }
      bal = open;
      const html = rows.map(({ e, l, net }) => {
        bal += net; tdr += l.dr; tcr += l.cr;
        return `<tr><td class="n">${esc(e.date)}</td><td>${SRC[e.src]} ${esc(e.no)}</td><td>${esc(e.desc)}${l.note ? ' — ' + esc(l.note) : ''}${ids.size > 1 ? ` <small class="muted">[${esc(accName(l.acc))}]</small>` : ''}</td>
          <td class="n">${l.dr ? fmt(l.dr) : ''}</td><td class="n">${l.cr ? fmt(l.cr) : ''}</td><td class="n">${fmt(Math.abs(bal))} <small class="muted">${bal ? balLabel(a, bal) : ''}</small></td></tr>`;
      }).join('');
      body = `<h3>${esc(a.code + ' - ' + a.name)} <small class="muted">من ${esc(from)} إلى ${esc(to)}</small></h3>` +
        table(['التاريخ', 'المستند', 'البيان', 'مدين', 'دائن', 'الرصيد'],
          `<tr class="grp"><td colspan="5">رصيد سابق</td><td class="n">${fmt(Math.abs(open))} <small class="muted">${open ? balLabel(a, open) : ''}</small></td></tr>` + html,
          `<tr><td colspan="3">المجموع / الرصيد النهائي</td><td class="n">${fmt(tdr)}</td><td class="n">${fmt(tcr)}</td><td class="n">${fmt(Math.abs(bal))} ${bal ? balLabel(a, bal) : ''}</td></tr>`);
      if ([...customers(), ...suppliers()].includes(a)) { waAcc = a; waMsg = waStatementText(a, from, to, rows, open, bal); }
      if (FX().rate && r2(bal)) body += `<p class="muted">الرصيد النهائي بالدولار حسب سعر الصرف الحالي (${fmt(FX().rate)}): <b>${fmt(Math.abs(bal) / FX().rate)} ${esc(FX().sym)}</b> ${balLabel(a, bal)}</p>`;
    }
  }

  if (type === 'trial') {
    filters = [F.from, F.to];
    const RU = rollup(sums(from, to));
    let T = { dr: 0, cr: 0, bd: 0, bc: 0 };
    const rows = treeOrder().filter(({ a }) => RU[a.id].dr || RU[a.id].cr).map(({ a, d }) => {
      const s = RU[a.id], b = r2(s.dr - s.cr), g = isGroup(a);
      if (!g) { T.dr += s.dr; T.cr += s.cr; if (b > 0) T.bd += b; else T.bc -= b; }
      return `<tr class="${g ? 'grp' : ''}"><td class="n">${esc(a.code)}</td><td style="padding-inline-start:${10 + d * 16}px">${esc(a.name)}</td><td class="n">${fmt(s.dr)}</td><td class="n">${fmt(s.cr)}</td><td class="n">${b > 0 ? fmt(b) : ''}</td><td class="n">${b < 0 ? fmt(-b) : ''}</td></tr>`;
    }).join('');
    const okk = r2(T.dr) === r2(T.cr);
    body = table(['الرمز', 'الحساب', 'مجموع مدين', 'مجموع دائن', 'رصيد مدين', 'رصيد دائن'], rows,
      `<tr><td colspan="2">الإجمالي</td><td class="n">${fmt(T.dr)}</td><td class="n">${fmt(T.cr)}</td><td class="n">${fmt(T.bd)}</td><td class="n">${fmt(T.bc)}</td></tr>`) +
      `<p class="${okk ? 'ok' : 'bad'}">${okk ? 'الميزان متوازن ✓' : 'الميزان غير متوازن!'}</p>`;
  }

  // oc: عمود تالت بالعملة القديمة (قائمة الدخل إذا «العملة القديمة» شغّالة)
  const section = (rootId, RU, title, oc) => {
    const o = v => (oc ? `<td class="n muted">${oldAmt(v)}</td>` : '');
    const rows = treeOrder().filter(({ a }) => isUnder(a.id, rootId) && a.id !== rootId && r2(natural(a, RU[a.id]))).map(({ a, d }) =>
      `<tr class="${isGroup(a) ? 'grp' : ''}"><td style="padding-inline-start:${10 + (d - 1) * 16}px">${esc(a.name)}</td><td class="n">${fmt(natural(a, RU[a.id]))}</td>${o(natural(a, RU[a.id]))}</tr>`).join('');
    const tot = natural(acc(rootId), RU[rootId]);
    return { html: `<tr class="sec-title"><td colspan="${oc ? 3 : 2}">${title}</td></tr>${rows}<tr class="grp"><td>إجمالي ${title}</td><td class="n">${fmt(tot)}</td>${o(tot)}</tr>`, tot };
  };

  if (type === 'income') {
    filters = [F.from, F.to];
    const RU = rollup(sums(from, to));
    const oc = oldOn(), rv = section('revenue', RU, 'الإيرادات', oc), ex = section('expenses', RU, 'المصاريف', oc), net = rv.tot - ex.tot;
    // تنبيه: شو ممكن يكبّر الربح على الفاضي
    const nAuto = db.items.filter(it => buyAuto(it)).length, nNeg = negItems().length;
    const warn = (nAuto ? `<a class="pw-warn" href="#/report/autobuy?from=${esc(from)}&to=${esc(to)}">⚠️ ${nAuto} مادة سعر شرائها مو حقيقي (انعبّى لحاله أو ناقص) — الربح ممكن يكون أكبر من الحقيقي ← <u>صلّحها</u></a>` : '')
      + (nNeg ? `<a class="pw-warn" href="#/items">⚠️ ${nNeg} مادة كميتها بالسالب (انباعت بلا شراء، كلفتها ناقصة) ← <u>🛒 شراء المواد السالبة</u></a>` : '');
    body = warn + table(['البند', 'المبلغ', ...(oc ? ['بالقديم'] : [])], rv.html + ex.html, `<tr><td>${net >= 0 ? 'صافي الربح' : 'صافي الخسارة'}</td><td class="n ${net < 0 ? 'neg' : 'pos'}">${fmt(Math.abs(net))}</td>${oc ? `<td class="n ${net < 0 ? 'neg' : 'pos'}">${oldAmt(Math.abs(net))}</td>` : ''}</tr>`);
  }

  if (type === 'balance') {
    filters = [F.to];
    const RU = rollup(sums(null, to));
    const as = section('assets', RU, 'الأصول'), li = section('liabilities', RU, 'الخصوم'), eq = section('equity', RU, 'حقوق الملكية');
    const profit = natural(acc('revenue'), RU.revenue) - natural(acc('expenses'), RU.expenses);
    const right = li.tot + eq.tot + profit, okk = r2(as.tot) === r2(right);
    body = `<div class="cols2"><div>${table(['البند', 'المبلغ'], as.html)}</div><div>${table(['البند', 'المبلغ'], li.html + eq.html +
      `<tr><td>صافي ربح/خسارة الفترة</td><td class="n ${profit < 0 ? 'neg' : ''}">${fmt(profit)}</td></tr>`, `<tr><td>إجمالي الخصوم وحقوق الملكية</td><td class="n">${fmt(right)}</td></tr>`)}</div></div>
      <p class="${okk ? 'ok' : 'bad'}">${okk ? 'الميزانية متوازنة ✓' : 'الميزانية غير متوازنة!'}</p>`;
  }

  if (type === 'stock') {
    filters = [{ k: 'g', l: 'المجموعة', t: 'select', opts: [['', 'كل المجموعات'], ...grpOpts().slice(1)] }];
    const st = engine().stock; let tc = 0, ts = 0;
    const gids = q.g ? new Set(grpDesc(q.g)) : null;
    // إذا في سيارات مندوبين: عمود للمحل وعمود لكل سيارة (الكمية = مجموعهن)
    const locs = [...new Set(Object.values(st).flatMap(s => Object.keys(s.loc || {}).filter(k => k !== SHOP && Math.abs(s.loc[k]) > 1e-9)).concat(activeCars().map(carKey)))];
    const locCols = locs.length ? [SHOP, ...locs] : [];
    const rows = [...db.items].sort(byCode).filter(i => !gids || gids.has(i.group)).map(i => {
      const s = st[i.id] || { qty: 0, avg: 0, loc: {} }, c = s.qty * s.avg, sv = s.qty * num(i.sellPrice); tc += c; ts += sv;
      return `<tr><td class="n">${esc(i.code)}</td><td>${esc(i.name)}</td><td>${esc(i.unit || '')}</td>${locCols.map(k => `<td class="n">${fmt((s.loc || {})[k] || 0)}</td>`).join('')}<td class="n">${fmt(s.qty)}</td><td class="n">${fmt(s.avg)}</td><td class="n">${fmt(c)}</td><td class="n">${fmt(i.sellPrice)}</td><td class="n">${fmt(sv)}</td></tr>`;
    }).join('');
    body = table(['الرمز', 'المادة', 'الوحدة', ...locCols.map(k => esc(locName(k))), locCols.length ? 'المجموع' : 'الكمية', 'متوسط الكلفة', 'القيمة بالكلفة', 'سعر المبيع', 'القيمة بسعر المبيع'], rows,
      `<tr><td colspan="${5 + locCols.length}">الإجمالي</td><td class="n">${fmt(tc)}</td><td></td><td class="n">${fmt(ts)}</td></tr>`);
  }

  if (type === 'itemcard') {
    filters = [{ k: 'item', l: 'المادة', t: 'select', opts: [['', '— اختر —'], ...[...db.items].sort(byCode).map(i => [i.id, (i.code ? i.code + ' - ' : '') + i.name])] }, F.from, F.to];
    const it = db.items.find(i => i.id === q.item);
    if (!it) body = '<p class="muted">اختر مادة.</p>';
    else {
      let qty = 0, open = 0; const rows = [];
      engine().moves.filter(m => m.item === it.id).forEach(m => {
        if (m.date < from) { open += m.in - m.out; return; }
        if (m.date > to) return;
        rows.push(m);
      });
      qty = open;
      body = `<h3>${esc(it.name)} <small class="muted">${esc(it.unit || '')}</small></h3>` + table(['التاريخ', 'الحركة', 'الطرف', 'وارد', 'صادر', 'السعر', 'الرصيد'],
        (open ? `<tr class="grp"><td colspan="6">رصيد سابق</td><td class="n">${fmt(open)}</td></tr>` : '') +
        rows.map(m => { qty += m.in - m.out; return `<tr${m.ref ? ` data-act="inv" data-id="${esc(m.ref)}"` : ''}><td class="n">${esc(m.date)}</td><td>${esc(m.label)}</td><td>${esc(accName(m.party))}</td><td class="n">${m.in ? fmt(m.in) : ''}</td><td class="n">${m.out ? fmt(m.out) : ''}</td><td class="n">${fmt(m.price)}</td><td class="n">${fmt(qty)}</td></tr>`; }).join(''));
    }
  }

  if (type === 'itemprofit') {
    filters = [F.from, F.to];
    const agg = {};
    engine().moves.filter(m => (m.kind === 'sale' || m.kind === 'saleReturn') && m.date >= from && m.date <= to).forEach(m => {
      const a = agg[m.item] || (agg[m.item] = { qty: 0, val: 0, cost: 0, est: 0 }), s = m.kind === 'sale' ? 1 : -1;
      a.qty += s * (m.out || m.in); a.val += s * m.val; a.cost += s * m.cost; if (m.est) a.est += s * (m.out || m.in);
    });
    let T = { val: 0, cost: 0 };
    const rows = Object.entries(agg).sort((a, b) => (b[1].val - b[1].cost) - (a[1].val - a[1].cost)).map(([id, a]) => {
      const it = db.items.find(i => i.id === id) || {}, p = a.val - a.cost; T.val += a.val; T.cost += a.cost;
      return `<tr><td>${esc(it.name)}${a.est > 0 ? `<br><small class="muted" title="انباعت قبل ما تنشرى — كلفتها من سعر الشراء بالبطاقة">⚠️ ${fmt(a.est)} منها كلفتها تقديرية</small>` : ''}</td><td class="n">${fmt(a.qty)}</td><td class="n">${fmt(a.val)}</td><td class="n">${fmt(a.cost)}</td><td class="n ${p < 0 ? 'neg' : 'pos'}">${fmt(p)}</td><td class="n">${a.val ? fmt(p / a.val * 100) + '%' : ''}</td></tr>`;
    }).join('');
    body = table(['المادة', 'الكمية المباعة', 'المبيعات', 'الكلفة', 'الربح', 'نسبة الربح'], rows,
      `<tr><td colspan="2">الإجمالي</td><td class="n">${fmt(T.val)}</td><td class="n">${fmt(T.cost)}</td><td class="n">${fmt(T.val - T.cost)}</td><td></td></tr>`);
  }

  if (type === 'autobuy') {
    filters = [F.from, F.to];
    const agg = {};
    engine().moves.filter(m => (m.kind === 'sale' || m.kind === 'saleReturn') && m.date >= from && m.date <= to).forEach(m => {
      const a = agg[m.item] || (agg[m.item] = { qty: 0, val: 0, cost: 0 }), sg = m.kind === 'sale' ? 1 : -1;
      a.qty += sg * (m.out || m.in); a.val += sg * m.val; a.cost += sg * m.cost;
    });
    const list = db.items.filter(it => buyAuto(it)).map(it => ({ it, k: buyAuto(it), a: agg[it.id] || { qty: 0, val: 0, cost: 0 } }))
      .sort((x, y) => (y.a.val - y.a.cost) - (x.a.val - x.a.cost) || byCode(x.it, y.it));
    let T = { val: 0, cost: 0 };
    const rows = list.map(({ it, k, a }) => {
      const p = a.val - a.cost; T.val += a.val; T.cost += a.cost;
      return `<tr><td><b>${esc(it.name)}</b><br><small class="${k === 'none' ? 'bad' : 'muted'}">${k === 'none' ? '❌ ما إلها سعر شراء' : '🤖 انعبّى لحاله'}</small>${a.qty ? `<br><small class="muted">انباع ${fmt(a.qty)} بـ ${fmt(a.val)} — الربح المحسوب <b class="${p < 0 ? 'neg' : 'pos'}">${fmt(p)}</b></small>` : ''}</td>
        <td class="n">${fmt(it.sellPrice)}</td>
        <td class="ab-fix"><input type="number" step="any" inputmode="decimal" data-buy="${esc(it.id)}" value="${num(it.buyPrice) || ''}" placeholder="0"><button class="mini" data-act="fixbuy" data-id="${esc(it.id)}">💾</button></td></tr>`;
    }).join('');
    body = (list.length ? `<p class="muted" style="margin-top:0">${list.length} مادة. اكتب سعر الشراء الحقيقي وكبّس 💾 — بيتعدّل ببطاقة المادة وبفواتير «شراء المواد السالبة»، والربح بيتصلّح لحاله.</p>` : '<p>✅ كل المواد إلها سعر شراء حقيقي.</p>') +
      (list.length ? table(['المادة', 'سعر المبيع', 'سعر الشراء الحقيقي'], rows,
        `<tr><td colspan="3">مبيعات هالمواد بالفترة ${fmt(T.val)} — ربحها المحسوب ${fmt(T.val - T.cost)}</td></tr>`) : '');
  }

  if (type === 'daysales') {
    const day = okDate(q.day) ? q.day : today();
    const reps = [...new Set(db.invoices.map(i => i.rep).filter(Boolean))].sort();
    const rf = q.rep === '-' || reps.includes(q.rep) ? q.rep : '';
    filters = [{ k: 'day', l: 'اليوم', t: 'date' }, ...(reps.length ? [{ k: 'rep', l: 'مين باع', t: 'select', opts: [['', 'الكل'], ['-', 'من موبايلي'], ...reps.map(r => [r, '🧑‍💼 ' + r])] }] : [])];
    vals.day = day; vals.rep = rf;
    const ivs = new Map(db.invoices.filter(i => i.date === day && (i.type === 'sale' || i.type === 'saleReturn') && (!rf || (rf === '-' ? !i.rep : i.rep === rf))).map(i => [i.id, i]));
    const agg = {};
    for (const m of engine().moves) {
      if (!ivs.has(m.ref) || (m.kind !== 'sale' && m.kind !== 'saleReturn')) continue;
      const a = agg[m.item] || (agg[m.item] = { sold: 0, ret: 0, val: 0, cost: 0 }), sg = m.kind === 'sale' ? 1 : -1;
      if (sg > 0) a.sold += m.out; else a.ret += m.in;
      a.val += sg * m.val; a.cost += sg * m.cost;
    }
    const list = Object.entries(agg).map(([id, a]) => ({ it: db.items.find(i => i.id === id) || { name: '؟' }, ...a, qty: r2(a.sold - a.ret), val: r2(a.val), profit: r2(a.val - a.cost) }))
      .sort((x, y) => y.qty - x.qty || y.val - x.val);
    const T = list.reduce((t, x) => ({ qty: t.qty + x.qty, val: t.val + x.val, profit: t.profit + x.profit }), { qty: 0, val: 0, profit: 0 });
    const nInv = [...ivs.values()].filter(i => i.type === 'sale').length;
    const shift = n => { const d = new Date(day); d.setDate(d.getDate() + n); return isoLocal(d); };
    const link = d => `#/report/daysales?day=${d}${rf ? '&rep=' + encodeURIComponent(rf) : ''}`;
    const dayName = new Date(day + 'T12:00').toLocaleDateString('ar', { weekday: 'long' });
    const C = esc(cur());
    body = `<div class="day-nav"><a class="btn" href="${link(shift(-1))}">→ اليوم السابق</a><b>${esc(dayName)} ${esc(day)}${day === today() ? ' (اليوم)' : ''}</b>${day < today() ? `<a class="btn" href="${link(shift(1))}">اليوم التالي ←</a>` : '<span></span>'}</div>` +
      (!list.length ? '<p class="muted" style="text-align:center;padding:20px">ما انباع شي بهاليوم.</p>' : `
      <div class="kpis k2">${kpi('المبيعات (' + C + ')', fmt(r2(T.val)), 'p')}${kpi('عدد القطع', fmt(r2(T.qty)), 'g')}${kpi('الربح (' + C + ')', `<span class="${T.profit < 0 ? 'neg' : 'pos'}">${fmt(r2(T.profit))}</span>`, 'a')}${kpi('عدد الفواتير', nInv)}</div>
      ${table(['المادة', 'الكمية', 'المبلغ', 'الربح'], list.map(x => `<tr><td><b>${esc(x.it.name)}</b>${x.it.unit ? ` <small class="muted">${esc(x.it.unit)}</small>` : ''}</td>
        <td class="n"><b>${fmt(x.qty)}</b>${x.ret ? `<small class="muted ds-ret">مرتجع ${fmt(x.ret)}</small>` : ''}</td><td class="n">${fmt(x.val)}</td><td class="n ${x.profit < 0 ? 'neg' : 'pos'}">${fmt(x.profit)}</td></tr>`).join(''),
        `<tr><td>المجموع (${list.length} مادة)</td><td class="n">${fmt(r2(T.qty))}</td><td class="n">${fmt(r2(T.val))}</td><td class="n">${fmt(r2(T.profit))}</td></tr>`, 'ds-tbl')}`);
  }

  if (type === 'custprofit') {
    const SORTS = { profit: 'الأكثر ربحاً', val: 'الأكثر سحب بضاعة (بالمبلغ)', qty: 'الأكثر سحب بضاعة (بالكمية)', margin: 'أعلى نسبة ربح', low: 'أضعف نسبة ربح' };
    const sort = SORTS[q.sort] ? q.sort : 'profit';
    filters = [F.from, F.to, { k: 'sort', l: 'الترتيب', t: 'select', opts: Object.entries(SORTS) }];
    vals.sort = sort;
    const C = custProfit(from, to), T = C.reduce((t, c) => ({ val: t.val + c.val, cost: t.cost + c.cost, qty: t.qty + c.qty }), { val: 0, cost: 0, qty: 0 });
    const tp = T.val - T.cost, avgM = T.val > 0 ? tp / T.val : 0;
    const pc = (x, y) => (y ? Math.round(x / y * 100) : 0);
    const P = m => `<span dir="ltr">${fmt(m * 100)}%</span>`;
    const key = { profit: c => c.profit, val: c => c.val, qty: c => c.qty, margin: c => c.margin, low: c => -c.margin }[sort];
    C.sort((a, b) => key(b) - key(a) || b.val - a.val);
    // التقييم: نسبة ربح الزبون مقارنة بالمتوسط — «سحب كتير وربح قليل» = من أكبر الزباين سحباً ونسبة ربحه أقل من نص المتوسط
    const byVal = [...C].sort((a, b) => b.val - a.val), bigN = Math.max(1, Math.ceil(C.length / 3));
    const big = new Set(byVal.slice(0, bigN).filter(c => c.val > 0).map(c => c.id));
    const rate = c => (c.profit < 0 ? ['r', '🔻 خسارة'] : avgM > 0 && c.margin < avgM * 0.5 ? (big.has(c.id) ? ['r', '⚠️ بيسحب كتير بربح قليل'] : ['a', 'ربح ضعيف']) : avgM > 0 && c.margin >= avgM * 1.3 ? ['g', '⭐ ربح ممتاز'] : ['', 'عادي']);
    const warn = C.filter(c => rate(c)[1].startsWith('⚠️') || c.profit < 0);
    const top = [...C].sort((a, b) => b.profit - a.profit)[0], topV = byVal[0];
    const bar = (v, max, cls) => `<span class="cp-bar"><i class="${cls}" style="width:${max > 0 ? Math.max(0, Math.round(v / max * 100)) : 0}%"></i></span>`;
    const maxV = byVal[0] ? byVal[0].val : 0, maxP = Math.max(0, ...C.map(c => c.profit));
    const rows = C.map((c, i) => {
      const [cls, lbl] = rate(c);
      return `<tr ${c.acc ? `data-act="st" data-id="${esc(c.id)}"` : ''}><td class="n">${i + 1}</td><td><b>${esc(c.name)}</b></td>
        <td class="n">${c.n}</td><td class="n">${fmt(c.qty)}</td>
        <td class="n">${fmt(c.val)}${bar(c.val, maxV, 'v')}<small class="muted">${pc(c.val, T.val)}٪ من المبيعات</small></td>
        <td class="n ${c.profit < 0 ? 'neg' : 'pos'}">${fmt(c.profit)}${bar(c.profit, maxP, 'p')}<small class="muted">${pc(c.profit, tp)}٪ من الربح</small></td>
        <td class="n"><b>${c.val ? P(c.margin) : ''}</b></td>
        <td>${lbl === 'عادي' ? '<span class="muted">عادي</span>' : `<span class="tag ${cls}">${lbl}</span>`}</td>
        <td class="n">${c.acc && r2(c.debt) > 0 ? fmt(c.debt) : '—'}</td></tr>`;
    }).join('');
    body = !C.length ? '<p class="muted">ما في مبيعات بهالفترة.</p>' : `
      <div class="kpis k2">
        ${kpi('🏆 الأكثر ربحاً', `${esc(top.name)}<small class="muted cp-sub">ربح ${fmt(top.profit)} — نسبة ${P(top.margin)}</small>`, 'g')}
        ${kpi('📦 الأكثر سحب بضاعة', `${esc(topV.name)}<small class="muted cp-sub">مبيعات ${fmt(topV.val)} — نسبة ربح ${P(topV.margin)}</small>`, 'p')}
        ${kpi('متوسط نسبة الربح', `${P(avgM)}<small class="muted cp-sub">ربح ${fmt(tp)} من مبيعات ${fmt(T.val)}</small>`, 'a')}
        ${kpi('⚠️ سحب كتير بربح قليل', `${warn.length} زبون<small class="muted cp-sub">${warn.slice(0, 3).map(c => esc(c.name)).join('، ') || 'ما في 👍'}</small>`, 'r')}
      </div>
      <p class="muted cp-help">الربح = سعر المبيع (بعد الحسم) ناقص كلفة البضاعة، والمرتجعات منقوصة. «ربح ضعيف» = نسبة ربحه أقل من نص المتوسط، و«ربح ممتاز» = أعلى من المتوسط بـ ٣٠٪. اكبس على أي زبون لتشوف كشف حسابه.</p>
      ${table(['#', 'الزبون', 'فواتير', 'الكمية', 'المبيعات', 'الربح', 'نسبة الربح', 'التقييم', 'الدين عليه'], rows,
      `<tr><td colspan="3">الإجمالي</td><td class="n">${fmt(T.qty)}</td><td class="n">${fmt(T.val)}</td><td class="n">${fmt(tp)}</td><td class="n">${P(avgM)}</td><td colspan="2"></td></tr>`, 'cp-tbl')}
      <div class="cp-cards">${C.map((c, i) => { const [cls, lbl] = rate(c); return `<div class="cp-card ${cls}" ${c.acc ? `data-act="st" data-id="${esc(c.id)}"` : ''}>
        <div class="cp-h"><b>${i + 1}. ${esc(c.name)}</b>${lbl === 'عادي' ? '' : `<span class="tag ${cls}">${lbl}</span>`}</div>
        <div class="cp-row"><span>📦 سحب بضاعة: <b>${fmt(c.val)}</b> <small class="muted">(${fmt(c.qty)} قطعة، ${c.n} فاتورة)</small></span><small class="muted">${pc(c.val, T.val)}٪</small></div>${bar(c.val, maxV, 'v')}
        <div class="cp-row"><span>💰 الربح: <b class="${c.profit < 0 ? 'neg' : 'pos'}">${fmt(c.profit)}</b> — نسبة <b>${P(c.margin)}</b></span><small class="muted">${pc(c.profit, tp)}٪</small></div>${bar(c.profit, maxP, 'p')}
        ${c.acc && r2(c.debt) > 0 ? `<small class="muted">💳 الدين عليه: ${fmt(c.debt)}</small>` : ''}</div>`; }).join('')}</div>`;
  }

  if (type === 'parties') {
    filters = [F.to];
    const RU = rollup(sums(null, to));
    const mk = (list, title) => {
      let t = 0;
      const rows = list.filter(a => r2(natural(a, RU[a.id]))).map(a => { const b = natural(a, RU[a.id]); t += b; return `<tr data-act="st" data-id="${a.id}"><td>${esc(a.name)}</td><td class="n">${esc(a.phone || '')}</td><td class="n">${fmt(b)}</td></tr>`; }).join('');
      return `<h3>${title}</h3>` + table(['الاسم', 'الهاتف', 'الرصيد'], rows, `<tr><td colspan="2">الإجمالي</td><td class="n">${fmt(t)}</td></tr>`);
    };
    body = `<div class="cols2"><div>${mk(customers(), 'العملاء (لنا عليهم)')}</div><div>${mk(suppliers(), 'الموردون (لهم علينا)')}</div></div>`;
  }

  view.innerHTML = head(R.t, `${waMsg ? '<button class="btn wa" data-act="wa">واتساب</button>' : ''}<button class="btn" data-act="print">🖨 طباعة</button><a class="btn" href="#/reports">رجوع</a>`) +
    (filters.length ? `<form class="card filters" id="flt">${filters.map(f => field(f, vals[f.k])).join('')}<button class="btn pri">عرض</button></form>` : '') +
    `<div class="card" id="rep">${body}</div>`;
  const flt = $('#flt', view);
  if (flt) {
    flt.onsubmit = e => { e.preventDefault(); const p = new URLSearchParams(new FormData(flt)); go(`#/report/${type}?${p}`); };
    $$('select', flt).forEach(s => (s.onchange = () => flt.requestSubmit()));
  }
  onAct(view, {
    print: () => printDoc(`<h3 class="ptitle">${R.t}</h3><div class="pmeta">${filters.some(f => f.k === 'from') ? `<span>من ${esc(from)}</span>` : ''}${filters.some(f => f.k === 'to') ? `<span>إلى ${esc(to)}</span>` : ''}</div>` + $('#rep', view).innerHTML),
    inv: id => go('#/invoice/' + id),
    st: id => go('#/report/statement?acc=' + id),
    wa: () => waSend(waAcc, waMsg),
    fixbuy: id => {
      const it = db.items.find(x => x.id === id), inp = $(`[data-buy="${id}"]`, view); if (!it || !inp) return;
      const b = r2(num(inp.value));
      if (b <= 0) return toast('اكتب سعر الشراء', 1);
      if (priceBad(it.sellPrice, b)) return toast(priceBadMsg(it.name, it.sellPrice, b), 1);
      const old = num(it.buyPrice);
      it.buyPrice = b; delete it.autoBuy; it.buyOk = 1;
      // فواتير «شراء المواد السالبة» انعملت بالسعر القديم ← منعدّلها كمان
      let n = 0;
      db.invoices.filter(i => i.early && i.type === 'purchase' && (i.cur || 'base') === 'base').forEach(i => i.lines.forEach(l => { if (l.item === id && num(l.price) === old) { l.price = b; n++; } }));
      save(); toast(`✅ ${it.name}: سعر الشراء ${fmt(b)}${n ? ' — وتعدّل بفاتورة شراء المواد السالبة' : ''}`); route();
    },
  });
};
