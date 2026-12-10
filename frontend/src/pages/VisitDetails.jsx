import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useForm, useFieldArray } from 'react-hook-form';
import { Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Calendar,
  User,
  Stethoscope,
  Tag,
  DollarSign,
  CreditCard,
  ArrowLeft,
  Edit,
  Save,
  Plus,
  Minus,
  Eye,
  Clock,
  CheckCircle,
  XCircle,
  ArrowRight,
  FileText,
  Package,
  Search,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell, TableFooter } from '../components/ui/Table';

const statusOptions = [
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

const consumableSchema = z.object({
  items: z.array(z.object({
    itemId: z.string().min(1, { message: 'Item is required' }),
    quantity: z.number().min(1, { message: 'Quantity must be at least 1' }),
  })).optional(),
});

const paymentSchema = z.object({
  amount: z.number().min(0).optional(),
  method: z.string().min(1, { message: 'Payment method is required' }).optional(),
  notes: z.string().optional(),
});

const clinicalNotesSchema = z.object({
  clinicalNotes: z.string().optional(),
});

export default function VisitDetails() {
  const { isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { t, isRTL } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();

  const [visit, setVisit] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');
  const [inventoryItems, setInventoryItems] = useState([]);
  const [showConsumableModal, setShowConsumableModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register: registerConsumable,
    control,
    handleSubmit: handleSubmitConsumable,
    formState: { errors: consumableErrors },
    reset: resetConsumableForm,
  } = useForm({
    resolver: zodResolver(consumableSchema),
    defaultValues: { items: [] },
  });

  const {
    register: registerPayment,
    control: paymentControl,
    handleSubmit: handleSubmitPayment,
    formState: { errors: paymentErrors },
    reset: resetPaymentForm,
  } = useForm({
    resolver: zodResolver(paymentSchema),
    defaultValues: { amount: 0, method: 'CASH', notes: '' },
  });

  const {
    register: registerClinical,
    handleSubmit: handleSubmitClinical,
    formState: { errors: clinicalErrors },
    reset: resetClinicalForm,
  } = useForm({
    resolver: zodResolver(clinicalNotesSchema),
    defaultValues: { clinicalNotes: '' },
  });

  useEffect(() => {
    if (visit) {
      resetClinicalForm({ clinicalNotes: visit.clinicalNotes || '' });
    }
  }, [visit]);

  const { fields: consumableFields, append: appendConsumable, remove: removeConsumable } = useFieldArray({ control, name: 'items' });

  useEffect(() => {
    resetConsumableForm({ items: [] });
    resetPaymentForm({ amount: 0, method: 'CASH', notes: '' });
    fetchVisit();
    fetchInventoryItems();
  }, [id]);

  const fetchVisit = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/visits/${id}`);
      setVisit(response.data);
    } catch (error) {
      toast.error(t('operationFailed'));
      navigate('/visits');
    } finally {
      setLoading(false);
    }
  };

  const fetchInventoryItems = async () => {
    try {
      const response = await api.get('/inventory', { params: { isActive: true, limit: 100 } });
      setInventoryItems(response.data.items);
    } catch (error) {
      console.error('Failed to fetch inventory');
    }
  };

  const handleStatusChange = async (status) => {
    try {
      setIsSubmitting(true);
      await api.put(`/visits/${id}/status`, { status });
      toast.success(t('statusUpdated'));
      fetchVisit();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleClinicalNotesSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      await api.put(`/visits/${id}/clinical`, data);
      toast.success(t('clinicalNotesUpdated'));
      fetchVisit();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleConsumableSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      await api.post(`/visits/${id}/consumables`, { items: data.items });
      toast.success(t('consumablesAdded'));
      setShowConsumableModal(false);
      fetchVisit();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePaymentSubmit = async (data) => {
    try {
      setIsSubmitting(true);
      await api.post(`/visits/${id}/payments`, data);
      toast.success(t('paymentRecorded'));
      setShowPaymentModal(false);
      fetchVisit();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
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
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getStatusVariant = (status) => {
    switch (status) {
      case 'COMPLETED': return 'success';
      case 'IN_PROGRESS': return 'info';
      case 'PENDING': return 'warning';
      case 'CANCELLED': return 'danger';
      default: return 'secondary';
    }
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'COMPLETED': return <CheckCircle className="w-4 h-4" />;
      case 'IN_PROGRESS': return <Clock className="w-4 h-4" />;
      case 'PENDING': return <Clock className="w-4 h-4" />;
      case 'CANCELLED': return <XCircle className="w-4 h-4" />;
      default: return <Clock className="w-4 h-4" />;
    }
  };

  const tabs = [
    { id: 'overview', label: t('overview'), icon: FileText },
    { id: 'services', label: t('services'), icon: Tag },
    { id: 'consumables', label: t('consumables'), icon: Package },
    { id: 'payments', label: t('payments'), icon: CreditCard },
    { id: 'clinical', label: t('clinicalNotes'), icon: Stethoscope },
  ];

  const canEdit = isAdmin || isReception || (isDoctor && visit?.doctorId === visit?.doctor?.id);

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!visit) return null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="page-title">{visit.visitId}</h1>
            <p className="text-secondary-500">{visit.patient.fullName} • {formatDate(visit.visitDate)}</p>
          </div>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant={getStatusVariant(visit.status)}>
            {getStatusIcon(visit.status)}
            {t(visit.status.toLowerCase().replace('_', ''))}
          </Badge>
          {(isAdmin || isReception) && (
            <Select
              value={visit.status}
              onChange={(e) => handleStatusChange(e.target.value)}
              options={statusOptions}
              className="w-40"
            />
          )}
        </div>
      </div>

      {/* Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('patient')}</p>
              <p className="stat-value font-medium">{visit.patient.fullName}</p>
              <p className="text-sm text-secondary-500">{visit.patient.patientId}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <User className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('doctor')}</p>
              <p className="stat-value font-medium">{visit.doctor?.user?.fullName || '-'}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Stethoscope className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('total')}</p>
              <p className="stat-value">{formatCurrency(visit.totalAmount)}</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-purple-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('balance')}</p>
              <p className={`stat-value ${visit.remainingBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {formatCurrency(visit.remainingBalance)}
              </p>
            </div>
            <div className={`${visit.remainingBalance > 0 ? 'bg-red-100' : 'bg-green-100'} p-3 rounded-xl`}>
              <CreditCard className={`w-6 h-6 ${visit.remainingBalance > 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="border-b border-secondary-200">
          <nav className="flex gap-4 px-6" aria-label="Tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 py-4 px-1 border-b-2 font-medium text-sm transition-colors ${
                  activeTab === tab.id
                    ? 'border-primary-600 text-primary-600'
                    : 'border-transparent text-secondary-500 hover:text-secondary-700'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </nav>
        </div>

        <div className="card-body">
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('visitInformation')}</h3>
                  <dl className="space-y-3">
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('visitId')}</dt>
                      <dd className="font-medium font-mono">{visit.visitId}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('visitDate')}</dt>
                      <dd className="font-medium">{formatDate(visit.visitDate)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('receptionist')}</dt>
                      <dd className="font-medium">{visit.reception?.user?.fullName || '-'}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('discount')}</dt>
                      <dd className="font-medium text-red-600">-{formatCurrency(visit.discount)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('commissionRate')}</dt>
                      <dd className="font-medium">{visit.commissionRate}%</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('doctorCommission')}</dt>
                      <dd className="font-medium text-primary-600">{formatCurrency(visit.commissionAmount)}</dd>
                    </div>
                  </dl>
                </div>

                <div>
                  <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('financialSummary')}</h3>
                  <dl className="space-y-3">
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('serviceRevenue')}</dt>
                      <dd className="font-medium">{formatCurrency(visit.totalAmount + visit.discount)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('discount')}</dt>
                      <dd className="font-medium text-red-600">-{formatCurrency(visit.discount)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('consumableCosts')}</dt>
                      <dd className="font-medium text-orange-600">-{formatCurrency(visit.consumableCost)}</dd>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('netProfit')}</dt>
                      <dd className="font-medium text-green-600">{formatCurrency(visit.netProfit)}</dd>
                    </div>
                    <div className="border-t border-secondary-200 pt-2">
                      <div className="flex justify-between">
                        <dt className="text-secondary-500">{t('doctorCommission')}</dt>
                        <dd className="font-medium text-primary-600">{formatCurrency(visit.commissionAmount)}</dd>
                      </div>
                    </div>
                    <div className="flex justify-between">
                      <dt className="text-secondary-500">{t('clinicProfit')}</dt>
                      <dd className="font-medium">{formatCurrency(visit.netProfit - visit.commissionAmount)}</dd>
                    </div>
                  </dl>
                </div>
              </div>

              <div>
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('complaint')}</h3>
                <p className="text-secondary-700 whitespace-pre-wrap">{visit.complaint}</p>
              </div>

              {visit.clinicalNotes && (
                <div className="pt-6 border-t border-secondary-200">
                  <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('clinicalNotes')}</h3>
                  <p className="text-secondary-700 whitespace-pre-wrap bg-secondary-50 p-4 rounded-lg">{visit.clinicalNotes}</p>
                </div>
              )}
            </div>
          )}

          {activeTab === 'services' && (
            <div>
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('service')}</TableHead>
                      <TableHead align="center">{t('quantity')}</TableHead>
                      <TableHead align="center">{t('unitPrice')}</TableHead>
                      <TableHead align="center">{t('totalPrice')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visit.services?.length > 0 ? (
                      visit.services.map((vs) => (
                        <TableRow key={vs.id}>
                          <TableCell>
                            <p className="font-medium">{vs.service.name}</p>
                            {vs.service.nameAr && <p className="text-sm text-secondary-500">{vs.service.nameAr}</p>}
                          </TableCell>
                          <TableCell align="center">{vs.quantity}</TableCell>
                          <TableCell align="center">{formatCurrency(vs.unitPrice)}</TableCell>
                          <TableCell align="center">{formatCurrency(vs.totalPrice)}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={4} className="text-center py-8 text-secondary-500">
                          {t('noData')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableHead colSpan={3} align="left">{t('total')}</TableHead>
                      <TableHead align="center">{formatCurrency(visit.services?.reduce((sum, s) => sum + s.totalPrice, 0))}</TableHead>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'consumables' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-secondary-900">{t('consumables')}</h3>
                {(isAdmin || isReception || (isDoctor && canEdit)) && (
                  <Button onClick={() => { resetConsumableForm({ items: [] }); setShowConsumableModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
                    {t('addConsumables')}
                  </Button>
                )}
              </div>
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('item')}</TableHead>
                      <TableHead align="center">{t('quantity')}</TableHead>
                      <TableHead align="center">{t('unitCost')}</TableHead>
                      <TableHead align="center">{t('totalCost')}</TableHead>
                      <TableHead>{t('recordedBy')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visit.consumables?.length > 0 ? (
                      visit.consumables.map((c) => (
                        <TableRow key={c.id}>
                          <TableCell>
                            <p className="font-medium">{c.item.name}</p>
                            {c.item.nameAr && <p className="text-sm text-secondary-500">{c.item.nameAr}</p>}
                          </TableCell>
                          <TableCell align="center">{c.quantity}</TableCell>
                          <TableCell align="center">{formatCurrency(c.unitCost)}</TableCell>
                          <TableCell align="center">{formatCurrency(c.totalCost)}</TableCell>
                          <TableCell>{c.recordedBy}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-secondary-500">
                          {t('noConsumablesRecorded')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableHead colSpan={3} align="left">{t('totalConsumableCosts')}</TableHead>
                      <TableHead align="center">{formatCurrency(visit.consumableCost)}</TableHead>
                      <TableHead></TableHead>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div>
              <div className="flex justify-between items-center mb-4">
                <h3 className="text-lg font-semibold text-secondary-900">{t('payments')}</h3>
                {(isAdmin || isReception) && visit.remainingBalance > 0 && (
                  <Button onClick={() => { resetPaymentForm({ amount: visit.remainingBalance, method: 'CASH', notes: '' }); setShowPaymentModal(true); }} leftIcon={<Plus className="w-4 h-4" />}>
                    {t('recordPayment')}
                  </Button>
                )}
              </div>
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('date')}</TableHead>
                      <TableHead align="center">{t('amount')}</TableHead>
                      <TableHead>{t('method')}</TableHead>
                      <TableHead>{t('status')}</TableHead>
                      <TableHead>{t('notes')}</TableHead>
                      <TableHead>{t('receivedBy')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {visit.payments?.length > 0 ? (
                      visit.payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell>{formatDate(p.receivedAt)}</TableCell>
                          <TableCell align="center">{formatCurrency(p.amount)}</TableCell>
                          <TableCell>{p.method}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                p.status === 'PAID' ? 'success' :
                                p.status === 'PARTIAL' ? 'warning' :
                                p.status === 'REFUNDED' ? 'danger' : 'info'
                              }
                            >
                              {p.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{p.notes || '-'}</TableCell>
                          <TableCell>{p.receivedBy}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={6} className="text-center py-8 text-secondary-500">
                          {t('noPaymentsRecorded')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                  <TableFooter>
                    <TableRow>
                      <TableHead align="left">{t('totalPaid')}</TableHead>
                      <TableHead align="center">{formatCurrency(visit.paidAmount)}</TableHead>
                      <TableHead colSpan={4}></TableHead>
                    </TableRow>
                  </TableFooter>
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'clinical' && (
            <div>
              <form onSubmit={handleSubmitClinical(handleClinicalNotesSubmit)} className="space-y-4">
                <div>
                  <label className="label">{t('clinicalNotes')}</label>
                  <textarea
                    {...registerClinical('clinicalNotes')}
                    rows={8}
                    className="input resize-y"
                    placeholder={t('clinicalNotes')}
                  />
                  {clinicalErrors.clinicalNotes && (
                    <p className="mt-1 text-sm text-red-600">{clinicalErrors.clinicalNotes.message}</p>
                  )}
                </div>
                <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
                  <Button type="submit" loading={isSubmitting} leftIcon={<Save className="w-4 h-4" />}>
                    {t('save')}
                  </Button>
                </div>
              </form>
            </div>
          )}
        </div>
      </div>

      {/* Add Consumables Modal */}
      <Modal
        isOpen={showConsumableModal}
        onClose={() => setShowConsumableModal(false)}
        title={t('addConsumables')}
        size="lg"
      >
        <form onSubmit={handleSubmitConsumable(handleConsumableSubmit)} className="space-y-4">
          {consumableFields.map((field, index) => (
            <div key={field.id} className="flex gap-3">
              <Controller
                name={`items.${index}.itemId`}
                control={control}
                render={({ field }) => (
                  <Select
                    label={t('item')}
                    options={[{ value: '', label: t('selectItem') }, ...inventoryItems.filter(i => i.quantity > 0)]}
                    value={field.value}
                    onChange={(e) => field.onChange(e.target.value)}
                    className="flex-1"
                  />
                )}
              />
              <Controller
                name={`items.${index}.quantity`}
                control={control}
                render={({ field }) => (
                  <Input
                    label={t('quantity')}
                    type="number"
                    min={1}
                    value={field.value === '' ? '' : field.value}
                    onChange={(e) => field.onChange(parseInt(e.target.value) || 1)}
                    className="w-32"
                  />
                )}
              />
              {consumableFields.length > 1 && (
                <Button
                  variant="ghost"
                  size="sm"
                  type="button"
                  onClick={() => removeConsumable(index)}
                  className="mt-10 text-red-600"
                >
                  <Minus className="w-4 h-4" />
                </Button>
              )}
            </div>
          ))}
          {consumableFields.length === 0 && (
            <Button
              variant="outline"
              type="button"
              onClick={() => appendConsumable({ itemId: '', quantity: 1 })}
              className="w-full"
            >
              <Plus className="w-4 h-4 mr-2" />
              {t('addItem')}
            </Button>
          )}
          <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
            <Button variant="outline" type="button" onClick={() => setShowConsumableModal(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" loading={isSubmitting}>
              {t('save')}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Record Payment Modal */}
      <Modal
        isOpen={showPaymentModal}
        onClose={() => setShowPaymentModal(false)}
        title={t('recordPayment')}
        size="sm"
      >
        <form onSubmit={handleSubmitPayment(handlePaymentSubmit)} className="space-y-4">
          <Controller
            name="amount"
            control={paymentControl}
            render={({ field }) => (
              <Input
                label={t('amount')}
                type="number"
                min={0.01}
                step={0.01}
                value={field.value === '' ? '' : field.value}
                onChange={(e) => field.onChange(parseFloat(e.target.value))}
                leftIcon={<DollarSign className="w-5 h-5 text-secondary-400" />}
                error={paymentErrors.amount?.message}
              />
            )}
          />
          <Controller
            name="method"
            control={paymentControl}
            render={({ field }) => (
              <Select
                label={t('method')}
                options={[
                  { value: 'CASH', label: 'Cash' },
                  { value: 'CARD', label: 'Card' },
                  { value: 'INSURANCE', label: 'Insurance' },
                  { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
                  { value: 'OTHER', label: 'Other' },
                ]}
                value={field.value}
                onChange={(e) => field.onChange(e.target.value)}
                error={paymentErrors.method?.message}
              />
            )}
          />
          <Input
            label={t('notes')}
            placeholder={t('notes')}
            {...registerPayment('notes')}
          />
          <div className="flex justify-end gap-3 pt-4 border-t border-secondary-200">
            <Button variant="outline" type="button" onClick={() => setShowPaymentModal(false)}>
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

