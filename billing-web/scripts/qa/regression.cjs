// Regression checks for the Checkpoint 2 fixes (docs/BUG_REPORT.md), run against a RUNNING server
// and a disposable database that already holds the load-test dataset (scripts/loadtest/seed.cjs).
// Every check calls the real HTTP API (or a server action, exactly as the browser does) and then
// verifies the result in the database.
//
//   BASE_URL=http://localhost:3217 DATABASE_URL=... CRON_SECRET=... RAZORPAY_WEBHOOK_SECRET=... \
//     node scripts/qa/regression.cjs
//
// NEVER run against production or shared staging: it creates tenants, users, plans, invoices and
// sales (all tagged "QA-REG"), flips tenant status, and deletes what it created at the end.
require('dotenv/config');
const { Client } = require('pg');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');

const BASE = process.env.BASE_URL || 'http://localhost:3217';
const PASSWORD = process.env.LT_PASSWORD || 'LoadTest#2026';
const CRON_SECRET = process.env.CRON_SECRET || '';
const WEBHOOK_SECRET = process.env.RAZORPAY_WEBHOOK_SECRET || '';

if (/neon\.tech|prod/i.test(process.env.DATABASE_URL || '') && process.env.QA_I_KNOW_THIS_IS_DISPOSABLE !== '1') {
  console.error('Refusing to run: DATABASE_URL does not look like a disposable local database.');
  process.exit(1);
}

let manifest = {};
try { manifest = require('../../.next/server/server-reference-manifest.json'); } catch { /* actions skipped */ }
const actionIds = {};
for (const [id, v] of Object.entries(manifest.node || {})) if (v.exportedName) actionIds[v.exportedName] = id;

const results = [];
const check = (area, name, pass, detail = '') => results.push({ area, check: name, result: pass ? 'PASS' : 'FAIL', detail: String(detail).slice(0, 110) });

function client() {
  const cookies = new Map();
  const ip = `10.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}.${Math.floor(Math.random() * 250)}`;
  const store = (res) => {
    for (const c of res.headers.getSetCookie?.() || []) {
      const [pair] = c.split(';');
      const i = pair.indexOf('=');
      cookies.set(pair.slice(0, i).trim(), pair.slice(i + 1));
    }
  };
  const cookie = () => [...cookies].map(([k, v]) => `${k}=${v}`).join('; ');
  let bearer = null;
  const api = {
    async req(method, path, body, headers = {}) {
      const res = await fetch(BASE + path, {
        method,
        redirect: 'manual',
        headers: {
          'content-type': 'application/json',
          'x-forwarded-for': ip,
          cookie: cookie(),
          ...(bearer ? { authorization: `Bearer ${bearer}` } : {}),
          ...headers,
        },
        body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body),
      });
      store(res);
      const text = await res.text();
      let json = null;
      try { json = JSON.parse(text); } catch { /* not json */ }
      return { status: res.status, json, text, location: res.headers.get('location') };
    },
    async webLogin(email, provider = 'credentials') {
      const csrf = await api.req('GET', '/api/auth/csrf');
      const form = new URLSearchParams({ csrfToken: csrf.json.csrfToken, email, password: PASSWORD, json: 'true' });
      await api.req('POST', `/api/auth/callback/${provider}`, form.toString(), { 'content-type': 'application/x-www-form-urlencoded' });
      return cookie().includes('session-token');
    },
    async mobileLogin(email) {
      const r = await api.req('POST', '/api/mobile/auth/login', { email, password: PASSWORD });
      if (r.status === 200 && r.json?.token) bearer = r.json.token;
      return r;
    },
    async action(page, name, ...args) {
      if (!actionIds[name]) return { status: 0, ok: false, text: `no action id for ${name}` };
      const res = await fetch(BASE + page, {
        method: 'POST',
        headers: { 'Next-Action': actionIds[name], 'content-type': 'text/plain;charset=UTF-8', accept: 'text/x-component', cookie: cookie() },
        body: JSON.stringify(args),
      });
      const text = await res.text();
      // Actions return ActionResult ({ ok, data } | { ok: false, error }) inside the RSC payload.
      const err = /"ok":false,"error":"((?:[^"\\]|\\.)*)"/.exec(text);
      return { status: res.status, ok: res.status === 200 && /"ok":true/.test(text), error: err ? JSON.parse(`"${err[1]}"`) : null, text };
    },
  };
  return api;
}

const sign = (body) => crypto.createHmac('sha256', WEBHOOK_SECRET).update(body).digest('hex');
const webhook = (payload, signature) => {
  const body = JSON.stringify(payload);
  return fetch(`${BASE}/api/webhooks/razorpay`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-razorpay-signature': signature ?? sign(body) },
    body,
  }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));
};
const cron = (path, secret = CRON_SECRET) =>
  fetch(BASE + path, { headers: secret ? { authorization: `Bearer ${secret}` } : {} }).then(async (r) => ({ status: r.status, json: await r.json().catch(() => null) }));

(async () => {
  const db = new Client({ connectionString: process.env.DATABASE_URL });
  await db.connect();
  const one = async (sql, p) => (await db.query(sql, p)).rows[0];
  const all = async (sql, p) => (await db.query(sql, p)).rows;
  const uuid = () => crypto.randomUUID();
  const hash = await bcrypt.hash(PASSWORD, 10);

  const T = (await one(`select id from "Tenant" where name='LOADTEST-BIG'`)).id;
  const OTHER = (await one(`select id from "Tenant" where name='LOADTEST-T1'`)).id;
  const roles = await all(`select id, name, "tenantId" from "Role" where "tenantId" = any($1)`, [[T, OTHER]]);
  const cashierRole = roles.find((r) => r.tenantId === T && /cashier/i.test(r.name));
  const otherRole = roles.find((r) => r.tenantId === OTHER) ||
    (await one(`insert into "Role"(id,"tenantId",name,permissions,"updatedAt") values ($1,$2,'QA-REG Other','{CREATE_BILL}',now()) returning id, name, "tenantId"`, [crypto.randomUUID(), OTHER]));
  const freePlan = await one(`select id from "SubscriptionPlan" where amount = 0 and "isActive" order by "createdAt" limit 1`);

  // ---------------------------------------------------------------- fixtures (all tagged QA-REG)
  await cleanup(db);
  const paidPlan = (await one(`insert into "SubscriptionPlan"(id,name,amount,currency,interval,"trialDays","isActive","createdAt","updatedAt")
    values ($1,'QA-REG Paid',999,'INR','MONTHLY',0,true,now(),now()) returning id`, [uuid()])).id;

  const mkTenant = async (name, status = 'ACTIVE') => (await one(`insert into "Tenant"(id,name,domain,status,"updatedAt")
    values ($1,$2,$3,$4,now()) returning id`, [uuid(), name, `${name.toLowerCase()}.qa.invalid`, status])).id;
  const mkUser = async (tenantId, email, role = 'ADMIN') => (await one(`insert into "User"(id,name,email,password,role,"tenantId","updatedAt")
    values ($1,'QA-REG user',$2,$3,$4,$5,now()) returning id`, [uuid(), email, hash, role, tenantId])).id;
  const mkSub = async (tenantId, planId, status, { endDays = 30, rzp = null, trial = false } = {}) => (await one(`insert into "TenantSubscription"
    (id,"tenantId","planId",status,"razorpaySubscriptionId","startDate","endDate","trialStartDate","trialEndDate","createdAt","updatedAt")
    values ($1,$2,$3,$4,$5,now() - interval '1 day', now() + ($6 || ' days')::interval, $7, $8, now(), now()) returning id`,
    [uuid(), tenantId, planId, status, rzp, String(endDays), trial ? new Date() : null, trial ? new Date(Date.now() + endDays * 864e5) : null])).id;
  const mkProduct = async (fields) => (await one(`insert into "Product"(id,name,barcode,"salePrice","purchasePrice",mrp,stock,"productType","gstRate","gstInclusive","tenantId","updatedAt")
    values ($1,$2,$3,$4::float8,$4::float8*0.5,$4::float8,$5::float8,$6,$7::float8,false,$8,now()) returning id`,
    [uuid(), fields.name, fields.barcode, fields.price, fields.stock, fields.type || 'SIMPLE', fields.gstRate ?? null, fields.tenantId || T])).id;
  const mkVariant = async (productId, name, price, stock) => (await one(`insert into "ProductVariant"(id,"productId",name,"purchasePrice",mrp,"salePrice",stock)
    values ($1,$2,$3,$4::float8*0.5,$4::float8,$4::float8,$5::float8) returning id`, [uuid(), productId, name, price, stock])).id;

  const pTax = await mkProduct({ name: 'QA-REG Taxed', barcode: 'QA-REG-TAX', price: 100, stock: 100, gstRate: 5 });
  const pVar = await mkProduct({ name: 'QA-REG Shake', barcode: 'QA-REG-VAR', price: 50, stock: 7, type: 'VARIANT' });
  const vSmall = await mkVariant(pVar, 'Small', 60, 5);
  const vLarge = await mkVariant(pVar, 'Large', 80, 5);
  const pEdit = await mkProduct({ name: 'QA-REG Edit', barcode: 'QA-REG-EDIT', price: 40, stock: 50 });
  const pEditV = await mkProduct({ name: 'QA-REG EditV', barcode: 'QA-REG-EDITV', price: 40, stock: 0, type: 'VARIANT' });
  const vEdit1 = await mkVariant(pEditV, 'Half', 40, 10);
  const vEdit2 = await mkVariant(pEditV, 'Full', 70, 10);
  const foreignProduct = await mkProduct({ name: 'QA-REG Foreign', barcode: 'QA-REG-FOREIGN', price: 10, stock: 10, type: 'VARIANT', tenantId: OTHER });
  const foreignVariant = await mkVariant(foreignProduct, 'Foreign', 10, 10);

  const owner = client();
  await owner.webLogin('owner@loadtest.invalid');
  const ownerApp = client();
  await ownerApp.mobileLogin('owner@loadtest.invalid');
  const cashier = client();
  await cashier.webLogin('cashier@loadtest.invalid');
  const cashierApp = client();

  // ---------------------------------------------------------------- A. staff app authorization
  {
    const r = await cashierApp.mobileLogin('CASHIER@LoadTest.Invalid');
    check('Auth', 'L2: staff-app login ignores email case', r.status === 200, r.status);

    const esc = await cashierApp.req('POST', '/api/mobile/users', { name: 'QA-REG esc', email: 'qa-reg-esc@qa.invalid', password: 'secret123', role: 'SUPERADMIN', tenantRoleId: cashierRole.id });
    const escRow = await one(`select role from "User" where email='qa-reg-esc@qa.invalid'`);
    check('Staff app', 'C1: cashier cannot create users', esc.status === 403 && !escRow, `status=${esc.status}`);

    const made = await ownerApp.req('POST', '/api/mobile/users', { name: 'QA-REG staff', email: 'qa-reg-staff@qa.invalid', password: 'secret123', role: 'SUPERADMIN', tenantRoleId: cashierRole.id });
    const madeRow = await one(`select role, "tenantRoleId" from "User" where email='qa-reg-staff@qa.invalid'`);
    check('Staff app', 'C1: owner-created user is always USER (role ignored)', made.status === 201 && madeRow?.role === 'USER' && madeRow?.tenantRoleId === cashierRole.id, `status=${made.status} role=${madeRow?.role}`);

    const foreignRole = await ownerApp.req('POST', '/api/mobile/users', { name: 'QA-REG x', email: 'qa-reg-x@qa.invalid', password: 'secret123', tenantRoleId: otherRole.id });
    check('Staff app', "C1: another cafe's role is refused", foreignRole.status >= 400 && foreignRole.status < 500 && !(await one(`select 1 x from "User" where email='qa-reg-x@qa.invalid'`)), foreignRole.status);

    const cp = await cashierApp.req('POST', '/api/mobile/products', { name: 'QA-REG nope', salePrice: 1 });
    const cd = await cashierApp.req('DELETE', `/api/mobile/products/${pTax}`);
    const cs = await cashierApp.req('PUT', '/api/mobile/shop', { name: 'hacked' });
    const ce = await cashierApp.req('GET', '/api/mobile/employees');
    check('Staff app', 'H3: cashier blocked from product create/delete, shop, employees', [cp, cd, cs, ce].every((x) => x.status === 403), [cp, cd, cs, ce].map((x) => x.status).join(','));
    check('Staff app', 'H3: product survived the blocked delete', !!(await one(`select 1 x from "Product" where id=$1`, [pTax])), '');

    const neg = await ownerApp.req('PUT', `/api/mobile/products/${pTax}`, { salePrice: -5 });
    check('Staff app', 'Negative price rejected', neg.status === 400, neg.status);

    // H4: a deactivated cafe's staff-app token stops working.
    const qaT = await mkTenant('QA-REG-H4');
    await mkSub(qaT, freePlan.id, 'ACTIVE');
    await mkUser(qaT, 'qa-reg-h4@qa.invalid');
    const h4 = client();
    const login = await h4.mobileLogin('qa-reg-h4@qa.invalid');
    await db.query(`update "Tenant" set status='INACTIVE', version=version+1 where id=$1`, [qaT]);
    const after = await h4.req('GET', '/api/mobile/products');
    check('Staff app', 'H4: token rejected once the cafe is deactivated', login.status === 200 && after.status === 401, `login=${login.status} after=${after.status}`);
  }

  // ---------------------------------------------------------------- B. POS money
  {
    const stockBefore = Number((await one(`select stock from "Product" where id=$1`, [pTax])).stock);
    const sale = await owner.req('POST', '/api/transactions', {
      items: [{ productId: pTax, quantity: 2, salePrice: 100, productType: 'SERVICE' }],
      discount: 10, taxAmount: 999, paymentMethod: 'CASH', amountReceived: 1000,
      customerPhone: '9876500001', customerName: 'QA-REG',
    }, { 'idempotency-key': uuid() });
    const txn = sale.json?.transaction;
    check('POS', 'H1: GST on the discounted value, client tax ignored (200 -10% +5% = 189)', sale.status === 201 && txn?.netAmount === 189 && txn?.taxAmount === 9, `status=${sale.status} net=${txn?.netAmount} tax=${txn?.taxAmount}`);
    const stockAfter = Number((await one(`select stock from "Product" where id=$1`, [pTax])).stock);
    check('POS', 'H2: client "SERVICE" type ignored, stock deducted', stockAfter === stockBefore - 2, `${stockBefore} → ${stockAfter}`);

    const bad = await owner.req('POST', '/api/transactions', {
      items: [{ productId: pTax, quantity: 1, salePrice: 100 }], discount: 150, paymentMethod: 'CASH', amountReceived: 1000,
      customerPhone: '9876500001', customerName: 'QA-REG',
    }, { 'idempotency-key': uuid() });
    check('POS', 'H1: bill discount over 100% rejected', bad.status === 400, `${bad.status} ${bad.json?.error}`);

    const noVariant = await owner.req('POST', '/api/transactions', {
      items: [{ productId: pVar, quantity: 1, salePrice: 1 }], paymentMethod: 'CASH', amountReceived: 1000,
      customerPhone: '9876500001', customerName: 'QA-REG',
    }, { 'idempotency-key': uuid() });
    check('POS', 'H2: a sized product needs a size at the till', noVariant.status === 400, `${noVariant.status} ${noVariant.json?.error}`);
  }

  // ---------------------------------------------------------------- C. online orders
  {
    const guest = () => client();
    const order = (items) => guest().req('POST', '/api/customer/orders', {
      tenantId: 'loadtest-big', items, guestName: 'QA-REG Guest', guestPhone: '9123400001', idempotencyKey: uuid().replace(/-/g, ''),
    });

    const sizeless = await order([{ productId: pVar, quantity: 1 }]);
    check('Orders', 'H9: sized product ordered without a size is refused', sizeless.status === 400, `${sizeless.status} ${sizeless.json?.error}`);

    const o = await order([{ productId: pVar, variantId: vSmall, quantity: 2 }]);
    const orderId = o.json?.order?.id || o.json?.id;
    const item = orderId && (await one(`select "variantId" from "OrderRequestItem" where "orderRequestId"=$1`, [orderId]));
    check('Orders', 'H9: order line records the size', o.status === 201 && item?.variantId === vSmall, `status=${o.status} variant=${item?.variantId}`);

    await owner.req('PATCH', `/api/tenant/orders/${orderId}`, { action: 'ACCEPT' });
    const del = await owner.req('DELETE', `/api/tenant/orders/${orderId}`);
    check('Orders', 'M6: an accepted order cannot be deleted', del.status === 409 && !!(await one(`select 1 x from "OrderRequest" where id=$1`, [orderId])), `${del.status}`);

    for (const action of ['START_PREPARING', 'MARK_READY']) await owner.req('PATCH', `/api/tenant/orders/${orderId}`, { action });
    const done = await owner.req('PATCH', `/api/tenant/orders/${orderId}`, { action: 'COMPLETE', paymentMethod: 'UPI' });
    const v = await one(`select stock from "ProductVariant" where id=$1`, [vSmall]);
    const parent = await one(`select stock from "Product" where id=$1`, [pVar]);
    const line = await one(`select ti."variantId", ti."productType" from "TransactionItem" ti join "OrderRequest" o on o."transactionId"=ti."transactionId" where o.id=$1`, [orderId]);
    check('Orders', 'H9: completion deducts the size, not the parent', done.status === 200 && Number(v.stock) === 3 && Number(parent.stock) === 7, `status=${done.status} small=${v.stock} parent=${parent.stock}`);
    check('Orders', 'H9: invoice line keeps the size for edits/voids', line?.variantId === vSmall && line?.productType === 'VARIANT', JSON.stringify(line));

    const p2 = await order([{ productId: pTax, quantity: 1 }]);
    const p2Id = p2.json?.order?.id || p2.json?.id;
    const del2 = await owner.req('DELETE', `/api/tenant/orders/${p2Id}`);
    check('Orders', 'M6: a pending order can still be deleted', del2.status === 200 && !(await one(`select 1 x from "OrderRequest" where id=$1`, [p2Id])), del2.status);
  }

  // ---------------------------------------------------------------- D. customer sessions
  {
    const acct = await one(`select id, email from "CustomerAccount" where email like 'ca%@loadtest.invalid' order by email limit 1`);
    const cust = client();
    const ok = await cust.webLogin(acct.email, 'customer-credentials');
    const shell = await cust.req('GET', '/dashboard');
    const staffApi = await cust.req('GET', '/api/transactions/held');
    check('Customers', 'M7: customer session is sent to /customer, not the staff shell', ok && shell.status === 307 && /\/customer$/.test(shell.location || ''), `${shell.status} ${shell.location}`);
    check('Customers', 'M7: customer session gets 403 from staff APIs', staffApi.status === 403, staffApi.status);

    const cust2 = client();
    const acct2 = await one(`select id, email from "CustomerAccount" where email like 'ca%@loadtest.invalid' order by email offset 1 limit 1`);
    await cust2.webLogin(acct2.email, 'customer-credentials');
    await db.query(`update "CustomerAccount" set "tokenVersion"="tokenVersion"+1 where id=$1`, [acct2.id]);
    const revoked = await cust2.req('GET', '/api/customer/profile');
    check('Customers', 'M5: password change elsewhere ends the web session', revoked.status === 401, revoked.status);
  }

  // ---------------------------------------------------------------- E. inventory bulk
  {
    const c = await cashier.req('PUT', '/api/inventory/bulk', { products: [{ id: pTax, stock: 1, purchasePrice: 1, mrp: 1, salePrice: 1 }] });
    check('Inventory', 'H5: cashier cannot bulk-edit stock', c.status === 403, c.status);
    const nan = await owner.req('PUT', '/api/inventory/bulk', { products: [{ id: pTax, stock: 'abc', purchasePrice: 1, mrp: 1, salePrice: 1 }] });
    check('Inventory', 'M10: non-numeric stock rejected (no NaN written)', nan.status === 400, nan.status);
    const foreign = await owner.req('PUT', '/api/inventory/bulk', { products: [{ id: foreignVariant, type: 'variant', stock: 0, purchasePrice: 0, mrp: 0, salePrice: 0 }] });
    const fv = await one(`select stock from "ProductVariant" where id=$1`, [foreignVariant]);
    check('Inventory', "Another cafe's variant is refused and untouched", foreign.status === 404 && Number(fv.stock) === 10, `${foreign.status} stock=${fv.stock}`);
  }

  // ---------------------------------------------------------------- F. product save (server action)
  if (actionIds.updateProduct) {
    const base = { name: 'QA-REG Edit', productType: 'SIMPLE', salePrice: '40', purchasePrice: '20', mrp: '40', minStockThreshold: '5', inventoryMode: 'INVENTORY_MANAGED' };
    // Form opened showing 40; 10 more were received / sold meanwhile so the DB says 50.
    let r = await owner.action(`/products/${pEdit}/edit`, 'updateProduct', pEdit, { ...base, stock: '40', stockLoaded: 40 });
    let s = await one(`select stock from "Product" where id=$1`, [pEdit]);
    check('Products', 'H10: saving without touching stock keeps the live stock', r.ok && Number(s.stock) === 50, `status=${r.status} stock=${s.stock}`);
    r = await owner.action(`/products/${pEdit}/edit`, 'updateProduct', pEdit, { ...base, stock: '65', stockLoaded: 50 });
    s = await one(`select stock from "Product" where id=$1`, [pEdit]);
    check('Products', 'H10: an edited stock number is saved', r.ok && Number(s.stock) === 65, `stock=${s.stock}`);

    await db.query(`update "ProductVariant" set stock=7 where id=$1`, [vEdit1]); // a sale while the form was open
    r = await owner.action(`/products/${pEditV}/edit`, 'updateProduct', pEditV, {
      ...base, name: 'QA-REG EditV', productType: 'VARIANT', stock: '0', stockLoaded: 0,
      variants: [
        { id: vEdit1, name: 'Half', salePrice: '45', purchasePrice: '20', mrp: '45', stock: '10', stockLoaded: 10 },
        { id: vEdit2, name: 'Full', salePrice: '70', purchasePrice: '30', mrp: '70', stock: '12', stockLoaded: 10 },
      ],
    });
    const vs = await all(`select id, stock, "salePrice" from "ProductVariant" where "productId"=$1 order by name`, [pEditV]);
    const half = vs.find((x) => x.id === vEdit1);
    const full = vs.find((x) => x.id === vEdit2);
    check('Products', 'H10: variants keep their ids on save', r.ok && vs.length === 2 && !!half && !!full, `status=${r.status} ids=${vs.map((x) => x.id.slice(0, 4))}`);
    check('Products', 'H10: untouched variant stock keeps the concurrent sale; edited one saved', half && Number(half.stock) === 7 && Number(half.salePrice) === 45 && full && Number(full.stock) === 12, `half=${half?.stock} full=${full?.stock}`);

    r = await cashier.action(`/products/${pEdit}/edit`, 'updateProduct', pEdit, { ...base, stock: '1', stockLoaded: 65 });
    s = await one(`select stock from "Product" where id=$1`, [pEdit]);
    check('Products', 'H5: cashier cannot edit products', !r.ok && Number(s.stock) === 65, `status=${r.status} stock=${s.stock}`);
    check('Products', 'M12: the refusal reaches the screen with its real reason', /permission/i.test(r.error || ''), r.error);
  } else {
    check('Products', 'server action ids available', false, 'build manifest not found');
  }

  // ---------------------------------------------------------------- G. Razorpay webhook
  {
    const W = await mkTenant('QA-REG-W');
    const oldSub = await mkSub(W, paidPlan, 'ACTIVE', { rzp: 'sub_qareg_old' });
    const newSub = await mkSub(W, paidPlan, 'UNPAID', { rzp: 'sub_qareg_new' });
    const charged = (subId, paymentId) => ({
      event: 'subscription.charged',
      payload: {
        subscription: { entity: { id: subId, plan_id: 'plan_x', status: 'active', current_start: 1798000000, current_end: Math.floor(Date.now() / 1000) + 30 * 86400, notes: { tenantId: W } } },
        payment: { entity: { id: paymentId, amount: 99900, currency: 'INR', order_id: `order_${paymentId}` } },
      },
    });

    const forged = await webhook(charged('sub_qareg_new', 'pay_forged'), 'deadbeef');
    check('Webhook', 'Bad signature rejected', forged.status === 400, forged.status);

    const burst = await Promise.all(Array.from({ length: 6 }, () => webhook(charged('sub_qareg_new', 'pay_qareg_1'))));
    const inv = await all(`select amount, "netAmount", status from "Invoice" where "razorpayPaymentId"='pay_qareg_1'`);
    check('Webhook', 'M1: 6 concurrent deliveries of one payment → 1 invoice', burst.every((b) => b.status === 200) && inv.length === 1, `statuses=${[...new Set(burst.map((b) => b.status))]} invoices=${inv.length}`);
    check('Webhook', 'H8: invoice amount comes from the payment (₹999, not NaN)', inv[0] && inv[0].amount === 999 && inv[0].netAmount === 999 && inv[0].status === 'PAID', JSON.stringify(inv[0]));

    const subs = await all(`select id, status from "TenantSubscription" where "tenantId"=$1`, [W]);
    const st = Object.fromEntries(subs.map((x) => [x.id, x.status]));
    check('Webhook', 'C2: new plan active, previous plan ended', st[newSub] === 'ACTIVE' && st[oldSub] === 'CANCELLED', JSON.stringify(st));

    const late = await webhook(charged('sub_qareg_old', 'pay_qareg_late'));
    const oldNow = await one(`select status from "TenantSubscription" where id=$1`, [oldSub]);
    const lateInv = await one(`select 1 x from "Invoice" where "razorpayPaymentId"='pay_qareg_late'`);
    check('Webhook', 'A late charge on the replaced plan does not revive it', late.status === 200 && oldNow.status === 'CANCELLED' && !lateInv, `${late.status} ${oldNow.status}`);

    const trialSub = await mkSub(await mkTenant('QA-REG-WT'), paidPlan, 'TRIAL', { rzp: 'sub_qareg_trial', trial: true });
    await webhook({ event: 'subscription.pending', payload: { subscription: { entity: { id: 'sub_qareg_trial', notes: {} } } } });
    const trialNow = await one(`select status from "TenantSubscription" where id=$1`, [trialSub]);
    check('Webhook', 'A payment-failed event never moves a trial to PAST_DUE', trialNow.status === 'TRIAL', trialNow.status);
  }

  // ---------------------------------------------------------------- H. dunning cron
  {
    const D1 = await mkTenant('QA-REG-D1');
    const D2 = await mkTenant('QA-REG-D2');
    const trialSub = await mkSub(D1, paidPlan, 'TRIAL', { trial: true });
    const activeSub = await mkSub(D2, paidPlan, 'ACTIVE');
    const mkInvoice = async (tenantId, subId, { dueDate = null, createdDaysAgo = 0 }) => (await one(`insert into "Invoice"
      (id,"tenantId","subscriptionId","invoiceNumber",amount,"discountAmount","netAmount",currency,status,"dueDate","createdAt","updatedAt")
      values ($1,$2,$3,$4,999,0,999,'INR','PENDING',$5, now() - ($6 || ' days')::interval, now()) returning id`,
      [uuid(), tenantId, subId, `QA-REG-${uuid().slice(0, 8)}`, dueDate, String(createdDaysAgo)])).id;
    const trialInv = await mkInvoice(D1, trialSub, { dueDate: null, createdDaysAgo: 10 });
    const overdueInv = await mkInvoice(D2, activeSub, { dueDate: new Date(Date.now() - 864e5) });

    const noAuth = await cron('/api/cron/dunning', 'wrong-secret');
    check('Dunning', 'Wrong CRON_SECRET → 401', noAuth.status === 401, noAuth.status);

    const run = () => cron('/api/cron/dunning');
    const r1 = await run();
    const ti = await one(`select status, "failedPaymentAttempts" a from "Invoice" where id=$1`, [trialInv]);
    const ts = await one(`select status from "TenantSubscription" where id=$1`, [trialSub]);
    check('Dunning', 'C3: a trial and its invoice are left alone', r1.status === 200 && ts.status === 'TRIAL' && ti.a === 0, `sub=${ts.status} attempts=${ti.a}`);
    let oi = await one(`select status, "failedPaymentAttempts" a from "Invoice" where id=$1`, [overdueInv]);
    let os = await one(`select status from "TenantSubscription" where id=$1`, [activeSub]);
    check('Dunning', 'C3: an overdue invoice gets reminder 1, plan PAST_DUE', oi.a === 1 && oi.status === 'FAILED' && os.status === 'PAST_DUE', `attempts=${oi.a} sub=${os.status}`);

    for (let i = 0; i < 3; i++) {
      await db.query(`update "Invoice" set "nextRetryDate" = now() - interval '1 minute' where id=$1 and "nextRetryDate" is not null`, [overdueInv]);
      await run();
    }
    oi = await one(`select status, "failedPaymentAttempts" a from "Invoice" where id=$1`, [overdueInv]);
    os = await one(`select status from "TenantSubscription" where id=$1`, [activeSub]);
    const logs = await one(`select count(*)::int n from "AuditLog" where "tenantId"=$1 and action='SUBSCRIPTION_SUSPENDED'`, [D2]);
    check('Dunning', 'C3: suspended once after 3 reminders, then stops', oi.a === 3 && os.status === 'UNPAID' && logs.n === 1, `attempts=${oi.a} sub=${os.status} suspendLogs=${logs.n}`);
  }

  // ---------------------------------------------------------------- I. plans and approval
  {
    const F = await mkTenant('QA-REG-FREE');
    await mkSub(F, freePlan.id, 'ACTIVE', { endDays: -3 });
    await mkUser(F, 'qa-reg-free@qa.invalid');
    const free = await client().mobileLogin('qa-reg-free@qa.invalid');
    check('Plans', 'Free plan past its end date still works (nothing renews it)', free.status === 200, free.status);

    const P = await mkTenant('QA-REG-PENDING', 'PENDING');
    await mkUser(P, 'qa-reg-pending@qa.invalid');
    const sys = await mkTenant('QA-REG-SYS');
    await mkUser(sys, 'qa-reg-super@qa.invalid', 'SUPERADMIN');
    const sa = client();
    await sa.webLogin('qa-reg-super@qa.invalid');
    const approve = await sa.req('PATCH', `/api/tenants/${P}`, { status: 'ACTIVE' });
    const sub = await one(`select s.status, p.name from "TenantSubscription" s join "SubscriptionPlan" p on p.id=s."planId" where s."tenantId"=$1`, [P]);
    const firstLogin = await client().mobileLogin('qa-reg-pending@qa.invalid');
    check('Plans', 'H6: approving a signup gives it a trial; owner can log in', approve.status === 200 && sub?.status === 'TRIAL' && firstLogin.status === 200, `approve=${approve.status} sub=${sub?.status}/${sub?.name} login=${firstLogin.status}`);
  }

  // ---------------------------------------------------------------- J. checkout + coupons (server actions)
  if (actionIds.createCheckoutSession) {
    const C = await mkTenant('QA-REG-CO');
    const prior = await mkSub(C, freePlan.id, 'ACTIVE');
    await mkUser(C, 'qa-reg-co@qa.invalid');
    await db.query(`insert into "Coupon"(id,code,"discountType","discountValue","maxRedemptions","updatedAt") values
      ($1,'QAREG10','PERCENTAGE',10,null,now()), ($2,'QAREGFULL','PERCENTAGE',100,1,now())`, [uuid(), uuid()]);
    const co = client();
    await co.webLogin('qa-reg-co@qa.invalid');

    let r = await co.action('/settings/billing', 'createCheckoutSession', paidPlan, 'QAREG10');
    check('Billing', 'H7: a partial coupon is refused for online payment, with its reason', !r.ok && /online payment/.test(r.error || ''), r.error);

    r = await co.action('/settings/billing', 'createCheckoutSession', paidPlan, 'QAREGFULL');
    const subs = await all(`select id, status, "planId" from "TenantSubscription" where "tenantId"=$1`, [C]);
    const inv = await one(`select "netAmount", "discountAmount", status from "Invoice" where "tenantId"=$1`, [C]);
    const cp = await one(`select redemptions from "Coupon" where code='QAREGFULL'`);
    const active = subs.find((x) => x.planId === paidPlan);
    check('Billing', 'H7: a 100% coupon activates the plan at once, invoice PAID ₹0', r.ok && active?.status === 'ACTIVE' && inv?.status === 'PAID' && inv?.netAmount === 0 && inv?.discountAmount === 999, `ok=${r.ok} sub=${active?.status} inv=${JSON.stringify(inv)}`);
    check('Billing', 'C2: the previous plan ended; redemption counted once', subs.find((x) => x.id === prior)?.status === 'CANCELLED' && cp.redemptions === 1, `prior=${subs.find((x) => x.id === prior)?.status} redemptions=${cp.redemptions}`);

    r = await co.action('/settings/billing', 'createCheckoutSession', paidPlan, 'QAREGFULL');
    check('Billing', 'Coupon cap enforced (single-use coupon cannot be reused)', !r.ok && /limit/i.test(r.error || ''), r.error);

    await db.query(`update "SubscriptionPlan" set "isActive"=false where id=$1`, [paidPlan]);
    r = await co.action('/settings/billing', 'createCheckoutSession', paidPlan);
    check('Billing', 'L7: a retired plan cannot be bought', !r.ok && /no longer available/.test(r.error || ''), r.error);

    const cashierCo = await cashier.action('/settings/billing', 'createCheckoutSession', paidPlan);
    check('Billing', 'Staff (non-owner) cannot start a checkout', !cashierCo.ok && /owner/i.test(cashierCo.error || ''), cashierCo.error);
  }

  // ---------------------------------------------------------------- K. data exposure, permissions, readable errors
  {
    const team = await owner.req('GET', '/users');
    check('Exposure', 'H11: Team page carries no password hashes', team.status === 200 && team.text.includes('cashier@loadtest.invalid') && !/\$2[aby]\$\d\d\$/.test(team.text), `status=${team.status}`);

    const before = await one(`select "aadharCardUrl", "primaryColor", "fontFamily" from "Tenant" where id=$1`, [T]);
    await db.query(`update "Tenant" set "aadharCardUrl"='https://qa.invalid/QA-REG-AADHAAR-MARKER' where id=$1`, [T]);
    const settings = await cashier.req('GET', '/settings');
    check('Exposure', 'Settings page does not send the owner\'s Aadhaar URL to staff', settings.status === 200 && settings.text.includes('LOADTEST-BIG') && !settings.text.includes('QA-REG-AADHAAR-MARKER'), `status=${settings.status}`);

    const staffBilling = await cashier.req('GET', '/settings/billing');
    const ownerBilling = await owner.req('GET', '/settings/billing');
    check('Exposure', 'Subscription billing page is owner-only', staffBilling.text.includes('managed by the business owner') && !staffBilling.text.includes('Manage your SaaS plan') && ownerBilling.text.includes('Manage your SaaS plan'), `staff=${staffBilling.status} owner=${ownerBilling.status}`);

    const cashierNav = await cashier.req('GET', '/dashboard');
    const ownerNav = await owner.req('GET', '/dashboard');
    check('UI', 'U4: sidebar hides Bulk Inventory / Subscriptions from a cashier, shows them to the owner', !cashierNav.text.includes('href="/inventory"') && !cashierNav.text.includes('href="/settings/billing"') && ownerNav.text.includes('href="/inventory"') && ownerNav.text.includes('href="/settings/billing"'), `cashier=${cashierNav.status} owner=${ownerNav.status}`);

    let r = await cashier.action('/settings/branding', 'updateBranding', { primaryColor: '#112233', fontFamily: 'Inter, sans-serif' });
    check('Permissions', 'Branding: a cashier cannot restyle the storefront', !r.ok && /Manage Users/.test(r.error || ''), r.error);
    r = await owner.action('/settings/branding', 'updateBranding', { primaryColor: 'red;background:url(x)', fontFamily: 'Inter, sans-serif' });
    check('Validation', 'Branding: a non-hex colour is refused', !r.ok && /#RRGGBB/.test(r.error || ''), r.error);
    r = await owner.action('/settings/branding', 'updateBranding', { primaryColor: '#112233', fontFamily: "'Roboto', sans-serif" });
    const branded = await one(`select "primaryColor" from "Tenant" where id=$1`, [T]);
    check('Permissions', 'Branding: the owner can change it', r.ok && branded.primaryColor === '#112233', r.error || branded.primaryColor);
    await db.query(`update "Tenant" set "aadharCardUrl"=$2, "primaryColor"=$3, "fontFamily"=$4 where id=$1`, [T, before.aadharCardUrl, before.primaryColor, before.fontFamily]);

    r = await owner.action('/products/units', 'createUnit', 'qa-reg unit');
    const again = await owner.action('/products/units', 'createUnit', 'QA-REG UNIT');
    check('Errors', 'M12: a duplicate unit name returns a readable message', r.ok && !again.ok && /already exists/.test(again.error || ''), again.error);

    r = await owner.action('/users', 'createTenantUser', { name: 'QA-REG short', email: 'qa-reg-short@qa.invalid', password: '123', tenantRoleId: cashierRole.id });
    check('Validation', 'Team: a password shorter than 6 characters is refused', !r.ok && /at least 6/.test(r.error || ''), r.error);
    r = await owner.action('/users', 'createTenantUser', { name: 'QA-REG dup', email: 'CASHIER@LoadTest.invalid', password: 'LongEnough1', tenantRoleId: cashierRole.id });
    check('Validation', 'Team: an existing email in different case is refused with its reason', !r.ok && /already exists/.test(r.error || ''), r.error);
    r = await cashier.action('/users', 'deleteTenantUser', crypto.randomUUID());
    check('Permissions', 'Team: a cashier cannot delete users, and is told why', !r.ok && /MANAGE_USERS/.test(r.error || ''), r.error);
  }

  // ---------------------------------------------------------------- L. scheduled jobs
  {
    const refillId = uuid();
    const negId = uuid();
    await db.query(`insert into "Product"(id,"tenantId",name,"salePrice","purchasePrice",stock,"productType","inventoryMode","autoRefillQuantity","updatedAt") values
      ($1,$3,'QA-REG refill',50,0,3,'SIMPLE','AUTO_REFILL',25,now()), ($2,$3,'QA-REG refill negative',50,0,4,'SIMPLE','AUTO_REFILL',-5,now())`, [refillId, negId, T]);
    const viaQuery = await fetch(`${BASE}/api/cron/auto-refill-stock?secret=${encodeURIComponent(CRON_SECRET)}`).then((r) => r.status);
    const run = await cron('/api/cron/auto-refill-stock');
    const after = await all(`select id, stock from "Product" where id = any($1)`, [[refillId, negId]]);
    const stockOf = (id) => after.find((x) => x.id === id)?.stock;
    check('Cron', 'L1: the cron secret in the URL is no longer accepted', viaQuery === 401, `status=${viaQuery}`);
    check('Cron', 'Auto-refill resets stock in one statement; a negative refill quantity is skipped', run.status === 200 && run.json?.refilled >= 1 && stockOf(refillId) === 25 && stockOf(negId) === 4, `status=${run.status} refilled=${run.json?.refilled} stock=${stockOf(refillId)}/${stockOf(negId)}`);
  }

  // ---------------------------------------------------------------- M. manual payment restores access (H12)
  // Shape seen on the real database 2026-12-23: a trial that ended weeks ago with the PENDING
  // invoice created at signup. Marking that invoice paid must let the owner log in again.
  if (actionIds.markInvoiceAsPaid) {
    const R = await mkTenant('QA-REG-RENEW');
    const lapsed = await mkSub(R, paidPlan, 'TRIAL', { endDays: -60, trial: true });
    await mkUser(R, 'qa-reg-renew@qa.invalid');
    const inv = (await one(`insert into "Invoice"(id,"tenantId","subscriptionId","invoiceNumber",amount,"discountAmount","netAmount",currency,status,"createdAt","updatedAt")
      values ($1,$2,$3,$4,999,0,999,'INR','PENDING',now() - interval '150 days',now()) returning id`, [uuid(), R, lapsed, `QA-REG-${uuid().slice(0, 8)}`])).id;
    const loginBefore = await client().mobileLogin('qa-reg-renew@qa.invalid');

    const byOwner = await owner.action(`/tenants/${R}`, 'markInvoiceAsPaid', inv);
    const byOwner2 = await owner.action('/settings/billing', 'markInvoiceAsPaid', inv);
    const stillPending = (await one(`select status from "Invoice" where id=$1`, [inv])).status === 'PENDING';
    // Next runs this action only from /tenants/[id], which proxy.ts closes to non-superadmins, so the
    // owner is stopped before the action runs (requireSuperAdmin inside it is the second layer).
    check('Billing', 'An owner calling the superadmin "mark paid" action is refused; invoice unchanged', !byOwner.ok && !byOwner2.ok && stillPending, `owner=${byOwner.status}/${byOwner2.status} ${byOwner2.error || ''} invoice=${stillPending ? 'PENDING' : 'CHANGED'}`);

    const sys = await mkTenant('QA-REG-SYS2');
    await mkUser(sys, 'qa-reg-super2@qa.invalid', 'SUPERADMIN');
    const sa = client();
    await sa.webLogin('qa-reg-super2@qa.invalid');
    const paid = await sa.action(`/tenants/${R}`, 'markInvoiceAsPaid', inv);
    const again = await sa.action(`/tenants/${R}`, 'markInvoiceAsPaid', inv);
    const s = await one(`select status, ("endDate" > now() + interval '25 days') extended, ("endDate" < now() + interval '40 days') onePeriod from "TenantSubscription" where id=$1`, [lapsed]);
    const loginAfter = await client().mobileLogin('qa-reg-renew@qa.invalid');
    check('Billing', 'H12: paying a lapsed trial\'s invoice restores access for one period', paid.ok && s.status === 'ACTIVE' && s.extended && s.oneperiod && loginBefore.status !== 200 && loginAfter.status === 200,
      `before=${loginBefore.status} paid=${paid.ok} sub=${s.status} extended=${s.extended}/${s.oneperiod} after=${loginAfter.status}`);
    check('Billing', 'Marking the same invoice paid twice is refused (no double extension)', !again.ok && /already paid/i.test(again.error || ''), again.error);
  }

  // ---------------------------------------------------------------- N. customer account deletion (Play Store)
  {
    const email = `qa-reg-del-${uuid().slice(0, 8)}@qa.invalid`;
    const app = client();
    const reg = await app.req('POST', '/api/mobile/customer/auth/register', { name: 'QA-REG Delete Me', email, password: PASSWORD });
    const token = reg.json?.token;
    const auth = { authorization: `Bearer ${token}` };
    const order = await app.req('POST', '/api/mobile/customer/orders', { tenantId: T, items: [{ productId: pTax, quantity: 1 }], idempotencyKey: uuid() }, auth);
    const acct = await one(`select id from "CustomerAccount" where email=$1`, [email]);
    await db.query(`insert into "CustomerAddress"(id,"customerAccountId","fullAddress","updatedAt") values ($1,$2,'QA-REG street 1',now())`, [uuid(), acct.id]);
    await db.query(`insert into "CustomerFavorite"(id,"customerAccountId","tenantId") values ($1,$2,$3)`, [uuid(), acct.id, T]);
    await db.query(`insert into "Notification"(id,title,message,"tenantId","customerAccountId","updatedAt") values ($1,'QA-REG','n',$2,$3,now())`, [uuid(), T, acct.id]);

    const noToken = await client().req('DELETE', '/api/mobile/customer/profile', { password: PASSWORD });
    const wrong = await app.req('DELETE', '/api/mobile/customer/profile', { password: 'not-the-password' }, auth);
    const stillThere = !!(await one(`select 1 from "CustomerAccount" where id=$1`, [acct.id]));
    check('Account deletion', 'No token -> 401; wrong password -> 400 (not 401, so the app keeps the session) and nothing deleted',
      noToken.status === 401 && wrong.status === 400 && stillThere, `noToken=${noToken.status} wrong=${wrong.status} ${wrong.json?.error || ''} kept=${stillThere}`);

    const del = await app.req('DELETE', '/api/mobile/customer/profile', { password: PASSWORD }, auth);
    const left = await one(`select
        (select count(*)::int from "CustomerAccount" where id=$1) accounts,
        (select count(*)::int from "CustomerAddress" where "customerAccountId"=$1) addresses,
        (select count(*)::int from "CustomerFavorite" where "customerAccountId"=$1) favorites,
        (select count(*)::int from "Notification" where "customerAccountId"=$1) notifications`, [acct.id]);
    const kept = await one(`select o."customerAccountId" o_acct, c."customerAccountId" c_acct, c.id c_id
        from "OrderRequest" o left join "Customer" c on c.id = o."customerId" where o.id=$1`, [order.json?.order?.id || null]);
    check('Account deletion', 'App: correct password deletes the account, addresses, favourites and notifications',
      reg.status === 201 || reg.status === 200 ? del.status === 200 && left.accounts + left.addresses + left.favorites + left.notifications === 0 : false,
      `register=${reg.status} delete=${del.status} left=${JSON.stringify(left)}`);
    check('Account deletion', 'The cafe keeps the order and its customer record, unlinked from the deleted account',
      order.status === 201 || order.status === 200 ? !!kept && kept.o_acct === null && !!kept.c_id && kept.c_acct === null : false,
      `order=${order.status} kept=${JSON.stringify(kept)}`);
    const reuse = await app.req('GET', '/api/mobile/customer/profile', undefined, auth);
    const again = await app.req('DELETE', '/api/mobile/customer/profile', { password: PASSWORD }, auth);
    check('Account deletion', 'The deleted account\'s token stops working at once', reuse.status === 401 && again.status === 401, `profile=${reuse.status} deleteAgain=${again.status}`);

    // Website path: cookie session, then the session must be revoked by the deletion.
    const webEmail = `qa-reg-delweb-${uuid().slice(0, 8)}@qa.invalid`;
    await db.query(`insert into "CustomerAccount"(id,email,password,name,"updatedAt") values ($1,$2,$3,'QA-REG Web',now())`, [uuid(), webEmail, hash]);
    const web = client();
    const signedIn = await web.webLogin(webEmail, 'customer-credentials');
    const before = await web.req('GET', '/api/customer/profile');
    const webDel = await web.req('DELETE', '/api/customer/profile', { password: PASSWORD });
    const after = await web.req('GET', '/api/customer/profile');
    const gone = !(await one(`select 1 from "CustomerAccount" where email=$1`, [webEmail]));
    check('Account deletion', 'Website: signed-in customer deletes the account; the session stops working',
      signedIn && before.status === 200 && webDel.status === 200 && gone && after.status === 401,
      `signedIn=${signedIn} before=${before.status} delete=${webDel.status} gone=${gone} after=${after.status}`);
  }

  // ---------------------------------------------------------------- O. public legal pages (Play Store / Razorpay)
  {
    const anon = client();
    const pages = ['/privacy', '/terms', '/refund-policy', '/shipping-policy', '/cookie-policy', '/delete-account', '/contact'];
    const statuses = [];
    for (const p of pages) statuses.push(`${p}=${(await anon.req('GET', p)).status}`);
    check('Legal pages', 'Every policy page opens without signing in', statuses.every((s) => s.endsWith('=200')), statuses.join(' '));
    const footer = (await anon.req('GET', '/')).text;
    check('Legal pages', 'The site footer links to every policy page', pages.every((p) => footer.includes(`href="${p}"`)), '');
  }

  await cleanup(db);
  await db.end();

  console.table(results);
  const failed = results.filter((r) => r.result === 'FAIL').length;
  console.log(failed ? `${failed} FAILED of ${results.length}` : `ALL ${results.length} PASSED`);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });

async function cleanup(db) {
  const tenants = (await db.query(`select id from "Tenant" where name like 'QA-REG%'`)).rows.map((r) => r.id);
  const products = (await db.query(`select id from "Product" where name like 'QA-REG%'`)).rows.map((r) => r.id);
  const txns = (await db.query(`select distinct "transactionId" id from "TransactionItem" where "productId" = any($1)`, [products])).rows.map((r) => r.id);
  await db.query(`delete from "OrderRequest" where "tenantId" = any($1) or id in (select "orderRequestId" from "OrderRequestItem" where "productId" = any($2))`, [tenants, products]);
  await db.query(`delete from "TransactionPayment" where "transactionId" = any($1)`, [txns]);
  await db.query(`delete from "TransactionItem" where "transactionId" = any($1)`, [txns]);
  await db.query(`delete from "Transaction" where id = any($1)`, [txns]);
  await db.query(`delete from "Customer" where email like 'qa-reg-%@qa.invalid' or name like 'QA-REG%'`);
  await db.query(`delete from "CustomerAccount" where email like 'qa-reg-%@qa.invalid'`);
  await db.query(`delete from "Product" where id = any($1)`, [products]);
  await db.query(`delete from "User" where email like 'qa-reg-%@qa.invalid'`);
  await db.query(`delete from "Invoice" where "tenantId" = any($1)`, [tenants]);
  await db.query(`delete from "AuditLog" where "tenantId" = any($1)`, [tenants]);
  await db.query(`delete from "TenantSubscription" where "tenantId" = any($1)`, [tenants]);
  await db.query(`delete from "Tenant" where id = any($1)`, [tenants]);
  await db.query(`delete from "Coupon" where code like 'QAREG%'`);
  await db.query(`delete from "SubscriptionPlan" where name like 'QA-REG%'`);
  await db.query(`delete from "Role" where name like 'QA-REG%'`);
  await db.query(`delete from "Unit" where name like 'QA-REG%'`);
}
