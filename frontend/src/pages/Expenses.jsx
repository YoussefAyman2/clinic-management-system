import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  DollarSign,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Trash2,
  Calendar,
  Filter,
  Save,
  ArrowLeft,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const expenseCategories = [
  'Rent', 'Utilities', 'Salaries', 'Medical Supplies', 'Equipment Maintenance',
  'Marketing', 'Insurance', 'Licenses', 'Cleaning', 'Other'
];

export default function Expenses() {
  const { isAdmin, preferences } = useAuth();
  const { isRTL, t } = useLanguage();

  const [expenses, setExpenses] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [summary, setSummary] = useState({ total: 0, byCategory: [] });
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({ category: '', dateFrom: '', dateTo: '' });
  const [showModal, setShowModal] = useState(false);
  const [editingExpense, setEditingExpense] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedExpense, setSelectedExpense] = useState(null);

  const [formData, setFormData] = useState({
    title: '',
    description: '',
    amount: 0,
    category: 'Other',
    expenseDate: new Date().toISOString().split('T')[0],
  });

  const fetchExpenses = async () => {
    try {
      setLoading(true);
      const response = await api.get('/expenses', {
        params: { page, limit: 20, search, ...filters },
      });
      setExpenses(response.data.expenses);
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
    fetchExpenses();
  }, [page, search, filters]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const openAddModal = () => {
    setEditingExpense(null);
    setFormData({
      title: '',
      description: '',
      amount: 0,
      category: 'Other',
      expenseDate: new Date().toISOString().split('T')[0],
    });
    setShowModal(true);
  };

  const openEditModal = (expense) => {
    setEditingExpense(expense);
    setFormData({
      title: expense.title,
      description: expense.description || '',
      amount: expense.amount,
      category: expense.category,
      expenseDate: expense.expenseDate.split('T')[0],
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    setIsSubmitting(true);
    try {
      const payload = {
        ...formData,
        amount: parseFloat(formData.amount),
      };

      if (editingExpense) {
        await api.put(`/expenses/${editingExpense.id}`, payload);
        toast.success(t('expenseUpdated'));
      } else {
        await api.post('/expenses', payload);
        toast.success(t('expenseCreated'));
      }
      setShowModal(false);
      fetchExpenses();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedExpense) return;
    try {
      await api.delete(`/expenses/${selectedExpense.id}`);
      toast.success(t('expenseDeleted'));
      setShowDeleteModal(false);
      fetchExpenses();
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('expenses')}</h1>
          <p className="text-secondary-500">{t('expenseManagement')}</p>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
            {t('addExpense')}
          </Button>
        )}
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalExpenses')}</p>
              <p className="stat-value text-red-600">{formatCurrency(summary.total)}</p>
            </div>
            <div className="bg-red-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('thisMonth')}</p>
              <p className="stat-value">{formatCurrency(summary.thisMonth || 0)}</p>
            </div>
            <div className="bg-primary-100 p-3 rounded-xl">
              <Calendar className="w-6 h-6 text-primary-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('categories')}</p>
              <p className="stat-value">{summary.byCategory?.length || 0}</p>
            </div>
            <div className="bg-secondary-100 p-3 rounded-xl">
              <Filter className="w-6 h-6 text-secondary-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="card">
        <div className="card-body">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <Search className="absolute inset-y-0 left-0 pl-3 flex items-center text-secondary-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t('searchExpenses')}
                value={search}
                onChange={handleSearch}
                className="input pl-10 w-full lg:w-1/2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              <Select
                label={t('category')}
                options={[{ value: '', label: t('allCategories') }, ...expenseCategories.map(c => ({ value: c, label: t(c.toLowerCase()) }))]}
                value={filters.category}
                onChange={(e) => handleFilterChange('category', e.target.value)}
              />
              <Input
                label={t('dateFrom')}
                type="date"
                value={filters.dateFrom}
                onChange={(e) => handleFilterChange('dateFrom', e.target.value)}
              />
              <Input
                label={t('dateTo')}
                type="date"
                value={filters.dateTo}
                onChange={(e) => handleFilterChange('dateTo', e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Expenses Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : expenses.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('date')}</TableHead>
                    <TableHead>{t('title')}</TableHead>
                    <TableHead>{t('category')}</TableHead>
                    <TableHead align="center">{t('amount')}</TableHead>
                    <TableHead>{t('description')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {expenses.map((expense) => (
                    <TableRow key={expense.id}>
                      <TableCell>{formatDate(expense.expenseDate)}</TableCell>
                      <TableCell className="font-medium">{expense.title}</TableCell>
                      <TableCell>
                        <Badge variant="secondary">{expense.category}</Badge>
                      </TableCell>
                      <TableCell align="center" className="text-red-600 font-medium">
                        {formatCurrency(expense.amount)}
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{expense.description || '-'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(expense)}
                              aria-label={t('edit')}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setSelectedExpense(expense);
                                setShowDeleteModal(true);
                              }}
                              aria-label={t('delete')}
                              className="text-red-600 hover:text-red-700"
                            >
                              <Trash2 className="w-4 h-4" />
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
              <DollarSign className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500 mb-4">No expenses recorded</p>
              {isAdmin && (
                <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
                  {t('addExpense')}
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

      {/* Category Breakdown */}
      {summary.byCategory && summary.byCategory.length > 0 && (
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('expensesByCategory')}</h3>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-4">
              {summary.byCategory.map((cat) => (
                <div key={cat.category} className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{cat.category}</p>
                  <p className="text-lg font-semibold text-red-600">{formatCurrency(cat.total)}</p>
                  <p className="text-xs text-secondary-400">{cat.count} {t('entries')}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingExpense ? t('editExpense') : t('addExpense')}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('title')}
              placeholder={t('title')}
              value={formData.title}
              onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
              required
            />
            <Select
              label={t('category')}
              options={expenseCategories.map(c => ({ value: c, label: c }))}
              value={formData.category}
              onChange={(e) => setFormData(prev => ({ ...prev, category: e.target.value }))}
              required
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('amount')}
              type="number"
              min={0}
              step={0.01}
              value={formData.amount}
              onChange={(e) => setFormData(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
              required
            />
            <Input
              label={t('expenseDate')}
              type="date"
              value={formData.expenseDate}
              onChange={(e) => setFormData(prev => ({ ...prev, expenseDate: e.target.value }))}
              required
            />
          </div>
          <Input
            label={t('description')}
            placeholder={t('description')}
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
          />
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

      {/* Delete Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={t('deleteExpense')}
        size="sm"
      >
        <p className="text-secondary-600 mb-6">
          {t('areYouSure')} {t('thisActionCannotBeUndone')}
        </p>
        <p className="font-medium text-secondary-900 mb-6">{selectedExpense?.title}</p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
            {t('noCancel')}
          </Button>
          <Button variant="danger" onClick={handleDelete} loading={isSubmitting}>
            {t('yesDelete')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}