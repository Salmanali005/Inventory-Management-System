// frontend/src/pages/Returns.jsx
import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, X, AlertCircle, CheckCircle, Package, RefreshCw, DollarSign } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { returnService, orderService } from '../services';

const StatusBadge = ({ status }) => {
  const map = {
    pending: { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-800 dark:text-yellow-300', icon: AlertCircle },
    approved: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-800 dark:text-green-300', icon: CheckCircle },
    rejected: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-800 dark:text-red-300', icon: X },
    completed: { bg: 'bg-blue-100 dark:bg-blue-900/30', text: 'text-blue-800 dark:text-blue-300', icon: RefreshCw },
  };
  const style = map[status?.toLowerCase()] || map.pending;
  const Icon = style.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
      <Icon className="h-3 w-3" />
      {status || 'Pending'}
    </span>
  );
};

const REASON_OPTIONS = ['Defective / Damaged', 'Wrong item received', 'Item not as described', 'Changed mind', 'Duplicate order', 'Late delivery', 'Other'];

export default function Returns() {
  const [returns, setReturns] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ orderId: '', productId: '', quantity: '', reason: '' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [orderItems, setOrderItems] = useState([]);
  const [itemsLoading, setItemsLoading] = useState(false);
  const [alreadyReturnedMap, setAlreadyReturnedMap] = useState({});

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [returnsRes, ordersRes] = await Promise.all([returnService.getAll(), orderService.getAll({ limit: 100 })]);
      setReturns(returnsRes?.data || []);
      setOrders(ordersRes?.data || []);
    } catch (err) {
      console.error(err);
      setReturns([]);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const handleOrderChange = async (orderId) => {
    setFormData({ orderId, productId: '', quantity: '', reason: '' });
    setOrderItems([]);
    setAlreadyReturnedMap({});
    if (!orderId) return;

    setItemsLoading(true);
    try {
      const res = await orderService.getById(orderId);
      const items = res?.items || res?.OrderItems || [];
      setOrderItems(items);
      
      const returnsRes = await returnService.getAll();
      const allReturns = returnsRes?.data || [];
      const returnedMap = {};
      allReturns.forEach(r => {
        if (r.OrderID === parseInt(orderId)) {
          returnedMap[r.ProductID] = (returnedMap[r.ProductID] || 0) + (parseInt(r.Quantity) || 0);
        }
      });
      setAlreadyReturnedMap(returnedMap);
    } catch (err) {
      console.error(err);
    } finally {
      setItemsLoading(false);
    }
  };

  const handleProductSelect = (productId) => {
    const item = orderItems.find(i => String(i.ProductID) === String(productId));
    const unitPrice = item?.UnitPrice || 0;
    const orderedQty = item?.Quantity || 1;
    const alreadyReturned = alreadyReturnedMap[productId] || 0;
    const maxReturnable = orderedQty - alreadyReturned;
    setFormData(prev => ({
      ...prev,
      productId,
      quantity: String(maxReturnable > 0 ? 1 : 0),
      refundAmount: (unitPrice * (maxReturnable > 0 ? 1 : 0)).toFixed(2)
    }));
  };

  const handleQuantityChange = (val) => {
    const qty = parseInt(val) || 0;
    const item = orderItems.find(i => String(i.ProductID) === String(formData.productId));
    const unitPrice = item?.UnitPrice || 0;
    const orderedQty = item?.Quantity || 0;
    const alreadyReturned = alreadyReturnedMap[formData.productId] || 0;
    const maxReturnable = orderedQty - alreadyReturned;
    const validQty = Math.min(qty, maxReturnable);
    setFormData(prev => ({
      ...prev,
      quantity: val,
      refundAmount: (unitPrice * validQty).toFixed(2)
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!formData.orderId) { setFormError('Please select an order.'); return; }
    if (!formData.productId) { setFormError('Please select a product.'); return; }
    if (!formData.quantity || parseInt(formData.quantity) <= 0) { setFormError('Quantity must be greater than 0.'); return; }
    if (!formData.reason) { setFormError('Please provide a reason.'); return; }

    const selectedItem = orderItems.find(i => String(i.ProductID) === String(formData.productId));
    const orderedQty = selectedItem?.Quantity || 0;
    const alreadyReturned = alreadyReturnedMap[formData.productId] || 0;
    const remainingReturnable = orderedQty - alreadyReturned;
    const requestedQty = parseInt(formData.quantity);

    if (requestedQty > remainingReturnable) {
      setFormError(`Cannot return more than ${remainingReturnable} items.`);
      return;
    }

    setSaving(true);
    try {
      await returnService.create({
        orderId: parseInt(formData.orderId),
        productId: parseInt(formData.productId),
        quantity: requestedQty,
        reason: formData.reason
      });
      setShowModal(false);
      setFormData({ orderId: '', productId: '', quantity: '', reason: '' });
      fetchAll();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to create return.');
    } finally {
      setSaving(false);
    }
  };

  const filtered = returns.filter(r => {
    const term = search.toLowerCase();
    return String(r.ReturnID || '').includes(term) ||
           String(r.OrderID || '').includes(term) ||
           (r.ProductName || '').toLowerCase().includes(term);
  });

  const totalRefunded = returns.reduce((s, r) => s + parseFloat(r.RefundAmount || 0), 0);
  const formatDate = (d) => d ? new Date(d).toLocaleDateString() : '—';

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Returns</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{returns.length} returns • Total refunded: ${totalRefunded.toFixed(2)}</p>
        </div>
        <Button onClick={() => setShowModal(true)}><Plus className="h-4 w-4 mr-2" />New Return</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Returns', value: returns.length, color: 'text-blue-600' },
          { label: 'Total Refunded', value: `$${totalRefunded.toFixed(2)}`, color: 'text-green-600' },
          { label: 'Pending', value: returns.filter(r => (r.Status || 'pending').toLowerCase() === 'pending').length, color: 'text-yellow-600' },
          { label: 'Completed', value: returns.filter(r => (r.Status || '').toLowerCase() === 'completed').length, color: 'text-purple-600' },
        ].map(s => (
          <Card key={s.label}>
            <CardContent className="pt-4 pb-4">
              <p className="text-sm text-gray-500 dark:text-gray-400">{s.label}</p>
              <p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <CardTitle>Return History</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input placeholder="Search by order, product…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" /></div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500 dark:text-gray-400"><RefreshCw className="h-10 w-10 mx-auto mb-3 opacity-30" />No returns recorded yet.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Return ID</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Order #</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Product</th>
                    <th className="px-4 py-3 text-center font-medium text-gray-600 dark:text-gray-400">Qty</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Reason</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Refund</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((ret, idx) => (
                    <tr key={ret.ReturnID || idx} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/30">
                      <td className="px-4 py-3 text-gray-400 text-xs">{ret.ReturnID}</td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">#{ret.OrderID}</td>
                      <td className="px-4 py-3"><div className="flex items-center gap-1.5"><Package className="h-3.5 w-3.5 text-gray-400" />{ret.ProductName}</div></td>
                      <td className="px-4 py-3 text-center"><span className="inline-flex items-center justify-center w-6 h-6 rounded-full bg-gray-100 dark:bg-gray-800 text-xs font-medium">{ret.Quantity}</span></td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 max-w-[160px] truncate">{ret.Reason}</td>
                      <td className="px-4 py-3 font-semibold text-green-600 dark:text-green-400">${parseFloat(ret.RefundAmount || 0).toFixed(2)}</td>
                      <td className="px-4 py-3 text-gray-500 dark:text-gray-400 text-xs">{formatDate(ret.ReturnDate)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-md max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-800 sticky top-0 bg-white dark:bg-gray-900">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">New Return</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-sm px-4 py-2 rounded-lg">{formError}</div>}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Order</label>
                <select className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800" value={formData.orderId} onChange={e => handleOrderChange(e.target.value)}>
                  <option value="">Select an order…</option>
                  {orders.map(order => <option key={order.OrderID} value={order.OrderID}>Order #{order.OrderID}</option>)}
                </select>
              </div>

              {formData.orderId && (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Product</label>
                  {itemsLoading ? <div className="text-sm text-gray-400">Loading items…</div> : orderItems.length === 0 ? <p className="text-xs text-red-400">No items found.</p> : (
                    <select className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800" value={formData.productId} onChange={e => handleProductSelect(e.target.value)}>
                      <option value="">Select a product…</option>
                      {orderItems.map(item => {
                        const pid = item.ProductID;
                        const qty = item.Quantity;
                        const returned = alreadyReturnedMap[pid] || 0;
                        const returnable = qty - returned;
                        if (returnable <= 0) return null;
                        return <option key={pid} value={pid}>{item.ProductName} (Returnable: {returnable})</option>;
                      })}
                    </select>
                  )}
                </div>
              )}

              {formData.productId && (
                <>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Quantity</label>
                    <Input type="number" min="1" placeholder="1" value={formData.quantity} onChange={e => handleQuantityChange(e.target.value)} />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Reason</label>
                    <select className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800" value={formData.reason} onChange={e => setFormData(prev => ({ ...prev, reason: e.target.value }))}>
                      <option value="">Select a reason…</option>
                      {REASON_OPTIONS.map(r => <option key={r} value={r}>{r}</option>)}
                    </select>
                  </div>
                  {formData.refundAmount && (
                    <div className="bg-gray-50 dark:bg-gray-800 p-3 rounded-lg">
                      <p className="text-sm text-gray-600 dark:text-gray-400">Refund Amount</p>
                      <p className="text-xl font-bold text-green-600">${parseFloat(formData.refundAmount).toFixed(2)}</p>
                    </div>
                  )}
                </>
              )}

              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Submitting…' : 'Submit Return'}</Button>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)} disabled={saving}>Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}