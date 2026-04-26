import { useEffect, useState, useCallback } from 'react';
import { Plus, Edit, Trash2, Search, X, MapPin, Package, BarChart3 } from 'lucide-react';
import { Warehouse as WarehouseIcon } from 'lucide-react';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { warehouseService, inventoryService } from '../services';

const EMPTY = { name: '', location: '' };

export default function Warehouses() {
  const [warehouses, setWarehouses] = useState([]);
  const [inventory, setInventory]   = useState([]);
  const [loading, setLoading]       = useState(true);
  const [search, setSearch]         = useState('');
  const [showModal, setShowModal]   = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [editing, setEditing]       = useState(null);
  const [detail, setDetail]         = useState(null);
  const [form, setForm]             = useState(EMPTY);
  const [formError, setFormError]   = useState('');
  const [saving, setSaving]         = useState(false);

  const fetchAll = useCallback(async () => {
    try {
      setLoading(true);
      const [wRes, iRes] = await Promise.all([warehouseService.getAll(), inventoryService.getAll()]);
      setWarehouses(wRes?.data || (Array.isArray(wRes) ? wRes : []));
      setInventory(iRes?.data  || (Array.isArray(iRes)  ? iRes  : []));
    } catch (e) { console.error(e); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { fetchAll(); }, [fetchAll]);

  const whInv    = (id) => inventory.filter(i => i.WarehouseID === id);
  const whStock  = (id) => whInv(id).reduce((s, i) => s + (i.Quantity || 0), 0);
  const whLow    = (id) => whInv(id).filter(i => i.Quantity <= i.ReorderLevel).length;
  const totalStock = inventory.reduce((s, i) => s + (i.Quantity || 0), 0);
  const totalLow   = inventory.filter(i => i.Quantity <= i.ReorderLevel).length;

  const openAdd  = () => { setEditing(null); setForm(EMPTY); setFormError(''); setShowModal(true); };
  const openEdit = (w) => { setEditing(w); setForm({ name: w.WarehouseName||'', location: w.Location||'' }); setFormError(''); setShowModal(true); };
  const openDetail = (w) => { setDetail(w); setShowDetail(true); };

  const handleSubmit = async (e) => {
    e.preventDefault(); setFormError('');
    if (!form.name.trim())     { setFormError('Warehouse name is required'); return; }
    if (!form.location.trim()) { setFormError('Location is required'); return; }
    setSaving(true);
    try {
      if (editing) await warehouseService.update(editing.WarehouseID, form);
      else         await warehouseService.create(form);
      setShowModal(false); fetchAll();
    } catch (e) { setFormError(e.response?.data?.message || 'Save failed'); }
    finally { setSaving(false); }
  };

  const handleDelete = async (w) => {
    if (whInv(w.WarehouseID).length > 0) { alert(`Cannot delete "${w.WarehouseName}" — it has inventory records.`); return; }
    if (!confirm(`Delete "${w.WarehouseName}"?`)) return;
    try { await warehouseService.delete(w.WarehouseID); fetchAll(); }
    catch (e) { alert(e.response?.data?.message || 'Delete failed'); }
  };

  const utilColor = (pct) => pct >= 80 ? 'bg-red-500' : pct >= 50 ? 'bg-yellow-500' : 'bg-green-500';

  const filtered = warehouses.filter(w =>
    w.WarehouseName?.toLowerCase().includes(search.toLowerCase()) ||
    w.Location?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-3xl font-bold text-gray-900 dark:text-white">Warehouses</h1>
          <p className="text-gray-500 dark:text-gray-400 mt-1">{warehouses.length} warehouse{warehouses.length!==1?'s':''}</p>
        </div>
        <Button onClick={openAdd}><Plus className="h-4 w-4 mr-2"/>Add Warehouse</Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {[
          { label: 'Total Warehouses', value: warehouses.length, color: 'text-blue-600' },
          { label: 'Total Stock',      value: totalStock.toLocaleString(), color: 'text-green-600' },
          { label: 'Low Stock Alerts', value: totalLow, color: totalLow > 0 ? 'text-red-600' : 'text-gray-500' },
        ].map(s => <Card key={s.label}><CardContent className="pt-4 pb-4"><p className="text-sm text-gray-500">{s.label}</p><p className={`text-2xl font-bold mt-1 ${s.color}`}>{s.value}</p></CardContent></Card>)}
      </div>

      {!loading && filtered.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(w => {
            const stock = whStock(w.WarehouseID);
            const low   = whLow(w.WarehouseID);
            const items = whInv(w.WarehouseID).length;
            const pct   = Math.min(100, totalStock > 0 ? Math.round(stock/totalStock*100) : 0);
            return (
              <div key={w.WarehouseID} className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-5 hover:shadow-md transition-shadow">
                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-base text-gray-900 dark:text-white truncate">{w.WarehouseName}</h3>
                    <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5"><MapPin className="h-3 w-3"/>{w.Location || 'No location'}</p>
                  </div>
                  <div className="flex gap-1 ml-2">
                    <button onClick={() => openDetail(w)} className="p-1.5 rounded-lg text-blue-500 hover:bg-blue-50 dark:hover:bg-blue-950/30"><BarChart3 className="h-4 w-4"/></button>
                    <button onClick={() => openEdit(w)} className="p-1.5 rounded-lg text-gray-500 hover:bg-gray-100 dark:hover:bg-gray-800"><Edit className="h-4 w-4"/></button>
                    <button onClick={() => handleDelete(w)} className="p-1.5 rounded-lg text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30"><Trash2 className="h-4 w-4"/></button>
                  </div>
                </div>
                <div className="grid grid-cols-3 gap-2 mb-3">
                  {[{l:'Products',v:items},{l:'Units',v:stock.toLocaleString()},{l:'Low Stock',v:low,alert:low>0}].map(x=>(
                    <div key={x.l} className={`text-center rounded-lg p-2 ${x.alert ? 'bg-red-50 dark:bg-red-950/30' : 'bg-gray-50 dark:bg-gray-800/50'}`}>
                      <p className={`text-lg font-bold ${x.alert ? 'text-red-600 dark:text-red-400' : 'text-gray-900 dark:text-white'}`}>{x.v}</p>
                      <p className="text-xs text-gray-500">{x.l}</p>
                    </div>
                  ))}
                </div>
                <div>
                  <div className="flex justify-between mb-1"><span className="text-xs text-gray-500">Stock share</span><span className="text-xs font-medium">{pct}%</span></div>
                  <div className="h-1.5 bg-gray-100 dark:bg-gray-800 rounded-full overflow-hidden">
                    <div className={`h-full rounded-full transition-all ${utilColor(pct)}`} style={{width:`${pct}%`}}/>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
            <CardTitle>All Warehouses</CardTitle>
            <div className="relative w-full sm:w-64">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-400"/>
              <Input placeholder="Search warehouses…" className="pl-9" value={search} onChange={e => setSearch(e.target.value)}/>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {loading ? <div className="flex justify-center py-16"><div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"/></div>
          : filtered.length === 0 ? (
            <div className="text-center py-16 text-gray-500"><WarehouseIcon className="h-10 w-10 mx-auto mb-3 opacity-30"/>
              {search ? 'No results.' : 'No warehouses yet.'}</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-gray-50 dark:bg-gray-900/50">
                  <tr>{['ID','Name','Location','Products','Stock','Low Stock','Actions'].map(h=><th key={h} className={`px-4 py-3 font-medium text-gray-600 dark:text-gray-400 ${h==='Actions'?'text-center':'text-left'}`}>{h}</th>)}</tr>
                </thead>
                <tbody>
                  {filtered.map(w => (
                    <tr key={w.WarehouseID} className="border-t border-gray-100 dark:border-gray-800 hover:bg-gray-50 dark:hover:bg-gray-900/30">
                      <td className="px-4 py-3 text-gray-400 text-xs">{w.WarehouseID}</td>
                      <td className="px-4 py-3 font-medium text-gray-900 dark:text-white">{w.WarehouseName}</td>
                      <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{w.Location ? <span className="flex items-center gap-1"><MapPin className="h-3 w-3"/>{w.Location}</span> : <span className="text-gray-400">—</span>}</td>
                      <td className="px-4 py-3"><span className="inline-flex items-center gap-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 text-xs px-2 py-0.5 rounded-full"><Package className="h-3 w-3"/>{whInv(w.WarehouseID).length}</span></td>
                      <td className="px-4 py-3 font-medium">{whStock(w.WarehouseID).toLocaleString()}</td>
                      <td className="px-4 py-3">{whLow(w.WarehouseID) > 0 ? <span className="inline-flex bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-xs px-2 py-0.5 rounded-full">{whLow(w.WarehouseID)} items</span> : <span className="text-green-600 dark:text-green-400 text-xs">All OK ✓</span>}</td>
                      <td className="px-4 py-3 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-blue-500" onClick={() => openDetail(w)}><BarChart3 className="h-4 w-4"/></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEdit(w)}><Edit className="h-4 w-4"/></Button>
                          <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500" onClick={() => handleDelete(w)}><Trash2 className="h-4 w-4"/></Button>
                        </div>
                      </td>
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
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-md">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-800">
              <h2 className="text-xl font-bold text-gray-900 dark:text-white">{editing ? 'Edit Warehouse' : 'Add Warehouse'}</h2>
              <button onClick={() => setShowModal(false)} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5"/></button>
            </div>
            <form onSubmit={handleSubmit} className="p-6 space-y-4">
              {formError && <div className="bg-red-50 dark:bg-red-900/30 text-red-700 dark:text-red-400 text-sm px-4 py-2 rounded-lg">{formError}</div>}
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Warehouse Name *</label>
                <Input placeholder="Main Warehouse A" value={form.name} onChange={e => setForm({...form, name: e.target.value})}/></div>
              <div><label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Location *</label>
                <Input placeholder="Lahore, Punjab" value={form.location} onChange={e => setForm({...form, location: e.target.value})}/></div>
              <div className="flex gap-3 pt-2">
                <Button type="submit" className="flex-1" disabled={saving}>{saving ? 'Saving…' : (editing ? 'Update' : 'Add Warehouse')}</Button>
                <Button type="button" variant="outline" onClick={() => setShowModal(false)} disabled={saving}>Cancel</Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showDetail && detail && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col">
            <div className="flex items-center justify-between p-6 border-b border-gray-200 dark:border-gray-800">
              <div><h2 className="text-xl font-bold text-gray-900 dark:text-white">{detail.WarehouseName}</h2>
                <p className="text-sm text-gray-500 flex items-center gap-1"><MapPin className="h-3 w-3"/>{detail.Location || 'No location'}</p></div>
              <button onClick={() => setShowDetail(false)} className="text-gray-400 hover:text-gray-600"><X className="h-5 w-5"/></button>
            </div>
            <div className="overflow-y-auto p-6 space-y-4">
              <div className="grid grid-cols-3 gap-3">
                {[{l:'Products',v:whInv(detail.WarehouseID).length},{l:'Total Units',v:whStock(detail.WarehouseID).toLocaleString()},{l:'Low Stock',v:whLow(detail.WarehouseID),alert:true}].map(x=>(
                  <div key={x.l} className={`text-center rounded-lg p-3 ${x.alert&&x.v>0?'bg-red-50 dark:bg-red-950/30':'bg-gray-50 dark:bg-gray-800/50'}`}>
                    <p className={`text-xl font-bold ${x.alert&&x.v>0?'text-red-600 dark:text-red-400':'text-gray-900 dark:text-white'}`}>{x.v}</p>
                    <p className="text-xs text-gray-500 mt-0.5">{x.l}</p>
                  </div>
                ))}
              </div>
              <div>
                <h3 className="text-sm font-semibold text-gray-700 dark:text-gray-300 mb-3 flex items-center gap-2"><Package className="h-4 w-4"/>Inventory</h3>
                {whInv(detail.WarehouseID).length === 0
                  ? <div className="text-center py-6 text-gray-400 bg-gray-50 dark:bg-gray-800/50 rounded-lg">No inventory records.</div>
                  : <div className="overflow-x-auto"><table className="w-full text-sm">
                      <thead className="bg-gray-50 dark:bg-gray-900/50"><tr>{['Product','SKU','Qty','Reorder','Status'].map(h=><th key={h} className="px-3 py-2 text-left font-medium text-gray-600 dark:text-gray-400 text-xs">{h}</th>)}</tr></thead>
                      <tbody>{whInv(detail.WarehouseID).map(inv => {
                        const low = inv.Quantity <= inv.ReorderLevel;
                        return (<tr key={inv.InventoryID} className="border-t border-gray-100 dark:border-gray-800">
                          <td className="px-3 py-2 font-medium text-gray-900 dark:text-white">{inv.ProductName}</td>
                          <td className="px-3 py-2 font-mono text-xs text-gray-500">{inv.SKU}</td>
                          <td className={`px-3 py-2 font-bold ${low?'text-red-600 dark:text-red-400':'text-gray-900 dark:text-white'}`}>{inv.Quantity}</td>
                          <td className="px-3 py-2 text-gray-500">{inv.ReorderLevel}</td>
                          <td className="px-3 py-2"><span className={`text-xs px-2 py-0.5 rounded-full font-medium ${low?'bg-red-100 text-red-700':'bg-green-100 text-green-700'}`}>{low?'Low':'OK'}</span></td>
                        </tr>);
                      })}</tbody>
                    </table></div>}
              </div>
            </div>
            <div className="p-4 border-t border-gray-200 dark:border-gray-800 flex gap-3">
              <Button className="flex-1" onClick={() => { setShowDetail(false); openEdit(detail); }}><Edit className="h-4 w-4 mr-2"/>Edit</Button>
              <Button variant="outline" onClick={() => setShowDetail(false)}>Close</Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
