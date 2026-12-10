import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Trash2,
  Phone,
  Calendar,
  MapPin,
  FileText,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

export default function Patients() {
  const { isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { isRTL, t } = useLanguage();
  const navigate = useNavigate();

  const [patients, setPatients] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedPatient, setSelectedPatient] = useState(null);

  const fetchPatients = async () => {
    try {
      setLoading(true);
      const response = await api.get('/patients', {
        params: { page, limit: 20, search },
      });
      setPatients(response.data.patients);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPatients();
  }, [page, search]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleDelete = async () => {
    if (!selectedPatient) return;
    try {
      await api.delete(`/patients/${selectedPatient.id}`);
      toast.success(t('patientDeleted'));
      setShowDeleteModal(false);
      fetchPatients();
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
          <h1 className="page-title">{t('patients')}</h1>
          <p className="text-secondary-500">{t('patientManagement')}</p>
        </div>
        {(isAdmin || isReception) && (
          <Button onClick={() => navigate('/patients/add')} leftIcon={<Plus className="w-4 h-4" />}>
            {t('addPatient')}
          </Button>
        )}
      </div>

      {/* Search */}
      <div className="card">
        <div className="card-body">
          <div className="flex flex-col sm:flex-row gap-4">
            <div className="relative flex-1">
              <Search className="absolute inset-y-0 right-0 pr-4 flex items-center text-secondary-400" />
              <input
                type="text"
                placeholder={t('search')}
                value={search}
                onChange={handleSearch}
                className="input pr-10 search-input"
              />
            </div>
          </div>
        </div>
      </div>

      {/* Patients Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : patients.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('patientId')}</TableHead>
                    <TableHead>{t('fullName')}</TableHead>
                    <TableHead>{t('phone')}</TableHead>
                    <TableHead>{t('age')}</TableHead>
                    <TableHead>{t('visitHistory')}</TableHead>
                    <TableHead>{t('outstandingBalance')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {patients.map((patient) => (
                    <TableRow key={patient.id}>
                      <TableCell className="font-mono text-sm">{patient.patientId}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-secondary-900">{patient.fullName}</p>
                          {patient.address && (
                            <p className="text-sm text-secondary-500 flex items-center gap-1">
                              <MapPin className="w-3 h-3" />
                              {patient.address}
                            </p>
                          )}
                        </div>
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-1">
                          <Phone className="w-4 h-4 text-secondary-400" />
                          {patient.phone}
                        </div>
                      </TableCell>
                      <TableCell>
                        {patient.age ? (
                          <>
                            {patient.age} {patient.dateOfBirth && (
                              <span className="text-secondary-400 mx-1">•</span>
                            )}
                          </>
                        ) : '-'}
                        {patient.dateOfBirth && (
                          <span className="text-sm text-secondary-500">
                            {formatDate(patient.dateOfBirth)}
                          </span>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="font-medium">{patient._count?.visits || 0}</span>
                      </TableCell>
                      <TableCell>
                        {patient.outstandingBalance > 0 ? (
                          <span className="text-red-600 font-medium">
                            {formatCurrency(patient.outstandingBalance)}
                          </span>
                        ) : (
                          <Badge variant="success">{t('paid')}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigate(`/patients/${patient.id}`)}
                            aria-label={t('view')}
                          >
                            <Eye className="w-4 h-4" />
                          </Button>
                          {(isAdmin || isReception) && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => navigate(`/patients/${patient.id}/edit`)}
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
                                setSelectedPatient(patient);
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
              <Users className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500 mb-4">No patients found</p>
              {(isAdmin || isReception) && (
                <Button onClick={() => navigate('/patients/add')} leftIcon={<Plus className="w-4 h-4" />}>
                  {t('addPatient')}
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

      {/* Delete Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={t('deletePatient')}
        size="sm"
      >
        <p className="text-secondary-600 mb-6">
          {t('areYouSure')} {t('thisActionCannotBeUndone')}
        </p>
        <p className="font-medium text-secondary-900 mb-6">
          {selectedPatient?.fullName} ({selectedPatient?.patientId})
        </p>
        <div className="flex justify-end gap-3">
          <Button variant="outline" onClick={() => setShowDeleteModal(false)}>
            {t('noCancel')}
          </Button>
          <Button variant="danger" onClick={handleDelete} loading={loading}>
            {t('yesDelete')}
          </Button>
        </div>
      </Modal>
    </div>
  );
}