'use strict';
// دفتر — الرئيسية ودليل الحسابات
// (جزء من app.js — الملفات بتنحمّل بالترتيب بـ index.html وكلها بتشوف متغيرات بعض)

/* ------------------------- الرئيسية ------------------------- */
function sellerHome(view) {
  if (isCollector()) return collectorHome(view);
  const t = today(), mine = db.invoices.filter(i => i.type === 'sale' && i.date === t && i.rep === myRep());
  const tot = mine.reduce((s2, i) => s2 + invTotals(i).net * docRate(i), 0);
  view.innerHTML = head(`🧑‍💼 نقطة البيع — ${esc(myRep())}`, `<button class="btn pri sync-btn" id="homeSync" data-act="sync">🔄 مزامنة</button><span class="muted">${t}</span>`) + `
  <div class="quick">
    <a href="#/invoice/new?type=sale" class="q"><i>🧾</i>فاتورة مبيع</a>
    <a href="#/invoices?t=sale" class="q"><i>📋</i>فواتيري</a>
    <a href="#/vouchers?new=receipt" class="q"><i>📥</i>قبض من زبون</a>
    <a href="#/vouchers" class="q"><i>🧾</i>سنداتي</a>
    ${carOn(myRep()) ? '<a href="#/car" class="q"><i>🚚</i>بضاعتي</a>' : ''}
  </div>
  <div class="kpis">${kpi('مبيعات اليوم', fmt(r2(tot)) + ' ' + esc(cur()))}${kpi('عدد فواتير اليوم', mine.length)}${kpi('مقبوضات اليوم', fmt(r2(db.vouchers.filter(v => v.type === 'receipt' && v.date === t && v.rep === myRep() && !v.inv).reduce((x, v) => x + num(v.amount) * docRate(v), 0))) + ' ' + esc(cur()))}</div>
  ${myBox() ? `<p class="muted" style="text-align:center">💰 ${esc(myBox().name)}</p>` : `<p class="bad" style="text-align:center">${NO_BOX}</p>`}
  ${installCardHtml()}
  <p class="muted" style="text-align:center;margin-top:14px">الإصدار ${APP_VERSION}${window.Cloud && Cloud.info().email && !/@pos\.daftar\.app$/.test(Cloud.info().email) ? ` — ${esc(Cloud.info().email)}` : ''}</p>
  <p style="text-align:center;margin-top:4px"><button class="btn" style="font-size:12px;opacity:.7" data-act="boss">🔑 دخول المدير</button></p>`;
  if (window.Cloud) {
    const ci = Cloud.info();
    if (ci.relink) view.insertAdjacentHTML('afterbegin', '<div class="card warn-card"><b>🔄 هالموبايل بحاجة تفعيل من جديد من المدير</b><br><span class="muted">وصله طلب على موبايله. فيك تكمّل بيع عادي، والمبيعات بترتفع لحالها بعد التفعيل.</span></div>');
    else if (!ci.linked && ci.posReq) view.insertAdjacentHTML('beforeend', '<div class="card warn-card"><b>📶 هالموبايل مش متصل بالسحابة هلق</b><br><span class="muted">فيك تكمّل بيع — المبيعات محفوظة وبترتفع لحالها أول ما يرجع النت. إذا ضل هيك، خلّي المدير يبعتلك رابط نقطة البيع من جديد.</span></div>');
    else if (!ci.linked) { const c = document.createElement('div'); c.className = 'card'; view.appendChild(c); Cloud.card(c); }
  }
  bindInstall(view);
  if (!repName()) {
    modal('🧑‍💼 اسم المندوب', '<p class="muted">اكتب اسمك مرة وحدة — بيطلع على كل فواتيرك.</p>' + fields([{ k: 'name', l: 'اسم المندوب', req: 1, full: 1 }]), {
      saveText: 'حفظ', onSave: d => { const n = String(d.name || '').trim(); if (!n) return false; localStorage.setItem(REP_KEY, n); route(); },
    });
  }
  onAct(view, {
    sync: async () => { if (!window.Cloud || !Cloud.info().linked) return toast('المزامنة مش مربوطة — سجّل دخول من تحت', 1); await Cloud.sync(true); route(); },
    boss: () => bossLogin(),
  });
  if (window.Cloud) Cloud.pill();
}

/* ---- موبايل محصّل الديون: زباينه بس (من السيرفر)، قديش عليهن، قبض دفعة، تذكير وكشف عالواتساب ---- */
function collectorHome(view) {
  const E = engine(), C = esc(cur()), t = today(), me = myRep();
  const list = customers().filter(a => !isWalkin(a.id)).map(a => debtInfo(a, E))
    .sort((x, y) => y.bal - x.bal || x.a.name.localeCompare(y.a.name, 'ar'));
  const total = r2(list.reduce((s, d) => s + Math.max(0, d.bal), 0));
  const got = r2(db.vouchers.filter(v => v.type === 'receipt' && v.date === t && v.rep === me).reduce((s, v) => s + num(v.amount) * docRate(v), 0));
  const ago = n => (n === 0 ? 'اليوم' : n === 1 ? 'مبارح' : `قبل ${n} يوم`);
  const cards = list.map(d => {
    const a = d.a, cls = d.bal <= 0 ? 'g' : d.age > 90 ? 'r' : d.age > 30 ? 'a' : 'g';
    return `<div class="debt ${cls}" data-name="${esc(normAr(a.name + ' ' + (a.phone || '')))}">
      <div class="debt-top"><div><b>${esc(a.name)}</b>${a.phone ? ` <small class="muted" dir="ltr">${esc(a.phone)}</small>` : ''}</div>
        <div class="debt-amt">${d.bal > 0 ? fmt(d.bal) + ` <small>${C}</small>` : '<small>✅ مسدّد</small>'}${oldOn() && d.bal > 0 ? `<small class="muted">بالقديم ${oldAmt(d.bal)}</small>` : ''}</div></div>
      <div class="debt-tags">
        ${d.bal > 0 ? `<span class="tag ${cls}">⏳ عمر الدين: ${d.age ? d.age + ' يوم' : 'من اليوم'}</span>` : ''}
        <span class="tag">${d.lastPay ? '💵 آخر دفعة ' + ago(daysSince(d.lastPay)) : '💵 ما دفع ولا مرة'}</span>
        ${d.promise ? `<span class="tag ${promiseDue(d) ? 'r' : 'p'}">📅 وعد يدفع ${d.promise === t ? 'اليوم' : esc(d.promise) + (promiseDue(d) ? ' — فات الموعد' : '')}</span>` : ''}
      </div>
      ${a.promiseNote ? `<p class="muted debt-note">📝 ${esc(a.promiseNote)}</p>` : ''}
      <div class="debt-acts">
        <button class="mini dpay" data-act="pay" data-id="${esc(a.id)}">📥 قبض دفعة</button>
        ${d.bal > 0 ? `<button class="mini wa" data-act="wa" data-id="${esc(a.id)}">🟢 تذكير</button>` : ''}
        <button class="mini" data-act="st" data-id="${esc(a.id)}">📄 كشف حساب</button>
      </div></div>`;
  }).join('');
  view.innerHTML = head(`💰 تحصيل الديون — ${esc(me)}`, `<button class="btn pri sync-btn" id="homeSync" data-act="sync">🔄 مزامنة</button><span class="muted">${t}</span>`) + `
    <div class="kpis">${kpi('الديون على زباينك', `${fmt(total)} <small>${C}</small>`, 'p')}${kpi('قبضت اليوم', `${fmt(got)} <small>${C}</small>`, 'g')}${kpi('عدد الزباين', list.length)}</div>
    ${myBox() ? `<p class="muted" style="text-align:center">💰 المصاري بتنزل بـ: <b>${esc(myBox().name)}</b> — <a href="#/vouchers">🧾 سنداتي</a></p>` : `<p class="bad" style="text-align:center">${NO_BOX}</p>`}
    ${list.length > 4 ? '<div class="debt-tools"><input class="search" id="q" placeholder="🔎 بحث بالاسم أو الهاتف"></div>' : ''}
    <div class="debts">${cards || '<div class="card empty">⏳ لسا ما وصلك ولا زبون — اكبس 🔄 مزامنة، أو خلّي المدير يختارلك الزباين</div>'}</div>
    ${installCardHtml()}
    <p class="muted" style="text-align:center;margin-top:14px">الإصدار ${APP_VERSION}</p>
    <p style="text-align:center;margin-top:4px"><button class="btn" style="font-size:12px;opacity:.7" data-act="boss">🔑 دخول المدير</button></p>`;
  const q = $('#q', view); if (q) q.oninput = e => { const s = normAr(e.target.value); $$('.debt', view).forEach(c => (c.style.display = c.dataset.name.includes(s) ? '' : 'none')); };
  bindInstall(view);
  onAct(view, {
    sync: async () => { if (!window.Cloud || !Cloud.info().linked) return toast('المزامنة مش مربوطة', 1); await Cloud.sync(true); route(); },
    pay: id => sellerReceipt(id),
    wa: id => { const d = list.find(x => x.a.id === id); if (d) waSend(d.a, waDebtText(d)); },
    st: id => { const a = acc(id); if (a) collStatement(a); },
    boss: () => bossLogin(),
  });
  if (window.Cloud) Cloud.pill();
}
// كشف حساب الزبون على موبايل المحصّل (آخر الحركات مع الرصيد) — وبيبعته عالواتساب
function collStatement(a) {
  const rows = [];
  for (const e of engine().entries) for (const l of e.lines) if (l.acc === a.id) rows.push({ e, l });
  let run = 0;
  const lines = rows.map(x => { run = r2(run + natural(a, { dr: x.l.dr, cr: x.l.cr })); return { ...x, run }; });
  const last = lines.slice(-40).reverse();
  const tr = last.map(({ e, l, run }) => `<tr><td class="n">${esc(e.date)}</td><td>${esc(SRC[e.src] || '')} ${esc(e.no || '')}</td><td class="n">${l.dr ? fmt(l.dr) : ''}</td><td class="n">${l.cr ? fmt(l.cr) : ''}</td><td class="n">${fmt(run)}</td></tr>`).join('');
  const f = modal('📄 كشف حساب — ' + a.name, `<p><b>${balWords(a, run)}</b></p>${rows.length > last.length ? `<p class="muted">آخر ${last.length} حركة من ${rows.length}</p>` : ''}
    ${table(['التاريخ', 'الحركة', 'عليه', 'دفع', 'الرصيد'], tr)}`, { extra: '<button type="button" class="btn wa" id="stWa">🟢 واتساب</button>' });
  $('#stWa', f).onclick = () => { $('#dlg').close(); waSend(a, waStatementText(a, rows.length ? rows[0].e.date : today(), today(), rows, 0, run)); };
}
// دخول المدير على موبايل نقطة البيع / المحصّل (بيرجع دفتر كامل)
function bossLogin() {
  if (!window.Cloud) return;
  modal('🔑 دخول المدير', '<p class="muted">إيميل وكلمة سر <b>صاحب الشركة</b> — بيرجع هالموبايل دفتر كامل.</p>' + fields([{ k: 'email', l: 'الإيميل', t: 'email', req: 1, full: 1 }, { k: 'pw', l: 'كلمة السر', t: 'password', req: 1, full: 1 }]), {
    saveText: 'دخول',
    onSave: (d, f) => {
      const b = $('button.pri', f); b.disabled = true;
      Cloud.ownerSwitch(String(d.email).trim(), d.pw).then(() => $('#dlg').close()).catch(e => { toast(e.message, 1); b.disabled = false; });
      return false;
    },
  });
}

// قديش زاد على الحساب من فاتورة: الآجل ناقص الدفعة يلي معها (بالعملة الأساسية) — النقدي ما بيزيد شي
const invRest = i => (i.pay === 'cash' ? 0 : r2(invTotals(i).net * docRate(i) - paidBase(i)));
const restCell = x => `<td class="n rest ${x > 0 ? 'neg' : ''}">${x ? `<span dir="ltr">${x > 0 ? '+' : ''}${fmt(x)}</span>` : '<span class="muted">—</span>'}</td>`;
// فواتير نقطة البيع (المندوبين) لليوم بجدول لحالها: قديش انباع، قديش انقبض، وقديش زاد على حسابات الزباين
function posTodayCard() {
  if (!db.invoices.some(i => i.rep)) return '';
  const t = today();
  const list = db.invoices.filter(i => i.rep && i.date === t).sort((a, b) => (b.created || 0) - (a.created || 0));
  const reps = new Set(list.map(i => i.rep));
  let S = 0, P = 0, A = 0;
  const rows = list.map(i => {
    const net = r2(invTotals(i).net * docRate(i)), added = invRest(i), paid = r2(net - added);
    S += net; P += paid; A += added;
    return `<tr data-act="open" data-id="${esc(i.id)}"><td class="n">${esc(i.no)}</td><td>${esc(accName(i.party) || WALKIN_NAME)}${reps.size > 1 ? `<br><small class="badge rep">${esc(i.rep)}</small>` : ''}</td>
      <td class="n">${fmt(net)}</td><td class="n">${fmt(paid)}</td>${restCell(added)}</tr>`;
  }).join('');
  const C = esc(cur());
  return `<div class="card pos-today"><h3>🧑‍💼 فواتير نقطة البيع — اليوم <span><a class="mini" href="#/report/daysales?rep=${encodeURIComponent([...reps][0] || db.invoices.find(i => i.rep).rep)}">📦 بالمواد</a> <a class="mini" href="#/invoices?t=sale&rep=${encodeURIComponent([...reps][0] || db.invoices.find(i => i.rep).rep)}">كلها ←</a></span></h3>
    <div class="kpis k3">${kpi('مبيعات (' + C + ')', fmt(r2(S)), 'p')}${kpi('انقبض (' + C + ')', fmt(r2(P)), 'g')}${kpi('زاد على الزباين', fmt(r2(A)), 'r')}</div>
    ${table(['الرقم', 'الزبون', 'الصافي', 'دفع', 'زاد عحسابه'], rows,
      list.length ? `<tr><td colspan="2">المجموع (${list.length} فاتورة)</td><td class="n">${fmt(r2(S))}</td><td class="n">${fmt(r2(P))}</td><td class="n">${fmt(r2(A))}</td></tr>` : '')}</div>`;
}
V.home = (id, q, view) => {
  setTimeout(repSeenFill); // آخر شي وصل من موبايل كل مندوب (من آخر مزامنة)
  if (isSeller()) return sellerHome(view);
  ensureAllRepBoxes();
  const R = rollAll();
  const bal = i => natural(acc(i), R[i]);
  const mo = today().slice(0, 7), y = today().slice(0, 4);
  const MS = sums(mo + '-01');
  const monthSales = (MS.sales?.cr || 0) - (MS.sales?.dr || 0);
  const YR = rollup(sums(y + '-01-01'));
  const profit = natural(acc('revenue'), YR.revenue) - natural(acc('expenses'), YR.expenses);
  const st = engine().stock;
  const low = db.items.filter(i => num(i.minQty) > 0 && (st[i.id]?.qty || 0) <= num(i.minQty));
  const recent = db.invoices.filter(i => !i.rep).sort((a, b) => b.date.localeCompare(a.date) || (b.created || 0) - (a.created || 0)).slice(0, 8);

  view.innerHTML = head('الرئيسية', `<button class="btn pri sync-btn" id="homeSync" data-act="sync">🔄 مزامنة</button>${(() => {
    // مع السحابة: النسخة اليومية بتنعمل لحالها، فالتذكير بنسخة «برا السحابة» كل أسبوع (إذا صار شي لحساب السحابة نفسه)
    if (window.Cloud && Cloud.info().owner) {
      const ex = extBackup(), old = Date.now() - ex > EXT_EVERY, days = Math.floor((Date.now() - ex) / 864e5);
      return `<button class="btn sync-btn ${old ? 'warn pri' : 'ok'}" data-act="backup" title="نسخة برا السحابة (درايف، واتساب، إيميل)">💾 ${old ? (ex ? 'صرلك أكتر من أسبوع بلا نسخة برا السحابة' : 'ما في ولا نسخة برا السحابة') : 'نسخة احتياطية — ' + (days < 1 ? 'اليوم ✓' : `من ${days} يوم ✓`)}</button>`;
    }
    const lb = lastBackup(), old = Date.now() - lb > 864e5; return `<button class="btn sync-btn ${old ? 'warn pri' : 'ok'}" data-act="backup">💾 نسخة احتياطية${lb ? (old ? ' — صرلها أكتر من يوم' : ' — اليوم ✓') : ' — ما في ولا نسخة'}</button>`; })()}<span class="muted">${today()}</span>`) + `
  <div class="quick">
    <a href="#/invoice/new?type=sale"><i>🧾</i>فاتورة مبيع</a>
    <a href="#/invoice/new?type=purchase"><i>🛒</i>فاتورة شراء</a>
    <a href="#/voucher/new?type=receipt&mode=cust" class="hot"><i>💵</i>دفعة من زبون</a>
    <a href="#/vouchers?new=receipt"><i>📥</i>سند قبض</a>
    <a href="#/vouchers?new=payment"><i>📤</i>سند دفع</a>
    <a href="#/debts"><i>💳</i>الديون</a>
    <a href="#/report/daysales"><i>📦</i>مبيعات اليوم بالمواد</a>
    <a href="#/report/dayprofit"><i>💰</i>الأرباح اليومية</a>
    <a href="#/report/soldby"><i>📊</i>قديش انباع</a>
    <a href="#/entry/new"><i>📝</i>قيد يومية</a>
    <a href="#/reports"><i>📊</i>التقارير</a>
  </div>
  ${(() => { const n = outboxDocs().length; return n ? `<a class="card ob-home" href="#/outbox">📤 <b>${n} رسالة من المندوب</b> بانتظار تنبعت للزباين من موبايلك ← <u>افتح</u></a>` : ''; })()}
  ${(() => { const n = debtors().filter(promiseDue).length; return n ? `<a class="card ob-home" href="#/debts?f=due">📅 <b>${n} زبون</b> موعد دفعتهم اليوم أو فات ← <u>الديون</u></a>` : ''; })()}
  ${(() => { const bx = postable().filter(a => a.repBox); return bx.length ? `<div class="card"><h3>💰 صناديق المندوبين</h3>${table(['الصندوق', 'الرصيد', ''], bx.map(a => `<tr><td>${esc(a.name)}<br><small class="muted rep-seen" data-rep="${esc(a.repBox)}"></small></td><td class="n">${fmt(bal(a.id))} ${esc(cur())}</td><td><button class="btn pri" data-act="takeBox" data-id="${a.id}">📥 استلام</button> <a class="btn" href="#/car/${encodeURIComponent(a.repBox)}">🚚 ${carOn(a.repBox) ? 'السيارة' : 'سيارة؟'}</a></td></tr>`).join(''))}</div>` : ''; })()}
  ${posTodayCard()}
  <div class="cols2">
    <div class="card"><h3>آخر الفواتير${db.invoices.some(i => i.rep) ? ' (من موبايلك)' : ''}</h3>${table(['الرقم', 'النوع', 'التاريخ', 'الطرف', 'الصافي', 'زاد عالحساب'],
      recent.map(i => `<tr data-act="open" data-id="${esc(i.id)}"><td>${esc(i.no)}</td><td><span class="badge ${typeCls(i.type)}">${INV_TYPES[i.type]}</span></td><td class="n">${esc(i.date)}</td><td>${esc(accName(i.party) || 'نقدي')}</td><td class="n">${fmt(invTotals(i).net)} <small class="muted">${esc(docSym(i))}</small></td>${restCell(invRest(i))}</tr>`).join(''), '', 'inv-mini home-inv')}</div>
    <div class="card"><h3>مواد وصلت للحد الأدنى</h3>${table(['المادة', 'الكمية', 'الحد الأدنى'],
      low.map(i => `<tr><td>${esc(i.name)}</td><td class="n"><span class="badge low">${fmt(st[i.id]?.qty || 0)}</span></td><td class="n">${fmt(i.minQty)}</td></tr>`).join(''))}
      ${!db.items.length ? `<p class="muted">لا توجد بيانات بعد. ابدأ بإضافة <a href="#/items">المواد</a> و<a href="#/parties">العملاء</a>، أو جرّب <a href="#/settings">البيانات التجريبية</a>.</p>` : ''}</div>
  </div>
  <h3 class="dash-title">📊 لوحة التحكم</h3>
  <div class="kpis">
    ${kpi('النقدية (صندوق + بنك)', fmt(bal('cashGroup')) + ' ' + cur(), 'p')}
    ${kpi('ذمم العملاء (لنا)', `<a href="#/debts" class="kpi-link">${fmt(bal('customers'))} ←</a>`, 'g')}
    ${kpi('ذمم الموردين (علينا)', fmt(bal('suppliers')), 'r')}
    ${kpi('قيمة المخزون', fmt(bal('inventory')), 'a')}
    ${kpi('مبيعات هذا الشهر', fmt(monthSales), 'g')}
    ${kpi(`سعر صرف ${FX().name}`, `<button class="mini" data-act="rate" style="float:left">تعديل</button>${FX().rate ? fmt(FX().rate) + ' ' + cur() : '<span class="bad" style="font-size:15px">غير محدد</span>'}`, 'a')}
    ${kpi('صافي ربح السنة', `<span class="${profit < 0 ? 'neg' : 'pos'}">${fmt(profit)}</span>`, 'p')}
  </div>`;
  onAct(view, {
    open: id => go('#/invoice/' + id), rate: () => rateDialog(),
    takeBox: id => takeFromRep(id, bal(id)),
    backup: () => backupShare(),
    sync: async () => {
      if (!window.Cloud || !Cloud.info().linked) { toast('المزامنة مش مربوطة — اربطها من الإعدادات', 1); return go('#/settings'); }
      await Cloud.sync(true);
      if (/^#\/?$/.test(location.hash) || location.hash === '') route();
    },
  });
  if (window.Cloud) Cloud.pill();
};
// استلام مصاري من المندوب: قيد من صندوق المندوب للصندوق الرئيسي (أو أي صندوق)
function takeFromRep(boxId, balance) {
  const box = acc(boxId); if (!box) return;
  reserveNo('entry');
  const to = cashAccounts().filter(a => !a.repBox);
  modal('📥 استلام من ' + box.name.replace('صندوق المندوب: ', 'المندوب '), fields([
    { k: 'amount', l: `المبلغ المستلم (${cur()})`, t: 'number', req: 1 },
    { k: 'to', l: 'إلى الصندوق', t: 'select', opts: accOpts(to), req: 1 },
    { k: 'date', l: 'التاريخ', t: 'date', req: 1 },
    { k: 'note', l: 'ملاحظة', full: 1 },
  ], { amount: balance > 0 ? r2(balance) : '', to: to[0]?.id, date: today() }) + `<p class="muted">رصيد صندوقه هلق: <b>${fmt(balance)} ${esc(cur())}</b></p>`, {
    saveText: 'استلام',
    onSave: d => {
      const amt = r2(num(d.amount));
      if (amt <= 0) { toast('أدخل مبلغاً صحيحاً', 1); return false; }
      if (amt > r2(balance) && !confirm(`المبلغ أكبر من رصيد صندوقه (${fmt(balance)}). متابعة؟`)) return false;
      db.entries.push({ id: uid(), ...newNo('entry'), date: d.date, desc: 'استلام من ' + box.name + (d.note ? ' — ' + d.note : ''),
        lines: [{ acc: d.to, dr: amt, cr: 0, note: '' }, { acc: box.id, dr: 0, cr: amt, note: '' }] });
      save(); toast(`✓ استلمت ${fmt(amt)} ${cur()}`); route();
    },
  });
}
function rateDialog() {
  modal(`سعر صرف ${FX().name}`, fields([{ k: 'rate', l: `كم ${cur()} مقابل 1 ${FX().sym}؟`, t: 'number', req: 1, full: 1 }], { rate: db.settings.rate }) +
    '<p class="muted">يُستخدم كقيمة افتراضية للفواتير والسندات الجديدة بالدولار. الفواتير القديمة تحتفظ بسعرها.</p>', {
    onSave: d => { const r = num(d.rate); if (r <= 0) { toast('أدخل سعراً صحيحاً', 1); return false; } db.settings.rate = r; save(); toast('تم تحديث سعر الصرف'); route(); },
  });
}

/* ------------------------- دليل الحسابات ------------------------- */
function accountForm(a, parentId) {
  const isNew = !a, p = acc(a ? a.parent : parentId);
  const vals = a ? { ...a, group: a.group ? '1' : '0' } : { code: p ? nextCode(p) : String(children(null).length + 1), type: p?.type || 'asset', group: '0' };
  const fl = [
    { k: 'code', l: 'رمز الحساب', req: 1 },
    { k: 'name', l: 'اسم الحساب', req: 1 },
  ];
  if (!p) fl.push({ k: 'type', l: 'نوع الحساب', t: 'select', opts: Object.entries(ACC_TYPES) });
  if (!a?.sys) fl.push({ k: 'group', l: 'الصفة', t: 'select', opts: [['0', 'حساب فرعي (يقبل حركات)'], ['1', 'حساب تجميعي (رئيسي)']] });
  fl.push({ k: 'phone', l: 'الهاتف' }, { k: 'notes', l: 'ملاحظات', t: 'textarea', full: 1 });
  modal(isNew ? (p ? `حساب جديد تحت: ${p.name}` : 'حساب رئيسي جديد') : 'تعديل حساب', fields(fl, vals), {
    onSave: d => {
      d.code = d.code.trim(); d.name = d.name.trim();
      if (db.accounts.some(x => x.code === d.code && x !== a)) { toast('رمز الحساب مستخدم مسبقاً', 1); return false; }
      const grp = d.group === '1';
      if (a) {
        if (grp && !a.group && hasMoves(a.id)) { toast('لا يمكن تحويل حساب عليه حركات إلى تجميعي', 1); return false; }
        Object.assign(a, { code: d.code, name: d.name, phone: d.phone, notes: d.notes });
        if (!a.sys) a.group = grp;
        if (!p && d.type) a.type = d.type;
      } else {
        db.accounts.push({ id: uid(), code: d.code, name: d.name, type: p ? p.type : d.type, parent: p ? p.id : null, group: grp, phone: d.phone, notes: d.notes });
      }
      save(); toast('تم الحفظ'); route();
    },
  });
}
function canAddChild(a) {
  if (a.sys && !a.group) return false; // حسابات النظام الفرعية مقفلة
  if (!isGroup(a) && hasMoves(a.id)) return false;
  return true;
}
V.accounts = (id, q, view) => {
  const R = rollAll();
  const rows = treeOrder().map(({ a, d }) => {
    const b = natural(a, R[a.id]);
    return `<tr class="${isGroup(a) ? 'grp' : ''}"><td class="n">${esc(a.code)}</td>
      <td style="padding-inline-start:${10 + d * 18}px">${esc(a.name)}</td>
      <td>${ACC_TYPES[a.type]}</td>
      <td class="n">${fmt(Math.abs(b))} <small class="muted">${b ? balLabel(a, b) : ''}</small></td>
      <td class="ac"><a class="mini" href="#/report/statement?acc=${a.id}">كشف</a>${canAddChild(a) ? `<button class="mini" data-act="child" data-id="${a.id}">+ فرعي</button>` : ''}<button class="mini" data-act="edit" data-id="${a.id}">تعديل</button>${!a.sys ? `<button class="mini red" data-act="del" data-id="${a.id}">حذف</button>` : ''}</td></tr>`;
  }).join('');
  view.innerHTML = head('دليل الحسابات', `<button class="btn pri" data-act="root">+ حساب رئيسي</button>`) +
    `<div class="card">${table(['الرمز', 'اسم الحساب', 'النوع', 'الرصيد', ''], rows)}</div>`;
  onAct(view, {
    root: () => accountForm(null, null),
    child: id => accountForm(null, id),
    edit: id => accountForm(acc(id)),
    del: id => {
      const a = acc(id);
      if (children(id).length) return toast('احذف الحسابات الفرعية أولاً', 1);
      if (hasMoves(id)) return toast('لا يمكن حذف حساب عليه حركات', 1);
      if (!confirm(`حذف الحساب "${a.name}"؟`)) return;
      db.accounts = db.accounts.filter(x => x.id !== id); save(); route();
    },
  });
};

// تحت صندوق كل مندوب: «آخر شي وصل من موبايله» — إذا طوّل كتير بتعرف إنه موبايله بلا نت (اتصل فيه)
function repSeenFill() {
  const seen = window.Cloud && Cloud.repSeen ? Cloud.repSeen() : {};
  document.querySelectorAll('.rep-seen').forEach(el => {
    const t = seen[el.dataset.rep]; if (!t) { el.textContent = ''; return; }
    const m = Math.round((Date.now() - t) / 6e4), txt = m < 2 ? 'هلق' : m < 60 ? `من ${m} دقيقة` : m < 1440 ? `من ${Math.round(m / 60)} ساعة` : `من ${Math.round(m / 1440)} يوم`;
    el.textContent = `📶 آخر شي وصل من موبايله: ${txt}`;
    el.classList.toggle('bad', m > 6 * 60);
  });
}
