'use strict';
// الطباعة بالبلوتوث إذا طلعت من البرنامج أو سكّرت الشاشة: Chrome بيقطع الاتصال ←
// منحفظ لوين وصلنا، ولما ترجع بيطلع «كمّل الطباعة» (من آخر قطعة) أو «من الأول»، والشاشة ما بتطفى لحالها وقت الطباعة
const assert = require('assert');
const { page, OWNER } = require('./helpers');

// طابعة بلوتوث وهمية: بتسجّل كل يلي بيوصلها، و window.__cutAt = بعد كم بايت «طلعت من البرنامج»
const fake = p => p.evaluate(() => {
  window.__vis = 'visible'; window.__got = []; window.__wl = 0;
  // الإيصال فيه ساعة الطباعة: منثبّت الوقت حتى نقارن الإيصال بإيصال
  const RD = Date, T0 = RD.now(); window.Date = class extends RD { constructor(...a) { super(...(a.length ? a : [T0])); } static now() { return T0; } };
  Object.defineProperty(document, 'visibilityState', { get: () => window.__vis, configurable: true });
  Object.defineProperty(document, 'hidden', { get: () => window.__vis === 'hidden', configurable: true });
  const setVis = v => { window.__vis = v; document.dispatchEvent(new Event('visibilitychange')); };
  window.__setVis = setVis;
  const chr = {
    properties: { writeWithoutResponse: true },
    async writeValueWithoutResponse(part) {
      const n = window.__got.length;
      if (window.__cutAt && n >= window.__cutAt) { window.__cutAt = 0; dev.gatt.connected = false; setVis('hidden'); throw new Error('GATT Server is disconnected.'); }
      for (const b of part) window.__got.push(b);
    },
  };
  const server = { getPrimaryServices: async () => [{ getCharacteristics: async () => [chr] }] };
  const dev = { id: 'd1', name: 'XP-80', gatt: { connected: false, connect: async () => { dev.gatt.connected = true; return server; } }, addEventListener() {} };
  Object.defineProperty(navigator, 'bluetooth', { value: { requestDevice: async () => dev, getDevices: async () => [dev] }, configurable: true });
  Object.defineProperty(navigator, 'wakeLock', { value: { request: async () => { window.__wl++; return { release: async () => { window.__wl--; }, addEventListener() {} }; } }, configurable: true });
  db.items.push({ id: 'te', name: 'شاي', sellPrice: 100, buyPrice: 80, openQty: 1000, openCost: 80 });
  ensureWalkin();
  window.__inv = { id: 'i1', type: 'sale', no: '77', date: today(), pay: 'cash', cashAcc: 'cash', party: 'walkin', cur: 'base', rate: '', lines: Array.from({ length: 25 }, (_, k) => ({ item: 'te', qty: k + 1, price: 100 })), discount: 0, created: 1 };
  db.invoices.push(window.__inv); save();
});

module.exports = [
  {
    name: 'طباعة انقطعت لما طلع من البرنامج: لما يرجع «كمّل الطباعة» بيكمّل من آخر قطعة، وكل الإيصال بيوصل',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await fake(p);
      const full = await p.evaluate(async () => { await Receipt.loadLogo(); return Receipt.escpos(Receipt.build(window.__inv)).length; });
      await p.evaluate(() => { window.__cutAt = 3000; });
      await p.evaluate(() => Receipt.printDirect(window.__inv));
      const first = await p.evaluate(() => window.__got.length);
      assert.ok(first >= 3000 && first < full, 'وقف بالنص');
      assert.strictEqual(await p.evaluate(() => window.__wl), 0, 'قفل الشاشة انفك بعد ما وقفت');
      assert.strictEqual(await p.locator('#dlg[open]').count(), 0, 'ما بتطلع نافذة «ما زبطت» إذا السبب إنو طلع');
      assert.strictEqual(await p.locator('#prnResume').count(), 0, 'وهو برّا ما في شي');
      await p.evaluate(() => window.__setVis('visible'));
      await p.waitForSelector('#prnResume');
      assert.match(await p.locator('#prnResume').innerText(), /الطباعة وقفت \(الفاتورة رقم 77\)/);
      await p.evaluate(() => { window.__first = window.__got.slice(); window.__got = []; });
      await p.click('#prnResume [data-r=go]');
      await p.waitForFunction(() => !document.getElementById('prnResume') && window.__got.length > 0);
      await p.waitForFunction(() => /كمّلت الطباعة/.test(document.body.innerText), null, { timeout: 15000 });
      const r = await p.evaluate(async () => {
        const all = Array.from(Receipt.escpos(Receipt.build(window.__inv))), got = window.__got, first = window.__first;
        const tail = got.slice(2), start = all.length - tail.length;
        return { head: got.slice(0, 2), same: tail.every((b, i) => b === all[start + i]), start, firstOk: first.every((b, i) => b === all[i]), cut: first.length, all: all.length, dbg: [all.length, got.length, first.length, tail.findIndex((b, i) => b !== all[start + i])] };
      });
      assert.deepStrictEqual(r.head, [0x1b, 0x40], 'بيبلّش بتهيئة الطابعة');
      assert.ok(r.same, 'الباقي نفس الإيصال بالضبط ' + r.dbg);
      assert.ok(r.firstOk);
      assert.ok(r.start > 0 && r.start <= r.cut, `كمّل من قبل محل ما وقف (${r.start} ≤ ${r.cut}) — ما نقص شي`);
      assert.ok(r.cut - r.start < 20000, 'وما رجع طبع كل شي');
      assert.strictEqual(await p.evaluate(() => window.__wl), 0);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: '«من الأول» بيرجع يطبع كل الإيصال، و✕ بيلغي؛ والطباعة العادية بتقفل الشاشة مفتوحة وقت الطباعة بس',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await fake(p);
      // طباعة عادية: قفل الشاشة شغّال وقت الطباعة
      await p.evaluate(() => {
        window.__maxWl = 0; const w = navigator.wakeLock.request;
        navigator.wakeLock.request = async t => { const l = await w(t); window.__maxWl = Math.max(window.__maxWl, window.__wl); return l; };
      });
      await p.evaluate(() => Receipt.printDirect(window.__inv));
      const all = await p.evaluate(() => window.__got.length);
      assert.strictEqual(await p.evaluate(() => [window.__maxWl, window.__wl].join()), '1,0');
      // انقطعت ← من الأول
      await p.evaluate(() => { window.__got = []; window.__cutAt = 2000; });
      await p.evaluate(() => Receipt.printDirect(window.__inv));
      await p.evaluate(() => { window.__setVis('visible'); window.__got = []; });
      await p.click('#prnResume [data-r=all]');
      await p.waitForFunction(n => window.__got.length >= n, all, { timeout: 10000 });
      assert.strictEqual(await p.evaluate(() => window.__got.length), all);
      // انقطعت ← ✕
      await p.evaluate(() => { window.__got = []; window.__cutAt = 2000; });
      await p.evaluate(() => Receipt.printDirect(window.__inv));
      await p.evaluate(() => window.__setVis('visible'));
      await p.click('#prnResume [data-r=x]');
      assert.strictEqual(await p.locator('#prnResume').count(), 0);
      await p.evaluate(() => { window.__setVis('hidden'); window.__setVis('visible'); });
      assert.strictEqual(await p.locator('#prnResume').count(), 0, 'ما بيرجع يطلع');
      assert.deepStrictEqual(p.errors, []);
    },
  },
];
