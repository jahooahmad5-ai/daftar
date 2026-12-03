'use strict';
// دفتر — المواد والمستودع والباركود ومجموعات المواد
// (جزء من app.js — الملفات بتنحمّل بالترتيب بـ index.html وكلها بتشوف متغيرات بعض)

/* ------------------------- المواد والمستودع ------------------------- */
/* ---------- الباركود ---------- */
const parseCodes = txt => [...new Set(String(txt || '').split(/[\n,،;\s]+/).map(x => x.trim()).filter(Boolean))];
const itemCodes = i => [i.code, ...(i.barcodes || []), ...Object.keys(i.vcodes || {})].filter(Boolean);
// باركود خاص بنوع تحت البند (vcodes: {باركود: اسم النوع}) ← اسم النوع، وإلا ''
const codeVariant = (it, c) => (it && it.vcodes && Object.prototype.hasOwnProperty.call(it.vcodes, c) ? it.vcodes[c] : '');
// خانة «الأنواع»: كل سطر «اسم النوع» أو «اسم النوع = باركود» (أو أكتر من باركود)
const variantsText = it => (it.variants || []).map(v => { const cs = Object.keys(it.vcodes || {}).filter(c => it.vcodes[c] === v); return cs.length ? `${v} = ${cs.join(' ')}` : v; }).join('\n');
const parseVariants = txt => {
  const variants = [], vcodes = {};
  String(txt || '').split(/\n+/).forEach(ln => {
    const [nm, ...rest] = ln.split('='); const v = nm.trim(); if (!v) return;
    if (!variants.includes(v)) variants.push(v);
    parseCodes(rest.join('=')).forEach(c => { vcodes[c] = v; });
  });
  return { variants, vcodes };
};
// اسم المادة بالفاتورة: اسم البند + النوع الحقيقي إذا مختار — «بسكوت 1000 (ويفر شوكولا)»
const lineName = (l, it) => ((it && it.name) || '') + (l && l.vn ? ` (${l.vn})` : '');
const findByCode = c => { c = String(c || '').trim(); return c ? db.items.find(i => itemCodes(i).includes(c)) : null; };
const canScan = () => 'BarcodeDetector' in window && !!navigator.mediaDevices?.getUserMedia;
/* مسح باركود بكاميرا الموبايل (Chrome على أندرويد) */
async function scanBarcode(onCode) {
  if (!canScan()) return toast('المسح بالكاميرا غير مدعوم على هذا المتصفح — استخدم Chrome على أندرويد أو قارئ باركود', 1);
  let d = document.getElementById('scanDlg');
  if (!d) { d = document.createElement('dialog'); d.id = 'scanDlg'; document.body.appendChild(d); }
  d.innerHTML = `<div class="dlg-form"><header><h3>📷 امسح الباركود</h3><button type="button" class="x" id="scanX">✕</button></header>
    <div class="dlg-body" style="padding:0;position:relative;background:#000"><video id="scanV" playsinline muted style="width:100%;display:block;max-height:60vh;object-fit:cover"></video>
    <div style="position:absolute;inset:35% 10%;border:3px solid #14b8a6;border-radius:12px;pointer-events:none"></div></div>
    <footer><span class="muted">وجّه الكاميرا على الباركود</span></footer></div>`;
  let stream = null, timer = null, done = false;
  const stop = () => { done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop()); if (d.open) d.close(); };
  d.onclose = stop; $('#scanX', d).onclick = stop;
  if (d.open) d.close();
  d.showModal();
  // إذا الكاميرا ما فتحت: منكتب السبب جوّا نافذة المسح نفسها (مش رسالة بتنخفى ورا النوافذ)
  const fail = (why, how) => {
    done = true; clearTimeout(timer); stream?.getTracks().forEach(t => t.stop());
    $('.dlg-body', d).outerHTML = `<div class="dlg-body" style="text-align:center;padding:18px"><p style="font-size:17px;margin:0 0 8px">⚠️ ${esc(why)}</p><p class="muted" style="margin:0;white-space:pre-line">${esc(how)}</p></div>`;
    $('footer', d).innerHTML = '<button type="button" class="btn" id="scanOk">تمام</button>';
    $('#scanOk', d).onclick = () => d.close();
  };
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
    const v = $('#scanV', d); v.srcObject = stream; await v.play();
    let formats; try { formats = await BarcodeDetector.getSupportedFormats(); } catch (e) { /* */ }
    const det = new BarcodeDetector(formats && formats.length ? { formats } : undefined);
    const tick = async () => {
      if (done) return;
      try {
        const r = await det.detect(v);
        if (r.length && r[0].rawValue) { const code = r[0].rawValue.trim(); stop(); navigator.vibrate?.(80); onCode(code); return; }
      } catch (e) { /* */ }
      timer = setTimeout(tick, 250);
    };
    tick();
  } catch (e) {
    const n = e && e.name;
    if (n === 'NotAllowedError' || n === 'SecurityError') fail('البرنامج مش مسموحله يستعمل الكاميرا', 'اسمح بالكاميرا: كبّس على 🔒 أو ⓘ جنب العنوان فوق (أو من إعدادات الموبايل ← التطبيقات ← Chrome ← الأذونات ← الكاميرا)، وبعدين جرّب مرة تانية.\nأو امسح الباركود بقارئ الباركود، أو اكتبه بإيدك.');
    else if (n === 'NotReadableError' || n === 'AbortError') fail('الكاميرا مشغولة', 'سكّر أي برنامج تاني عم يستعمل الكاميرا وجرّب مرة تانية.');
    else if (n === 'NotFoundError' || n === 'OverconstrainedError') fail('ما لقيت كاميرا عالجهاز', 'اكتب الباركود بإيدك أو استعمل قارئ الباركود.');
    else fail('ما قدرت افتح الكاميرا', String((e && e.message) || n || ''));
  }
}

function nextItemCode() { const m = db.items.reduce((x, i) => Math.max(x, parseInt(i.code, 10) || 0), 0); return String(m + 1).padStart(3, '0'); }
/* ------------------------- مجموعات المواد (رئيسية ← فرعية) ------------------------- */
const grp = id => db.groups.find(g => g.id === id);
const grpKids = id => db.groups.filter(g => (g.parent || null) === (id || null)).sort(byCode);
const grpDesc = id => { const out = [id]; grpKids(id).forEach(k => out.push(...grpDesc(k.id))); return out; };
const grpTree = () => { const out = []; const walk = (p, d) => grpKids(p).forEach(g => { out.push({ g, d }); walk(g.id, d + 1); }); walk(null, 0); return out; };
const grpPath = id => { const p = []; let g = grp(id), n = 0; while (g && n++ < 20) { p.unshift(g.name); g = grp(g.parent); } return p.join(' › '); };
const grpOpts = (empty = '— بدون مجموعة —') => [['', empty], ...grpTree().map(({ g, d }) => [g.id, '   '.repeat(d) + (d ? '↳ ' : '') + g.code + ' ' + g.name])];
const grpItems = id => { const ids = new Set(grpDesc(id)); return db.items.filter(i => ids.has(i.group)); };
function nextGrpCode(parentId) {
  const p = grp(parentId), prefix = p ? p.code : '', w = p ? 2 : 3;
  let max = 0;
  grpKids(parentId).forEach(s => { if (s.code.startsWith(prefix)) { const n = parseInt(s.code.slice(prefix.length), 10) || 0; if (n > max) max = n; } });
  return prefix + String(max + 1).padStart(w, '0');
}
function groupForm(g, parentId) {
  const parent = g ? g.parent : parentId;
  const banned = g ? new Set(grpDesc(g.id)) : new Set();
  const pOpts = grpOpts('— مجموعة رئيسية —').filter(([id]) => !banned.has(id));
  modal(g ? 'تعديل مجموعة' : (parent ? `مجموعة فرعية تحت: ${grp(parent).name}` : 'مجموعة رئيسية جديدة'),
    fields([{ k: 'code', l: 'الرمز' }, { k: 'name', l: 'اسم المجموعة', req: 1 }, { k: 'parent', l: 'تتبع لـ', t: 'select', opts: pOpts, full: 1 }],
      g || { code: nextGrpCode(parent), parent: parent || '' }), {
    onSave: d => {
      const code = (d.code || '').trim() || nextGrpCode(d.parent || null);
      if (db.groups.some(x => x.code === code && x !== g)) { toast('رمز المجموعة مستخدم مسبقاً', 1); return false; }
      const o = { code, name: d.name.trim(), parent: d.parent || null };
      if (g) Object.assign(g, o); else db.groups.push({ id: uid(), ...o });
      save(); toast('تم الحفظ'); route();
    },
  });
}
const groupsOpen = new Set();
V.groups = (id, q, view) => {
  const card = (g, d) => {
    const kids = grpKids(g.id), direct = db.items.filter(i => i.group === g.id).length, all = grpItems(g.id).length, open = groupsOpen.has(g.id);
    return `<div class="g-card ${d ? 'sub' : ''}" style="margin-inline-start:${d * 14}px">
      <button class="g-tog" data-act="tog" data-id="${g.id}" ${kids.length ? '' : 'style="visibility:hidden"'}>${open ? '▴' : '▾'}</button>
      <div class="g-main" data-act="items" data-id="${g.id}">
        <div><span class="g-code">${esc(g.code)}</span> <b>${esc(g.name)}</b></div>
        <small>المواد ${all}${all !== direct ? ` (مباشرة ${direct})` : ''}${kids.length ? ` · المجموعات الفرعية ${kids.length}` : ''}</small>
      </div>
      <button class="g-menu" data-act="menu" data-id="${g.id}" aria-label="خيارات">⋮</button>
    </div>${open ? kids.map(k => card(k, d + 1)).join('') : ''}`;
  };
  const roots = grpKids(null), none = db.items.filter(i => !i.group || !grp(i.group)).length;
  view.innerHTML = head('مجموعات المواد', `<a class="btn" href="#/items">📦 المواد</a>`) + `
    <div class="g-list">${roots.length ? roots.map(g => card(g, 0)).join('') : `<div class="empty card">لا توجد مجموعات بعد. أنشئ مجموعة رئيسية (مثلاً اسم الشركة أو نوع البضاعة)، ثم أضف تحتها مجموعات فرعية.</div>`}
    ${none ? `<div class="g-card none"><span class="g-tog" style="visibility:hidden">▾</span><div class="g-main" data-act="items" data-id="none"><b>مواد بدون مجموعة</b><small>المواد ${none}</small></div></div>` : ''}</div>
    <button class="fab" data-act="new">＋ إنشاء</button>`;
  onAct(view, {
    tog: id => { groupsOpen.has(id) ? groupsOpen.delete(id) : groupsOpen.add(id); route(); },
    items: id => go('#/items?g=' + id),
    new: () => groupForm(null, null),
    menu: id => {
      const g = grp(id);
      const f = modal(`${g.code} ${g.name}`, `<div class="menu-list">
        <button type="button" class="btn" data-m="items">📦 عرض المواد</button>
        <button type="button" class="btn" data-m="addItem">＋ مادة جديدة بهالمجموعة</button>
        <button type="button" class="btn" data-m="sub">📂 مجموعة فرعية جديدة</button>
        <button type="button" class="btn" data-m="edit">✏️ تعديل</button>
        <button type="button" class="btn red" data-m="del">🗑 حذف</button></div>`);
      f.onclick = e => {
        const m = e.target.closest('[data-m]')?.dataset.m; if (!m) return;
        $('#dlg').close();
        if (m === 'items') go('#/items?g=' + id);
        else if (m === 'addItem') itemForm(null, id);
        else if (m === 'sub') { groupsOpen.add(id); groupForm(null, id); }
        else if (m === 'edit') groupForm(g);
        else if (m === 'del') {
          if (grpKids(id).length) return toast('احذف المجموعات الفرعية أولاً', 1);
          if (db.items.some(i => i.group === id)) return toast('لا يمكن الحذف: يوجد مواد بهذه المجموعة — انقلها لمجموعة أخرى أولاً', 1);
          if (!confirm(`حذف المجموعة "${g.name}"؟`)) return;
          db.groups = db.groups.filter(x => x !== g); save(); route();
        }
      };
    },
  });
};

/* «بسكوت 1000 12ق» ← «بسكوت 10 12ق»: يقسم الأرقام الكبيرة المدوّرة بالاسم، وما بيلمس التعبئة والأوزان (400 مل، 12ق) */
function zeroName(name, f) {
  const unit = /^\s*(?:مل|ملل|مليلتر|غ|غرام|غم|جرام|كغ|كغم|كيلو|كيلوغرام|ل|لتر|ليتر|ق|قطعه|قطعة|حبه|حبة|سم|م|g|gr|kg|ml|l|cm|%)(?![\u0600-\u06FF\w])/i;
  return String(name).replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/\d+/g, (m, off, str) => {
    const n = +m;
    if (n < f || n % f) return m;
    if (unit.test(str.slice(off + m.length))) return m;
    return String(n / f);
  });
}
/* حذف صفرين (أو أكتر) من أسعار المواد — للي دخّل الأسعار بالعملة القديمة */
function zerosForm(gf) {
  const F = [['buyPrice', 'سعر الشراء'], ['sellPrice', 'سعر المبيع'], ['consumerPrice', 'سعر المستهلك'], ['openCost', 'كلفة أول المدة']];
  const UNDO = 'daftar-zeros-undo';
  let undo = null; try { undo = JSON.parse(localStorage.getItem(UNDO) || 'null'); } catch (e) {}
  const scope = () => { const g = $('#zG').value; if (!g) return db.items; const ids = new Set(grpDesc(g)); return db.items.filter(i => ids.has(i.group)); };
  modal('✂️ حذف صفرين من الأسعار', `
    <p class="muted" style="margin-top:0">بيقسم الأسعار على الرقم اللي بتختاره (100 = حذف صفرين). مثلاً 250,000 بتصير 2,500.</p>
    <div class="grid2">
      <label class="fld"><span>اقسم على</span><select id="zF"><option value="100">100 (حذف صفرين)</option><option value="10">10 (حذف صفر)</option><option value="1000">1000 (حذف 3 أصفار)</option></select></label>
      <label class="fld"><span>المواد</span><select id="zG">${optsHtml(grpOpts('— كل المواد —'), gf && gf !== 'none' ? gf : '')}</select></label>
    </div>
    <div style="margin:10px 0">${F.map(([k, l]) => `<label style="display:inline-flex;gap:6px;align-items:center;margin-left:14px"><input type="checkbox" data-zk="${k}" ${k !== 'openCost' ? 'checked' : ''}> ${l}</label>`).join('')}</div>
    <label style="display:flex;gap:6px;align-items:center"><input type="checkbox" id="zOnlyBig" checked> بس الأسعار الكبيرة (≥ 1000) — مشان ما يقسم شي انصلح قبل</label>
    <label style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="checkbox" id="zNames"> كمان الأرقام اللي بأسماء المواد (بسكوت 1000 ← بسكوت 10)</label>
    <div id="zPrev" class="card" style="margin-top:10px;padding:10px"></div>
    ${undo ? `<p class="muted" style="font-size:13px">آخر تعديل: ${esc(undo.when)} (${undo.items.length} مادة) <button type="button" class="mini" id="zUndo">↩️ تراجع عنه</button></p>` : ''}`,
    { onSave: () => {
      const f = num($('#zF').value), ks = $$('[data-zk]').filter(x => x.checked).map(x => x.dataset.zk), big = $('#zOnlyBig').checked;
      const list = scope();
      if (!confirm(`رح تنقسم أسعار ${list.length} مادة على ${f}. متأكد؟`)) return false;
      const doNames = $('#zNames').checked;
      if (!ks.length && !doNames) { toast('اختار شي لتعدّله', 1); return false; }
      const backup = { when: new Date().toLocaleString('ar-SY'), items: list.map(i => ({ id: i.id, name: i.name, aliases: i.aliases, aliasKeys: i.aliasKeys, ...Object.fromEntries(F.map(([k]) => [k, i[k]])) })) };
      try { localStorage.setItem(UNDO, JSON.stringify(backup)); } catch (e) {}
      let n = 0;
      let nn = 0;
      list.forEach(i => {
        let ch = 0; ks.forEach(k => { const v = num(i[k]); if (v && (!big || v >= 1000)) { i[k] = r2(v / f); ch = 1; } }); n += ch;
        if (doNames) {
          const nm = zeroName(i.name, f);
          if (nm !== i.name) {
            // الاسم القديم بيصير «اسم تاني» مشان طلبيات الواتس اللي فيها الأرقام القديمة تضل تنفهم
            i.aliases = [...new Set([...(i.aliases || []), i.name])];
            if (window.OrderPaste) i.aliasKeys = [...new Set([...(i.aliasKeys || []), OrderPaste.keyOfText(i.name)].filter(Boolean))];
            i.name = nm; nn++;
          }
        }
      });
      save(); toast(`تعدّلت أسعار ${n} مادة${doNames ? ` وأسماء ${nn} مادة` : ''}`); route();
    }, saveText: '✂️ نفّذ' });
  const prev = () => {
    const f = num($('#zF').value), ks = $$('[data-zk]').filter(x => x.checked).map(x => x.dataset.zk), big = $('#zOnlyBig').checked, list = scope();
    const ex = list.filter(i => ks.some(k => num(i[k]) && (!big || num(i[k]) >= 1000)));
    $('#zPrev').innerHTML = `<b>${ex.length}</b> مادة رح تتعدّل أسعارها${ex.length ? ':' : ''}<br>` + ex.slice(0, 4).map(i => `<small>${esc(i.name)}: ${ks.filter(k => num(i[k])).map(k => `${fmt(i[k])} ← <b>${fmt((!big || num(i[k]) >= 1000) ? num(i[k]) / f : i[k])}</b>`).join(' ، ')}</small>`).join('<br>') + (ex.length > 4 ? '<br><small class="muted">…</small>' : '');
    if ($('#zNames').checked) {
      const rn = list.map(i => [i.name, zeroName(i.name, f)]).filter(([a, b]) => a !== b);
      $('#zPrev').innerHTML += `<hr style="border:0;border-top:1px solid var(--line);margin:8px 0"><b>${rn.length}</b> اسم رح يتعدّل${rn.length ? ':' : ''}<br>` + rn.slice(0, 8).map(([a, b]) => `<small>${esc(a)} ← <b>${esc(b)}</b></small>`).join('<br>') + (rn.length > 8 ? '<br><small class="muted">…</small>' : '') +
        `<br><small class="muted">الأسماء القديمة بتنحفظ كـ«أسماء تانية»، فطلبيات الواتس بالأرقام القديمة بتضل تنفهم.</small>`;
    }
  };
  $$('#dlg select, #dlg input[type=checkbox]').forEach(x => (x.onchange = prev)); prev();
  const u = $('#zUndo');
  if (u) u.onclick = () => {
    if (!confirm('ترجيع الأسعار متل ما كانت قبل آخر تعديل؟')) return;
    undo.items.forEach(b => { const i = db.items.find(x => x.id === b.id); if (i) { F.forEach(([k]) => (i[k] = b[k])); if (b.name) { i.name = b.name; i.aliases = b.aliases; i.aliasKeys = b.aliasKeys; } } });
    localStorage.removeItem(UNDO); save(); $('#dlg').close(); toast('رجعت الأسعار'); route();
  };
}
function itemForm(it, defGroup, after) {
  const fl = [
    { k: 'code', l: 'رمز المادة' }, { k: 'name', l: 'اسم المادة', req: 1 },
    { k: 'barcodes', l: 'الباركودات (كل باركود بسطر — يمكن إضافة أكثر من باركود)', t: 'textarea', full: 1 },
    { k: 'variants', l: 'الأنواع تحت هالبند (الاسم الحقيقي يلي بيطلع بالفاتورة — كل نوع بسطر، ولباركود النوع: ويفر شوكولا = 6291234567890)', t: 'textarea', full: 1 },
    { k: 'group', l: 'المجموعة', t: 'select', opts: grpOpts(), full: 1 },
    { k: 'unit', l: 'الوحدة', ph: 'قطعة، كيلو، علبة…' }, { k: 'minQty', l: 'الحد الأدنى للتنبيه', t: 'number' },
    { k: 'buyPrice', l: 'سعر الشراء', t: 'number' }, { k: 'sellPrice', l: 'سعر المبيع', t: 'number' },
    { k: 'consumerPrice', l: 'سعر المستهلك', t: 'number', full: 1 },
    { k: 'openQty', l: 'كمية أول المدة', t: 'number' }, { k: 'openCost', l: 'كلفة الوحدة أول المدة', t: 'number' },
    { k: 'aliases', l: 'أسماء تانية (متل ما بتنكتب بطلبيات الواتس — كل اسم بسطر)', t: 'textarea', full: 1 },
  ];
  const vals = it ? { ...it, barcodes: (it.barcodes || []).join('\n'), aliases: (it.aliases || []).join('\n'), variants: variantsText(it) } : { code: nextItemCode(), unit: 'قطعة', group: defGroup && defGroup !== 'none' ? defGroup : '' };
  const f = modal(it ? 'تعديل مادة' : 'مادة جديدة', fields(fl, vals) +
    (canScan() ? `<button type="button" class="btn" id="bcScan" style="margin-top:8px">📷 إضافة باركود بالكاميرا</button>` : '') +
    `<p class="muted" style="font-size:13px;margin:8px 0 0">بقارئ الباركود: اضغط داخل خانة الباركودات وامسح، كل مسحة بسطر جديد.</p>`, {
    onSave: d => {
      const code = (d.code || '').trim();
      const barcodes = parseCodes(d.barcodes).filter(b => b !== code);
      const { variants, vcodes } = parseVariants(d.variants);
      for (const c of [code, ...barcodes, ...Object.keys(vcodes)]) {
        if (!c) continue;
        const other = db.items.find(x => x !== it && itemCodes(x).includes(c));
        if (other) { toast(`الرمز/الباركود ${c} مستخدم للمادة: ${other.name}${codeVariant(other, c) ? ` (${codeVariant(other, c)})` : ''}`, 1); return false; }
        if ((c === code || barcodes.includes(c)) && vcodes[c]) { toast(`الباركود ${c} محطوط للمادة وللنوع «${vcodes[c]}» سوا — خلّيه بمحل واحد`, 1); return false; }
      }
      const aliases = String(d.aliases || '').split(/\n+/).map(x => x.trim()).filter(Boolean);
      const aliasKeys = window.OrderPaste ? [...new Set(aliases.map(OrderPaste.keyOfText).filter(Boolean))] : [];
      const o = { code, barcodes, aliases, aliasKeys, variants, vcodes, group: d.group || null, name: d.name.trim(), unit: d.unit.trim(), minQty: num(d.minQty), buyPrice: num(d.buyPrice), sellPrice: num(d.sellPrice), consumerPrice: num(d.consumerPrice), openQty: num(d.openQty), openCost: num(d.openCost) };
      // سعر الشراء: إذا كتبته إنت (مادة جديدة، أو غيّرته) ← حقيقي؛ وإذا ما لمسته بيضل متل ما كان
      if (o.buyPrice && (!it || o.buyPrice !== num(it.buyPrice))) { o.buyOk = 1; o.autoBuy = 0; }
      fillPrices(o);
      if (priceBad(o.sellPrice, o.buyPrice)) { toast(priceBadMsg('', o.sellPrice, o.buyPrice), 1); return false; }
      if (it && num(it.sellPrice) !== o.sellPrice) o.sellAt = Date.now(); // وقت تعديل سعر المبيع (لتنبيه «السعر ما تعدّل» عند الزباين)
      if (it) Object.assign(it, o); else db.items.push({ id: uid(), ...o });
      save(); toast('تم الحفظ');
      if (after) after(it); else route();
    },
  });
  // تحت كل سعر: نفس السعر بالعملة القديمة — بيتحدّث وإنت عم تكتب
  if (oldOn()) ['buyPrice', 'sellPrice', 'consumerPrice', 'openCost'].forEach(k => {
    const inp = $(`[name=${k}]`, f); if (!inp) return;
    const h = document.createElement('div'); h.className = 'amt-old'; inp.closest('.fld').appendChild(h);
    const upd = () => { const v = num(inp.value); h.textContent = v ? `بالعملة القديمة: ${oldAmt(v)}` : ''; };
    inp.addEventListener('input', upd); upd();
  });
  const ta = $('[name=barcodes]', f);
  ta.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ta.value = ta.value.replace(/\s*$/, '') + '\n'; } });
  const sb = $('#bcScan', f);
  if (sb) { sb.style.gridColumn = '1 / -1'; sb.style.marginTop = '0'; ta.closest('.fld').after(sb); } // زر الكاميرا تحت خانة الباركود (فوق، تحت الاسم)
  if (sb) sb.onclick = () => scanBarcode(c => { const cur = parseCodes(ta.value); if (!cur.includes(c)) ta.value = [...cur, c].join('\n'); toast('تمت إضافة الباركود ' + c); });
  // 📷 باركود لنوع: بتكبس على سطر النوع بخانة «الأنواع» وبعدين على هالزر
  const vt = $('[name=variants]', f);
  if (vt && canScan()) {
    const vb = document.createElement('button'); vb.type = 'button'; vb.className = 'btn'; vb.id = 'vcScan'; vb.style.gridColumn = '1 / -1';
    vb.textContent = '📷 باركود للنوع (كبّس على سطر النوع أول)'; vt.closest('.fld').after(vb);
    let caret = 0; const keep = () => { caret = vt.selectionStart || 0; };
    vt.addEventListener('keyup', keep); vt.addEventListener('click', keep); vt.addEventListener('blur', keep);
    vb.onclick = () => {
      const lines = vt.value.split('\n'); let pos = 0, li = lines.length - 1;
      for (let i = 0; i < lines.length; i++) { if (caret <= pos + lines[i].length) { li = i; break; } pos += lines[i].length + 1; }
      const nm = (lines[li] || '').split('=')[0].trim();
      if (!nm) return toast('اكتب اسم النوع وكبّس على سطره، وبعدين امسح باركوده', 1);
      scanBarcode(c => {
        const L = vt.value.split('\n'), [a, ...r] = L[li].split('='), cs = parseCodes(r.join('='));
        if (!cs.includes(c)) cs.push(c);
        L[li] = `${a.trim()} = ${cs.join(' ')}`; vt.value = L.join('\n');
        toast(`تمت إضافة الباركود ${c} للنوع: ${a.trim()}`);
      });
    };
  }
}
// المواد اللي كميتها تحت الصفر (انباعت أكتر من اللي انشرى): الكمية الناقصة، سعر الشراء، وتاريخ أول مبيع
function negItems() {
  const st = engine().stock, first = {};
  db.invoices.forEach(i => { if (i.type === 'sale') i.lines.forEach(l => { if (!first[l.item] || i.date < first[l.item]) first[l.item] = i.date; }); });
  return [...db.items].sort(byCode).map(it => {
    const s = st[it.id], qty = r2(-(s ? s.qty : num(it.openQty)));
    const price = num(it.buyPrice) || r2(s?.avg || 0) || r2(num(it.sellPrice) * AUTO_BUY);
    return { it, qty, price, first: first[it.id] || '' };
  }).filter(x => x.qty > 0);
}
V.items = (id, q, view) => {
  const st = engine().stock;
  const gf = q.g || '';
  // المواد المهملة: ما بتطلع بقائمة المواد (ولا بالبحث بالفاتورة) — بتنشاف من «🙈 المواد المهملة»
  const showHid = q.h === '1', nHid = db.items.filter(i => i.hidden).length;
  let list = [...db.items].sort(byCode).filter(i => !!i.hidden === showHid);
  if (gf === 'none') list = list.filter(i => !i.group || !grp(i.group));
  else if (gf) { const ids = new Set(grpDesc(gf)); list = list.filter(i => ids.has(i.group)); }
  let tv = 0;
  const rows = list.map(i => {
    const s = st[i.id] || { qty: num(i.openQty), avg: num(i.openCost) }, v = s.qty * s.avg; tv += v;
    const low = num(i.minQty) > 0 && s.qty <= num(i.minQty);
    const bcs = i.barcodes || [], gp = i.group && grp(i.group) ? grpPath(i.group) : '';
    return `<tr data-name="${esc(normAr(itemCodes(i).join(' ') + ' ' + i.name + ' ' + gp))}"><td class="n"><label class="sel-ck"><input type="checkbox" data-sel="${i.id}"><span>${esc(i.code)}</span></label></td><td><span class="it-name" data-act="edit" data-id="${i.id}">${esc(i.name)} <button type="button" class="mini it-ed" data-act="edit" data-id="${i.id}" aria-label="تعديل">✏️</button></span>${gp ? `<br><small class="muted">📂 ${esc(gp)}</small>` : ''}${bcs.length ? `<br><small class="muted">▮▯▮ ${bcs.length === 1 ? esc(bcs[0]) : bcs.length + ' باركود'}</small>` : ''}</td><td>${esc(i.unit || '')}</td>
      <td class="n">${low ? `<span class="badge low">${fmt(s.qty)}</span>` : fmt(s.qty)}</td><td class="n">${fmt(s.avg)}</td><td class="n">${fmt(v)}</td><td class="n">${fmt(i.sellPrice)}${oldOn() && i.sellPrice ? `<br><small class="muted">${oldAmt(i.sellPrice)} قديم</small>` : ''}</td><td class="n">${i.consumerPrice ? fmt(i.consumerPrice) + (oldOn() ? `<br><small class="muted">${oldAmt(i.consumerPrice)} قديم</small>` : '') : ''}</td>
      <td class="ac"><a class="mini" href="#/report/itemcard?item=${i.id}">الحركة</a><button class="mini" data-act="edit" data-id="${i.id}">تعديل</button>${showHid ? `<button class="mini" data-act="unhide" data-id="${i.id}">↩️ رجّعها</button>` : ''}<button class="mini red" data-act="del" data-id="${i.id}">حذف</button></td></tr>`;
  }).join('');
  const gOpts = [['', '📂 كل المجموعات'], ...grpOpts().slice(1), ['none', '— مواد بدون مجموعة —']];
  view.innerHTML = head(showHid ? '🙈 المواد المهملة' : gf && gf !== 'none' && grp(gf) ? `المواد: ${esc(grpPath(gf))}` : 'المواد والمستودع',
    showHid ? `<a class="btn" href="#/items">رجوع للمواد</a>` : `${nHid ? `<a class="btn" href="#/items?h=1">🙈 المواد المهملة (${nHid})</a>` : ''}${negItems().length ? `<a class="btn" href="#/invoice/new?type=purchase&neg=1">🛒 شراء المواد السالبة (${negItems().length})</a>` : ''}<a class="btn" href="#/groups">📂 المجموعات</a><button class="btn" data-act="import">📥 استيراد Excel</button><button class="btn" data-act="zeros">✂️ حذف صفرين</button><button class="btn pri" data-act="add">+ مادة جديدة</button>`) + `
    <div class="card"><div class="filters" style="margin-bottom:10px"><select id="gf" style="flex:1;min-width:160px">${optsHtml(gOpts, gf)}</select>
    <input class="search" id="q" placeholder="🔎 بحث بالاسم أو الرمز أو الباركود" style="flex:2;min-width:180px"></div>
    ${showHid ? '<p class="muted" style="margin-top:0">هالمواد ما بتطلع بقائمة المواد ولا بالبحث بالفاتورة (بس بالباركود)، وحساباتها القديمة متل ما هي.</p>' : ''}
    ${table([`<label class="sel-ck"><input type="checkbox" id="selAll"><span>الرمز</span></label>`, 'المادة', 'الوحدة', 'الكمية', 'متوسط الكلفة', 'قيمة المخزون', 'سعر المبيع', 'سعر المستهلك', ''], rows,
      `<tr><td colspan="5">إجمالي قيمة المخزون (${list.length} مادة)</td><td class="n">${fmt(tv)}</td><td colspan="3"></td></tr>`)}</div>
    <div class="sel-bar" id="selBar" hidden><b id="selN"></b>
      ${showHid ? '<button class="btn" data-act="selUnhide">↩️ رجّعهن</button>' : '<button class="btn" data-act="selHide">🙈 إهمال</button>'}
      <button class="btn red" data-act="selDel">🗑 حذف</button><button class="btn" data-act="selNone">✕</button></div>`;
  // التحديد: كل مادة إلها مربّع، و«الكل» بيحدد المواد الظاهرة بس (بعد البحث)
  const picked = () => $$('[data-sel]:checked', view).map(c => c.dataset.sel);
  const selUpd = () => { const n = picked().length; $('#selBar', view).hidden = !n; $('#selN', view).textContent = `${n} مادة محددة`; };
  view.addEventListener('change', e => { if (e.target.dataset && e.target.dataset.sel) selUpd(); });
  $('#selAll', view).onchange = e => { $$('tbody tr[data-name]', view).forEach(tr => { if (tr.style.display !== 'none') $('[data-sel]', tr).checked = e.target.checked; }); selUpd(); };
  const setHidden = (ids, h) => {
    db.items.forEach(i => { if (ids.includes(i.id)) { if (h) i.hidden = true; else delete i.hidden; } });
    save(); toast(h ? `🙈 انحطّ ${ids.length} مادة بالمهملة` : `↩️ رجعت ${ids.length} مادة لقائمة المواد`); route();
  };
  $('#q', view).oninput = e => { const s = normAr(e.target.value); $$('tbody tr[data-name]', view).forEach(tr => (tr.style.display = tr.dataset.name.includes(s) ? '' : 'none')); };
  $('#gf', view).onchange = e => go('#/items' + (e.target.value ? '?g=' + e.target.value : ''));
  onAct(view, {
    add: () => itemForm(null, gf),
    import: () => window.ItemImport && ItemImport.open(),
    zeros: () => zerosForm(gf),
    edit: id => itemForm(db.items.find(i => i.id === id)),
    del: id => {
      if (db.invoices.some(inv => inv.lines.some(l => l.item === id))) return toast('لا يمكن حذف مادة مستخدمة في فواتير — فيك تحطها بالمهملة 🙈', 1);
      if (!confirm('حذف المادة؟')) return;
      db.items = db.items.filter(i => i.id !== id); save(); route();
    },
    unhide: id => setHidden([id], false),
    selNone: () => { $$('[data-sel]', view).forEach(c => (c.checked = false)); $('#selAll', view).checked = false; selUpd(); },
    selHide: () => setHidden(picked(), true),
    selUnhide: () => setHidden(picked(), false),
    selDel: () => {
      const ids = picked(); if (!ids.length) return;
      // المواد اللي إلها فواتير ما بتنحذف (بتخرب الحسابات) — بنعرض نحطها بالمهملة بدالها
      const used = new Set(); db.invoices.forEach(inv => inv.lines.forEach(l => used.add(l.item)));
      const free = ids.filter(id => !used.has(id)), busy = ids.filter(id => used.has(id));
      if (free.length && !confirm(`حذف ${free.length} مادة نهائياً؟${busy.length ? `\n(${busy.length} مادة إلها فواتير ما بتنحذف)` : ''}`)) return;
      if (free.length) { db.items = db.items.filter(i => !free.includes(i.id)); save(); toast(`🗑 انحذف ${free.length} مادة`); }
      if (busy.length && !showHid && confirm(`${busy.length} مادة إلها فواتير وما بتنحذف (بتخرب الحسابات).\nبدك نحطهن بالمهملة؟ (ما بيعودوا يطلعوا بقائمة المواد)`)) return setHidden(busy, true);
      if (busy.length && (showHid || !free.length)) toast(`${busy.length} مادة إلها فواتير ما انحذفت`, 1);
      route();
    },
  });
};
