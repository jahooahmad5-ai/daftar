'use strict';
// دفتر — الإعدادات، البيانات التجريبية، التبويب الواحد، والإقلاع (لازم يضل آخر ملف)
// (جزء من app.js — الملفات بتنحمّل بالترتيب بـ index.html وكلها بتشوف متغيرات بعض)

/* ------------------------- الإعدادات ------------------------- */
V.settings = (id, q, view) => {
  const s = db.settings;
  view.innerHTML = head('الإعدادات') + `
  <form class="card" id="sf"><h3>بيانات المنشأة</h3>
    ${fields([
      { k: 'company', l: 'اسم المنشأة', req: 1 }, { k: 'phone', l: 'الهاتف' },
      { k: 'address', l: 'العنوان', full: 1 },
      { k: 'currency', l: 'رمز العملة الأساسية', ph: 'ل.س' }, { k: 'currencyName', l: 'اسم العملة الأساسية (للتفقيط)', ph: 'ليرة سورية' },
      { k: 'currency2', l: 'رمز العملة الثانية', ph: '$' }, { k: 'currency2Name', l: 'اسم العملة الثانية', ph: 'دولار أمريكي' },
      { k: 'rate', l: 'سعر الصرف الحالي (كم ليرة للدولار)', t: 'number', full: 1 },
      { k: 'showOld', l: 'إظهار المبالغ بالعملة القديمة كمان (قبل حذف الصفرين)', t: 'select', opts: [['1', 'نعم'], ['0', 'لا']] },
      { k: 'oldFactor', l: 'كل ليرة جديدة = كم ليرة قديمة', t: 'number' },
      { k: 'startDate', l: 'تاريخ بداية الفترة المحاسبية', t: 'date', req: 1 },
      { k: 'paperWidth', l: 'عرض ورق الطابعة الحرارية', t: 'select', opts: [['80', '80 مم (3 إنش)'], ['58', '58 مم (2 إنش)']] },
      { k: 'waMode', l: '🟢 إرسال الفاتورة والسند على واتساب', t: 'select', opts: [['text', '✉️ نص (بيروح دغري على رقم الزبون)'], ['img', '🖼 صورة (بتنفتح محادثة الزبون دغري — بتلصق الصورة وبتبعت)'], ['pdf', '📄 PDF (ملف بجودته الكاملة، الزبون بيفتحه)']] },
      { k: 'waAutoDirect', l: '📲 الزبون يلي إله رقم ببطاقته', t: 'select', opts: [['1', '⚡ ابعت عالواتساب دغري على رقمه (بلا سؤال)'], ['0', 'اسألني أول مرة لكل زبون']] },
      { k: 'waAuto', l: '📤 واتساب فواتير وقبوضات المندوب', t: 'select', opts: [['0', 'بس لما المندوب يختار «من موبايل المدير»'], ['1', 'كلها بتروح لصندوق الإرسال عندي لحالها']] },
      { k: 'printWay', l: '🖨 زر «حفظ وطباعة» بيطبع عن طريق', t: 'select', opts: [['bt', '🔵 بلوتوث مباشر (لازم يضل البرنامج مفتوح لحد ما يخلص)'], ['rawbt', '📲 تطبيق RawBT (بيكمّل حتى لو سكّرت الشاشة أو طلعت)']] },
      { k: 'printFast', l: 'سرعة طباعة البلوتوث', t: 'select', opts: [['1', '⚡ سريعة (ضعف السرعة)'], ['0', 'عادية (أنعم شوي)']] },
      { k: 'receiptCp', l: 'عمود سعر المستهلك بالإيصال', t: 'select', opts: [['1', 'يطلع دايماً'], ['0', 'لا يطلع']] },
      { k: 'receiptHeader', l: 'سطر تحت اسم المحل بالإيصال (نشاطك، السجل التجاري…)', ph: 'شيبس، مياه، غازية، بسكويت — س.ت 384', t: 'textarea', full: 1 },
      { k: 'receiptStamp', l: 'ختم الشركة بآخر الإيصال', t: 'select', opts: [['1', 'يطلع'], ['0', 'لا يطلع']] },
      { k: 'receiptFooter', l: 'عبارة أسفل الإيصال', ph: 'صفة البيع من تاجر نصف جملة إلى تاجر مفرق', t: 'textarea', full: 1 },
    ], s)}
    <div class="fld full" style="margin-top:8px"><span>شعار الإيصال (صورة)</span>
      <div class="acts" style="align-items:center">${s.logo ? `<img src="${s.logo}" style="height:60px;border:1px solid var(--line);border-radius:8px;background:#fff">` : ''}
      <label class="btn">🖼 اختيار صورة<input type="file" id="logoF" accept="image/*" hidden></label>${s.logo ? '<button type="button" class="btn red" data-act="noLogo">إزالة</button>' : ''}</div></div>
    <div class="form-actions"><button class="btn pri">حفظ الإعدادات</button></div>
  </form>
  <div class="card" id="cloudCard"></div>
  <div class="card"><h3>🧑‍💼 نقطة البيع (موبايلات المندوبين)</h3>
    <p class="muted">📷 <b>الباركود</b>: المندوب بيصوّره بموبايله ← بيوصلك طلب ← بتكبس «تفعيل» ← بتفتح عنده نقطة البيع بس. بلا إيميل ولا كلمة سر.</p>
    <div id="posDevs"></div>
    <div class="acts"><button class="btn pri" data-act="posqr">📷 باركود نقطة البيع لموبايل المندوب</button><button class="btn" data-act="repbox">💰 صندوق لمندوب</button></div>
  </div>
  <div class="card"><h3>النسخ الاحتياطي</h3>
    <p class="muted">${window.Cloud && Cloud.info().owner ? 'البيانات محفوظة على هالجهاز وعلى السحابة، وكل يوم بتنعمل نسخة على السحابة لحالها. فيك كمان تنزّل نسخة ملف وتحطها بمكان آمن.' : 'البيانات محفوظة على هذا الجهاز فقط داخل المتصفح. خذ نسخة احتياطية بانتظام واحفظها في مكان آمن، ويمكنك نقلها لجهاز آخر.'}</p>
    <div class="acts"><button class="btn pri" data-act="export">⬇️ تنزيل نسخة احتياطية</button>
    <label class="btn">⬆️ استعادة نسخة<input type="file" id="imp" accept=".json,.txt,application/json,text/plain" hidden></label></div>
    <div id="cloudBk"></div>
    <div id="autoBk"></div>
  </div>
  <div class="card"><h3>أخرى</h3>
    <div class="acts"><button class="btn" data-act="demo">🧪 تحميل بيانات تجريبية</button><button class="btn red" data-act="reset">🗑 مسح كل البيانات</button></div>
    <div id="storeUse" class="store-use"></div>
    <p class="muted" style="margin-top:10px">الإصدار: <b>${APP_VERSION}</b> — عدد الفواتير: ${db.invoices.length} — المواد: ${db.items.length} — السندات: ${db.vouchers.length} — القيود اليدوية: ${db.entries.length}</p>
  </div>`;
  if (window.Cloud) Cloud.card($('#cloudCard', view)); else $('#cloudCard', view).remove();
  posDevsCard($('#posDevs', view));
  storeUseCard($('#storeUse', view));
  autoBackup().then(() => autoBackupCard($('#autoBk', view)));
  cloudBackupCard($('#cloudBk', view));
  $('#sf', view).onsubmit = e => {
    e.preventDefault();
    Object.assign(db.settings, Object.fromEntries(new FormData(e.target)));
    save(); toast('تم حفظ الإعدادات');
  };
  $('#logoF', view).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const im = new Image(), u = URL.createObjectURL(f);
    im.onload = () => {
      const h = 160, w = Math.round(im.width * h / im.height), c = document.createElement('canvas'); c.width = w; c.height = h;
      const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.drawImage(im, 0, 0, w, h);
      db.settings.logo = c.toDataURL('image/png'); URL.revokeObjectURL(u); save(); toast('انحفظ الشعار'); route();
    };
    im.src = u;
  };
  $('#imp', view).onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    const r = new FileReader();
    r.onload = () => {
      try {
        const d = JSON.parse(r.result);
        if (!Array.isArray(d.accounts) || !Array.isArray(d.invoices)) throw 0;
        if (!confirm('سيتم استبدال كل البيانات الحالية بالنسخة المختارة. متابعة؟')) return;
        snapshotPre();
        const sd = seed(); db = { ...sd, ...d, settings: { ...sd.settings, ...d.settings } }; save(); toast('تمت الاستعادة'); go('#/');
      } catch (err) { toast('الملف غير صالح', 1); }
    };
    r.readAsText(f);
  };
  onAct(view, {
    noLogo: () => { db.settings.logo = ''; save(); route(); },
    posqr: () => posQR(),
    repbox: () => repBoxDialog(),
    export: () => {
      const blob = new Blob([JSON.stringify(db, null, 1)], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `daftar-backup-${today()}.json`;
      document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    },
    // البيانات التجريبية بتستبدل كل شي — وإذا الموبايل مربوط بالسحابة كانت رح تمسح بيانات الشركة من السحابة ومن موبايل المندوب
    demo: async () => {
      if (window.Cloud && Cloud.info().company) return toast('🔒 ممنوع والموبايل مربوط بالسحابة — رح تنمسح بيانات شركتك من كل الأجهزة. جرّب البيانات التجريبية على موبايل مش مربوط', 1);
      if ((db.invoices.length || db.items.length) && !confirm('سيتم استبدال البيانات الحالية ببيانات تجريبية. متابعة؟\n(بتنحفظ نسخة «قبل آخر رجوع» وفيك ترجعلها من النسخ الأوتوماتيكية)')) return;
      await snapshotPre();
      loadDemo(); toast('تم تحميل البيانات التجريبية'); go('#/');
    },
    reset: async () => {
      const cloud = !!(window.Cloud && Cloud.info().company);
      if (!confirm('مسح كل البيانات نهائياً؟' + (cloud ? '\n\n⚠️ أنت مربوط بالسحابة: رح تنمسح بيانات الشركة من السحابة ومن كل الأجهزة (وموبايل المندوب)!' : ''))) return;
      if (prompt('اكتب كلمة: مسح') !== 'مسح') return;
      await snapshotPre();
      db = seed(); save(); toast('تم المسح — في نسخة «قبل آخر رجوع» بالإعدادات إذا بدك ترجع'); go('#/');
    },
  });
};

/* ------------------------- بيانات تجريبية ------------------------- */
function loadDemo() {
  db = seed();
  const s = db.settings; s.company = 'محل النور للمواد الغذائية'; s.address = 'دمشق — الميدان'; s.phone = '011-0000000'; s.startDate = daysAgo(40); s.rate = 120;
  const addP = (parent, name, phone) => { const p = acc(parent); const a = { id: uid(), code: nextCode(p), name, type: p.type, parent, group: false, phone }; db.accounts.push(a); return a.id; };
  const c1 = addP('customers', 'أحمد الخطيب', '0933000001'), c2 = addP('customers', 'مطعم الياسمين', '0944000002'), c3 = addP('customers', 'سامر الحلبي', '0955000003');
  const s1 = addP('suppliers', 'شركة الأمل للتوزيع', '0112000001'), s2 = addP('suppliers', 'مؤسسة الشام التجارية', '0113000002');
  const it = (code, name, unit, buy, sell, oq, min) => { const o = { id: uid(), code, name, unit, buyPrice: buy, sellPrice: sell, consumerPrice: Math.round(sell * 1.15 / 5) * 5, openQty: oq, openCost: buy, minQty: min }; db.items.push(o); return o.id; };
  const G = (code, name, parent = null) => { const g = { id: uid(), code, name, parent }; db.groups.push(g); return g.id; };
  const gFood = G('001', 'مواد تموينية'), gSugar = G('00101', 'سكر ورز وحبوب', gFood), gOil = G('00102', 'زيوت', gFood);
  const gDrinks = G('002', 'مشروبات'), gTea = G('00201', 'شاي', gDrinks), gPasta = G('00103', 'معكرونة', gFood);
  const sugar = it('001', 'سكر', 'كيلو', 90, 110, 100, 20), rice = it('002', 'رز مصري', 'كيلو', 140, 170, 80, 20), oil = it('003', 'زيت دوار الشمس', 'ليتر', 210, 250, 40, 10),
    tea = it('004', 'شاي', 'علبة', 320, 380, 25, 5), pasta = it('005', 'معكرونة', 'كيس', 60, 75, 120, 30), lentil = it('006', 'عدس', 'كيلو', 120, 145, 6, 10);
  let t = 0;
  const inv = (type, days, pay, party, lines, discount = 0, fx = 0) => db.invoices.push({ id: uid(), type, no: nextNo(type), date: daysAgo(days), pay, cashAcc: pay === 'cash' ? 'cash' : '', party, cur: fx ? 'fx' : 'base', rate: fx || '', lines: lines.map(([item, qty, price]) => ({ item, qty, price, cp: (db.items.find(x => x.id === item)?.consumerPrice || 0) / (fx || 1) })), discount, note: '', created: ++t });
  const vch = (type, days, a, amount, note, fx = 0) => db.vouchers.push({ id: uid(), type, no: nextNo(type), date: daysAgo(days), acc: a, cashAcc: 'cash', amount, note, cur: fx ? 'fx' : 'base', rate: fx || '', created: ++t });
  db.entries.push({ id: uid(), no: nextNo('entry'), date: daysAgo(40), desc: 'إيداع رأس المال النقدي', lines: [{ acc: 'cash', dr: 50000, cr: 0, note: '' }, { acc: 'capital', dr: 0, cr: 50000, note: '' }] });
  [gSugar, gSugar, gOil, gTea, gPasta, gSugar].forEach((g, i) => (db.items[i].group = g));
  db.items[0].barcodes = ['6281001234567', '6281001234574']; db.items[1].barcodes = ['6223000111222'];
  inv('purchase', 35, 'credit', s1, [[sugar, 200, 88], [rice, 100, 138], [oil, 60, 205]], 500);
  inv('purchase', 30, 'cash', s2, [[tea, 40, 315], [pasta, 100, 58]]);
  inv('sale', 28, 'cash', c3, [[sugar, 20, 110], [rice, 10, 170], [tea, 3, 380]]);
  inv('sale', 25, 'credit', c2, [[oil, 30, 245], [rice, 50, 165], [pasta, 60, 72]], 300);
  inv('sale', 20, 'credit', c1, [[sugar, 50, 108], [tea, 10, 375]]);
  vch('payment', 18, 'rent', 2500, 'إيجار المحل لهذا الشهر');
  vch('receipt', 15, c2, 10000, 'دفعة على الحساب');
  inv('saleReturn', 14, 'credit', c2, [[pasta, 5, 72]]);
  vch('payment', 12, s1, 30000, 'دفعة للمورد');
  inv('sale', 8, 'cash', '', [[sugar, 35, 110], [oil, 12, 250], [pasta, 40, 75], [lentil, 3, 145]]);
  vch('payment', 6, 'utilities', 900, 'فاتورة كهرباء');
  inv('purchase', 5, 'credit', s2, [[tea, 20, 2.6], [oil, 20, 1.7]], 0, 118);
  vch('receipt', 2, c2, 50, 'دفعة بالدولار', 121);
  vch('payment', 3, 'salaries', 2000, 'راتب العامل');
  inv('sale', 1, 'credit', c1, [[rice, 25, 168], [tea, 6, 380]]);
  vch('receipt', 0, c1, 5000, 'دفعة نقدية');
  save();
}

/* ---- تبويب واحد شغّال ----
   إذا انفتح دفتر بتبويب أو شباك تاني (مثلاً التطبيق والمتصفح سوا)، القديم بيوقف وبيطلع عليه «استعمل هون».
   هيك ما بيكتبوا فوق بعض وبيضيع شغل واحد منهن */
(function tabGuard() {
  if (!('BroadcastChannel' in window)) return;
  const ch = new BroadcastChannel('daftar-tabs'), me = uid(), born = Date.now();
  let cover = null;
  const sleep = () => {
    window.__tabInactive = true;
    if (cover) return;
    try { const d = document.getElementById('dlg'); if (d && d.open) d.close(); } catch (e) { /* */ }
    cover = document.createElement('div'); cover.id = 'tabCover';
    cover.innerHTML = '<div class="tc-box"><div style="font-size:44px">📑</div><b>دفتر مفتوح بتبويب أو شباك تاني</b><p>هون وقّفناه لحتى ما تختلط البيانات بين الاتنين.</p><button type="button" class="btn pri" id="tcUse">استعمل هون</button></div>';
    document.body.appendChild(cover);
    cover.querySelector('#tcUse').onclick = () => {
      ch.postMessage({ t: 'take', id: me, born: Date.now() });
      // منستنى التبويب التاني يخلّص حفظه، وبعدين منفتح من جديد بآخر البيانات
      let done = false; const go = () => { if (done) return; done = true; location.reload(); };
      ch.onmessage = e => { if (e.data && e.data.t === 'released') go(); };
      setTimeout(go, 1500);
    };
  };
  ch.onmessage = async e => {
    const m = e.data || {};
    if (m.id === me) return;
    if ((m.t === 'hello' || m.t === 'take') && !window.__tabInactive) {
      sleep();
      try { if (window.Store) await Store.flush(); } catch (er) { /* */ }
      ch.postMessage({ t: 'released', id: me, to: m.id, wrote: lastSaveAt >= (m.born || 0) - 3000 });
    } else if (m.t === 'released' && m.to === me && m.wrote && Date.now() - born < 5000) {
      // التبويب القديم كان عم يحفظ لحظة ما فتحنا: منفتح من جديد لناخد آخر شي حفظه
      try { if (!sessionStorage.getItem('daftar_tab_rl')) { sessionStorage.setItem('daftar_tab_rl', '1'); location.reload(); } } catch (er) { /* */ }
    }
  };
  try { setTimeout(() => sessionStorage.removeItem('daftar_tab_rl'), 8000); } catch (e) { /* */ }
  ch.postMessage({ t: 'hello', id: me, born });
})();

/* ------------------------- الإقلاع ------------------------- */
$('#appName').textContent = APP_NAME;
$('#topTitle').textContent = APP_NAME;
$('#coName').textContent = db.settings.company;
/* حجم خط البرنامج: لكل موبايل لحاله (ما بيتزامن)، من 80% لـ 160% */
const FONT_KEY = 'daftar_font';
const fontGet = () => { let v = 100; try { v = +localStorage.getItem(FONT_KEY) || 100; } catch (e) { /* */ } return Math.min(160, Math.max(80, v)); };
function fontApply(v) {
  v = Math.min(160, Math.max(80, Math.round(v / 10) * 10));
  try { if (v === 100) localStorage.removeItem(FONT_KEY); else localStorage.setItem(FONT_KEY, v); } catch (e) { /* */ }
  document.documentElement.style.setProperty('--fz', v / 100);
  document.body.classList.toggle('fz', v !== 100);
  const p = $('#fontPct'); if (p) p.textContent = v + '%';
  return v;
}
fontApply(fontGet());
$('#fontCtl').onclick = e => { const b = e.target.closest('[data-f]'); if (b) toast('🔠 حجم الخط ' + fontApply(fontGet() + 10 * b.dataset.f) + '%'); };
$('#menuBtn').onclick = () => document.body.classList.toggle('menu-open');
$('#backdrop').onclick = () => document.body.classList.remove('menu-open');
window.addEventListener('hashchange', route);
applySellerUI();
histInit();
route();
// بعد التحديث: رسالة إنه البرنامج تحدّث ولأي إصدار
try {
  const pv = localStorage.getItem('daftar_ver');
  if (pv && pv !== APP_VERSION) setTimeout(() => toast(`✅ تحدّث البرنامج للإصدار ${APP_VERSION}`), 800);
  localStorage.setItem('daftar_ver', APP_VERSION);
} catch (e) { /* */ }

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(r => r.update()).catch(() => {});
  // عند وصول نسخة جديدة: إعادة تحميل الصفحة مرة واحدة لتظهر التحديثات
  let reloaded = false; const hadCtrl = !!navigator.serviceWorker.controller;
  // ما منعمل إعادة تحميل وإنت عم تكتب فاتورة أو قيد — منستنى لتطلع منها
  const busyNow = () => /^#\/(invoice|entry)\//.test(location.hash) || $('#dlg').open;
  const doReload = () => { if (reloaded) return; if (busyNow()) return window.addEventListener('hashchange', doReload, { once: true }); reloaded = true; location.reload(); };
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!hadCtrl) return; doReload(); });
}
if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
let deferredPrompt = null;
window.addEventListener('beforeinstallprompt', e => {
  e.preventDefault(); deferredPrompt = e; window.__installEvt = e; $('#installBtn').hidden = false;
  // رئيسية نقطة البيع مفتوحة: منبدّل الشرح بزر «تثبيت هلق»
  const c = $('#installCard'); if (c) { c.outerHTML = installCardHtml(); bindInstall($('#view')); }
});
window.addEventListener('appinstalled', () => { window.__installEvt = null; deferredPrompt = null; $('#installBtn').hidden = true; const c = $('#installCard'); if (c) c.remove(); });
$('#installBtn').onclick = async () => { if (!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt = null; window.__installEvt = null; $('#installBtn').hidden = true; };
