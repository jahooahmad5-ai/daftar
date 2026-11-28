'use strict';
// سعر البطاقة تعدّل لفوق والزبون لسا على سعره القديم: تنبيه بالسطر وزر «خليه بسعر البطاقة»، وتنبيه قبل الحفظ
const assert = require('assert');
const { page, OWNER } = require('./helpers');

module.exports = [
  {
    name: 'تعديل سعر البطاقة لفوق: الفاتورة الجديدة للزبون بتنبّه إنه السعر ما تعدّل، والزر بيحط سعر البطاقة',
    fn: async base => {
      const p = await page(base, { cloud: OWNER });
      await p.evaluate(() => {
        db.items.push({ id: 'su', code: '1', name: 'سكر', sellPrice: 1000, buyPrice: 900, openQty: 100, openCost: 900 });
        db.items.push({ id: 'ri', code: '2', name: 'رز', sellPrice: 1000, buyPrice: 900, openQty: 100, openCost: 900 });
        db.accounts.push({ id: 'c1', code: '112001', name: 'أبو أحمد', type: 'asset', parent: 'customers', group: false });
        db.invoices.push({ id: 's1', type: 'sale', no: '1', date: daysAgo(3), pay: 'credit', cashAcc: '', party: 'c1', cur: 'base', rate: '', lines: [{ item: 'su', qty: 1, price: 1000 }, { item: 'ri', qty: 1, price: 1000 }], discount: 0, created: Date.now() - 1e6 });
        save();
      });
      // تعديل سعر السكر من بطاقة المادة لـ 1100
      await p.go('#/items');
      await p.click('[data-act=edit][data-id=su]');
      await p.fill('#dlg [name=sellPrice]', '1100'); await p.click('#dlg button.pri'); await p.waitForTimeout(300);
      assert.ok(await p.evaluate(() => db.items.find(i => i.id === 'su').sellAt > 0));
      // فاتورة جديدة لنفس الزبون
      await p.go('#/invoice/new?type=sale');
      await p.click('#dlg >> text=أبو أحمد'); await p.waitForTimeout(300);
      await p.fill('#scanIn', 'سكر'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      await p.fill('#scanIn', 'رز'); await p.keyboard.press('Enter'); await p.waitForTimeout(300);
      const w = await p.evaluate(() => [...document.querySelectorAll('[data-stale]')].map(e => e.innerText.trim()));
      // الرز ما تعدّل سعره ← ما في تنبيه؛ السكر بلى
      assert.strictEqual(w.filter(Boolean).length, 1);
      assert.match(w.join(' '), /سعر البطاقة تعدّل لـ 1,100.*السعر القديم 1,000/);
      // الحفظ: بيطلع تنبيه؛ «إلغاء» بيرجّعك
      let msg = '';
      p.removeAllListeners('dialog');
      p.once('dialog', d => { msg = d.message(); d.dismiss(); });
      await p.click('[data-act=save]'); await p.waitForTimeout(300);
      assert.match(msg, /سعرها ما تعدّل/);
      assert.strictEqual(await p.evaluate(() => db.invoices.length), 1);
      // الزر بيحط سعر البطاقة والتنبيه بيروح
      await p.click('[data-act=useCard]'); await p.waitForTimeout(200);
      assert.strictEqual(await p.evaluate(() => [...document.querySelectorAll('[data-stale]')].filter(e => e.innerText.trim()).length), 0);
      await p.click('[data-act=save]'); await p.waitForTimeout(500);
      const r = await p.evaluate(() => db.invoices.find(i => i.id !== 's1').lines.map(l => [l.item, l.price]).sort());
      assert.deepStrictEqual(r, [['ri', 1000], ['su', 1100]]);
      assert.deepStrictEqual(p.errors, []);
    },
  },
];
