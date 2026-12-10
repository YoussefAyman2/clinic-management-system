import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Calendar,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Filter,
  Eye,
  Edit,
  Clock,
  User,
  Stethoscope,
  CreditCard,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'PENDING', label: 'Pending' },
  { value: 'IN_PROGRESS', label: 'In Progress' },
  { value: 'COMPLETED', label: 'Completed' },
  { value: 'CANCELLED', label: 'Cancelled' },
];

export default function Visits() {
  const { isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { isRTL, t } = useLanguage();
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();

  const [visits, setVisits] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [filters, setFilters] = useState({
    status: '',
    dateFrom: '',
    dateTo: '',
    doctorId: '',
    search: '',
    patientId: searchParams.get('patientId') || '',
  });
  const [doctors, setDoctors] = useState([]);

  useEffect(() => {
    if (isDoctor) {
      fetchDoctors();
    }
  }, [isDoctor]);

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/users/doctors');
      setDoctors(response.data.map(d => ({ id: d.id, name: d.name })));
    } catch (error) {
      console.error('Failed to fetch doctors');
    }
  };

  const fetchVisits = async () => {
    try {
      setLoading(true);
      const params = { page, limit: 20, ...filters };
      // Remove empty filters
      Object.keys(params).forEach(key => params[key] === '' && delete params[key]);

      const response = await api.get('/visits', { params });
      setVisits(response.data.visits);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchVisits();
  }, [page, filters]);

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('visits')}</h1>
          <p className="text-secondary-500">{t('visitManagement')}</p>
        </div>
        {(isAdmin || isReception) && (
          <Button onClick={() => navigate('/visits/add')} leftIcon={<Plus className="w-4 h-4" />}>
            {t('addVisit')}
          </Button>
        )}
      </div>

      {/* Filters */}
      <div className="card">
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-6 gap-4 items-end">
            <div className="col-span-1 sm:col-span-2 lg:col-span-4 xl:col-span-6">
              <label className="block text-sm font-medium text-secondary-700 mb-1">{t('search')}</label>
              <div className="relative">
                <Search className="absolute inset-y-0 left-0 pl-3 flex items-center text-secondary-400 pointer-events-none" />
                <input
                  type="text"
                  placeholder={t('search')}
                  value={filters.search || searchParams.get('search') || ''}
                  onChange={(e) => handleFilterChange('search', e.target.value)}
                  className="input w-full pl-10"
                />
              </div>
            </div>
            <Select
              label={t('status')}
              options={statusOptions}
              value={filters.status}
              onChange={(e) => handleFilterChange('status', e.target.value)}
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
            {(isAdmin || isReception) && doctors.length > 0 && (
              <Select
                label={t('doctor')}
                options={[{ value: '', label: t('allDoctors') }, ...doctors]}
                value={filters.doctorId}
                onChange={(e) => handleFilterChange('doctorId', e.target.value)}
              />
            )}
            <Button variant="outline" onClick={() => setFilters({ status: '', dateFrom: '', dateTo: '', doctorId: '', search: '' })} className="w-full">
              <Filter className="w-4 h-4 mr-2" />
              {t('clearFilters')}
            </Button>
          </div>
        </div>
      </div>

      {/* Visits Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : visits.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('visitId')}</TableHead>
                    <TableHead>{t('visitDate')}</TableHead>
                    <TableHead>{t('patient')}</TableHead>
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
                  {visits.map((visit) => (
                    <TableRow key={visit.id}>
                      <TableCell className="font-mono text-sm">{visit.visitId}</TableCell>
                      <TableCell>{formatDate(visit.visitDate)}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-secondary-900">{visit.patient.fullName}</p>
                          <p className="text-sm text-secondary-500">{visit.patient.patientId}</p>
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Stethoscope className="w-4 h-4 text-secondary-400" />
                          {visit.doctor?.user?.fullName || '-'}
                        </div>
                      </TableCell>
                      <TableCell className="max-w-xs truncate">{visit.complaint}</TableCell>
                      <TableCell>
                        <Badge variant={getStatusVariant(visit.status)}>
                          {t(visit.status.toLowerCase().replace('_', ''))}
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
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/visits/${visit.id}`)}
                            aria-label={t('view')}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {((isAdmin || isReception) || (isDoctor && visit.doctorId === doctors.find(d => d.id === visit.doctorId)?.id)) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/visits/${visit.id}`)}
                              aria-label={t('edit')}
                            >
                              <Edit className="w-4 h-4" />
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
              <Calendar className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500 mb-4">No visits found</p>
              {(isAdmin || isReception) && (
                <Button onClick={() => navigate('/visits/add')} leftIcon={<Plus className="w-4 h-4" />}>
                  {t('addVisit')}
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
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page - 1)}
                disabled={page === 1}
              >
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="px-3 py-1 text-sm font-medium text-secondary-700">
                {t('page')} {page} {t('of')} {totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage(page + 1)}
                disabled={page === totalPages}
              >
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}