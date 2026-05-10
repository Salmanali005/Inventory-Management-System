import { useEffect, useState } from 'react';
import { Package, ShoppingCart, Users, AlertCircle, DollarSign, TrendingUp } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { productService, orderService, customerService, inventoryService, paymentService, returnService } from '../services';

export default function Dashboard() {
  const [stats, setStats] = useState({
    products: 0,
    orders: 0,
    customers: 0,
    lowStock: 0,
    revenue: 0,
    pendingOrders: 0
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
  try {
    const [productsRes, ordersRes, customersRes, inventoryRes, paymentsRes, returnsRes] = await Promise.all([
      productService.getAll(),
      orderService.getAll(),
      customerService.getAll(),
      inventoryService.getAll(),
      paymentService.getAll(),
      returnService.getAll()
    ]);

    const products = productsRes?.data || (Array.isArray(productsRes) ? productsRes : []);
    const orders = ordersRes?.data || (Array.isArray(ordersRes) ? ordersRes : []);
    const customers = customersRes?.data || (Array.isArray(customersRes) ? customersRes : []);
    const inventory = inventoryRes?.data || (Array.isArray(inventoryRes) ? inventoryRes : []);
    const payments = Array.isArray(paymentsRes) ? paymentsRes : (paymentsRes?.data || []);
    const returns = returnsRes?.data || (Array.isArray(returnsRes) ? returnsRes : []);
    
    const lowStockItems = inventory.filter(item => item.Quantity <= item.ReorderLevel);
    const pendingOrders = orders.filter(order => order.Status?.toLowerCase() === 'pending');

    const totalPayments = payments
      .filter(p => p.Status?.toLowerCase() === 'completed')
      .reduce((sum, p) => sum + (parseFloat(p.Amount) || 0), 0);
    
    const totalRefunds = returns
      .reduce((sum, r) => sum + (parseFloat(r.RefundAmount) || 0), 0);

    const totalRevenue = totalPayments - totalRefunds;

    setStats({
      products: products.length,
      orders: orders.length,
      customers: customers.length,
      lowStock: lowStockItems.length,
      revenue: totalRevenue,
      pendingOrders: pendingOrders.length
    });
    setRecentOrders(orders.slice(0, 5));
  } catch (error) {
    console.error('Failed to fetch dashboard data:', error);
  } finally {
    setLoading(false);
  }
};

  const statCards = [
    { title: 'Total Products', value: stats.products, icon: Package, color: 'from-blue-500 to-blue-600' },
    { title: 'Total Orders', value: stats.orders, icon: ShoppingCart, color: 'from-green-500 to-green-600' },
    { title: 'Customers', value: stats.customers, icon: Users, color: 'from-purple-500 to-purple-600' },
    { title: 'Low Stock Items', value: stats.lowStock, icon: AlertCircle, color: 'from-red-500 to-red-600' },
    { title: 'Revenue', value: `$${stats.revenue.toFixed(2)}`, icon: DollarSign, color: 'from-yellow-500 to-yellow-600' },
    { title: 'Pending Orders', value: stats.pendingOrders, icon: TrendingUp, color: 'from-orange-500 to-orange-600' },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-96">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Dashboard</h1>
        <p className="text-gray-500 dark:text-gray-400 mt-1">Welcome back! Here's what's happening today.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {statCards.map((stat, index) => {
          const Icon = stat.icon;
          return (
            <Card key={index} className="hover:shadow-lg transition-shadow">
              <CardContent className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{stat.title}</p>
                    <p className="text-2xl font-bold text-gray-900 dark:text-white mt-2">{stat.value}</p>
                  </div>
                  <div className={`p-3 rounded-full bg-gradient-to-r ${stat.color} bg-opacity-10`}>
                    <Icon className="h-6 w-6 text-white" />
                  </div>
                </div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-gray-900 dark:text-white">Recent Orders</CardTitle>
        </CardHeader>
        <CardContent>
          {recentOrders.length === 0 ? (
            <p className="text-gray-500 dark:text-gray-400 text-center py-8">No orders yet</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-800">
                  <tr>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Order ID</th>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Date</th>
                    <th className="px-4 py-3 text-left text-gray-600 dark:text-gray-400">Status</th>
                    <th className="px-4 py-3 text-right text-gray-600 dark:text-gray-400">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {recentOrders.map((order) => (
                    <tr key={order.OrderID} className="border-t border-gray-200 dark:border-gray-700">
                      <td className="px-4 py-3 font-mono text-gray-900 dark:text-white">#{order.OrderID}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-400">{new Date(order.OrderDate).toLocaleDateString()}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-1 rounded-full text-xs font-medium ${
                          order.Status === 'Delivered' || order.Status === 'Completed' ? 'bg-green-100 text-green-700 dark:bg-green-900 dark:text-green-300' :
                          order.Status === 'Pending' ? 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900 dark:text-yellow-300' :
                          order.Status === 'Shipped' ? 'bg-blue-100 text-blue-700 dark:bg-blue-900 dark:text-blue-300' :
                          order.Status === 'Cancelled' ? 'bg-red-100 text-red-700 dark:bg-red-900 dark:text-red-300' :
                          'bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300'
                        }`}>
                          {order.Status || 'Pending'}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-right font-medium text-gray-900 dark:text-white">${(order.TotalAmount || 0).toFixed(2)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}