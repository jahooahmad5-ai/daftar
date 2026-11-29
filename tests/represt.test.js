'use strict';
// فاتورة المندوب: بلا حساب الزبون، بس «قديش باقي من هالفاتورة» — عليه أو إله (زيادة دفعة)
const assert = require('assert');
const { page, OWNER, REP } = require('./helpers');

const setup = p => p.evaluate(() => {
  db.accounts.push({ id: 'repbox_1', code: '1113', name: 'صندوق المندوب: محمد', type: 'asset', parent: 'cashGroup', group: false, repBox: 'محمد' },
    { id: 'cust1', code: '112001', name: 'أحمد', type: 'asset', parent: 'customers', group: false });
  db.items.push({ id: 'it1', code: '1', name: 'سكر', sellPrice: 1000, buyPrice: 900, openQty: 50 });
  const inv = (id, pay) => {
    db.invoices.push({ id, type: 'sale', no: id, date: today(), pay: 'credit', cashAcc: '', party: 'cust1', cur: 'base', rate: '', rep: 'محمد', lines: [{ item: 'it1', qty: 3, price: 1000 }], discount: 0, created: 1 });
    if (pay) db.vouchers.push({ id: 'v' + id, type: 'receipt', no: 'v' + id, date: today(), acc: 'cust1', cashAcc: 'repbox_1', amount: pay, inv: id, rep: 'محمد', cur: 'base', rate: '', created: 2 });
  };
  inv('a', 1000); inv('b', 3500); inv('c', 3000);
  save();
});
// نصوص الإيصال (اللي بينكتب عالصورة)
const receiptText = (p, id) => p.evaluate(id => {
  const out = [], f = CanvasRenderingContext2D.prototype.fillText;
  CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { out.push(String(t)); return f.call(this, t, ...r); };
  try { Receipt.build(db.invoices.find(i => i.id === id)); } finally { CanvasRenderingContext2D.prototype.fillText = f; }
  return out.join(' | ');
}, id);

module.exports = [
  {
    name: 'المندوب: الواتساب والإيصال بيبيّنوا قديش باقي من هالفاتورة (عليه / إله / مدفوعة كاملة) بلا رصيد الزبون',
    fn: async base => {
      const p = await page(base, { cloud: REP, ls: { daftar_rep_name: 'محمد' } });
      await setup(p);
      const wa = id => p.evaluate(id => waInvoiceText(db.invoices.find(i => i.id === id)), id);
      assert.match(await wa('a'), /الدفعة: 1,000[\s\S]*الباقي عليكم من هالفاتورة: 2,000/);
      assert.match(await wa('b'), /الباقي لكم \(زيادة دفعة\): 500/);
      assert.match(await wa('c'), /الفاتورة مدفوعة كاملة/);
      assert.doesNotMatch(await wa('a'), /الحساب القديم|رصيد الحساب/);
      const ra = await receiptText(p, 'a');
      assert.match(ra, /الباقي عليه من هالفاتورة/); assert.match(ra, /2,000/); assert.doesNotMatch(ra, /الحساب القديم/);
      assert.match(await receiptText(p, 'b'), /الباقي إله \(زيادة دفعة\)/);
      assert.doesNotMatch(await receiptText(p, 'c'), /الباقي/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'شاشة الفاتورة: تحت الدفعة بيطلع «باقي عليه» أو «إله زيادة»',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await setup(p);
      await p.go('#/invoice/new?type=sale');
      await p.click('#dlg >> text=أحمد'); await p.waitForTimeout(300);
      await p.fill('#scanIn', 'سكر'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      await p.fill('[name=payment]', '400'); await p.waitForTimeout(200);
      assert.strictEqual(await p.textContent('#payRest'), 'باقي عليه 600');
      await p.fill('[name=payment]', '1500'); await p.waitForTimeout(200);
      assert.strictEqual(await p.textContent('#payRest'), 'إله زيادة 500');
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'الحسم بالعملة القديمة: بشاشة الفاتورة، وبالواتساب، وبالإيصال',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await setup(p);
      await p.evaluate(() => { db.settings.showOld = '1'; db.invoices.find(i => i.id === 'a').discount = 200; save(); });
      assert.match(await p.evaluate(() => waInvoiceText(db.invoices.find(i => i.id === 'a'))), /الحسم: 200 \(بالقديم 20,000\)/);
      assert.match(await receiptText(p, 'a'), /بالقديم: حسم 20,000/);
      await p.go('#/invoice/new?type=sale');
      await p.click('#dlg >> text=أحمد'); await p.waitForTimeout(300);
      await p.fill('#scanIn', 'سكر'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      await p.click('[data-act=more]'); await p.fill('[name=discount]', '150'); await p.waitForTimeout(200);
      assert.strictEqual(await p.textContent('#discOld'), 'الحسم بالقديم: 15,000');
      assert.match(await p.textContent('#moreSum'), /حسم 150 \(15,000 قديم\)/);
      assert.deepStrictEqual(p.errors, []);
    },
  },
  {
    name: 'المندوب ما بيقدر يضيف زبون جديد (لا من الفاتورة ولا من نافذة اختيار العميل)، والمدير بيقدر',
    fn: async base => {
      const p = await page(base, { cloud: REP, ls: { daftar_rep_name: 'محمد' } });
      await setup(p);
      await p.go('#/invoice/new?type=sale'); await p.waitForTimeout(300);
      const n0 = await p.evaluate(() => db.accounts.length);
      assert.strictEqual(await p.evaluate(() => !!document.querySelector('#ppNew')), false);
      await p.fill('#ppQ', 'زبون مو موجود'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      assert.strictEqual(await p.evaluate(() => !!document.querySelector('[data-act=newParty]')), false);
      assert.strictEqual(await p.evaluate(() => db.accounts.length), n0);
      assert.match(await p.textContent('#toast'), /إضافة زبون جديد مسكّرة/);
      const o = await page(base, { cloud: OWNER });
      await setup(o);
      await o.go('#/invoice/new?type=sale'); await o.waitForTimeout(300);
      assert.strictEqual(await o.evaluate(() => !!document.querySelector('#ppNew')), true);
      assert.deepStrictEqual(p.errors, []); assert.deepStrictEqual(o.errors, []);
    },
  },
];
