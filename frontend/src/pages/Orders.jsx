import { useEffect, useState } from 'react';
import { Eye, Package, Search, Plus, X } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { orderService, productService, customerService } from '../services';

export default function Orders() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState(null);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [customers, setCustomers] = useState([]);
  const [products, setProducts] = useState([]);
  const [formData, setFormData] = useState({
    customerId: '',
    items: [{ productId: '', quantity: 1, unitPrice: 0 }]
  });

  useEffect(() => {
    fetchOrders();
    fetchCustomers();
    fetchProducts();
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await orderService.getAll();
      let ordersArray = [];
      if (response && typeof response === 'object') {
        if (Array.isArray(response)) {
          ordersArray = response;
        } else if (response.data && Array.isArray(response.data)) {
          ordersArray = response.data;
        }
      }
      setOrders(ordersArray);
    } catch (error) {
      console.error('Failed to fetch orders:', error);
      setOrders([]);
    } finally {
      setLoading(false);
    }
  };

  const fetchCustomers = async () => {
    try {
      const response = await customerService.getAll();
      const customersArray = response?.data || (Array.isArray(response) ? response : []);
      setCustomers(customersArray);
    } catch (error) {
      console.error('Failed to fetch customers:', error);
    }
  };

  const fetchProducts = async () => {
    try {
      const response = await productService.getAll();
      const productsArray = response?.data || (Array.isArray(response) ? response : []);
      setProducts(productsArray);
    } catch (error) {
      console.error('Failed to fetch products:', error);
    }
  };

  const getStatusColor = (status) => {
    const colors = {
      'Pending': 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300',
      'Confirmed': 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300',
      'Shipped': 'bg-purple-100 text-purple-700 dark:bg-purple-900 dark:text-purple-300',
      'Delivered': 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300',
      'Cancelled': 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300',
      'Returned': 'bg-orange-100 text-orange-700 dark:bg-orange-900 dark:text-orange-300',
      'Completed': 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900 dark:text-emerald-300'
    };
    return colors[status] || 'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300';
  };

  const updateStatus = async (orderId, newStatus) => {
    try {
      await orderService.updateStatus(orderId, newStatus);
      fetchOrders();
    } catch (error) {
      console.error('Failed to update status:', error);
      alert('Failed to update status: ' + (error.response?.data?.message || error.message));
    }
  };

  const filteredOrders = orders.filter(order => 
    order.OrderID?.toString().includes(search) ||
    order.CustomerName?.toLowerCase().includes(search.toLowerCase())
  );

  const viewOrder = async (order) => {
    try {
      const fullOrder = await orderService.getById(order.OrderID);
      setSelectedOrder(fullOrder);
    } catch (error) {
      console.error('Failed to fetch order details:', error);
      setSelectedOrder(order);
    }
  };

  const addOrderItem = () => {
    setFormData({
      ...formData,
      items: [...formData.items, { productId: '', quantity: 1, unitPrice: 0 }]
    });
  };

  const removeOrderItem = (index) => {
    const newItems = formData.items.filter((_, i) => i !== index);
    setFormData({ ...formData, items: newItems });
  };

  const updateOrderItem = (index, field, value) => {
    const newItems = [...formData.items];
    newItems[index][field] = value;
    
    if (field === 'productId') {
      const selectedProduct = products.find(p => p.ProductID === parseInt(value));
      if (selectedProduct) {
        newItems[index].unitPrice = selectedProduct.SellingPrice;
      }
    }
    
    setFormData({ ...formData, items: newItems });
  };

  const calculateTotal = () => {
    return formData.items.reduce((sum, item) => sum + (item.quantity * item.unitPrice), 0);
  };

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    
    if (!formData.customerId) {
      alert('Please select a customer');
      return;
    }
    
    if (formData.items.length === 0 || !formData.items[0].productId) {
      alert('Please add at least one product');
      return;
    }
    
    try {
      const orderData = {
        customerId: parseInt(formData.customerId),
        items: formData.items.map(item => ({
          productId: parseInt(item.productId),
          quantity: parseInt(item.quantity),
          unitPrice: parseFloat(item.unitPrice)
        }))
      };
      
      await orderService.create(orderData);
      setShowCreateModal(false);
      setFormData({ customerId: '', items: [{ productId: '', quantity: 1, unitPrice: 0 }] });
      fetchOrders();
      alert('Order created successfully!');
    } catch (error) {
      console.error('Failed to create order:', error);
      alert('Failed to create order: ' + (error.response?.data?.message || error.message));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Orders</h1>
          <p className="text-gray-600 dark:text-gray-400 mt-1">Track and manage customer orders</p>
        </div>
        <Button onClick={() => setShowCreateModal(true)}>
          <Plus className="h-4 w-4 mr-2" /> Add Order
        </Button>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-center">
            <CardTitle className="text-gray-900 dark:text-white">All Orders</CardTitle>
            <div className="relative w-64">
              <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400" />
              <Input 
                placeholder="Search by Order ID or Customer..." 
                className="pl-9" 
                value={search} 
                onChange={(e) => setSearch(e.target.value)} 
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">Loading...</div>
          ) : filteredOrders.length === 0 ? (
            <div className="text-center py-8 text-gray-500 dark:text-gray-400">No orders found</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Order ID</th>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Customer</th>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Date</th>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Status</th>
                    <th className="px-4 py-3 text-right text-gray-600 dark:text-gray-400">Total</th>
                    <th className="px-4 py-3 text-center text-gray-600 dark:text-gray-400">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr key={order.OrderID} className="border-t border-gray-200 dark:border-gray-700">
                      <td className="px-4 py-3 font-mono text-gray-900 dark:text-white">#{order.OrderID}</td>
                      <td className="px-4 py-3 text-gray-700 dark:text-gray-300">{order.CustomerName || 'Guest'}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{new Date(order.OrderDate).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <select
                          value={order.Status}
                          onChange={(e) => updateStatus(order.OrderID, e.target.value)}
                          className={`px-2 py-1 rounded-full text-xs font-medium border-0 ${getStatusColor(order.Status)}`}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Confirmed">Confirmed</option>
                          <option value="Shipped">Shipped</option>
                          <option value="Delivered">Delivered</option>
                          <option value="Cancelled">Cancelled</option>
                          <option value="Returned">Returned</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-white">
                        ${(order.TotalAmount || 0).toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-center">
                        <Button variant="ghost" size="sm" onClick={() => viewOrder(order)}>
                          <Eye className="h-4 w-4 mr-1" /> View
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>

      {/* View Order Modal - same as before */}
      {selectedOrder && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Order #{selectedOrder.OrderID}</h2>
              <Button variant="ghost" size="sm" onClick={() => setSelectedOrder(null)}>✕</Button>
            </div>
            
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-4 p-4 bg-gray-50 dark:bg-gray-800 rounded-lg">
                <div>
                  <p className="text-sm text-gray-500">Customer</p>
                  <p className="font-medium text-gray-900 dark:text-white">{selectedOrder.CustomerName || 'Guest'}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Order Date</p>
                  <p className="font-medium text-gray-900 dark:text-white">{new Date(selectedOrder.OrderDate).toLocaleString()}</p>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Status</p>
                  <span className={`px-2 py-1 rounded-full text-xs font-medium inline-block ${getStatusColor(selectedOrder.Status)}`}>
                    {selectedOrder.Status}
                  </span>
                </div>
                <div>
                  <p className="text-sm text-gray-500">Total Amount</p>
                  <p className="font-medium text-lg text-gray-900 dark:text-white">${(selectedOrder.TotalAmount || 0).toFixed(2)}</p>
                </div>
              </div>

              <div>
                <h3 className="font-semibold text-gray-900 dark:text-white mb-3">Order Items</h3>
                <table className="w-full text-sm">
                  <thead className="bg-gray-50 dark:bg-gray-800">
                    <tr>
                      <th className="px-3 py-2 text-left text-gray-600 dark:text-gray-400">Product</th>
                      <th className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">Quantity</th>
                      <th className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">Unit Price</th>
                      <th className="px-3 py-2 text-right text-gray-600 dark:text-gray-400">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {selectedOrder.items?.map((item, idx) => (
                      <tr key={idx} className="border-t border-gray-200 dark:border-gray-700">
                        <td className="px-3 py-2 text-gray-700 dark:text-gray-300">{item.ProductName}</td>
                        <td className="px-3 py-2 text-right text-gray-900 dark:text-white">{item.Quantity}</td>
                        <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-300">${item.UnitPrice?.toFixed(2)}</td>
                        <td className="px-3 py-2 text-right text-gray-900 dark:text-white">${(item.Quantity * item.UnitPrice).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Create Order Modal - same as before */}
      {showCreateModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-900 rounded-lg p-6 w-full max-w-2xl max-h-[80vh] overflow-y-auto">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">Create New Order</h2>
              <Button variant="ghost" size="sm" onClick={() => setShowCreateModal(false)}>✕</Button>
            </div>
            
            <form onSubmit={handleCreateOrder} className="space-y-4">
              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Customer</label>
                <select
                  className="w-full rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800"
                  value={formData.customerId}
                  onChange={(e) => setFormData({ ...formData, customerId: e.target.value })}
                  required
                >
                  <option value="">Select Customer</option>
                  {customers.map(c => (
                    <option key={c.CustomerID} value={c.CustomerID}>{c.CustomerName}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-sm font-medium text-gray-700 dark:text-gray-300 mb-1 block">Order Items</label>
                {formData.items.map((item, index) => (
                  <div key={index} className="flex gap-2 mb-2">
                    <select
                      className="flex-1 rounded-md border border-input bg-transparent px-3 py-2 text-sm dark:bg-gray-800"
                      value={item.productId}
                      onChange={(e) => updateOrderItem(index, 'productId', e.target.value)}
                      required
                    >
                      <option value="">Select Product</option>
                      {products.map(p => (
                        <option key={p.ProductID} value={p.ProductID}>{p.ProductName} - ${p.SellingPrice}</option>
                      ))}
                    </select>
                    <Input
                      type="number"
                      placeholder="Qty"
                      className="w-24"
                      value={item.quantity}
                      onChange={(e) => updateOrderItem(index, 'quantity', e.target.value)}
                      required
                    />
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => removeOrderItem(index)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ))}
                <Button type="button" variant="outline" size="sm" onClick={addOrderItem}>
                  Add Item
                </Button>
              </div>

              <div className="pt-4 border-t">
                <p className="text-right font-bold text-lg text-gray-900 dark:text-white">Total: ${calculateTotal().toFixed(2)}</p>
              </div>

              <div className="flex gap-2 pt-4">
                <Button type="submit" className="flex-1">Create Order</Button>
                <Button type="button" variant="outline" onClick={() => setShowCreateModal(false)}>Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}