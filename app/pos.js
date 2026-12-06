'use strict';
// دفتر — موبايل المندوب: التجهيز، شاشة القفل، صندوق الواتساب، التعديلات المرفوضة، والتثبيت كتطبيق
// (جزء من app.js — الملفات بتنحمّل بالترتيب بـ index.html وكلها بتشوف متغيرات بعض)

/* ------------------------- صفحة تجهيز موبايل المندوب (من الباركود الخاص فيه) ------------------------- */
V.pos = V.sellersetup = (id, q, view) => {
  const name = (q.name || '').trim();
  if (name) try { localStorage.setItem(REP_KEY, name); } catch (e) { /* */ }
  const info = window.Cloud ? Cloud.info() : {};
  if (info.member) return go('#/'); // حساب المندوب: دغري نقطة البيع
  // باركود نقطة البيع (أو موبايل بعت طلب من قبل): منبعت طلب تفعيل ومنستنى المدير
  const company = q.c || (info.posReq && info.posReq.company);
  if (company && window.Cloud && !(info.linked && !info.member)) {
    try { localStorage.setItem(POS_DEV_KEY, '1'); } catch (e) { /* */ }
    applySellerUI();
    const repN = name || (info.posReq && info.posReq.name) || repName() || 'مندوب';
    if (q.c) history.replaceState(null, '', '#/pos');
    const show = (html) => {
      if (!/^#\/(pos|sellersetup)/.test(location.hash)) return;
      view.innerHTML = head(`🧑‍💼 نقطة البيع — ${esc(repN)}`) + `<div class="card" style="text-align:center">${html}</div>` + stashHtml();
      bindStash(view);
    };
    const waitHtml = `<p style="font-size:42px;margin:6px 0">⏳</p><p><b>بانتظار تفعيل المدير</b></p><p class="muted">خلّي المدير يكبس «✓ تفعيل» من موبايله.<br>أول ما يفعّل بتفتح نقطة البيع لحالها.</p><div class="acts" style="justify-content:center"><button class="btn pri" id="posChk">🔄 تحقّق هلق</button></div>`;
    const check = async () => {
      try {
        if (!Cloud.info().posReq || q.c || !Cloud.info().signedIn) { await Cloud.posJoin(company, repN); q.c = ''; }
        const r = await Cloud.posCheck();
        if (r === 'ok') { clearInterval(window._posPoll); history.replaceState(null, '', '#/'); route(); toast('✓ تفعّلت نقطة البيع'); return; }
        if (r === 'rejected') {
          clearInterval(window._posPoll);
          show(`<p style="font-size:42px;margin:6px 0">⛔</p><p><b>نقطة البيع مش مفعّلة على هالموبايل</b></p><p class="muted">المدير رفض الطلب أو وقّف هالموبايل.</p><div class="acts" style="justify-content:center"><button class="btn pri" id="posAgain">📲 ابعت طلب تفعيل من جديد</button></div>`);
          const a = $('#posAgain', view); if (a) a.onclick = async () => { a.disabled = true; try { await Cloud.posJoin(company, repN); } catch (e) { toast(e.message, 1); } route(); };
          return;
        }
        show(waitHtml); const b = $('#posChk', view); if (b) b.onclick = check;
      } catch (e) {
        show(`<p class="bad">${esc(e.message)}</p><p class="muted">تأكد إنه في إنترنت.</p><div class="acts" style="justify-content:center"><button class="btn pri" id="posChk">🔄 جرّب مرة تانية</button></div>`);
        const b = $('#posChk', view); if (b) b.onclick = check;
      }
    };
    show('<p>⏳ لحظة…</p>');
    clearInterval(window._posPoll);
    window._posPoll = setInterval(() => { if (!/^#\/(pos|sellersetup)/.test(location.hash) || Cloud.info().member) return clearInterval(window._posPoll); check(); }, 6000);
    check();
    return;
  }
  const ownerIn = info.linked && !info.member;
  if (!ownerIn) try { localStorage.setItem(POS_DEV_KEY, '1'); } catch (e) { /* */ }
  applySellerUI();
  view.innerHTML = head(`🧑‍💼 تجهيز نقطة البيع${name ? ' — ' + esc(name) : ''}`) + `
  <div class="card">
    ${ownerIn ? `<p class="bad"><b>⚠️ هالموبايل مسجّل دخول بحساب المدير (${esc(info.email || '')}).</b><br>لحتى يصير نقطة بيع: اكبس «تسجيل الخروج» تحت، وبعدين سجّل دخول بإيميل المندوب.</p>${posDevice() ? `<p><button class="btn" id="posUnlock">↩️ هاد موبايل المدير — رجّع البرنامج كامل</button></p>` : ''}` :
    `<p><b>📷 الأسهل:</b> من موبايل المدير ← الإعدادات ← «باركود نقطة البيع» ← صوّر الباركود بهالموبايل، والمدير بيفعّله.</p>
    <p class="muted">أو: سجّل دخول بإيميل المندوب وكلمة سره ← <b>دخول</b> (أو «إنشاء حساب جديد» إذا أول مرة). بعدين اكبس <b>📂 فتح</b> على اسم الشركة.<br>⚠️ <b>لا تكبس «إنشاء ورفع بياناتي»</b>.<br>إذا ما طلعت الشركة: من موبايل المدير ← الإعدادات ← 👤 إضافة مستخدم ← إيميل المندوب، وارجع لهون.</p>`}
    <div id="cloudCard"></div></div>`;
  if (window.Cloud) Cloud.card($('#cloudCard', view)); else $('#cloudCard', view).remove();
  const ul = $('#posUnlock', view);
  if (ul) ul.onclick = () => { localStorage.removeItem(POS_DEV_KEY); applySellerUI(); toast('✓ رجع البرنامج كامل على هالموبايل'); go('#/'); };
};

/* ------------------------- شاشة القفل (أي موبايل مش مسجّل بحساب المدير) ------------------------- */
V.lock = (id, q, view) => {
  applySellerUI();
  view.innerHTML = `<div class="card" style="max-width:460px;margin:30px auto;text-align:center"><p style="font-size:46px;margin:4px 0">🔒</p><h2 style="margin:0 0 6px">${APP_NAME}</h2><p class="muted">البرنامج مقفول. سجّل دخول بإيميل المدير وكلمة سره ← بعدين اكبس <b>📂 فتح</b> على اسم الشركة.</p></div><div class="card" id="cloudCard" style="max-width:460px;margin:0 auto"></div>`;
  Cloud.card($('#cloudCard', view), { gate: true });
};

/* ---- صندوق الواتساب: فواتير وقبوضات المندوب بتنبعت للزبون من موبايل المدير (من رقم المحل، ومعها رصيد الزبون) ----
   المندوب بيعلّم المستند (waReq) ← بيوصل للمدير بالمزامنة ← المدير بيكبس «ابعت» فبتنفتح محادثة الزبون جاهزة (waSent) */
const waWant = d => !!(d && d.waReq && !d.waSent);
const waPartyOf = (kind, d) => acc(kind === 'invoices' ? d.party : d.acc);
const waTextFor = (kind, d) => (kind === 'invoices' ? waInvoiceText(d) : waVoucherText(d));
const outboxDocs = () => [...db.invoices.filter(waWant).map(d => ({ kind: 'invoices', d })), ...db.vouchers.filter(waWant).map(d => ({ kind: 'vouchers', d }))]
  .sort((a, b) => num(a.d.waReq) - num(b.d.waReq));
const waBadge = d => (d && d.waSent && !d.waSkip ? ' <small title="انبعتت للزبون من موبايل المدير">✅</small>' : waWant(d) ? ' <small title="بانتظار المدير يبعتها للزبون">📤</small>' : '');
// الفاتورة أو السند على واتساب: صورة عالية الجودة (نفس الإيصال) — أو نص إذا اخترت هيك بالإعدادات
const waCaption = (kind, d) => {
  const t = kind === 'invoices' ? (INV_TYPES[d.type] || 'فاتورة') : d.type === 'receipt' ? 'سند قبض' : 'سند دفع';
  const amt = kind === 'invoices' ? invTotals(d).net : num(d.amount);
  return `${waHead()}\n${t} رقم ${d.no}${repTag(d)} — ${fmt(amt)} ${docSym(d)}\nشكراً لتعاملكم معنا 🌹`;
};
async function waSendDoc(kind, d, onSent) {
  const a = waPartyOf(kind, d);
  // الأساسي: نص (بيروح دغري على رقم الزبون) — والصورة والـ PDF إذا اخترتهن بالإعدادات
  const mode = db.settings.waMode === 'pdf' ? 'pdf' : db.settings.waMode === 'img' ? 'img' : 'text';
  if (mode === 'text' || !window.Receipt || !Receipt.picture) return waSend(a, waTextFor(kind, d), onSent);
  /* 🖼 صورة مباشرة: الواتساب ما بيسمح لأي برنامج يبعت صورة لرقم معيّن (بس نص) —
     فمنسخ الصورة ومنفتح محادثة الزبون دغري، وهو بيلصقها بكبسة وبيبعت. إذا الموبايل ما بيقدر ينسخ صور ← قائمة المشاركة */
  const share = () => waShareDoc(kind, d, onSent, mode);
  if (mode === 'img' && a && !isWalkin(a.id) && waCanCopyPic()) {
    return waSend(a, '', onSent, {
      copy: () => { toast('🖼 عم جهّز الصورة…'); return navigator.clipboard.write([new ClipboardItem({ 'image/png': Receipt.picture(d).then(b => b || Promise.reject(new Error('no image'))) })]); },
      share,
    });
  }
  return share();
}
const waCanCopyPic = () => !!(window.ClipboardItem && navigator.clipboard && navigator.clipboard.write && (!ClipboardItem.supports || ClipboardItem.supports('image/png')));
// بعد ما تنسخت الصورة: أول ٣ مرات منشرح كيف تلصقها بالمحادثة، وبعدها بتنفتح المحادثة دغري
const WA_HELP_KEY = 'daftar_paste_help';
function waPasteHelp(a, open, share) {
  let n = 0; try { n = +localStorage.getItem(WA_HELP_KEY) || 0; } catch (e) { /* */ }
  if (n >= 3) { toast('🖼 الصورة منسوخة — بالمحادثة اكبس «مشاركة» جنب [صورة] وابعت'); return open(); }
  try { localStorage.setItem(WA_HELP_KEY, String(n + 1)); } catch (e) { /* */ }
  const f = modal('🖼 الصورة جاهزة', `<p style="margin-top:0">✓ نسخنا الصورة. هلق بتنفتح محادثة <b>${esc((a && a.name) || 'الزبون')}</b> على واتساب، وفيها:</p>
    <ol style="line-height:1.9;padding-inline-start:22px;margin:6px 0 12px">
      <li>تحت بيطلع شريط <b>«[صورة] مشاركة»</b> ← اكبس <b>«مشاركة»</b><br><small class="muted">إذا ما طلع: اكبس على خانة الكتابة وكبسة مطوّلة ← «لصق»</small></li>
      <li>ابعت ✅</li>
    </ol>
    <div class="rc-ways">
      <button type="button" class="btn wa" id="waOpen">💬 افتح المحادثة</button>
      <button type="button" class="btn" id="waShr">📤 ما زبط اللصق؟ ابعتها من قائمة المشاركة</button>
    </div>
    <p class="muted" style="font-size:12px;margin-bottom:0">هالشرح بيطلع أول ٣ مرات بس.</p>`);
  $('#waOpen', f).onclick = () => { $('#dlg').close(); open(); };
  $('#waShr', f).onclick = () => { $('#dlg').close(); share(); };
}
// مشاركة الصورة/الـ PDF من قائمة المشاركة (بتختار المحادثة)
async function waShareDoc(kind, d, onSent, mode) {
  const a = waPartyOf(kind, d);
  let blob = null;
  try { toast(mode === 'pdf' ? '📄 عم جهّز الـ PDF…' : '🖼 عم جهّز الصورة…'); blob = mode === 'pdf' ? await Receipt.pdf(d) : await Receipt.picture(d); } catch (e) { /* */ }
  if (!blob) return waSend(a, waTextFor(kind, d), onSent);
  // اسم الملف بالإنجليزي: بعض الأجهزة بتغيّر الأسماء العربية لـ «download»
  const type = mode === 'pdf' ? 'application/pdf' : 'image/png';
  const name = `${kind === 'invoices' ? 'invoice' : d.type === 'receipt' ? 'receipt' : 'payment'}-${d.no}.${mode === 'pdf' ? 'pdf' : 'png'}`, file = new File([blob], name, { type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    if (a) toast(`📤 اختار محادثة «${a.name}» من الواتساب`);
    try { await navigator.share({ files: [file], text: waCaption(kind, d) }); if (onSent) onSent(); }
    catch (e) { if (!e || e.name !== 'AbortError') { toast('ما زبطت مشاركة الصورة — منبعتها كنص', 1); waSend(a, waTextFor(kind, d), onSent); } }
    return;
  }
  // جهاز ما بيدعم مشاركة الصور (متل الكمبيوتر): منزّل الصورة ومنفتح محادثة الزبون لترفقها
  const u = URL.createObjectURL(blob), el = document.createElement('a'); el.href = u; el.download = name;
  document.body.appendChild(el); el.click(); el.remove(); setTimeout(() => URL.revokeObjectURL(u), 3000);
  toast(mode === 'pdf' ? '📄 نزل الـ PDF — ارفقه بمحادثة الزبون' : '🖼 نزلت الصورة — ارفقها بمحادثة الزبون', 1);
  waSend(a, waCaption(kind, d), onSent);
}
// موبايل المندوب: من وين تنبعت الرسالة؟
function repWaAsk(kind, d) {
  const a = waPartyOf(kind, d);
  if (!a || isWalkin(a.id)) return toast('ما في زبون باسمه على هالمستند — اختار زبون أول', 1);
  const status = d.waSent && !d.waSkip ? '<p class="ok">✅ المدير بعتها للزبون من قبل.</p>' : d.waReq ? '<p class="muted">📤 مبعوتة للمدير من قبل — بانتظار يبعتها.</p>' : '';
  const f = modal('📤 إرسال لـ ' + a.name + ' على واتساب', `${status}
    <div class="rc-ways">
      <button type="button" class="btn wa" id="waMgr">📤 من موبايل المدير <small>(من رقم المحل، وفيها رصيد الزبون)</small></button>
      <button type="button" class="btn" id="waMine">📱 من موبايلي هلق</button>
    </div>`);
  $('#waMgr', f).onclick = () => {
    $('#dlg').close();
    if (!d.waReq || d.waSent) { d.waReq = Date.now(); delete d.waSent; delete d.waSkip; save(); }
    toast('✓ وصلت للمدير — رح تنبعت للزبون من موبايله'); route();
  };
  $('#waMine', f).onclick = () => { $('#dlg').close(); waSendDoc(kind, d); };
}
// موبايل المدير: إشعار صغير فوق إذا في رسائل من المندوب بانتظار الإرسال (بينسكّر بـ×، وبيرجع إذا إجت رسائل جديدة)
function waOutboxBar() {
  let bar = document.getElementById('waOutBar');
  const n = isSeller() || window.__tabInactive ? 0 : outboxDocs().length;
  const hid = +(sessionStorage.getItem('waOutHide') || 0);
  if (n < hid) sessionStorage.setItem('waOutHide', n);
  if (!n || n <= hid || /^#\/outbox/.test(location.hash)) { if (bar) bar.remove(); return; }
  if (!bar) {
    bar = document.createElement('div'); bar.id = 'waOutBar'; bar.className = 'notif'; bar.setAttribute('role', 'status');
    document.body.appendChild(bar);
    bar.onclick = e => {
      if (e.target.closest('.notif-x')) { sessionStorage.setItem('waOutHide', bar.dataset.n); bar.classList.add('out'); setTimeout(() => { bar.remove(); rejectsBar(); }, 200); return; }
      bar.remove(); go('#/outbox');
    };
  }
  bar.dataset.n = n;
  bar.style.top = document.getElementById('posReqBar') ? '120px' : '10px';
  bar.innerHTML = `<span class="notif-ic">📤</span><span class="notif-tx"><b>${n} رسالة من المندوب</b><small>بانتظار تنبعت للزباين — اضغط لتفتح</small></span><button type="button" class="notif-x" aria-label="سكّر">×</button>`;
}
/* ---- تعديلات المندوب يلي انرفضت (المدير كان عدّل نفس الفاتورة قبله): بتوصل للمدير يقرّر ---- */
function rejectsBar() {
  let bar = document.getElementById('rejBar');
  const n = isSeller() || window.__tabInactive || !window.Cloud ? 0 : Cloud.rejects().length;
  if (!n || /^#\/rejects/.test(location.hash)) { if (bar) bar.remove(); return; }
  if (!bar) { bar = document.createElement('div'); bar.id = 'rejBar'; document.body.appendChild(bar); bar.onclick = () => { bar.remove(); go('#/rejects'); }; }
  let y = 10; ['posReqBar', 'waOutBar'].forEach(b => { const e = document.getElementById(b); if (e) y += e.offsetHeight + 8; });
  bar.style.top = y + 'px';
  bar.innerHTML = `<b>⚠️ ${n === 1 ? 'في تعديل من المندوب ما انقبل' : `في ${n} تعديلات من المندوب ما انقبلت`} — شوفه وقرّر</b><div><button class="btn pri">افتح</button></div>`;
}
const rejDocName = (kind, d) => (kind === 'invoices' ? INV_TYPES[d.type] || 'فاتورة' : d.type === 'receipt' ? 'سند قبض' : 'سند دفع') + ' رقم ' + d.no;
// مقارنة: النسخة يلي عندك ↔ تعديل المندوب (بس الخانات يلي تغيّرت)
function rejDiff(kind, a, b) {
  const nm = id => { const x = id && acc(id); return x ? x.name : (id ? '؟' : '—'); };
  const itn = id => { const x = db.items.find(i => i.id === id); return x ? x.name : '؟'; };
  const PAY = { cash: 'نقدي', credit: 'آجل' };
  const f = kind === 'invoices'
    ? [['التاريخ', d => d.date], ['الزبون', d => nm(d.party)], ['الدفع', d => PAY[d.pay] || d.pay], ['الصندوق', d => d.pay === 'cash' ? nm(d.cashAcc) : '—'],
      ['الحسم', d => fmt(d.discount)], ['الإضافة', d => fmt(d.addition)], ['ملاحظة', d => d.note || ''], ['المجموع', d => `${fmt(invTotals(d).net)} ${docSym(d)}`]]
    : [['التاريخ', d => d.date], ['الحساب', d => nm(d.acc)], ['الصندوق', d => nm(d.cashAcc)], ['المبلغ', d => `${fmt(d.amount)} ${docSym(d)}`], ['ملاحظة', d => d.note || '']];
  const rows = [];
  f.forEach(([l, g]) => { const x = String(g(a) ?? ''), y = String(g(b) ?? ''); if (x !== y) rows.push(`<tr><td>${esc(l)}</td><td>${esc(x)}</td><td class="rej-new">${esc(y)}</td></tr>`); });
  if (kind === 'invoices') {
    const sum = d => { const m = new Map(); (d.lines || []).forEach(l => { const o = m.get(l.item) || { q: 0, p: num(l.price) }; o.q += num(l.qty); m.set(l.item, o); }); return m; };
    const A = sum(a), B = sum(b);
    [...new Set([...A.keys(), ...B.keys()])].forEach(k => {
      const s = o => (o ? `${fmt(o.q)} × ${fmt(o.p)}` : '— (مو موجودة)'), x = s(A.get(k)), y = s(B.get(k));
      if (x !== y) rows.push(`<tr><td>📦 ${esc(itn(k))}</td><td>${esc(x)}</td><td class="rej-new">${esc(y)}</td></tr>`);
    });
  }
  return rows.length ? table(['', 'عندك هلق', 'تعديل المندوب'], rows.join(''), '', 'rej-tbl') : '<p class="muted">ما في فرق بالأرقام (تغيّرت تفاصيل صغيرة بس).</p>';
}
V.rejects = (id, q, view) => {
  const list = window.Cloud ? Cloud.rejects() : [];
  const card = (x, i) => {
    const cur = db[x.kind].find(d => d.id === x.id), d = x.data || cur;
    const what = !x.data ? `<p class="bad">المندوب حاول <b>يحذف</b> هالـ${x.kind === 'invoices' ? 'فاتورة' : 'سند'}.</p>`
      : !cur ? '<p class="bad">إنت كنت حاذفها — إذا اعتمدت تعديله بترجع.</p>'
      : rejDiff(x.kind, cur, x.data);
    return `<div class="card rej-row"><b>${esc(rejDocName(x.kind, d))}</b> <small class="muted">· مندوب: ${esc(x.rep || '؟')}${x.at && !isNaN(new Date(x.at)) ? ' · ' + esc(new Date(x.at).toLocaleString('sv-SE').slice(0, 16)) : ''}</small>
      ${what}
      <div class="acts"><button class="btn pri" data-act="ok" data-id="${i}">✓ اعتمد تعديله</button><button class="btn" data-act="no" data-id="${i}">✕ تجاهل (خلّي نسختي)</button></div></div>`;
  };
  view.innerHTML = head('⚠️ تعديلات المندوب يلي ما انقبلت', '<a class="btn" href="#/">رجوع</a>') +
    (list.length ? `<p class="muted">المندوب عدّل هدول وهو بلا نت، بس إنت كنت عدّلتهن قبله (أو مو مسموحله)، فالسيرفر رفض تعديله وضلّت نسختك. شوف الفرق وقرّر.</p>${list.map(card).join('')}`
      : '<div class="card"><p class="muted">✅ ما في شي بانتظارك.</p></div>');
  onAct(view, {
    ok: async (i, b) => {
      const x = list[+i]; if (!x) return; b.disabled = true;
      const arr = db[x.kind], k = arr.findIndex(d => d.id === x.id);
      if (!x.data) { if (k >= 0) arr.splice(k, 1); }
      else if (k >= 0) { const o = arr[k]; Object.keys(o).forEach(f => delete o[f]); Object.assign(o, x.data); }
      else arr.push(x.data);
      save();
      try { await Cloud.rejDone(x); } catch (e) { /* بينشال لحاله بالمزامنة الجاية (صار نفس الموجود) */ }
      toast('✓ اعتمدنا تعديل المندوب'); route();
    },
    no: async (i, b) => {
      const x = list[+i]; if (!x) return; b.disabled = true;
      try { await Cloud.rejDone(x); toast('تمام — ضلّت نسختك'); } catch (e) { toast('ما زبط (تأكد من النت): ' + e.message, 1); }
      route();
    },
  });
  rejectsBar();
};
V.outbox = (id, q, view) => {
  const list = outboxDocs();
  const row = ({ kind, d }, i) => {
    const a = waPartyOf(kind, d), amt = kind === 'invoices' ? invTotals(d).net : num(d.amount);
    return `<div class="card ob-row"><div><b>${kind === 'invoices' ? esc(INV_TYPES[d.type] || 'فاتورة') : d.type === 'receipt' ? 'سند قبض' : 'سند دفع'} رقم ${esc(d.no)}</b> — ${esc(a ? a.name : '؟')}<br>
      <small class="muted">${esc(d.date)} · ${fmt(amt)} ${esc(docSym(d))}${d.rep ? ' · مندوب: ' + esc(d.rep) : ''}${a && a.phone ? '' : ' · <span class="bad">ما في رقم للزبون</span>'}</small></div>
      <div class="acts"><button class="btn wa${i ? '' : ' pri'}" data-act="send" data-id="${i}">📤 ابعت</button><button class="btn" data-act="skip" data-id="${i}" title="ما بدي ابعتها">✕</button></div></div>`;
  };
  view.innerHTML = head('📤 رسائل للزباين', '<a class="btn" href="#/">رجوع</a>') +
    (list.length ? `<p class="muted">فواتير وقبوضات عملها المندوب وطلب تنبعت للزبون من موبايلك. اكبس «ابعت» ← بتنفتح محادثة الزبون ${db.settings.waMode === 'img' ? 'والصورة منسوخة ← الصقها' : 'والرسالة جاهزة'} ← اكبس إرسال بالواتساب وارجع لهون.</p>${list.map(row).join('')}`
      : '<div class="card"><p class="muted">✅ ما في رسائل بانتظار الإرسال.</p></div>');
  onAct(view, {
    send: i => { const it = list[+i]; if (!it) return; const a = waPartyOf(it.kind, it.d); if (!a) return toast('الزبون مش موجود', 1);
      waSendDoc(it.kind, it.d, () => { it.d.waSent = Date.now(); save(); setTimeout(route, 400); }); },
    skip: i => { const it = list[+i]; if (!it || !confirm('ما بدك تبعت هالرسالة؟ (بتنشال من الصندوق)')) return; it.d.waSent = Date.now(); it.d.waSkip = 1; save(); route(); },
  });
  waOutboxBar();
};

/* ---- مبيعات ما وصلت للمدير (موبايل انوقف وكان فيه فواتير ما ارتفعت) ---- */
const stashText = x => {
  const L = [`*مبيعات ما وصلت للمدير — ${repName() || 'مندوب'}*`];
  for (const d of x.docs) {
    const sym = d.cur === 'fx' ? x.fx : x.cur;
    if (d.kind === 'invoices') {
      L.push(`🧾 ${INV_TYPES[d.type] || 'فاتورة'} رقم ${d.no} — ${d.date} — ${x.names[d.party] || 'زبون عام'} — ${d.pay === 'cash' ? 'نقدي' : 'آجل'}`);
      (d.lines || []).forEach(l => L.push(`   • ${(x.names[l.item] || 'مادة') + (l.vn ? ` (${l.vn})` : '')}: ${fmt(l.qty)} × ${fmt(l.price)} = ${fmt(num(l.qty) * num(l.price))}`));
      L.push(`   *الصافي: ${fmt(invTotals(d).net)} ${sym}*`);
    } else L.push(`📥 سند ${d.type === 'receipt' ? 'قبض' : 'دفع'} رقم ${d.no} — ${d.date} — ${x.names[d.acc] || ''}: *${fmt(d.amount)} ${sym}*`);
  }
  return L.join('\n');
};
function stashHtml() {
  const x = window.Cloud && Cloud.info().stash; if (!x || !x.docs || !x.docs.length) return '';
  const inv = x.docs.filter(d => d.kind === 'invoices').length, vch = x.docs.length - inv;
  return `<div class="card warn-card"><p><b>⚠️ في ${inv ? inv + ' فاتورة' : ''}${inv && vch ? ' و' : ''}${vch ? vch + ' سند' : ''} ما وصلوا للمدير</b> (انعملوا بلا نت قبل ما ينوقف هالموبايل).</p>
    <p class="muted">محفوظين عالموبايل، <b>وبيرتفعوا لحالهن</b> إذا المدير فعّلك من جديد. أو ابعتهن للمدير هلق:</p>
    <div class="acts"><button type="button" class="btn pri" id="stashWa">📤 ابعتهن للمدير بالواتساب</button></div></div>`;
}
function bindStash(view) {
  const b = $('#stashWa', view); if (!b) return;
  b.onclick = () => { const x = Cloud.info().stash; if (x) window.open('https://wa.me/?text=' + encodeURIComponent(stashText(x)), '_blank'); };
}

/* ---- تثبيت البرنامج كتطبيق (موبايل نقطة البيع ما عنده قائمة، فمنبيّن الزر بالرئيسية) ---- */
const isStandalone = () => { try { return matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true; } catch (e) { return false; } };
function installCardHtml() {
  if (isStandalone()) return '';
  const ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const how = ios ? 'من Safari: كبّس زر المشاركة <b>⬆️</b> ← <b>«إضافة إلى الشاشة الرئيسية»</b>'
    : 'من Chrome: كبّس <b>⋮</b> (فوق) ← <b>«تثبيت التطبيق»</b> أو <b>«إضافة إلى الشاشة الرئيسية»</b>';
  return `<div class="card" id="installCard" style="text-align:center"><p><b>📲 نزّل نقطة البيع كتطبيق</b></p>
    <p class="muted">بتطلع أيقونة عالشاشة الرئيسية وبتفتح لحالها بلا المتصفح — وبتشتغل بلا نت.</p>
    ${window.__installEvt ? '<div class="acts" style="justify-content:center"><button type="button" class="btn pri" id="installNow">📲 تثبيت هلق</button></div>' : `<p class="muted" style="margin:0">${how}</p>`}</div>`;
}
function bindInstall(view) {
  const b = $('#installNow', view); if (!b) return;
  b.onclick = async () => {
    const e = window.__installEvt; if (!e) return;
    e.prompt(); const r = await e.userChoice.catch(() => null); window.__installEvt = null;
    if (r && r.outcome === 'accepted') { const c = $('#installCard'); if (c) c.remove(); toast('✓ انضافت نقطة البيع عالشاشة الرئيسية'); } else route();
  };
}

/* ------------------------- لوحة صاحب البرنامج: اشتراكات كل المحلات ------------------------- */
V.admin = async (id, q, view) => {
  if (!window.Cloud || !Cloud.info().admin) return go('#/settings');
  view.innerHTML = '<div class="ph"><h2>👑 الاشتراكات</h2></div><p class="muted">⏳ عم يحمّل…</p>';
  let list;
  try { list = await Cloud.adminList() || []; } catch (e) { view.innerHTML = `<div class="card"><p class="bad">ما زبط: ${esc(e.message)}</p></div>`; return; }
  if (location.hash !== '#/admin') return;
  const day = t => (t ? isoLocal(new Date(t)) : '—');
  const status = c => {
    if (!c.paid_until) return '<b class="pos">♾ بلا حد</b>';
    const left = Math.ceil((Date.parse(c.paid_until) - Date.now()) / 864e5);
    return left > 0 ? `<b class="${left <= 7 ? 'bad' : 'pos'}">✅ لـ ${day(c.paid_until)}</b> <small class="muted">(باقي ${left} يوم)</small>` : `<b class="neg">⛔ خلص ${day(c.paid_until)}</b>`;
  };
  const n = { all: list.length, on: list.filter(c => !c.paid_until || Date.parse(c.paid_until) > Date.now()).length };
  view.innerHTML = `<div class="ph"><h2>👑 الاشتراكات</h2></div>
  <p class="muted">${n.all} محل — ${n.on} شغّال، ${n.all - n.on} خلص. أي محل جديد بياخد <b>شهر تجربة</b> لحاله، وبعدها بيصير للقراءة بس (ما بينمسح شي).</p>
  ${list.map(c => `<div class="card" data-id="${esc(c.id)}">
    <h3 style="margin:0">${esc(c.name || '—')}</h3>
    <p class="muted" style="margin:4px 0">${esc(c.email || '')} · انعمل ${day(c.created_at)} · ${fmt(c.recs || 0)} سجل · آخر شغل ${day(c.last_at)}</p>
    <p style="margin:4px 0">${status(c)}</p>
    <div class="adm-row"><button class="btn pri" data-add="1">+ شهر</button><button class="btn pri" data-add="12">+ سنة</button><button class="btn" data-set="inf">♾ بلا حد</button><button class="btn red" data-set="stop">⛔ وقّف</button></div>
  </div>`).join('') || '<p class="muted">ما في محلات.</p>'}`;
  view.onclick = async e => {
    const b = e.target.closest('button'); if (!b) return;
    const card = b.closest('[data-id]'), c = list.find(x => x.id === card.dataset.id); if (!c) return;
    let until;
    if (b.dataset.add) {
      // التمديد من آخر الاشتراك (أو من اليوم إذا خالص)
      const d = new Date(Math.max(Date.now(), c.paid_until ? Date.parse(c.paid_until) : Date.now()));
      d.setMonth(d.getMonth() + Number(b.dataset.add)); until = d.toISOString();
    } else if (b.dataset.set === 'inf') { if (!confirm(`«${c.name}» بلا حد (ما بيخلص أبداً)؟`)) return; until = null; }
    else { if (!confirm(`توقيف «${c.name}» هلق؟ بيصير للقراءة بس (ما بينمسح شي)`)) return; until = new Date().toISOString(); }
    b.disabled = true;
    try { await Cloud.adminSet(c.id, until); toast('✓ ' + c.name + ': ' + (until ? 'لـ ' + day(until) : 'بلا حد')); route(); }
    catch (err) { b.disabled = false; toast('ما زبط: ' + err.message, 1); }
  };
};
