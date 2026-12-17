import { useState, useEffect } from 'react';
import axios from 'axios';
import { io } from 'socket.io-client';
import { QRCodeCanvas } from 'qrcode.react';
import './App.css';


function App() {const API = 'https://dineflow-server-svig.onrender.com/api';
  const [user, setUser] = useState(() => JSON.parse(localStorage.getItem('df_user') || 'null'));
  const [token, setToken] = useState(() => localStorage.getItem('df_token') || '');
  const [isReg, setIsReg] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'customer', restaurantName: '' });
  const [msg, setMsg] = useState('');

  const [tab, setTab] = useState(() => {
    const savedUser = JSON.parse(localStorage.getItem('df_user') || 'null');
    if (!savedUser) return '';
    return savedUser.role === 'admin' ? 'users' : savedUser.role === 'owner' ? 'sales' : 'menu';
  });

  // Admin states
  const [users, setUsers] = useState([]);
  const [cats, setCats] = useState([]);
  const [catName, setCatName] = useState('');
  const [sales, setSales] = useState(null);
  const [payLogs, setPayLogs] = useState([]);

  // Owner states
  const [menu, setMenu] = useState([]);
  const [menuForm, setMenuForm] = useState({ name: '', category: '', price: '', image: '' });
  const [tables, setTables] = useState([]);
  const [tableForm, setTableForm] = useState({ tableNumber: '', capacity: 4 });
  const [orders, setOrders] = useState([]);
  const [reservations, setReservations] = useState([]);
  const [inventory, setInventory] = useState([]);
  const [invForm, setInvForm] = useState({ itemName: '', quantity: '', unit: 'kg' });

  // Customer states
  const [restId, setRestId] = useState(() => window.location.pathname.split('/')[2] || '');
  const [pubMenu, setPubMenu] = useState([]);
  const [cart, setCart] = useState([]);
  const [tableNo, setTableNo] = useState(() => window.location.pathname.split('/')[3] || 1);
  const [instr, setInstr] = useState('');
  const [resForm, setResForm] = useState({ restaurantId: '', customerName: '', phone: '', date: '', time: '', partySize: 2 });
  const [myOrders, setMyOrders] = useState([]);
  const [myRes, setMyRes] = useState([]);

  const headers = { headers: { Authorization: `Bearer ${token}` } };

  useEffect(() => {
    io('https://dineflow-server-svig.onrender.com');
    socket.on('new-order', () => { if (user?.role === 'owner') loadOwner(); });
    socket.on('order-status-updated', () => {
      if (user?.role === 'owner') loadOwner();
      if (user?.role === 'customer') loadCustomer();
    });
    return () => socket.disconnect();
  }, [user]);

  useEffect(() => {
    if (!token || !user) return;
    if (user.role === 'admin') loadAdmin();
    if (user.role === 'owner') loadOwner();
    if (user.role === 'customer') loadCustomer();
  }, [token, user, tab]);

  const handleAuth = async (e) => {
    e.preventDefault();
    setMsg('');
    try {
      if (isReg) {
        const r = await axios.post(`${API}/auth/register`, form);
        setMsg(r.data.message);
        setIsReg(false);
      } else {
        const r = await axios.post(`${API}/auth/login`, { email: form.email, password: form.password });
        localStorage.setItem('df_token', r.data.token);
        localStorage.setItem('df_user', JSON.stringify(r.data.user));
        setToken(r.data.token);
        setUser(r.data.user);
        const role = r.data.user.role;
        setTab(role === 'admin' ? 'users' : role === 'owner' ? 'sales' : 'menu');
      }
    } catch (err) {
      setMsg('❌ ' + (err.response?.data?.message || err.message));
    }
  };

  const logout = () => {
    localStorage.clear();
    setUser(null);
    setToken('');
    setTab('');
  };

  const loadAdmin = async () => {
    try {
      const [u, c, s, p] = await Promise.all([
        axios.get(`${API}/admin/users`, headers),
        axios.get(`${API}/admin/categories`, headers),
        axios.get(`${API}/admin/reports/sales`, headers),
        axios.get(`${API}/admin/reports/payments`, headers)
      ]);
      setUsers(u.data); setCats(c.data); setSales(s.data); setPayLogs(p.data);
    } catch (e) { console.log(e); }
  };

  const setUserStatus = async (id, status) => {
    await axios.put(`${API}/admin/users/${id}/status`, { status }, headers);
    loadAdmin();
  };

  const addMasterCat = async (e) => {
    e.preventDefault();
    if (!catName) return;
    await axios.post(`${API}/admin/categories`, { name: catName }, headers);
    setCatName(''); loadAdmin();
  };

  const loadOwner = async () => {
    try {
      const [m, t, o, r, inv, s] = await Promise.all([
        axios.get(`${API}/owner/menu`, headers),
        axios.get(`${API}/owner/tables`, headers),
        axios.get(`${API}/owner/orders`, headers),
        axios.get(`${API}/owner/reservations`, headers),
        axios.get(`${API}/owner/inventory`, headers),
        axios.get(`${API}/owner/sales`, headers)
      ]);
      setMenu(m.data); setTables(t.data); setOrders(o.data);
      setReservations(r.data); setInventory(inv.data); setSales(s.data);
    } catch (e) { console.log(e); }
  };

  const addMenuItem = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/owner/menu`, menuForm, headers);
    setMenuForm({ name: '', category: '', price: '', image: '' });
    loadOwner();
  };

  const delMenuItem = async (id) => {
    await axios.delete(`${API}/owner/menu/${id}`, headers);
    loadOwner();
  };

  const addTable = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/owner/tables`, tableForm, headers);
    setTableForm({ tableNumber: '', capacity: 4 });
    loadOwner();
  };

  const updateOrderStatus = async (id, status) => {
    await axios.put(`${API}/owner/orders/${id}/status`, { status }, headers);
    loadOwner();
  };

  const makeBill = async (order) => {
    const subtotal = order.billing?.subtotal || 0;
    const tax = Math.round(subtotal * 0.05);
    const paymentMethod = prompt('Payment Method (Cash/Card/UPI):', 'UPI');
    if (!paymentMethod) return;
    await axios.put(`${API}/owner/orders/${order._id}/bill`, {
      subtotal, tax, serviceCharge: 20, discount: 0, paymentMethod
    }, headers);
    loadOwner();
  };

  const addInv = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/owner/inventory`, invForm, headers);
    setInvForm({ itemName: '', quantity: '', unit: 'kg' });
    loadOwner();
  };

  const updRes = async (id, status) => {
    await axios.put(`${API}/owner/reservations/${id}`, { status }, headers);
    loadOwner();
  };

  const loadCustomer = async () => {
    try {
      const [o, r] = await Promise.all([
        axios.get(`${API}/customer/orders`, headers),
        axios.get(`${API}/customer/reservations`, headers)
      ]);
      setMyOrders(o.data); setMyRes(r.data);
    } catch (e) { console.log(e); }
  };

  const loadPublicMenu = async () => {
    if (!restId) return alert('Restaurant ID పెట్టండి');
    const r = await axios.get(`${API}/customer/menu/${restId}`);
    setPubMenu(r.data.items);
  };

  const addToCart = (item) => {
    const ex = cart.find(c => c.menuItemId === item._id);
    if (ex) {
      setCart(cart.map(c => c.menuItemId === item._id ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { menuItemId: item._id, name: item.name, price: item.price, quantity: 1 }]);
    }
  };

  const placeOrder = async () => {
    if (!restId || cart.length === 0) return alert('Menu ఎంచుకోండి');
    await axios.post(`${API}/customer/orders`, {
      restaurantId: restId, tableNumber: tableNo, items: cart, specialInstructions: instr
    }, headers);
    setCart([]);
    alert('✅ ఆర్డర్ కిచెన్‌కి వెళ్ళింది!');
    loadCustomer();
  };

  const payOrder = async (id) => {
    const method = prompt('Payment Method (Cash/Card/UPI):', 'UPI');
    if (!method) return;
    await axios.put(`${API}/customer/orders/${id}/pay`, { paymentMethod: method }, headers);
    loadCustomer();
  };

  const bookRes = async (e) => {
    e.preventDefault();
    await axios.post(`${API}/customer/reservations`, resForm, headers);
    alert('✅ టేబుల్ రిజర్వ్ అయింది!');
    loadCustomer();
  };

  if (!user) {
    return (
      <div className="auth-container">
        <div className="auth-card">
          <h1>🍽️ DineFlow</h1>
          <p>Smart Restaurant Management Suite</p>
          <h3>{isReg ? 'Register' : 'Login'}</h3>
          {msg && <div className="msg">{msg}</div>}
          <form onSubmit={handleAuth}>
            {isReg && (
              <>
                <input placeholder="Name" required value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} />
                <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  <option value="customer">User (Customer)</option>
                  <option value="owner">Restaurant Owner</option>
                  <option value="admin">Admin</option>
                </select>
                {form.role === 'owner' && (
                  <input placeholder="Restaurant Name" required value={form.restaurantName} onChange={e => setForm({ ...form, restaurantName: e.target.value })} />
                )}
              </>
            )}
            <input type="email" placeholder="Email" required value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} />
            <input type="password" placeholder="Password" required value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} />
            <button type="submit">{isReg ? 'Register' : 'Login'}</button>
          </form>
          <p className="switch" onClick={() => setIsReg(!isReg)}>
            {isReg ? 'ఇప్పటికే ఖాతా ఉందా? Login' : 'కొత్త ఖాతా కావాలా? Register'}
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <header className="topbar">
        <h2>🍽️ DineFlow — <span className="role-badge">{user.role.toUpperCase()}</span></h2>
        <div>
          <span>👤 {user.name}</span>
          <button className="logout" onClick={logout}>Logout</button>
        </div>
      </header>

      {/* ADMIN */}
      {user.role === 'admin' && (
        <div className="container">
          <div className="tabs">
            <button onClick={() => setTab('users')}>👥 Owners & Customers</button>
            <button onClick={() => setTab('cats')}>📂 Master Categories</button>
            <button onClick={() => setTab('reports')}>📊 Global Sales & Payments</button>
          </div>

          {tab === 'users' && (
            <div className="card">
              <h3>Approve / Suspend Users</h3>
              <table>
                <thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th>Action</th></tr></thead>
                <tbody>
                  {users.map(u => (
                    <tr key={u._id}>
                      <td>{u.name}</td><td>{u.email}</td><td>{u.role}</td><td>{u.status}</td>
                      <td>
                        <button className="ok" onClick={() => setUserStatus(u._id, 'approved')}>Approve</button>
                        <button className="danger" onClick={() => setUserStatus(u._id, 'suspended')}>Suspend</button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'cats' && (
            <div className="card">
              <h3>Master Categories</h3>
              <form onSubmit={addMasterCat} className="inline-form">
                <input placeholder="Category Name" value={catName} onChange={e => setCatName(e.target.value)} />
                <button type="submit">Add Category</button>
              </form>
              <ul>{cats.map(c => <li key={c._id}>📌 {c.name}</li>)}</ul>
            </div>
          )}

          {tab === 'reports' && (
            <div className="card">
              <h3>Global Sales Dashboard</h3>
              <p>Total Paid Orders: <b>{sales?.totalOrdersPaid || 0}</b> | Total Revenue: <b>₹{sales?.totalRevenue || 0}</b></p>
              <h4>Platform Payment Logs</h4>
              {payLogs.map((p, i) => (
                <div key={i} className="order-box">KOT: {p.kotNumber} | Method: {p.billing?.paymentMethod} | Total: ₹{p.billing?.total}</div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* OWNER */}
      {user.role === 'owner' && (
        <div className="container">
          <div className="rest-id-box">🏪 Restaurant ID: <code>{user.restaurantId}</code></div>
          <div className="tabs">
            <button onClick={() => setTab('sales')}>📊 Sales</button>
            <button onClick={() => setTab('menu')}>📖 Digital Menu</button>
            <button onClick={() => setTab('tables')}>🪑 Tables</button>
            <button onClick={() => setTab('orders')}>👨‍🍳 Kitchen Orders & Billing</button>
            <button onClick={() => setTab('res')}>📅 Reservations</button>
            <button onClick={() => setTab('inv')}>📦 Inventory</button>
          </div>

          {tab === 'sales' && (
            <div className="card">
              <h3>My Restaurant Sales</h3>
              <p>Total Sales: <b>₹{sales?.totalSales || 0}</b> | Paid Orders: {sales?.paidOrdersCount || 0}</p>
            </div>
          )}

          {tab === 'menu' && (
            <div className="card">
              <h3>Digital Menu</h3>
              <form onSubmit={addMenuItem} className="inline-form">
                <input placeholder="Item Name" required value={menuForm.name} onChange={e => setMenuForm({ ...menuForm, name: e.target.value })} />
                <input placeholder="Category" required value={menuForm.category} onChange={e => setMenuForm({ ...menuForm, category: e.target.value })} />
                <input type="number" placeholder="Price ₹" required value={menuForm.price} onChange={e => setMenuForm({ ...menuForm, price: e.target.value })} />
                <input placeholder="Image URL (ఫుడ్ ఫోటో లింక్)" value={menuForm.image} onChange={e => setMenuForm({ ...menuForm, image: e.target.value })} />
                <button type="submit">Add Item</button>
              </form>
              <table>
                <thead><tr><th>Photo</th><th>Name</th><th>Category</th><th>Price</th><th>Action</th></tr></thead>
                <tbody>
                  {menu.map(m => (
                    <tr key={m._id}>
                      <td>{m.image && <img src={m.image} alt={m.name} style={{ width: '55px', height: '55px', borderRadius: '6px', objectFit: 'cover' }} />}</td>
                      <td>{m.name}</td><td>{m.category}</td><td>₹{m.price}</td>
                      <td><button className="danger" onClick={() => delMenuItem(m._id)}>Delete</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {tab === 'tables' && (
            <div className="card">
              <h3>Tables</h3>
              <form onSubmit={addTable} className="inline-form">
                <input type="number" placeholder="Table Number" required value={tableForm.tableNumber} onChange={e => setTableForm({ ...tableForm, tableNumber: e.target.value })} />
                <input type="number" placeholder="Capacity" required value={tableForm.capacity} onChange={e => setTableForm({ ...tableForm, capacity: e.target.value })} />
                <button type="submit">Add Table</button>
              </form>
              <div>
                {tables.map(t => (
                  <div key={t._id} style={{ marginBottom: '15px', padding: '10px', background: '#0f172a', borderRadius: '8px' }}>
                    <div>Table #{t.tableNumber} — Capacity: {t.capacity} — {t.status}</div>
                    <div style={{ marginTop: '8px', background: '#fff', padding: '8px', display: 'inline-block', borderRadius: '8px' }}>
                      <QRCodeCanvas
                        value={`${window.location.origin}/menu/${user.restaurantId}/${t.tableNumber}`}
                        size={90}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'orders' && (
            <div className="card">
              <h3>Kitchen KOT & Billing</h3>
              {orders.map(o => (
                <div key={o._id} className="order-box">
                  <b>{o.kotNumber}</b> | Table: {o.tableNumber} | Status: <b>{o.status}</b>
                  <div>Items: {o.items?.map(it => `${it.name} x${it.quantity}`).join(', ')}</div>
                  <div>Total: ₹{o.billing?.total} | Payment: {o.billing?.paymentMethod}</div>
                  <div className="btn-row">
                    {['Pending', 'Preparing', 'Ready', 'Served'].map(st => (
                      <button key={st} onClick={() => updateOrderStatus(o._id, st)}>{st}</button>
                    ))}
                    <button className="ok" onClick={() => makeBill(o)}>Generate Bill</button>
                  </div>
                </div>
              ))}
            </div>
          )}

          {tab === 'res' && (
            <div className="card">
              <h3>Reservations</h3>
              {reservations.map(r => (
                <div key={r._id} className="order-box">
                  {r.customerName} ({r.phone}) | {r.date} {r.time} | Party: {r.partySize} | Code: <b>{r.uniqueCode}</b> | {r.status}
                  <button onClick={() => updRes(r._id, 'completed')}>Complete</button>
                </div>
              ))}
            </div>
          )}

          {tab === 'inv' && (
            <div className="card">
              <h3>Inventory</h3>
              <form onSubmit={addInv} className="inline-form">
                <input placeholder="Item Name" required value={invForm.itemName} onChange={e => setInvForm({ ...invForm, itemName: e.target.value })} />
                <input type="number" placeholder="Quantity" required value={invForm.quantity} onChange={e => setInvForm({ ...invForm, quantity: e.target.value })} />
                <input placeholder="Unit" value={invForm.unit} onChange={e => setInvForm({ ...invForm, unit: e.target.value })} />
                <button type="submit">Add Stock</button>
              </form>
              <ul>{inventory.map(i => <li key={i._id}>{i.itemName}: {i.quantity} {i.unit}</li>)}</ul>
            </div>
          )}
        </div>
      )}

      {/* CUSTOMER */}
      {user.role === 'customer' && (
        <div className="container">
          <div className="tabs">
            <button onClick={() => setTab('menu')}>📖 Menu & Cart</button>
            <button onClick={() => setTab('res')}>📅 Reserve Table</button>
            <button onClick={() => setTab('orders')}>🧾 My Orders & Invoices</button>
          </div>

          {tab === 'menu' && (
            <div className="card">
              <h3>Browse Menu</h3>
              <div className="inline-form">
                <input placeholder="Enter Restaurant ID" value={restId} onChange={e => setRestId(e.target.value)} />
                <button onClick={loadPublicMenu}>Load Menu</button>
              </div>
              <div className="menu-grid">
                {pubMenu.map(item => (
                  <div key={item._id} className="menu-item">
                    {item.image && <img src={item.image} alt={item.name} className="menu-img" />}
                    <h4>{item.name}</h4>
                    <p>{item.category} — ₹{item.price}</p>
                    <button onClick={() => addToCart(item)}>+ Add to Cart</button>
                  </div>
                ))}
              </div>
              {cart.length > 0 && (
                <div className="cart-box">
                  <h4>🛒 Cart</h4>
                  {cart.map((c, i) => <div key={i}>{c.name} x {c.quantity} — ₹{c.price * c.quantity}</div>)}
                  <input type="
                  number" placeholder="Table Number" value={tableNo} onChange={e => setTableNo(e.target.value)} />
                  <input placeholder="Special Instructions" value={instr} onChange={e => setInstr(e.target.value)} />
                  <button className="ok" onClick={placeOrder}>Place Order to Kitchen</button>
                </div>
              )}
            </div>
          )}

          {tab === 'res' && (
            <div className="card">
              <h3>Book Table</h3>
              <form onSubmit={bookRes} className="inline-form">
                <input placeholder="Restaurant ID" required value={resForm.restaurantId} onChange={e => setResForm({ ...resForm, restaurantId: e.target.value })} />
                <input placeholder="Name" required value={resForm.customerName} onChange={e => setResForm({ ...resForm, customerName: e.target.value })} />
                <input placeholder="Phone" required value={resForm.phone} onChange={e => setResForm({ ...resForm, phone: e.target.value })} />
                <input type="date" required value={resForm.date} onChange={e => setResForm({ ...resForm, date: e.target.value })} />
                <input type="time" required value={resForm.time} onChange={e => setResForm({ ...resForm, time: e.target.value })} />
                <input type="number" placeholder="Party Size" required value={resForm.partySize} onChange={e => setResForm({ ...resForm, partySize: e.target.value })} />
                <button type="submit">Reserve Table</button>
              </form>
              <h4>My Reservations</h4>
              {myRes.map(r => (
                <div key={r._id} className="order-box">Code: <b>{r.uniqueCode}</b> | {r.date} {r.time} | {r.status}</div>
              ))}
            </div>
          )}

          {tab === 'orders' && (
            <div className="card">
              <h3>My Orders & Invoices</h3>
              {myOrders.map(o => (
                <div key={o._id} className="order-box">
                  <b>{o.kotNumber}</b> | Status: <b>{o.status}</b> | Total: ₹{o.billing?.total} | Payment: {o.billing?.paymentMethod}
                  <div>Items: {o.items?.map(it => `${it.name} x${it.quantity}`).join(', ')}</div>
                  {o.billing?.paymentMethod === 'Not Paid' ? (
                    <button className="ok" onClick={() => payOrder(o._id)}>Pay Online</button>
                  ) : (
                    <div className="invoice">🧾 Invoice Paid: ₹{o.billing.total} via {o.billing.paymentMethod}</div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default App;