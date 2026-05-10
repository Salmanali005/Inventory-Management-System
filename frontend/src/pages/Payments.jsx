import { useEffect, useState, useCallback } from 'react';
import { Plus, Search, X, DollarSign, CreditCard, Calendar, AlertCircle, CheckCircle, Clock } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { paymentService, orderService } from '../services';

const StatusBadge = ({ status }) => {
  const styles = {
    pending: { bg: 'bg-yellow-100 dark:bg-yellow-900/30', text: 'text-yellow-800 dark:text-yellow-300', icon: Clock },
    completed: { bg: 'bg-green-100 dark:bg-green-900/30', text: 'text-green-800 dark:text-green-300', icon: CheckCircle },
    failed: { bg: 'bg-red-100 dark:bg-red-900/30', text: 'text-red-800 dark:text-red-300', icon: AlertCircle },
    refunded: { bg: 'bg-purple-100 dark:bg-purple-900/30', text: 'text-purple-800 dark:text-purple-300', icon: AlertCircle },
  };
  const style = styles[status?.toLowerCase()] || styles.completed;
  const Icon = style.icon;
  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium ${style.bg} ${style.text}`}>
      <Icon className="h-3 w-3" />
      {status || 'completed'}
    </span>
  );
};

export default function Payments() {
  const [payments, setPayments] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ orderId: '', amount: '', method: 'cash' });
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [paymentsRes, ordersRes] = await Promise.all([
        paymentService.getAll(),
        orderService.getAll({ limit: 100 })
      ]);
      
      const paymentsList = paymentsRes?.data || (Array.isArray(paymentsRes) ? paymentsRes : []);
      const ordersList = ordersRes?.data || (Array.isArray(ordersRes) ? ordersRes : []);
      
      setPayments(paymentsList);
      setOrders(ordersList);
    } catch (err) {
      console.error(err);
      setPayments([]);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const getRemainingBalance = (orderId) => {
    const order = orders.find(o => (o.OrderID || o.id) == orderId);
    const total = order?.TotalAmount || order?.total || 0;
    const paid = payments.filter(p => (p.OrderID || p.orderId) == orderId)
      .reduce((sum, p) => sum + (p.Amount || p.amount || 0), 0);
    return total - paid;
  };

  const openAdd = () => {
    setFormData({ orderId: '', amount: '', method: 'cash' });
    setFormError('');
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    
    if (!formData.orderId) { setFormError('Please select an order.'); return; }
    if (!formData.amount || parseFloat(formData.amount) <= 0) { setFormError('Amount must be greater than 0.'); return; }

    const remaining = getRemainingBalance(formData.orderId);
    if (parseFloat(formData.amount) > remaining + 0.01) {
      setFormError(`Amount exceeds remaining balance ($${remaining.toFixed(2)})`);
      return;
    }

    setSaving(true);
    try {
      await paymentService.create({
        orderId: parseInt(formData.orderId),
        amount: parseFloat(formData.amount),
        method: formData.method
      });
      setShowModal(false);
      fetchAll();
    } catch (err) {
      setFormError(err.response?.data?.message || 'Failed to save payment.');
    } finally { setSaving(false); }
  };

  const formatDate = (dateString) => {
    if (!dateString) return '—';
    return new Date(dateString).toLocaleDateString();
  };

  const getMethodIcon = (method) => {
    const icons = {
      cash: DollarSign,
      card: CreditCard,
      bank_transfer: Receipt,
      online: CreditCard,
      cheque: FileText,
    };
    const Icon = icons[method?.toLowerCase()] || DollarSign;
    return <Icon className="h-3.5 w-3.5" />;
  };

  const filtered = payments.filter(p => {
    const orderId = p.OrderID || p.orderId;
    return `#${orderId}`.toLowerCase().includes(search.toLowerCase()) ||
           (p.PaymentMethod || p.method || '').toLowerCase().includes(search.toLowerCase());
  });

  const totalCollected = payments.reduce((sum, p) => sum + (p.Amount || p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Payments</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">
            {payments.length} payment{payments.length !== 1 ? 's' : ''} • Total: ${totalCollected.toFixed(2)}
          </p>
        </div>
        <Button onClick={openAdd}>
          <Plus className="h-4 w-4 mr-2" /> Record Payment
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        {[
          { label: 'Total Payments', value: payments.length, color: 'text-blue-600' },
          { label: 'Total Collected', value: `$${totalCollected.toFixed(2)}`, color: 'text-green-600' },
          { label: 'Pending Orders', value: orders.filter(o => getRemainingBalance(o.OrderID || o.id) > 0).length, color: 'text-yellow-600' },
          { label: 'Avg Payment', value: `$${payments.length ? (totalCollected / payments.length).toFixed(2) : '0'}`, color: 'text-purple-600' },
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
            <CardTitle>Payment History</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input placeholder="Search by order # or method…" className="pl-9" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="flex items-center justify-center py-16">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500 dark:text-gray-400">
              <DollarSign className="h-10 w-10 mx-auto mb-3 opacity-30" />
              {search ? 'No payments match your search.' : 'No payments recorded yet.'}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">ID</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Order #</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Amount</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Method</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Status</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600 dark:text-gray-400">Date</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((payment, idx) => {
                    const paymentId = payment.PaymentID || payment.id || idx;
                    const orderId = payment.OrderID || payment.orderId;
                    const amount = payment.Amount || payment.amount;
                    const method = payment.PaymentMethod || payment.method;
                    const status = payment.Status || 'completed';
                    const date = payment.PaymentDate || payment.CreatedAt;
                    
                    return (
                      <tr key={paymentId} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/30">
                        <td className="px-4 py-3 text-gray-400 text-xs">{paymentId}</td>
                        <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">#{orderId}</td>
                        <td className="px-4 py-3 font-semibold text-green-600 dark:text-green-400">${parseFloat(amount).toFixed(2)}</td>
                        <td className="px-4 py-3 capitalize">{method?.replace('_', ' ') || '—'}</td>
                        <td className="px-4 py-3"><StatusBadge status={status} /></td>
                        <td className="px-4 py-3 text-gray-500 dark:text-gray-400">{formatDate(date)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {showModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Record Payment</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5" /></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-sm px-4 py-2 rounded-lg">{formError}</div>}
              
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Order</label>
                <select className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800" value={formData.orderId} onChange={(e) => setFormData({ ...formData, orderId: e.target.value })}>
                  <option value="">Select an order...</option>
                  {orders.map(order => {
                    const orderId = order.OrderID || order.id;
                    const remaining = getRemainingBalance(orderId);
                    return (
                      <option key={orderId} value={orderId}>
                        Order #{orderId} - ${(order.TotalAmount || order.total || 0).toFixed(2)} (Due: ${remaining.toFixed(2)})
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Amount</label>
                <div className="relative">
                  <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
                  <Input type="number" step="0.01" min="0.01" className="pl-7" placeholder="0.00" value={formData.amount} onChange={(e) => setFormData({ ...formData, amount: e.target.value })} />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Payment Method</label>
                <select className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800" value={formData.method} onChange={(e) => setFormData({ ...formData, method: e.target.value })}>
                  <option value="cash">Cash</option>
                  <option value="card">Credit/Debit Card</option>
                  <option value="bank_transfer">Bank Transfer</option>
                  <option value="online">Online Payment</option>
                  <option value="cheque">Cheque</option>
                </select>
              </div>

              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Saving…' : 'Record Payment'}</Button>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)} disabled={saving}>Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}