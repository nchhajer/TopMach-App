
import React, { useState, useEffect, useRef } from 'react';
import { User, Machine, Order, OrderStatus, AppConfig, DealerInfo, Role, Notification, CartItem } from './types';
import { INITIAL_MACHINES, INITIAL_CONFIG, ICONS } from './constants';
import { storage } from './services/storage';
import Layout from './components/Layout';

const App: React.FC = () => {
  const [user, setUser] = useState<User | null>(null);
  const [machines, setMachines] = useState<Machine[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [cart, setCart] = useState<CartItem[]>([]);
  const [config, setConfig] = useState<AppConfig>(INITIAL_CONFIG);
  const [activeTab, setActiveTab] = useState('catalog');
  const [isLoading, setIsLoading] = useState(true);
  
  // File Upload Ref
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [currentOrderForUpload, setCurrentOrderForUpload] = useState<string | null>(null);

  // Login State
  const [loginForm, setLoginForm] = useState({ username: '', password: '' });
  const [loginError, setLoginError] = useState('');

  // Hydrate from Storage
  useEffect(() => {
    const initData = async () => {
      setIsLoading(true);
      const storedConfig = storage.getConfig();
      if (storedConfig) setConfig(storedConfig);

      const endpoint = storedConfig?.apiEndpoint;
      const [storedMachines, storedOrders, storedUsers, storedNotes] = await Promise.all([
        storage.getMachines(endpoint),
        storage.getOrders(endpoint),
        Promise.resolve(storage.getUsers()),
        Promise.resolve(storage.getNotifications())
      ]);

      if (storedMachines.length > 0) {
        setMachines(storedMachines);
      } else {
        setMachines(INITIAL_MACHINES);
        await storage.saveMachines(INITIAL_MACHINES, endpoint);
      }

      setOrders(storedOrders);
      setNotifications(storedNotes);

      if (storedUsers.length === 0) {
        const defaultUsers: User[] = [
          { id: '1', username: 'admin', role: 'ADMIN' },
          { id: '2', username: 'dealer1', role: 'DEALER', dealerInfo: {
            companyName: 'Bharat Construction',
            gstNumber: '27AAACB1234F1Z1',
            billingAddress: 'Mumbai, MH',
            deliveryAddress: 'Pune, MH',
            contactNumber: '9876543210',
            dispatchCity: 'Nagpur'
          }}
        ];
        storage.saveUsers(defaultUsers);
      }
      setIsLoading(false);
    };

    initData();
  }, []);

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const storedUsers = storage.getUsers();
    const foundUser = storedUsers.find(u => u.username === loginForm.username.toLowerCase());
    
    const isValid = (foundUser?.role === 'ADMIN' && loginForm.password === 'admin') || 
                    (foundUser?.role === 'DEALER' && loginForm.password === 'pass');

    if (foundUser && isValid) {
      setUser(foundUser);
      setActiveTab(foundUser.role === 'ADMIN' ? 'admin_orders' : 'catalog');
      setLoginError('');
    } else {
      setLoginError('Invalid username or password.');
    }
  };

  const handleLogout = () => {
    setUser(null);
    setCart([]);
    setLoginForm({ username: '', password: '' });
  };

  const addToCart = (machine: Machine) => {
    const existing = cart.find(item => item.machineId === machine.id);
    if (existing) {
      setCart(cart.map(item => item.machineId === machine.id ? { ...item, quantity: item.quantity + 1 } : item));
    } else {
      setCart([...cart, { 
        machineId: machine.id, 
        modelName: machine.modelName, 
        category: machine.category, 
        price: machine.price, 
        quantity: 1,
        imageUrl: machine.imageUrl
      }]);
    }
  };

  const updateCartQuantity = (machineId: string, quantity: number) => {
    if (quantity < 1) return;
    setCart(cart.map(item => item.machineId === machineId ? { ...item, quantity } : item));
  };

  const removeFromCart = (machineId: string) => {
    setCart(cart.filter(item => item.machineId !== machineId));
  };

  const sendEmailNotification = (to: string, subject: string, body: string) => {
    console.log(`Email sent to ${to}: ${subject} - ${body}`);
    // In a real app, you'd use EmailJS or a backend here.
  };

  const checkout = async () => {
    if (!user || user.role !== 'DEALER' || !user.dealerInfo) return;
    if (!user.dealerInfo.dispatchCity) {
      alert('Action Required: Please set your "Dispatch City" in Profile before checking out.');
      setActiveTab('profile');
      return;
    }

    const newOrders: Order[] = cart.map(item => ({
      id: `ORD-${Math.random().toString(36).substr(2, 6).toUpperCase()}`,
      dealerId: user.id,
      dealerName: user.dealerInfo?.companyName || user.username,
      machineId: item.machineId,
      modelName: item.modelName,
      category: item.category,
      quantity: item.quantity,
      priceAtOrder: item.price,
      status: OrderStatus.PENDING,
      timestamp: new Date().toISOString(),
      dispatchCity: user.dealerInfo!.dispatchCity
    }));

    const updatedOrders = [...orders, ...newOrders];
    setOrders(updatedOrders);
    await storage.saveOrders(updatedOrders, config.apiEndpoint);
    setCart([]);
    setActiveTab('my_orders');
    sendEmailNotification('admin@topmach.in', 'New Order Placed', `Dealer ${user.username} placed ${newOrders.length} orders.`);
  };

  const updateOrderStatus = async (orderId: string, status: OrderStatus, reason?: string) => {
    const order = orders.find(o => o.id === orderId);
    if (!order) return;

    const updatedOrders = orders.map(o => o.id === orderId ? { ...o, status, rejectionReason: reason } : o);
    setOrders(updatedOrders);
    await storage.saveOrders(updatedOrders, config.apiEndpoint);

    const newNote: Notification = {
      id: Date.now().toString(),
      userId: order.dealerId,
      message: `Order ${orderId} has been ${status.toLowerCase()}.${reason ? ' Remark: ' + reason : ''}`,
      timestamp: new Date().toISOString(),
      read: false,
      orderId: order.id
    };

    const updatedNotes = [...notifications, newNote];
    setNotifications(updatedNotes);
    storage.saveNotifications(updatedNotes);
    sendEmailNotification(order.dealerId, 'Order Status Updated', `Your order ${orderId} is now ${status}.`);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !currentOrderForUpload) return;

    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64String = reader.result as string;
      const updatedOrders = orders.map(o => 
        o.id === currentOrderForUpload ? { ...o, status: OrderStatus.PAID, receiptUrl: base64String } : o
      );
      setOrders(updatedOrders);
      await storage.saveOrders(updatedOrders, config.apiEndpoint);
      alert('Receipt attached successfully!');
      setCurrentOrderForUpload(null);
    };
    reader.readAsDataURL(file);
  };

  const markNotificationsRead = () => {
    if (!user) return;
    const updated = notifications.map(n => n.userId === user.id ? { ...n, read: true } : n);
    setNotifications(updated);
    storage.saveNotifications(updated);
  };

  if (isLoading) return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-white">
      <div className="w-12 h-12 border-4 border-orange-500 border-t-transparent rounded-full animate-spin"></div>
    </div>
  );

  const unreadCount = user ? notifications.filter(n => n.userId === user.id && !n.read).length : 0;

  return (
    <>
      <Layout 
        user={user} config={config} activeTab={activeTab} 
        setActiveTab={(t) => { setActiveTab(t); if (t === 'notifications') markNotificationsRead(); }}
        onLogout={handleLogout} unreadCount={unreadCount} cartCount={cart.length}
      >
        {activeTab === 'catalog' && <CatalogView machines={machines} onAddToCart={addToCart} />}
        {activeTab === 'cart' && <CartView cart={cart} onUpdateQty={updateCartQuantity} onRemove={removeFromCart} onCheckout={checkout} />}
        {activeTab === 'my_orders' && (
          <OrdersView orders={orders.filter(o => o.dealerId === user?.id)} onUploadRequest={(id) => {
            setCurrentOrderForUpload(id);
            fileInputRef.current?.click();
          }} />
        )}
        {activeTab === 'profile' && (
          <ProfileView info={user?.dealerInfo} onSave={(info) => {
            if (!user) return;
            const updatedUser = { ...user, dealerInfo: info };
            setUser(updatedUser);
            storage.saveUsers(storage.getUsers().map(u => u.id === user.id ? updatedUser : u));
            alert('Profile Saved.');
          }} />
        )}
        {activeTab === 'notifications' && <NotificationsView notes={notifications.filter(n => n.userId === user?.id)} />}
        {activeTab === 'admin_orders' && <AdminOrdersView orders={orders} onUpdateStatus={updateOrderStatus} onExport={() => storage.exportOrdersToCSV(orders)} />}
        {activeTab === 'admin_inventory' && (
          <AdminInventoryView machines={machines} onSave={async (m) => {
            const isNew = !machines.find(item => item.id === m.id);
            const updated = isNew ? [...machines, m] : machines.map(item => item.id === m.id ? m : item);
            setMachines(updated); 
            await storage.saveMachines(updated, config.apiEndpoint);
          }} onDelete={async (id) => {
            const updated = machines.filter(m => m.id !== id);
            setMachines(updated); 
            await storage.saveMachines(updated, config.apiEndpoint);
          }} />
        )}
        {activeTab === 'admin_settings' && <AdminSettingsView config={config} onSave={(c) => { setConfig(c); storage.saveConfig(c); alert('Settings Applied'); }} />}
      </Layout>

      <input type="file" ref={fileInputRef} className="hidden" accept="image/*,.pdf" onChange={handleFileUpload} />

      {!user && (
        <div className="fixed inset-0 flex items-center justify-center bg-gray-100 p-6 z-40">
          <div className="bg-white p-10 rounded-3xl shadow-2xl max-w-md w-full border border-gray-100">
            <div className="flex flex-col items-center mb-10">
              <img src={config.logoUrl} alt="Logo" className="w-16 h-16 rounded-2xl object-cover mb-4" />
              <h1 className="text-2xl font-black text-gray-900">{config.companyName}</h1>
              <p className="text-gray-400 text-sm">Official Dealer Login</p>
            </div>
            <form onSubmit={handleLogin} className="space-y-4">
              <input className="w-full p-4 border rounded-2xl outline-none focus:ring-2 ring-orange-500" placeholder="Username" value={loginForm.username} onChange={e => setLoginForm({...loginForm, username: e.target.value})} />
              <input type="password" className="w-full p-4 border rounded-2xl outline-none focus:ring-2 ring-orange-500" placeholder="Password" value={loginForm.password} onChange={e => setLoginForm({...loginForm, password: e.target.value})} />
              {loginError && <p className="text-red-500 text-xs text-center">{loginError}</p>}
              <button className="w-full bg-gray-900 text-white font-bold py-4 rounded-2xl hover:bg-orange-600 transition-all">Secure Login</button>
            </form>
          </div>
        </div>
      )}
    </>
  );
};

// --- Child Views (Condensed for brevity but functional) ---

const CatalogView: React.FC<{ machines: Machine[], onAddToCart: (m: Machine) => void }> = ({ machines, onAddToCart }) => {
  const cats = Array.from(new Set(machines.map(m => m.category)));
  return (
    <div className="space-y-8">
      {cats.map(c => (
        <div key={c}>
          <h3 className="text-xs font-black text-gray-400 uppercase tracking-widest mb-4 border-b pb-2">{c}</h3>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {machines.filter(m => m.category === c).map(m => (
              <div key={m.id} className="bg-white rounded-3xl overflow-hidden border border-gray-100 shadow-sm group">
                <div className="h-48 overflow-hidden relative">
                  <img src={m.imageUrl} className="w-full h-full object-cover group-hover:scale-110 transition-transform" />
                  <div className="absolute top-3 right-3 bg-white/90 px-3 py-1 rounded-full text-xs font-black text-orange-600">₹{m.price.toLocaleString('en-IN')}</div>
                </div>
                <div className="p-5">
                  <h4 className="font-bold text-gray-900">{m.modelName}</h4>
                  <p className="text-xs text-gray-500 mb-4 h-8 overflow-hidden">{m.specification}</p>
                  <button onClick={() => { onAddToCart(m); alert('Added!'); }} className="w-full bg-gray-900 text-white py-3 rounded-xl text-sm font-bold hover:bg-orange-600 transition-colors">Add to Order</button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
};

const CartView: React.FC<{ cart: CartItem[], onUpdateQty: (id: string, q: number) => void, onRemove: (id: string) => void, onCheckout: () => void }> = ({ cart, onUpdateQty, onRemove, onCheckout }) => (
  <div className="max-w-2xl mx-auto bg-white p-8 rounded-3xl shadow-sm border">
    <h2 className="text-2xl font-black mb-6">Your Cart ({cart.length})</h2>
    {cart.length === 0 ? <p className="text-gray-400">Cart is empty.</p> : (
      <>
        <div className="divide-y mb-8">
          {cart.map(item => (
            <div key={item.machineId} className="py-4 flex items-center justify-between">
              <div>
                <p className="font-bold">{item.modelName}</p>
                <p className="text-xs text-gray-500">₹{item.price.toLocaleString()}</p>
              </div>
              <div className="flex items-center space-x-3">
                 <button onClick={() => onUpdateQty(item.machineId, item.quantity - 1)} className="p-1 px-2 bg-gray-100 rounded">-</button>
                 <span className="font-bold">{item.quantity}</span>
                 <button onClick={() => onUpdateQty(item.machineId, item.quantity + 1)} className="p-1 px-2 bg-gray-100 rounded">+</button>
                 <button onClick={() => onRemove(item.machineId)} className="text-red-500 ml-2">{ICONS.X}</button>
              </div>
            </div>
          ))}
        </div>
        <button onClick={onCheckout} className="w-full bg-orange-600 text-white py-4 rounded-2xl font-black">Confirm Order</button>
      </>
    )}
  </div>
);

const OrdersView: React.FC<{ orders: Order[], onUploadRequest: (id: string) => void }> = ({ orders, onUploadRequest }) => (
  <div className="space-y-4">
    <h2 className="text-2xl font-black">My Orders</h2>
    {orders.map(o => (
      <div key={o.id} className="bg-white p-5 rounded-2xl border flex items-center justify-between">
        <div>
          <div className="flex items-center space-x-2">
            <span className="text-[10px] bg-gray-100 px-2 py-0.5 rounded font-bold">{o.id}</span>
            <p className="font-bold">{o.modelName}</p>
          </div>
          <p className="text-xs text-gray-400">{new Date(o.timestamp).toLocaleDateString()}</p>
        </div>
        <div className="flex items-center space-x-4">
           <span className={`text-[10px] font-black uppercase ${o.status === 'ACCEPTED' ? 'text-blue-600' : o.status === 'PAID' ? 'text-green-600' : 'text-gray-400'}`}>{o.status}</span>
           {o.status === 'ACCEPTED' && <button onClick={() => onUploadRequest(o.id)} className="bg-gray-900 text-white text-[10px] px-3 py-2 rounded-lg font-bold">Attach Payment</button>}
           {o.receiptUrl && <div className="text-green-600">{ICONS.Check}</div>}
        </div>
      </div>
    ))}
  </div>
);

const ProfileView: React.FC<{ info?: DealerInfo, onSave: (i: DealerInfo) => void }> = ({ info, onSave }) => {
  const [data, setData] = useState(info || { companyName: '', gstNumber: '', billingAddress: '', deliveryAddress: '', contactNumber: '', dispatchCity: '' });
  return (
    <div className="max-w-xl mx-auto bg-white p-8 rounded-3xl border shadow-sm space-y-4">
      <h2 className="text-2xl font-black mb-4">Business Details</h2>
      <input className="w-full p-4 border rounded-xl" placeholder="Company Name" value={data.companyName} onChange={e => setData({...data, companyName: e.target.value})} />
      <input className="w-full p-4 border rounded-xl" placeholder="GST Number" value={data.gstNumber} onChange={e => setData({...data, gstNumber: e.target.value})} />
      <input className="w-full p-4 border rounded-xl" placeholder="Dispatch City (e.g. Pune)" value={data.dispatchCity} onChange={e => setData({...data, dispatchCity: e.target.value})} />
      <textarea className="w-full p-4 border rounded-xl" placeholder="Delivery Address" value={data.deliveryAddress} onChange={e => setData({...data, deliveryAddress: e.target.value})} />
      <button onClick={() => onSave(data)} className="w-full bg-gray-900 text-white py-4 rounded-xl font-bold">Update Profile</button>
    </div>
  );
};

const AdminOrdersView: React.FC<{ orders: Order[], onUpdateStatus: (id: string, s: OrderStatus, r?: string) => void, onExport: () => void }> = ({ orders, onUpdateStatus, onExport }) => (
  <div className="space-y-6">
    <div className="flex justify-between items-center">
      <h2 className="text-2xl font-black">Manage Orders</h2>
      <button onClick={onExport} className="bg-green-600 text-white px-4 py-2 rounded-xl text-xs font-bold">{ICONS.Download} Export CSV</button>
    </div>
    <div className="bg-white rounded-2xl border overflow-hidden">
      <table className="w-full text-left text-sm">
        <thead className="bg-gray-50 text-[10px] uppercase font-black text-gray-400">
          <tr><th className="p-4">Dealer</th><th className="p-4">Item</th><th className="p-4">City</th><th className="p-4">Action</th></tr>
        </thead>
        <tbody className="divide-y">
          {orders.map(o => (
            <tr key={o.id}>
              <td className="p-4 font-bold">{o.dealerName}</td>
              <td className="p-4">{o.modelName} x{o.quantity}</td>
              <td className="p-4">{o.dispatchCity}</td>
              <td className="p-4">
                {o.status === 'PENDING' ? (
                  <div className="flex space-x-2">
                    <button onClick={() => onUpdateStatus(o.id, OrderStatus.ACCEPTED)} className="p-2 bg-blue-50 text-blue-600 rounded">Approve</button>
                    <button onClick={() => onUpdateStatus(o.id, OrderStatus.REJECTED, 'Out of stock')} className="p-2 bg-red-50 text-red-600 rounded">Reject</button>
                  </div>
                ) : (
                  <div className="flex items-center space-x-2">
                    <span className="text-[10px] font-black">{o.status}</span>
                    {o.receiptUrl && <a href={o.receiptUrl} target="_blank" className="text-blue-500 underline text-[10px]">View Payment</a>}
                  </div>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  </div>
);

const NotificationsView: React.FC<{ notes: Notification[] }> = ({ notes }) => (
  <div className="max-w-xl mx-auto space-y-4">
    <h2 className="text-2xl font-black">Alerts</h2>
    {notes.map(n => (
      <div key={n.id} className={`p-4 rounded-xl border ${n.read ? 'bg-white opacity-60' : 'bg-orange-50 border-orange-200 font-bold'}`}>
        {n.message}
      </div>
    ))}
  </div>
);

const AdminInventoryView: React.FC<{ machines: Machine[], onSave: (m: Machine) => void, onDelete: (id: string) => void }> = ({ machines, onSave, onDelete }) => {
  const [editing, setEditing] = useState<Machine | null>(null);
  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <h2 className="text-2xl font-black">Inventory</h2>
        <button onClick={() => setEditing({ id: Date.now().toString(), modelName: '', category: '', price: 0, specification: '', imageUrl: 'https://picsum.photos/seed/new/400' })} className="bg-gray-900 text-white px-4 py-2 rounded-xl text-xs font-bold">Add Item</button>
      </div>
      {editing && (
        <div className="bg-white p-6 rounded-2xl border shadow-lg space-y-4 mb-6">
          <input className="w-full p-3 border rounded-lg" placeholder="Model Name" value={editing.modelName} onChange={e => setEditing({...editing, modelName: e.target.value})} />
          <input className="w-full p-3 border rounded-lg" placeholder="Category" value={editing.category} onChange={e => setEditing({...editing, category: e.target.value})} />
          <input className="w-full p-3 border rounded-lg" type="number" placeholder="Price" value={editing.price} onChange={e => setEditing({...editing, price: Number(e.target.value)})} />
          <input className="w-full p-3 border rounded-lg" placeholder="Image URL" value={editing.imageUrl} onChange={e => setEditing({...editing, imageUrl: e.target.value})} />
          <div className="flex space-x-2">
            <button onClick={() => onSave(editing)} className="flex-1 bg-green-600 text-white py-2 rounded-lg font-bold">Save</button>
            <button onClick={() => setEditing(null)} className="flex-1 bg-gray-100 py-2 rounded-lg font-bold">Cancel</button>
          </div>
        </div>
      )}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {machines.map(m => (
          <div key={m.id} className="bg-white p-4 rounded-xl border text-center">
            <img src={m.imageUrl} className="w-full h-24 object-cover rounded-lg mb-2" />
            <p className="font-bold text-sm">{m.modelName}</p>
            <div className="flex justify-center space-x-2 mt-2">
              <button onClick={() => setEditing(m)} className="text-blue-500 text-xs">{ICONS.Settings}</button>
              <button onClick={() => onDelete(m.id)} className="text-red-500 text-xs">{ICONS.X}</button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const AdminSettingsView: React.FC<{ config: AppConfig, onSave: (c: AppConfig) => void }> = ({ config, onSave }) => {
  const [val, setVal] = useState(config);
  return (
    <div className="max-w-xl mx-auto bg-white p-8 rounded-3xl border shadow-sm space-y-4">
      <h2 className="text-2xl font-black mb-4">System Branding</h2>
      <input className="w-full p-4 border rounded-xl" placeholder="Company Name" value={val.companyName} onChange={e => setVal({...val, companyName: e.target.value})} />
      <input className="w-full p-4 border rounded-xl" placeholder="Logo URL" value={val.logoUrl} onChange={e => setVal({...val, logoUrl: e.target.value})} />
      <input className="w-full p-4 border rounded-xl" placeholder="Excel API Endpoint" value={val.apiEndpoint || ''} onChange={e => setVal({...val, apiEndpoint: e.target.value})} />
      <button onClick={() => onSave(val)} className="w-full bg-gray-900 text-white py-4 rounded-xl font-bold">Save Settings</button>
    </div>
  );
};

export default App;
