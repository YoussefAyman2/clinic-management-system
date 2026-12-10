import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  Phone,
  Calendar,
  MapPin,
  Stethoscope,
  FileText,
  CreditCard,
  DollarSign,
  TrendingUp,
  ArrowLeft,
  Edit,
  Plus,
  Clock,
  Eye,
  ArrowRight,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

export default function PatientProfile() {
  const { isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { t, isRTL } = useLanguage();
  const { id } = useParams();
  const navigate = useNavigate();

  const [patient, setPatient] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState('overview');

  useEffect(() => {
    fetchPatient();
  }, [id]);

  const fetchPatient = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/patients/${id}`);
      setPatient(response.data);
    } catch (error) {
      toast.error(t('patientNotFound'));
      navigate('/patients');
    } finally {
      setLoading(false);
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

  const tabs = [
    { id: 'overview', label: t('overview'), icon: Users },
    { id: 'visits', label: t('visitHistory'), icon: Calendar },
    { id: 'payments', label: t('payments'), icon: CreditCard },
  ];

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (!patient) return null;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="page-title">{patient.fullName}</h1>
            <p className="text-secondary-500">{patient.patientId} • {patient.phone}</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          {(isAdmin || isReception) && (
            <Button variant="outline" onClick={() => navigate(`/patients/${id}/edit`)} leftIcon={<Edit className="w-4 h-4" />}>
              {t('edit')}
            </Button>
          )}
          {(isAdmin || isReception) && (
            <Button onClick={() => navigate(`/visits/add?patientId=${id}`)} leftIcon={<Plus className="w-4 h-4" />}>
              {t('newVisit')}
            </Button>
          )}
        </div>
      </div>

      {/* Patient Info Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalCharges')}</p>
              <p className="stat-value">{formatCurrency(patient.totalCharges)}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalPaid')}</p>
              <p className="stat-value">{formatCurrency(patient.totalPaid)}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <TrendingUp className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('outstandingBalance')}</p>
              <p className={`stat-value ${patient.outstandingBalance > 0 ? 'text-red-600' : 'text-green-600'}`}>
                {formatCurrency(patient.outstandingBalance)}
              </p>
            </div>
            <div className={`${patient.outstandingBalance > 0 ? 'bg-red-100' : 'bg-green-100'} p-3 rounded-xl`}>
              <CreditCard className={`w-6 h-6 ${patient.outstandingBalance > 0 ? 'text-red-500' : 'text-green-500'}`} />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('visitHistory')}</p>
              <p className="stat-value">{patient.visits?.length || 0}</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-xl">
              <Calendar className="w-6 h-6 text-purple-500" />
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
              {/* Personal Info */}
              <div>
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('personalInformation')}</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <p className="text-sm text-secondary-500">{t('patientId')}</p>
                    <p className="font-medium text-secondary-900 font-mono">{patient.patientId}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('fullName')}</p>
                    <p className="font-medium text-secondary-900">{patient.fullName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('phone')}</p>
                    <p className="font-medium text-secondary-900 flex items-center gap-1">
                      <Phone className="w-4 h-4 text-secondary-400" />
                      {patient.phone}
                    </p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('age')}</p>
                    <p className="font-medium text-secondary-900">{patient.age || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('dateOfBirth')}</p>
                    <p className="font-medium text-secondary-900">{patient.dateOfBirth ? formatDate(patient.dateOfBirth) : '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('address')}</p>
                    <p className="font-medium text-secondary-900 flex items-center gap-1">
                      <MapPin className="w-4 h-4 text-secondary-400" />
                      {patient.address || '-'}
                    </p>
                  </div>
                </div>
              </div>

              {/* Medical Info */}
              <div className="pt-6 border-t border-secondary-200">
                <h3 className="text-lg font-semibold text-secondary-900 mb-4">{t('medicalInformation')}</h3>
                <div className="grid grid-cols-1 gap-4">
                  <div>
                    <p className="text-sm text-secondary-500">{t('mainComplaint')}</p>
                    <p className="font-medium text-secondary-900">{patient.mainComplaint || '-'}</p>
                  </div>
                  <div>
                    <p className="text-sm text-secondary-500">{t('medicalNotes')}</p>
                    <p className="font-medium text-secondary-900 whitespace-pre-wrap">{patient.medicalNotes || '-'}</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'visits' && (
            <div>
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('visitId')}</TableHead>
                      <TableHead>{t('visitDate')}</TableHead>
                      <TableHead>{t('doctor')}</TableHead>
                      <TableHead>{t('complaint')}</TableHead>
                      <TableHead>{t('status')}</TableHead>
                      <TableHead align="center">{t('total')}</TableHead>
                      <TableHead align="center">{t('paid')}</TableHead>
                      <TableHead align="center">{t('balance')}</TableHead>
                      <TableHead>{t('actions')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.visits?.length > 0 ? (
                      patient.visits.map((visit) => (
                        <TableRow key={visit.id}>
                          <TableCell className="font-mono text-sm">{visit.visitId}</TableCell>
                          <TableCell>{formatDate(visit.visitDate)}</TableCell>
                          <TableCell>{visit.doctor?.user?.fullName || '-'}</TableCell>
                          <TableCell>{visit.complaint}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                visit.status === 'COMPLETED' ? 'success' :
                                visit.status === 'IN_PROGRESS' ? 'info' :
                                visit.status === 'PENDING' ? 'warning' : 'danger'
                              }
                            >
                              {t(visit.status.toLowerCase())}
                            </Badge>
                          </TableCell>
                          <TableCell align="center">{formatCurrency(visit.totalAmount)}</TableCell>
                          <TableCell align="center">{formatCurrency(visit.paidAmount)}</TableCell>
                          <TableCell align="center">
                            {visit.remainingBalance > 0 ? (
                              <span className="text-red-600 font-medium">{formatCurrency(visit.remainingBalance)}</span>
                            ) : (
                              <Badge variant="success">{t('paid')}</Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Button variant="ghost" size="sm" onClick={() => navigate(`/visits/${visit.id}`)}>
                              <Eye className="w-4 h-4" />
                            </Button>
                          </TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={9} className="text-center py-8 text-secondary-500">
                          {t('noData')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}

          {activeTab === 'payments' && (
            <div>
              <div className="table-container">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>{t('date')}</TableHead>
                      <TableHead>{t('amount')}</TableHead>
                      <TableHead>{t('method')}</TableHead>
                      <TableHead>{t('status')}</TableHead>
                      <TableHead>{t('notes')}</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {patient.payments?.length > 0 ? (
                      patient.payments.map((payment) => (
                        <TableRow key={payment.id}>
                          <TableCell>{formatDate(payment.receivedAt)}</TableCell>
                          <TableCell>{formatCurrency(payment.amount)}</TableCell>
                          <TableCell>{payment.method}</TableCell>
                          <TableCell>
                            <Badge
                              variant={
                                payment.status === 'PAID' ? 'success' :
                                payment.status === 'PARTIAL' ? 'warning' :
                                payment.status === 'REFUNDED' ? 'danger' : 'info'
                              }
                            >
                              {payment.status}
                            </Badge>
                          </TableCell>
                          <TableCell>{payment.notes || '-'}</TableCell>
                        </TableRow>
                      ))
                    ) : (
                      <TableRow>
                        <TableCell colSpan={5} className="text-center py-8 text-secondary-500">
                          {t('noData')}
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}