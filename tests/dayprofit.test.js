'use strict';
// الأرباح اليومية: الربح بالضبط (بيطابق قائمة الدخل)، المواد يلي انباع منها أكتر من الموجود بسعر الشراء، المصاريف، والتنبيهات
const assert = require('assert');
const { page, OWNER } = require('./helpers');

const setup = p => p.evaluate(() => {
  // رز: بالمستودع 3 بس بكلفة 400، وسعر الشراء الجديد 450 — انباع 8 (نسي فاتورة شراء الـ5 الباقيين)
  db.items.push({ id: 'ri', name: 'رز', sellPrice: 500, buyPrice: 450, buyOk: 1, openQty: 3, openCost: 400 });
  // شاي: موجود كفاية
  db.items.push({ id: 'te', name: 'شاي', sellPrice: 100, buyPrice: 80, buyOk: 1, openQty: 50, openCost: 80 });
  ensureWalkin();
  const inv = (id, type, lines, o = {}) => db.invoices.push({ id, type, no: id, date: today(), pay: 'cash', cashAcc: 'cash', party: 'walkin', cur: 'base', rate: '', lines, discount: 0, created: 1, ...o });
  inv('a', 'sale', [{ item: 'ri', qty: 8, price: 500 }]);
  inv('b', 'sale', [{ item: 'te', qty: 10, price: 100 }], { discount: 50 });
  inv('c', 'saleReturn', [{ item: 'te', qty: 2, price: 100 }]);
  inv('d', 'sale', [{ item: 'te', qty: 5, price: 100 }], { date: daysAgo(1) });
  db.vouchers.push({ id: 'v1', type: 'payment', no: 'v1', date: today(), acc: 'general', cashAcc: 'cash', amount: 100, cur: 'base', rate: '', note: 'غدا' });
  save();
});

module.exports = [
  {
    name: 'الأرباح اليومية: الكمية الناقصة بسعر الشراء، والمرتجع والحسم والمصاريف، وبيطابق قائمة الدخل',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await setup(p);
      const r = await p.evaluate(() => {
        const P = dayProfit(today()), RU = rollup(sums(today(), today()));
        return { T: P.T, est: P.est.map(x => [x.it.name, x.qty, x.price, x.cost]), inc: r2(natural(acc('revenue'), RU.revenue) - natural(acc('expenses'), RU.expenses)) };
      });
      // رز: 3×400 + 5×450 = 3450 ← ربح 4000−3450 = 550
      // شاي: (1000−50) − 10×80 = 150، مرتجع: −(200 − 160) = −40
      assert.deepStrictEqual(r.est, [['رز', 5, 450, 2250]]);
      assert.strictEqual(r.T.sales, 4000 + 950 - 200);
      assert.strictEqual(r.T.cogs, 3450 + 800 - 160);
      assert.strictEqual(r.T.gross, 550 + 150 - 40);
      assert.strictEqual(r.T.net, 660 - 100);
      assert.strictEqual(r.T.net, r.inc, 'لازم يطابق قائمة الدخل لنفس اليوم');

      await p.go('#/report/dayprofit');
      const t = await p.text('#rep');
      assert.match(t, /رز: 5 × 450 = 2,250/);
      assert.match(t, /نزّل فاتورة الشراء يلي نسيتها/);
      assert.match(t, /صافي الربح 560/);
      assert.match(t, /مصاريف عامة -100/);
      assert.match(t, /آخر 7 أيام/);
      // اليوم السابق: بس فاتورة d ← 500 − 400 = 100 وكلها إلها شراء
      await p.click('[data-act=day][data-id="' + await p.evaluate(() => daysAgo(1)) + '"]'); await p.waitForTimeout(350);
      const y = await p.text('#rep');
      assert.match(y, /الربح دقيق/);
      assert.match(y, /صافي الربح 100/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'بعد ما تنزل فاتورة الشراء المنسية بتاريخها: الكلفة بسعرها الحقيقي والتنبيه بيروح',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await setup(p);
      await p.evaluate(() => { db.invoices.push({ id: 'pp', type: 'purchase', no: 'pp', date: today(), early: true, pay: 'cash', cashAcc: 'cash', party: '', cur: 'base', rate: '', lines: [{ item: 'ri', qty: 5, price: 420 }], discount: 0, created: 0 }); save(); });
      const T = await p.evaluate(() => dayProfit(today()).T);
      // 3×400 + 5×420 = 3300 ← ربح الرز 700
      assert.strictEqual(T.gross, 700 + 150 - 40);
      await p.go('#/report/dayprofit');
      assert.match(await p.text('#rep'), /الربح دقيق/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'مادة انباعت وسعر شرائها مو حقيقي: تنبيه أحمر ورابط لتصليح السعر',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await p.evaluate(() => {
        db.items.push({ id: 'x', name: 'بسكوت', sellPrice: 1000 });
        db.invoices.push({ id: 's', type: 'sale', no: 's', date: today(), pay: 'cash', cashAcc: 'cash', party: '', cur: 'base', rate: '', lines: [{ item: 'x', qty: 2, price: 1000 }], discount: 0, created: 1 });
        fillPrices(db.items[db.items.length - 1]); save();
      });
      await p.go('#/');
      assert.match(await p.text(), /الأرباح اليومية/);
      await p.go('#/report/dayprofit');
      const t = await p.text('#rep');
      assert.match(t, /بسكوت: 2 × 800 = 1,600/);
      assert.match(t, /سعر شرائها مو حقيقي/);
      assert.match(t, /اكتب سعر الشراء الحقيقي لـ 1 مادة/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'الأرباح اليومية لمندوب: فواتيره بس، ناقص مصاريفه (من صندوقه أو باسمه) وعجز جرد سيارته، بلا المصاريف العامة',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await p.evaluate(() => {
        db.items.push({ id: 'te', name: 'شاي', sellPrice: 100, buyPrice: 80, buyOk: 1, openQty: 100, openCost: 80 });
        ensureWalkin(); ensureRepBox('محمد صعوبي'); ensureRepBox('علي');
        const box = n => db.accounts.find(a => a.repBox === n).id;
        const inv = (id, rep, qty) => db.invoices.push({ id, type: 'sale', no: id, date: today(), pay: 'cash', cashAcc: box(rep), party: 'walkin', cur: 'base', rate: '', lines: [{ item: 'te', qty, price: 100 }], discount: 0, created: 1, rep });
        inv('m1', 'محمد صعوبي', 10); inv('m2', 'محمد صعوبي', 5); inv('a1', 'علي', 20);
        db.invoices.push({ id: 'o1', type: 'sale', no: 'o1', date: today(), pay: 'cash', cashAcc: 'cash', party: 'walkin', cur: 'base', rate: '', lines: [{ item: 'te', qty: 7, price: 100 }], discount: 0, created: 1 });
        const vo = (id, cashAcc, amount, note) => db.vouchers.push({ id, type: 'payment', no: id, date: today(), acc: 'general', cashAcc, amount, cur: 'base', rate: '', note });
        vo('v1', box('محمد صعوبي'), 30, 'بنزين'); vo('v2', 'cash', 20, 'أكل محمد صعوبي'); vo('v3', 'cash', 500, 'إيجار'); vo('v4', box('علي'), 40, 'بنزين');
        db.settings.cars = { 'محمد صعوبي': { since: 0 } };
        db.transfers.push({ id: 't1', no: 't1', date: today(), created: 2, from: 'car:محمد صعوبي', to: 'loss', lines: [{ item: 'te', qty: 2 }], note: 'نقص بجرد السيارة' });
        db.transfers.push({ id: 't0', no: 't0', date: today(), created: 1, from: 'shop', to: 'car:محمد صعوبي', lines: [{ item: 'te', qty: 30 }] });
        save();
      });
      const T = await p.evaluate(() => dayProfit(today(), today(), 'محمد صعوبي').T);
      // 15 قطعة: مبيع 1500، كلفة 1200 ← 300؛ مصاريفه 30 + 20؛ عجز 2 × 80 = 160 ← 300 − 50 − 160 = 90
      assert.deepStrictEqual([T.sales, T.cogs, T.gross, T.exp, T.loss, T.net], [1500, 1200, 300, 50, 160, 90]);
      const all = await p.evaluate(() => { const P = dayProfit(today()), RU = rollup(sums(today(), today())); return [P.T.net, r2(natural(acc('revenue'), RU.revenue) - natural(acc('expenses'), RU.expenses))]; });
      assert.strictEqual(all[0], all[1], 'الكل لازم يضل يطابق قائمة الدخل');
      await p.go('#/report/dayprofit?rep=' + encodeURIComponent('محمد صعوبي'));
      const t = await p.text('#rep');
      assert.match(t, /عجز جرد السيارة \(خسارة\) -160/);
      assert.match(t, /صافي الربح من محمد صعوبي 90/);
      assert.match(t, /مصاريفه .*بنزين 30 .*أكل محمد صعوبي 20/);
      assert.doesNotMatch(t, /رقم v3|رقم v4/);
      assert.doesNotMatch(t, /\bo1\b|\ba1\b/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
];
