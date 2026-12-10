import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Package,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Trash2,
  AlertTriangle,
  Clock,
  ArrowLeft,
  Save,
  ShoppingCart,
  Minus,
  RotateCcw,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const movementTypes = [
  { value: 'PURCHASE', label: 'Purchase' },
  { value: 'ADDITION', label: 'Addition' },
  { value: 'ADJUSTMENT', label: 'Adjustment' },
  { value: 'RETURN', label: 'Return' },
];

export default function Inventory() {
  const { isAdmin, isReception, preferences } = useAuth();
  const { isRTL, t } = useLanguage();
  const navigate = useNavigate();

  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ totalValue: 0, lowStockCount: 0, expiringCount: 0 });
  const [showModal, setShowModal] = useState(false);
  const [editingItem, setEditingItem] = useState(null);
  const [activeTab, setActiveTab] = useState('items');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showMovementModal, setShowMovementModal] = useState(false);
  const [movementType, setMovementType] = useState('PURCHASE');
  const [selectedItem, setSelectedItem] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    nameAr: '',
    sku: '',
    description: '',
    descriptionAr: '',
    quantity: 0,
    unit: '',
    unitCost: 0,
    minStockLevel: 10,
    expirationDate: '',
  });

  const [movementForm, setMovementForm] = useState({
    quantity: 1,
    unitCost: 0,
    notes: '',
  });

  const fetchItems = async () => {
    try {
      setLoading(true);
      const response = await api.get('/inventory', {
        params: { page, limit: 20, search },
      });
      setItems(response.data.items);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
      setSummary(response.data.summary);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchItems();
  }, [page, search]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const openAddModal = () => {
    setEditingItem(null);
    setFormData({
      name: '',
      nameAr: '',
      sku: '',
      description: '',
      descriptionAr: '',
      quantity: 0,
      unit: '',
      unitCost: 0,
      minStockLevel: 10,
      expirationDate: '',
    });
    setShowModal(true);
  };

  const openEditModal = (item) => {
    setEditingItem(item);
    setFormData({
      name: item.name,
      nameAr: item.nameAr || '',
      sku: item.sku,
      description: item.description || '',
      descriptionAr: item.descriptionAr || '',
      quantity: item.quantity,
      unit: item.unit,
      unitCost: item.unitCost,
      minStockLevel: item.minStockLevel,
      expirationDate: item.expirationDate ? item.expirationDate.split('T')[0] : '',
    });
    setShowModal(true);
  };

  const openMovementModal = (item, type) => {
    setSelectedItem(item);
    setMovementType(type);
    setMovementForm({
      quantity: 1,
      unitCost: item.unitCost,
      notes: '',
    });
    setShowMovementModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        quantity: parseInt(formData.quantity),
        unitCost: parseFloat(formData.unitCost),
        minStockLevel: parseInt(formData.minStockLevel),
        expirationDate: formData.expirationDate || null,
      };

      if (editingItem) {
        await api.put(`/inventory/${editingItem.id}`, payload);
        toast.success(t('itemUpdated'));
      } else {
        await api.post('/inventory', payload);
        toast.success(t('itemCreated'));
      }
      setShowModal(false);
      fetchItems();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMovementSubmit = async (e) => {
    e.preventDefault();
    if (!selectedItem || !isAdmin) return;

    setIsSubmitting(true);
    try {
      const payload = {
        quantity: parseInt(movementForm.quantity),
        unitCost: parseFloat(movementForm.unitCost) || selectedItem.unitCost,
        notes: movementForm.notes,
      };

      if (movementType === 'PURCHASE') {
        await api.post(`/inventory/${selectedItem.id}/purchase`, payload);
        toast.success(t('purchaseRecorded'));
      } else {
        await api.post(`/inventory/${selectedItem.id}/adjust`, {
          ...payload,
          quantity: movementType === 'ADJUSTMENT' ? -payload.quantity : payload.quantity,
        });
        toast.success(t('adjustmentRecorded'));
      }
      setShowMovementModal(false);
      fetchItems();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!editingItem) return;
    try {
      await api.delete(`/inventory/${editingItem.id}`);
      toast.success(t('itemDeleted'));
      setShowModal(false);
      fetchItems();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    }
  };

  const formatCurrency = (amount) => {
    const currency = preferences?.currency || 'EGP';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const tabs = [
    { id: 'items', label: t('items'), icon: Package },
    { id: 'lowStock', label: t('lowStock'), icon: AlertTriangle },
    { id: 'expiring', label: t('expiringSoon'), icon: Clock },
    { id: 'movements', label: t('stockMovements'), icon: RotateCcw },
  ];

  const getStatusBadge = (item) => {
    if (item.quantity <= item.minStockLevel) {
      return <Badge variant="danger" dot>{t('lowStock')}</Badge>;
    }
    if (item.expirationDate && new Date(item.expirationDate) <= new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)) {
      return <Badge variant="warning" dot>{t('expiringSoon')}</Badge>;
    }
    return <Badge variant="success" dot>{t('inStock')}</Badge>;
  };

  if (activeTab === 'items') {
    return (
      <div className="space-y-6">
        {/* Page Header */}
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('inventory')}</h1>
            <p className="text-secondary-500">{t('inventoryManagement')}</p>
          </div>
          {isAdmin && (
            <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
              {t('addItem')}
            </Button>
          )}
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalStockValue')}</p>
                <p className="stat-value">{formatCurrency(summary.totalValue)}</p>
              </div>
              <div className="bg-primary-100 p-3 rounded-xl">
                <Package className="w-6 h-6 text-primary-500" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('lowStockAlert')}</p>
                <p className="stat-value text-red-600">{summary.lowStockCount}</p>
              </div>
              <div className="bg-red-100 p-3 rounded-xl">
                <AlertTriangle className="w-6 h-6 text-red-500" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('expiringAlert')}</p>
                <p className="stat-value text-orange-600">{summary.expiringCount}</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-xl">
                <Clock className="w-6 h-6 text-orange-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Search */}
        <div className="card">
          <div className="card-body">
            <div className="relative max-w-md">
              <Search className="absolute inset-y-0 right-0 pr-4 flex items-center text-secondary-400" />
              <input
                type="text"
                placeholder={t('search')}
                value={search}
                onChange={handleSearch}
                className="input pr-10"
              />
            </div>
          </div>
        </div>

        {/* Items Table */}
        <div className="card">
          <div className="card-body p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
              </div>
            ) : items.length > 0 ? (
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('sku')}</TableHead>
                      <TableHead>{t('itemName')}</TableHead>
                      <TableHead>{t('itemNameAr')}</TableHead>
                      <TableHead align="center">{t('availableQuantity')}</TableHead>
                      <TableHead align="center">{t('unit')}</TableHead>
                      <TableHead align="center">{t('unitCost')}</TableHead>
                      <TableHead align="center">{t('minStockLevel')}</TableHead>
                      <TableHead>{t('status')}</TableHead>
                      <TableHead>{t('actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {items.map((item) => (
                      <TableRow key={item.id}>
                        <TableCell className="font-mono text-sm">{item.sku}</TableCell>
                        <TableCell className="font-medium">{item.name}</TableCell>
                        <TableCell>{item.nameAr || '-'}</TableCell>
                        <TableCell align="center">{item.quantity}</TableCell>
                        <TableCell align="center">{item.unit}</TableCell>
                        <TableCell align="center">{formatCurrency(item.unitCost)}</TableCell>
                        <TableCell align="center">{item.minStockLevel}</TableCell>
                        <TableCell align="center">{getStatusBadge(item)}</TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(item)}
                                aria-label={t('edit')}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openMovementModal(item, 'PURCHASE')}
                                aria-label={t('recordPurchase')}
                              >
                                <ShoppingCart className="w-4 h-4" />
                              </Button>
                            )}
                            {isAdmin && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openMovementModal(item, 'ADJUSTMENT')}
                                aria-label={t('recordAdjustment')}
                              >
                                <RotateCcw className="w-4 h-4" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <Package className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
                <p className="text-secondary-500 mb-4">No inventory items found</p>
                {isAdmin && (
                  <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
                    {t('addItem')}
                  </Button>
                )}
              </div>
            )}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="card-footer flex items-center justify-between">
              <p className="text-sm text-secondary-500">
                {t('showing')} {(page - 1) * 20 + 1} {t('to')} {Math.min(page * 20, total)} {t('of')} {total} {t('entries')}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page === 1}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="px-3 py-1 text-sm font-medium text-secondary-700">
                  {t('page')} {page} {t('of')} {totalPages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page === totalPages}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Add/Edit Modal */}
        <Modal
          isOpen={showModal}
          onClose={() => setShowModal(false)}
          title={editingItem ? t('editItem') : t('addItem')}
          size="lg"
        >
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('itemName')}
                placeholder={t('itemName')}
                value={formData.name}
                onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
                required
              />
              <Input
                label={t('itemNameAr')}
                placeholder={t('itemNameAr')}
                value={formData.nameAr}
                onChange={(e) => setFormData(prev => ({ ...prev, nameAr: e.target.value }))}
              />
            </div>
            <Input
              label={t('sku')}
              placeholder={t('sku')}
              value={formData.sku}
              onChange={(e) => setFormData(prev => ({ ...prev, sku: e.target.value.toUpperCase() }))}
              required
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('unit')}
                placeholder={t('unit')}
                value={formData.unit}
                onChange={(e) => setFormData(prev => ({ ...prev, unit: e.target.value }))}
                required
              />
              <Input
                label={t('unitCost')}
                type="number"
                min={0}
                step={0.01}
                value={formData.unitCost}
                onChange={(e) => setFormData(prev => ({ ...prev, unitCost: parseFloat(e.target.value) || 0 }))}
                required
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('availableQuantity')}
                type="number"
                min={0}
                value={formData.quantity}
                onChange={(e) => setFormData(prev => ({ ...prev, quantity: parseInt(e.target.value) || 0 }))}
              />
              <Input
                label={t('minStockLevel')}
                type="number"
                min={0}
                value={formData.minStockLevel}
                onChange={(e) => setFormData(prev => ({ ...prev, minStockLevel: parseInt(e.target.value) || 10 }))}
              />
            </div>
            <Input
              label={t('expirationDate')}
              type="date"
              value={formData.expirationDate}
              onChange={(e) => setFormData(prev => ({ ...prev, expirationDate: e.target.value }))}
            />
            <div>
              <label className="label">{t('itemDescription')}</label>
              <textarea
                value={formData.description}
                onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
                rows={3}
                className="input resize-y"
                placeholder={t('itemDescription')}
              />
            </div>
            <div>
              <label className="label">{t('itemDescriptionAr')}</label>
              <textarea
                value={formData.descriptionAr}
                onChange={(e) => setFormData(prev => ({ ...prev, descriptionAr: e.target.value }))}
                rows={3}
                className="input resize-y"
                placeholder={t('itemDescriptionAr')}
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
              <Button variant="outline" type="button" onClick={() => setShowModal(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isSubmitting} leftIcon={<Save className="w-4 h-4" />}>
                {t('save')}
              </Button>
            </div>
          </form>
        </Modal>

        {/* Movement Modal */}
        <Modal
          isOpen={showMovementModal}
          onClose={() => setShowMovementModal(false)}
          title={movementType === 'PURCHASE' ? t('recordPurchase') : t('recordAdjustment')}
          size="sm"
        >
          <form onSubmit={handleMovementSubmit} className="space-y-4">
            <p className="text-secondary-600">
              {t('item')}: <span className="font-medium">{selectedItem?.name}</span> ({selectedItem?.sku})
            </p>
            <Input
              label={t('quantity')}
              type="number"
              min={1}
              value={movementForm.quantity}
              onChange={(e) => setMovementForm(prev => ({ ...prev, quantity: parseInt(e.target.value) || 1 }))}
              required
            />
            <Input
              label={t('unitCost')}
              type="number"
              min={0}
              step={0.01}
              value={movementForm.unitCost}
              onChange={(e) => setMovementForm(prev => ({ ...prev, unitCost: parseFloat(e.target.value) || 0 }))}
            />
            <Input
              label={t('notes')}
              placeholder={t('notes')}
              value={movementForm.notes}
              onChange={(e) => setMovementForm(prev => ({ ...prev, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
              <Button variant="outline" type="button" onClick={() => setShowMovementModal(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isSubmitting}>
                {t('save')}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  // Other tabs implementation would go here
  return (
    <div className="space-y-6">
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('inventory')}</h1>
          <p className="text-secondary-500">{t('inventoryManagement')}</p>
        </div>
      </div>
      <div className="card">
        <div className="card-body">
          <div className="text-center py-12">
            <Package className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-secondary-900 mb-2">Tab: {activeTab}</h3>
            <p className="text-secondary-500">This tab is under construction</p>
          </div>
        </div>
      </div>
    </div>
  );
}