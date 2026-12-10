import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  DollarSign,
  Users,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  FileText,
  Calculator,
  CreditCard,
  ArrowLeft,
  Save,
  Filter,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const commissionTabs = [
  { id: 'overview', label: 'Overview', icon: DollarSign },
  { id: 'rates', label: 'Doctor Rates', icon: Calculator },
  { id: 'transactions', label: 'Transactions', icon: FileText },
  { id: 'payments', label: 'Payments', icon: CreditCard },
];

export default function Commissions() {
  const { isAdmin, isDoctor, user, preferences } = useAuth();
  const { isRTL, t } = useLanguage();

  const [activeTab, setActiveTab] = useState('overview');
  const [loading, setLoading] = useState(true);

  // Overview data
  const [summary, setSummary] = useState({ totalCommissions: 0, paidCommissions: 0, pendingCommissions: 0, totalVisits: 0 });
  const [doctorPerformance, setDoctorPerformance] = useState([]);

  // Rates data
  const [rates, setRates] = useState([]);
  const [showRateModal, setShowRateModal] = useState(false);
  const [editingRate, setEditingRate] = useState(null);
  const [rateForm, setRateForm] = useState({ doctorId: '', serviceId: '', rateType: 'PERCENTAGE', rateValue: 0, effectiveFrom: '', effectiveTo: '' });
  const [isRateSubmitting, setIsRateSubmitting] = useState(false);

  // Transactions data
  const [transactions, setTransactions] = useState([]);
  const [transPage, setTransPage] = useState(1);
  const [transTotalPages, setTransTotalPages] = useState(1);
  const [transTotal, setTransTotal] = useState(0);
  const [transFilters, setTransFilters] = useState({ doctorId: '', status: '', dateFrom: '', dateTo: '' });

  // Payments data
  const [payments, setPayments] = useState([]);
  const [payPage, setPayPage] = useState(1);
  const [payTotalPages, setPayTotalPages] = useState(1);
  const [payTotal, setPayTotal] = useState(0);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [selectedTransaction, setSelectedTransaction] = useState(null);
  const [paymentForm, setPaymentForm] = useState({ amount: 0, paymentMethod: 'CASH', notes: '', transactionIds: [] });
  const [isPaymentSubmitting, setIsPaymentSubmitting] = useState(false);

  // Doctors and services for dropdowns
  const [doctors, setDoctors] = useState([]);
  const [services, setServices] = useState([]);

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/users/doctors');
      setDoctors(response.data.map(d => ({ id: d.id, name: d.name })));
    } catch (error) {
      console.error('Failed to fetch doctors');
    }
  };

  const fetchServices = async () => {
    try {
      const response = await api.get('/services', { params: { isActive: true, limit: 100 } });
      setServices(response.data.services);
    } catch (error) {
      console.error('Failed to fetch services');
    }
  };

  const fetchOverview = async () => {
    try {
      const response = await api.get('/commissions/summary', {
        params: isDoctor ? { doctorId: user.doctor?.id } : {}
      });
      setSummary(response.data);
    } catch (error) {
      console.error('Failed to fetch commission summary');
    }
  };

  const fetchDoctorPerformance = async () => {
    try {
      const response = await api.get('/commissions/doctor-performance');
      setDoctorPerformance(response.data);
    } catch (error) {
      console.error('Failed to fetch doctor performance');
    }
  };

  const fetchRates = async () => {
    try {
      const response = await api.get('/commissions/rates', { params: { isActive: true, limit: 100 } });
      setRates(response.data.rates);
    } catch (error) {
      console.error('Failed to fetch commission rates');
    }
  };

  const fetchTransactions = async () => {
    try {
      setLoading(true);
      const params = {
        page: transPage,
        limit: 20,
        ...transFilters,
        ...(isDoctor && { doctorId: user.doctor?.id })
      };
      const response = await api.get('/commissions/transactions', { params });
      setTransactions(response.data.transactions);
      setTransTotalPages(response.data.pagination.pages);
      setTransTotal(response.data.pagination.total);
    } catch (error) {
      console.error('Failed to fetch transactions');
    } finally {
      setLoading(false);
    }
  };

  const fetchPayments = async () => {
    try {
      setLoading(true);
      const params = {
        page: payPage,
        limit: 20,
        ...(isDoctor && { doctorId: user.doctor?.id })
      };
      const response = await api.get('/commissions/payments', { params });
      setPayments(response.data.payments);
      setPayTotalPages(response.data.pagination.pages);
      setPayTotal(response.data.pagination.total);
    } catch (error) {
      console.error('Failed to fetch payments');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
    fetchServices();
    fetchOverview();
    if (isAdmin) fetchDoctorPerformance();
  }, [isAdmin]);

  useEffect(() => {
    if (isAdmin) fetchRates();
  }, [activeTab, isAdmin]);

  useEffect(() => {
    if (activeTab === 'transactions') fetchTransactions();
    if (activeTab === 'payments') fetchPayments();
  }, [activeTab, transPage, payPage, transFilters]);

  const handleRateSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setIsRateSubmitting(true);
    try {
      const payload = {
        ...rateForm,
        rateValue: parseFloat(rateForm.rateValue),
        effectiveFrom: rateForm.effectiveFrom || null,
        effectiveTo: rateForm.effectiveTo || null,
      };
      if (editingRate) {
        await api.put(`/commissions/rates/${editingRate.id}`, payload);
        toast.success('Rate updated');
      } else {
        await api.post('/commissions/rates', payload);
        toast.success('Rate created');
      }
      setShowRateModal(false);
      fetchRates();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setIsRateSubmitting(false);
    }
  };

  const openAddRateModal = () => {
    setEditingRate(null);
    setRateForm({ doctorId: '', serviceId: '', rateType: 'PERCENTAGE', rateValue: 0, effectiveFrom: '', effectiveTo: '' });
    setShowRateModal(true);
  };

  const openEditRateModal = (rate) => {
    setEditingRate(rate);
    setRateForm({
      doctorId: rate.doctorId,
      serviceId: rate.serviceId || '',
      rateType: rate.rateType,
      rateValue: rate.rateValue,
      effectiveFrom: rate.effectiveFrom ? rate.effectiveFrom.split('T')[0] : '',
      effectiveTo: rate.effectiveTo ? rate.effectiveTo.split('T')[0] : '',
    });
    setShowRateModal(true);
  };

  const handlePaymentSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin || !selectedTransaction) return;
    setIsPaymentSubmitting(true);
    try {
      await api.post('/commissions/payments', {
        doctorId: selectedTransaction.doctorId,
        amount: parseFloat(paymentForm.amount),
        paymentMethod: paymentForm.paymentMethod,
        notes: paymentForm.notes,
        transactionIds: paymentForm.transactionIds,
      });
      toast.success('Payment recorded');
      setShowPaymentModal(false);
      setPaymentForm({ amount: 0, paymentMethod: 'CASH', notes: '', transactionIds: [] });
      fetchPayments();
      fetchTransactions();
    } catch (error) {
      toast.error(error.response?.data?.message || 'Operation failed');
    } finally {
      setIsPaymentSubmitting(false);
    }
  };

  const openPaymentModal = (transaction) => {
    setSelectedTransaction(transaction);
    setPaymentForm({
      amount: transaction.pendingAmount,
      paymentMethod: 'CASH',
      notes: '',
      transactionIds: [transaction.id],
    });
    setShowPaymentModal(true);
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

  const getStatusBadge = (status) => {
    switch (status) {
      case 'PAID':
        return <Badge variant="success" dot>{t('paid')}</Badge>;
      case 'PENDING':
        return <Badge variant="warning" dot>{t('pending')}</Badge>;
      case 'PARTIAL':
        return <Badge variant="info" dot>{t('partial')}</Badge>;
      default:
        return <Badge variant="secondary" dot>{status}</Badge>;
    }
  };

  // Render different tabs
  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('commissions')}</h1>
            <p className="text-secondary-500">{t('commissionManagement')}</p>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalCommissions')}</p>
                <p className="stat-value">{formatCurrency(summary.totalCommissions)}</p>
              </div>
              <div className="bg-primary-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-primary-500" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('paidCommissions')}</p>
                <p className="stat-value text-green-600">{formatCurrency(summary.paidCommissions)}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('pendingCommissions')}</p>
                <p className="stat-value text-orange-600">{formatCurrency(summary.pendingCommissions)}</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-orange-500" />
              </div>
            </div>
          </div>
          <div className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalVisits')}</p>
                <p className="stat-value">{summary.totalVisits}</p>
              </div>
              <div className="bg-secondary-100 p-3 rounded-xl">
                <Users className="w-6 h-6 text-secondary-500" />
              </div>
            </div>
          </div>
        </div>

        {/* Doctor Performance */}
        <div className="card">
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('doctorPerformance')}</h3>
          </div>
          <div className="card-body p-0">
            {doctorPerformance.length > 0 ? (
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('doctor')}</TableHead>
                      <TableHead align="center">{t('totalVisits')}</TableHead>
                      <TableHead align="center">{t('totalRevenue')}</TableHead>
                      <TableHead align="center">{t('totalCommission')}</TableHead>
                      <TableHead align="center">{t('paidCommission')}</TableHead>
                      <TableHead align="center">{t('pendingCommission')}</TableHead>
                      <TableHead align="center">{t('commissionRate')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {doctorPerformance.map((doc) => (
                      <TableRow key={doc.doctorId}>
                        <TableCell className="font-medium">{doc.doctorName}</TableCell>
                        <TableCell align="center">{doc.totalVisits}</TableCell>
                        <TableCell align="center">{formatCurrency(doc.totalRevenue)}</TableCell>
                        <TableCell align="center">{formatCurrency(doc.totalCommission)}</TableCell>
                        <TableCell align="center" className="text-green-600 font-medium">{formatCurrency(doc.paidCommission)}</TableCell>
                        <TableCell align="center" className="text-orange-600 font-medium">{formatCurrency(doc.pendingCommission)}</TableCell>
                        <TableCell align="center">{doc.commissionRate || 0}%</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <Users className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
                <p className="text-secondary-500">No doctor performance data available</p>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'rates') {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('commissionRates')}</h1>
            <p className="text-secondary-500">{t('commissionRateManagement')}</p>
          </div>
          {isAdmin && (
            <Button onClick={openAddRateModal} leftIcon={<Plus className="w-4 h-4" />}>
              {t('addRate')}
            </Button>
          )}
        </div>

        <div className="card">
          <div className="card-body p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
              </div>
            ) : rates.length > 0 ? (
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('doctor')}</TableHead>
                      <TableHead>{t('service')}</TableHead>
                      <TableHead align="center">{t('rateType')}</TableHead>
                      <TableHead align="center">{t('rateValue')}</TableHead>
                      <TableHead align="center">{t('effectiveFrom')}</TableHead>
                      <TableHead align="center">{t('effectiveTo')}</TableHead>
                      <TableHead align="center">{t('status')}</TableHead>
                      <TableHead>{t('actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rates.map((rate) => (
                      <TableRow key={rate.id}>
                        <TableCell className="font-medium">{rate.doctor?.user?.fullName || rate.doctorId}</TableCell>
                        <TableCell>{rate.service?.name || t('allServices')}</TableCell>
                        <TableCell align="center">
                          <Badge variant={rate.rateType === 'PERCENTAGE' ? 'info' : 'secondary'}>
                            {rate.rateType === 'PERCENTAGE' ? '%' : t('fixed')}
                          </Badge>
                        </TableCell>
                        <TableCell align="center">
                          {rate.rateType === 'PERCENTAGE' ? `${rate.rateValue}%` : formatCurrency(rate.rateValue)}
                        </TableCell>
                        <TableCell align="center">{rate.effectiveFrom ? formatDate(rate.effectiveFrom) : '-'}</TableCell>
                        <TableCell align="center">{rate.effectiveTo ? formatDate(rate.effectiveTo) : t('ongoing')}</TableCell>
                        <TableCell align="center">
                          {rate.isActive ? (
                            <Badge variant="success" dot>{t('active')}</Badge>
                          ) : (
                            <Badge variant="secondary" dot>{t('inactive')}</Badge>
                          )}
                        </TableCell>
                        <TableCell>
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditRateModal(rate)}
                              aria-label={t('edit')}
                            >
                              <Edit className="w-4 h-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <Calculator className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
                <p className="text-secondary-500 mb-4">No commission rates configured</p>
                {isAdmin && (
                  <Button onClick={openAddRateModal} leftIcon={<Plus className="w-4 h-4" />}>
                    {t('addRate')}
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Rate Modal */}
        <Modal
          isOpen={showRateModal}
          onClose={() => setShowRateModal(false)}
          title={editingRate ? t('editRate') : t('addRate')}
          size="lg"
        >
          <form onSubmit={handleRateSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label={t('doctor')}
                options={[{ value: '', label: t('selectDoctor') }, ...doctors]}
                value={rateForm.doctorId}
                onChange={(e) => setRateForm(prev => ({ ...prev, doctorId: e.target.value }))}
                required
              />
              <Select
                label={t('service')}
                options={[{ value: '', label: t('allServices') }, ...services.map(s => ({ value: s.id, label: s.name }))]}
                value={rateForm.serviceId}
                onChange={(e) => setRateForm(prev => ({ ...prev, serviceId: e.target.value }))}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Select
                label={t('rateType')}
                options={[
                  { value: 'PERCENTAGE', label: t('percentage') },
                  { value: 'FIXED', label: t('fixedAmount') },
                ]}
                value={rateForm.rateType}
                onChange={(e) => setRateForm(prev => ({ ...prev, rateType: e.target.value }))}
              />
              <Input
                label={t('rateValue')}
                type="number"
                min={0}
                step={0.01}
                value={rateForm.rateValue}
                onChange={(e) => setRateForm(prev => ({ ...prev, rateValue: parseFloat(e.target.value) || 0 }))}
                required
                placeholder={rateForm.rateType === 'PERCENTAGE' ? 'e.g., 15' : 'e.g., 50'}
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <Input
                label={t('effectiveFrom')}
                type="date"
                value={rateForm.effectiveFrom}
                onChange={(e) => setRateForm(prev => ({ ...prev, effectiveFrom: e.target.value }))}
              />
              <Input
                label={t('effectiveTo')}
                type="date"
                value={rateForm.effectiveTo}
                onChange={(e) => setRateForm(prev => ({ ...prev, effectiveTo: e.target.value }))}
              />
            </div>
            <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
              <Button variant="outline" type="button" onClick={() => setShowRateModal(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isRateSubmitting} leftIcon={<Save className="w-4 h-4" />}>
                {t('save')}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  if (activeTab === 'transactions') {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('commissionTransactions')}</h1>
            <p className="text-secondary-500">{t('commissionTransactionHistory')}</p>
          </div>
        </div>

        {/* Filters */}
        <div className="card">
          <div className="card-body">
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Select
                label={t('doctor')}
                options={[{ value: '', label: t('allDoctors') }, ...doctors]}
                value={transFilters.doctorId}
                onChange={(e) => setTransFilters(prev => ({ ...prev, doctorId: e.target.value, page: 1 }))}
              />
              <Select
                label={t('status')}
                options={[
                  { value: '', label: t('allStatus') },
                  { value: 'PENDING', label: t('pending') },
                  { value: 'PAID', label: t('paid') },
                  { value: 'PARTIAL', label: t('partial') },
                ]}
                value={transFilters.status}
                onChange={(e) => setTransFilters(prev => ({ ...prev, status: e.target.value, page: 1 }))}
              />
              <Input
                label={t('dateFrom')}
                type="date"
                value={transFilters.dateFrom}
                onChange={(e) => setTransFilters(prev => ({ ...prev, dateFrom: e.target.value, page: 1 }))}
              />
              <Input
                label={t('dateTo')}
                type="date"
                value={transFilters.dateTo}
                onChange={(e) => setTransFilters(prev => ({ ...prev, dateTo: e.target.value, page: 1 }))}
              />
            </div>
          </div>
        </div>

        {/* Transactions Table */}
        <div className="card">
          <div className="card-body p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
              </div>
            ) : transactions.length > 0 ? (
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('date')}</TableHead>
                      <TableHead>{t('doctor')}</TableHead>
                      <TableHead>{t('visit')}</TableHead>
                      <TableHead align="center">{t('visitAmount')}</TableHead>
                      <TableHead align="center">{t('commissionRate')}</TableHead>
                      <TableHead align="center">{t('commissionAmount')}</TableHead>
                      <TableHead align="center">{t('paidAmount')}</TableHead>
                      <TableHead align="center">{t('pendingAmount')}</TableHead>
                      <TableHead align="center">{t('status')}</TableHead>
                      <TableHead>{t('actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {transactions.map((txn) => (
                      <TableRow key={txn.id}>
                        <TableCell>{formatDate(txn.createdAt)}</TableCell>
                        <TableCell className="font-medium">{txn.doctor?.user?.fullName}</TableCell>
                        <TableCell>#{txn.visitId?.slice(-8)}</TableCell>
                        <TableCell align="center">{formatCurrency(txn.visitAmount)}</TableCell>
                        <TableCell align="center">{txn.commissionRate}%</TableCell>
                        <TableCell align="center" className="font-medium">{formatCurrency(txn.commissionAmount)}</TableCell>
                        <TableCell align="center" className="text-green-600">{formatCurrency(txn.paidAmount)}</TableCell>
                        <TableCell align="center" className="text-orange-600">{formatCurrency(txn.pendingAmount)}</TableCell>
                        <TableCell align="center">{getStatusBadge(txn.status)}</TableCell>
                        <TableCell>
                          {isAdmin && txn.pendingAmount > 0 && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openPaymentModal(txn)}
                              aria-label={t('recordPayment')}
                            >
                              <CreditCard className="w-4 h-4" />
                            </Button>
                          )}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <FileText className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
                <p className="text-secondary-500">No commission transactions found</p>
              </div>
            )}
          </div>

          {/* Pagination */}
          {transTotalPages > 1 && (
            <div className="card-footer flex items-center justify-between">
              <p className="text-sm text-secondary-500">
                {t('showing')} {(transPage - 1) * 20 + 1} {t('to')} {Math.min(transPage * 20, transTotal)} {t('of')} {transTotal} {t('entries')}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setTransPage(transPage - 1)} disabled={transPage === 1}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="px-3 py-1 text-sm font-medium text-secondary-700">
                  {t('page')} {transPage} {t('of')} {transTotalPages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setTransPage(transPage + 1)} disabled={transPage === transTotalPages}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeTab === 'payments') {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('commissionPayments')}</h1>
            <p className="text-secondary-500">{t('commissionPaymentHistory')}</p>
          </div>
        </div>

        {/* Payments Table */}
        <div className="card">
          <div className="card-body p-0">
            {loading ? (
              <div className="flex items-center justify-center h-64">
                <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
              </div>
            ) : payments.length > 0 ? (
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('date')}</TableHead>
                      <TableHead>{t('doctor')}</TableHead>
                      <TableHead align="center">{t('amount')}</TableHead>
                      <TableHead align="center">{t('paymentMethod')}</TableHead>
                      <TableHead>{t('notes')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {payments.map((payment) => (
                      <TableRow key={payment.id}>
                        <TableCell>{formatDate(payment.createdAt)}</TableCell>
                        <TableCell className="font-medium">{payment.doctor?.user?.fullName}</TableCell>
                        <TableCell align="center" className="font-medium text-green-600">{formatCurrency(payment.amount)}</TableCell>
                        <TableCell align="center">
                          <Badge variant="info">{payment.paymentMethod}</Badge>
                        </TableCell>
                        <TableCell>{payment.notes || '-'}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            ) : (
              <div className="text-center py-12">
                <CreditCard className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
                <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
                <p className="text-secondary-500">No commission payments recorded</p>
              </div>
            )}
          </div>

          {/* Pagination */}
          {payTotalPages > 1 && (
            <div className="card-footer flex items-center justify-between">
              <p className="text-sm text-secondary-500">
                {t('showing')} {(payPage - 1) * 20 + 1} {t('to')} {Math.min(payPage * 20, payTotal)} {t('of')} {payTotal} {t('entries')}
              </p>
              <div className="flex items-center gap-2">
                <Button variant="outline" size="sm" onClick={() => setPayPage(payPage - 1)} disabled={payPage === 1}>
                  <ChevronLeft className="w-4 h-4" />
                </Button>
                <span className="px-3 py-1 text-sm font-medium text-secondary-700">
                  {t('page')} {payPage} {t('of')} {payTotalPages}
                </span>
                <Button variant="outline" size="sm" onClick={() => setPayPage(payPage + 1)} disabled={payPage === payTotalPages}>
                  <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Payment Modal */}
        <Modal
          isOpen={showPaymentModal}
          onClose={() => setShowPaymentModal(false)}
          title={t('recordPayment')}
          size="lg"
        >
          <form onSubmit={handlePaymentSubmit} className="space-y-4">
            <div className="bg-secondary-50 p-4 rounded-lg">
              <p className="text-secondary-600 mb-1">{t('doctor')}: <span className="font-medium">{selectedTransaction?.doctor?.user?.fullName}</span></p>
              <p className="text-secondary-600">{t('pendingAmount')}: <span className="font-medium text-orange-600">{formatCurrency(selectedTransaction?.pendingAmount)}</span></p>
            </div>
            <Input
              label={t('amount')}
              type="number"
              min={0.01}
              max={selectedTransaction?.pendingAmount}
              step={0.01}
              value={paymentForm.amount}
              onChange={(e) => setPaymentForm(prev => ({ ...prev, amount: parseFloat(e.target.value) || 0 }))}
              required
            />
            <Select
              label={t('paymentMethod')}
              options={[
                { value: 'CASH', label: t('cash') },
                { value: 'BANK_TRANSFER', label: t('bankTransfer') },
                { value: 'CARD', label: t('card') },
                { value: 'OTHER', label: t('other') },
              ]}
              value={paymentForm.paymentMethod}
              onChange={(e) => setPaymentForm(prev => ({ ...prev, paymentMethod: e.target.value }))}
            />
            <Input
              label={t('notes')}
              placeholder={t('notes')}
              value={paymentForm.notes}
              onChange={(e) => setPaymentForm(prev => ({ ...prev, notes: e.target.value }))}
            />
            <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
              <Button variant="outline" type="button" onClick={() => setShowPaymentModal(false)}>
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isPaymentSubmitting}>
                {t('save')}
              </Button>
            </div>
          </form>
        </Modal>
      </div>
    );
  }

  return null;
}