/* SupplyChainPro – data lives in JavaScript objects (saved to localStorage so it survives refresh) */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const rid = () => Math.random().toString(36).slice(2, 10);
const money = n => '$' + Number(n || 0).toLocaleString();
const STATUSES = ['Planned', 'In Progress', 'Pending', 'Completed', 'Delayed'];

/* ---------- Entity config: fields = [key, label, type] ---------- */
const E = {
  suppliers: { title: 'Suppliers', icon: '🏭', f: [['name','Name'],['contact','Contact'],['category','Category'],['rating','Rating','rating'],['lead','Lead time (days)','number'],['status','Status','status']],
    seed: [['Apex Metals','apex@metals.com','Raw materials',5,6,'Completed'],['BlueWave Packaging','sales@bluewave.com','Packaging',4,4,'In Progress'],['Nova Electronics','hello@nova.io','Components',3,12,'Delayed'],['GreenLeaf Foods','team@greenleaf.com','Food',4,3,'Completed']] },
  procurement: { title: 'Procurement', icon: '🧾', f: [['po','PO #'],['supplier','Supplier','supplier'],['item','Item'],['qty','Qty','number'],['cost','Unit cost','money'],['status','Status','status']],
    seed: [['PO-1001','Apex Metals','Steel sheets',200,45,'Completed'],['PO-1002','BlueWave Packaging','Cartons',1500,2,'In Progress'],['PO-1003','Nova Electronics','Circuit boards',300,18,'Pending'],['PO-1004','GreenLeaf Foods','Grain sacks',400,12,'Planned']] },
  inventory: { title: 'Inventory', icon: '📦', f: [['sku','SKU'],['item','Item'],['stock','In stock','number'],['reorder','Reorder level','number'],['warehouse','Warehouse']],
    seed: [['SKU-01','Steel sheets',320,100,'Chennai'],['SKU-02','Cartons',90,200,'Mumbai'],['SKU-03','Circuit boards',45,60,'Bengaluru'],['SKU-04','Grain sacks',500,150,'Chennai']] },
  orders: { title: 'Orders', icon: '🛒', f: [['id','Order #'],['customer','Customer'],['item','Item'],['qty','Qty','number'],['total','Total','money'],['status','Status','status']],
    seed: [['ORD-501','Metro Retail','Cartons',100,450,'In Progress'],['ORD-502','Sunrise Mart','Grain sacks',50,900,'Completed'],['ORD-503','TechHub','Circuit boards',20,1200,'Delayed'],['ORD-504','BuildCo','Steel sheets',40,2400,'Pending']] },
  logistics: { title: 'Logistics & Shipping', icon: '🚚', f: [['id','Shipment #'],['order','Order #'],['carrier','Carrier'],['dest','Destination'],['eta','ETA','date'],['status','Status','status']],
    seed: [['SHP-71','ORD-501','BlueDart','Delhi','2026-12-12','In Progress'],['SHP-72','ORD-502','DTDC','Pune','2026-12-03','Completed'],['SHP-73','ORD-503','FedEx','Hyderabad','2026-12-05','Delayed']] }
};

/* ---------- State & storage ---------- */
const load = k => { try { return JSON.parse(localStorage.getItem(k)); } catch { return null; } };
const store = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
let db = load('scp_db') || Object.fromEntries(Object.entries(E).map(([k, e]) =>
  [k, e.seed.map(r => ({ _id: rid(), ...Object.fromEntries(e.f.map((f, i) => [f[0], r[i]])) }))]));
const save = () => store('scp_db', db);
let state = { q: '', edit: null };
let users = load('scp_users') || [{ name: 'Admin', email: 'admin@scm.com', pass: 'admin123' }];
store('scp_users', users);

/* ---------- Toast ---------- */
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('show'); setTimeout(() => t.classList.remove('show'), 2000); }

/* ---------- Auth ---------- */
let mode = 'login';
document.querySelectorAll('.tab').forEach(b => b.onclick = () => {
  mode = b.dataset.mode;
  document.querySelectorAll('.tab').forEach(x => x.classList.toggle('on', x === b));
  $('#nameRow').hidden = mode === 'login';
  $('#authBtn').textContent = mode === 'login' ? 'Login' : 'Create account';
  $('#authMsg').textContent = '';
});
$('#authForm').onsubmit = e => {
  e.preventDefault();
  const d = Object.fromEntries(new FormData(e.target));
  const msg = $('#authMsg');
  if (mode === 'register') {
    if (users.some(u => u.email === d.email)) return msg.textContent = 'That email is already registered. Log in instead.';
    users.push({ name: d.name || d.email.split('@')[0], email: d.email, pass: d.pass });
    store('scp_users', users);
    toast('Account created');
  }
  const u = users.find(u => u.email === d.email && u.pass === d.pass);
  if (!u) return msg.textContent = 'Email or password is incorrect.';
  sessionStorage.setItem('scp_user', u.name);
  start();
};
$('#logout').onclick = () => { sessionStorage.removeItem('scp_user'); location.hash = ''; $('#app').hidden = true; $('#landing').hidden = false; };

/* ---------- Landing page ---------- */
document.querySelectorAll('[data-go]').forEach(b => b.onclick = () => {
  $('#landing').hidden = true; $('#auth').hidden = false;
  document.querySelector(`.tab[data-mode=${b.dataset.go}]`).click();
});
$('#back').onclick = () => { $('#auth').hidden = true; $('#landing').hidden = false; };

/* ---------- Theme ---------- */
function setTheme(t) { document.documentElement.dataset.theme = t; $('#theme').textContent = t === 'dark' ? '☀️' : '🌙'; store('scp_theme', t); }
$('#theme').onclick = () => setTheme(document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark');
setTheme(load('scp_theme') || 'light');

/* ---------- Navigation ---------- */
const NAV = [['dashboard','📊','Dashboard'], ...Object.entries(E).map(([k, e]) => [k, e.icon, e.title]), ['reports','📈','Analytics & Reports']];
function buildSide() {
  $('#side').innerHTML = NAV.map(([k, i, t]) => `<a href="#${k}" data-k="${k}"><span>${i}</span>${t}</a>`).join('');
}
$('#menuBtn').onclick = () => $('#side').classList.toggle('open');
$('#bell').onclick = () => { location.hash = 'dashboard'; };
window.onhashchange = () => { if (!$('#app').hidden) render(); };

/* ---------- Helpers ---------- */
const bars = (rows, fmt = v => v) => {
  const m = Math.max(...rows.map(r => r[1]), 1);
  return `<div class="bars">${rows.map(r => `<div class="bar"><span>${esc(r[0])}</span><i style="width:${r[1] / m * 100}%"></i><b>${fmt(r[1])}</b></div>`).join('') || '<p class="muted">No data yet.</p>'}</div>`;
};
const count = (arr, key) => STATUSES.map(s => [s, arr.filter(r => r[key] === s).length]);
const spend = () => db.procurement.reduce((a, p) => ((a[p.supplier] = (a[p.supplier] || 0) + p.qty * p.cost), a), {});
const lowStock = () => db.inventory.filter(i => i.stock <= i.reorder);
const alerts = () => [
  ...lowStock().map(i => ['', `Low stock: ${i.item} (${i.stock} left, reorder at ${i.reorder})`]),
  ...db.orders.filter(o => o.status === 'Delayed').map(o => ['bad', `Order ${o.id} for ${o.customer} is delayed`]),
  ...db.logistics.filter(s => s.status === 'Delayed').map(s => ['bad', `Shipment ${s.id} to ${s.dest} is delayed`])
];

/* ---------- Pages ---------- */
function dashboard() {
  const al = alerts();
  const open = db.procurement.filter(p => p.status !== 'Completed').length;
  const kp = [['Suppliers', db.suppliers.length], ['Open purchase orders', open], ['Low-stock items', lowStock().length, lowStock().length], ['Active orders', db.orders.filter(o => o.status !== 'Completed').length],
    ['Shipments in transit', db.logistics.filter(s => s.status === 'In Progress').length], ['Total procurement spend', money(Object.values(spend()).reduce((a, b) => a + b, 0))]];
  return `<h2>Dashboard</h2>
  <div class="kpis">${kp.map(k => `<div class="kpi ${k[2] ? 'bad' : ''}"><span>${k[0]}</span><b>${k[1]}</b></div>`).join('')}</div>
  <div class="grid2">
    <div class="card"><h3>Alerts</h3>${al.map(a => `<div class="alert ${a[0]}">${esc(a[1])}</div>`).join('') || '<div class="alert ok">All clear – no alerts.</div>'}</div>
    <div class="card"><h3>Orders by status</h3>${bars(count(db.orders, 'status'))}</div>
    <div class="card"><h3>Stock vs reorder level</h3>${bars(db.inventory.map(i => [i.item, i.stock]))}</div>
    <div class="card"><h3>Shipments by status</h3>${bars(count(db.logistics, 'status'))}</div>
  </div>`;
}

function cell(v, [, , t]) {
  if (t === 'status') return `<span class="badge ${String(v).toLowerCase().replace(' ', '')}">${esc(v)}</span>`;
  if (t === 'rating') return `<span class="stars" title="${v}/5">${'★'.repeat(v)}${'☆'.repeat(5 - v)}</span>`;
  if (t === 'money') return money(v);
  return esc(v);
}

function crud(k) {
  const e = E[k], q = state.q.toLowerCase();
  const rows = db[k].filter(r => JSON.stringify(r).toLowerCase().includes(q));
  return `<h2>${e.icon} ${e.title}</h2><div class="card">
    <div class="tools"><input id="q" placeholder="Search ${e.title.toLowerCase()}…" value="${esc(state.q)}">
    <button class="btn" onclick="openForm('${k}')">+ Add</button><button class="btn ghost" onclick="csv('${k}')">Export CSV</button></div>
    <div class="tw"><table class="stack"><thead><tr>${e.f.map(f => `<th>${f[1]}</th>`).join('')}<th></th></tr></thead><tbody>
    ${rows.map(r => `<tr>${e.f.map(f => {
      const low = k === 'inventory' && f[0] === 'stock' && r.stock <= r.reorder;
      return `<td data-l="${f[1]}" class="${low ? 'low' : ''}">${cell(r[f[0]], f)}${low ? ' ⚠' : ''}</td>`;
    }).join('')}<td class="act" data-l=""><button title="Edit" onclick="openForm('${k}','${r._id}')">✏️</button><button title="Delete" onclick="del('${k}','${r._id}')">🗑️</button></td></tr>`).join('') || `<tr><td colspan="9">No records found. Use “+ Add” to create one.</td></tr>`}
    </tbody></table></div></div>`;
}

function reports() {
  const sp = Object.entries(spend());
  const avg = db.suppliers.length ? (db.suppliers.reduce((a, s) => a + s.rating, 0) / db.suppliers.length).toFixed(1) : 0;
  return `<h2>Analytics & Reports</h2>
  <div class="kpis"><div class="kpi"><span>Average supplier rating</span><b>${avg} / 5</b></div>
  <div class="kpi"><span>Total order value</span><b>${money(db.orders.reduce((a, o) => a + o.total, 0))}</b></div>
  <div class="kpi"><span>Avg lead time</span><b>${db.suppliers.length ? Math.round(db.suppliers.reduce((a, s) => a + s.lead, 0) / db.suppliers.length) : 0} days</b></div></div>
  <div class="grid2">
    <div class="card"><h3>Supplier performance rating</h3>${bars(db.suppliers.map(s => [s.name, s.rating]), v => v + '★')}</div>
    <div class="card"><h3>Cost analysis (spend by supplier)</h3>${bars(sp, money)}</div>
    <div class="card"><h3>Lead time tracking (days)</h3>${bars(db.suppliers.map(s => [s.name, s.lead]), v => v + 'd')}</div>
    <div class="card"><h3>Procurement by status</h3>${bars(count(db.procurement, 'status'))}</div>
  </div>
  <div class="card noprint"><h3>Export</h3><div class="tools">
    ${Object.keys(E).map(k => `<button class="btn ghost" onclick="csv('${k}')">${E[k].title} CSV</button>`).join('')}
    <button class="btn" onclick="window.print()">Print / Save as PDF</button></div></div>`;
}

/* ---------- Render ---------- */
function render() {
  const k = location.hash.slice(1) || 'dashboard';
  const page = k === 'dashboard' ? dashboard : k === 'reports' ? reports : E[k] ? () => crud(k) : dashboard;
  $('#view').innerHTML = page();
  document.querySelectorAll('#side a').forEach(a => a.classList.toggle('on', a.dataset.k === k));
  $('#side').classList.remove('open');
  $('#badge').textContent = alerts().length;
  const q = $('#q');
  if (q) q.oninput = () => { state.q = q.value; render(); const n = $('#q'); n.focus(); n.setSelectionRange(99, 99); };
  window.scrollTo(0, 0);
}

/* ---------- CRUD form ---------- */
function openForm(k, id) {
  const e = E[k], r = id ? db[k].find(x => x._id === id) : {};
  state.edit = { k, id };
  $('#fTitle').textContent = (id ? 'Edit ' : 'Add ') + e.title;
  const attrs = { rating: 'min=1 max=5', number: 'min=0', money: 'min=0 step=any' };
  $('#fBody').innerHTML = e.f.map(([n, l, t]) => {
    const v = r[n] ?? '';
    let i;
    if (t === 'status') i = `<select name="${n}">${STATUSES.map(s => `<option ${s === v ? 'selected' : ''}>${s}</option>`).join('')}</select>`;
    else if (t === 'supplier') i = `<select name="${n}">${db.suppliers.map(s => `<option ${s.name === v ? 'selected' : ''}>${esc(s.name)}</option>`).join('')}</select>`;
    else i = `<input name="${n}" required value="${esc(v)}" type="${['number','money','rating'].includes(t) ? 'number' : t === 'date' ? 'date' : 'text'}" ${attrs[t] || ''}>`;
    return `<label>${l}${i}</label>`;
  }).join('');
  $('#dlg').showModal();
}
$('#cancel').onclick = () => $('#dlg').close();
$('#entityForm').onsubmit = ev => {
  const { k, id } = state.edit, e = E[k];
  const d = Object.fromEntries(new FormData(ev.target));
  e.f.forEach(([n, , t]) => { if (['number', 'money', 'rating'].includes(t)) d[n] = Number(d[n]); });
  if (id) Object.assign(db[k].find(x => x._id === id), d); else db[k].push({ _id: rid(), ...d });
  save(); render(); toast(id ? 'Changes saved' : 'Record added');
};
function del(k, id) {
  if (!confirm('Delete this record? This cannot be undone.')) return;
  db[k] = db[k].filter(x => x._id !== id);
  save(); render(); toast('Record deleted');
}

/* ---------- CSV export ---------- */
function csv(k) {
  const f = E[k].f, q = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const text = [f.map(x => q(x[1])).join(','), ...db[k].map(r => f.map(x => q(r[x[0]])).join(','))].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  a.download = k + '.csv'; a.click();
  toast('CSV exported');
}

/* ---------- Start ---------- */
function start() {
  $('#auth').hidden = true; $('#landing').hidden = true; $('#app').hidden = false;
  $('#user').textContent = '👤 ' + sessionStorage.getItem('scp_user');
  buildSide(); render();
}
if (sessionStorage.getItem('scp_user')) start(); else $('#landing').hidden = false;
