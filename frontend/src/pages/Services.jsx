import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Briefcase,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Trash2,
  ToggleLeft,
  ToggleRight,
  ArrowLeft,
  Save,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

export default function Services() {
  const { isAdmin, preferences } = useAuth();
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [services, setServices] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [showModal, setShowModal] = useState(false);
  const [editingService, setEditingService] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedService, setSelectedService] = useState(null);

  const [formData, setFormData] = useState({
    name: '',
    nameAr: '',
    description: '',
    descriptionAr: '',
    price: 0,
    isActive: true,
  });

  const fetchServices = async () => {
    try {
      setLoading(true);
      const response = await api.get('/services', {
        params: { page, limit: 20, search },
      });
      setServices(response.data.services);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchServices();
  }, [page, search]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const openAddModal = () => {
    setEditingService(null);
    setFormData({ name: '', nameAr: '', description: '', descriptionAr: '', price: 0, isActive: true });
    setShowModal(true);
  };

  const openEditModal = (service) => {
    setEditingService(service);
    setFormData({
      name: service.name,
      nameAr: service.nameAr || '',
      description: service.description || '',
      descriptionAr: service.descriptionAr || '',
      price: service.price,
      isActive: service.isActive,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;

    setIsSubmitting(true);
    try {
      if (editingService) {
        await api.put(`/services/${editingService.id}`, formData);
        toast.success(t('serviceUpdated'));
      } else {
        await api.post('/services', formData);
        toast.success(t('serviceCreated'));
      }
      setShowModal(false);
      fetchServices();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedService) return;
    try {
      await api.delete(`/services/${selectedService.id}`);
      toast.success(t('serviceDeleted'));
      setShowDeleteModal(false);
      fetchServices();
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('services')}</h1>
          <p className="text-secondary-500">{t('serviceManagement')}</p>
        </div>
        {isAdmin && (
          <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
            {t('addService')}
          </Button>
        )}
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

      {/* Services Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : services.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('serviceName')}</TableHead>
                    <TableHead>{t('serviceNameAr')}</TableHead>
                    <TableHead>{t('description')}</TableHead>
                    <TableHead align="center">{t('price')}</TableHead>
                    <TableHead align="center">{t('status')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {services.map((service) => (
                    <TableRow key={service.id}>
                      <TableCell className="font-medium">{service.name}</TableCell>
                      <TableCell>{service.nameAr || '-'}</TableCell>
                      <TableCell className="max-w-xs truncate">{service.description || '-'}</TableCell>
                      <TableCell align="center">{formatCurrency(service.price)}</TableCell>
                      <TableCell align="center">
                        {service.isActive ? (
                          <Badge variant="success">{t('active')}</Badge>
                        ) : (
                          <Badge variant="secondary">{t('inactive')}</Badge>
                        )}
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          {isAdmin && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => openEditModal(service)}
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
                                setSelectedService(service);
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
              <Briefcase className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500 mb-4">No services found</p>
              {isAdmin && (
                <Button onClick={openAddModal} leftIcon={<Plus className="w-4 h-4" />}>
                  {t('addService')}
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

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingService ? t('editService') : t('addService')}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('serviceName')}
              placeholder={t('serviceName')}
              value={formData.name}
              onChange={(e) => setFormData(prev => ({ ...prev, name: e.target.value }))}
              required
            />
            <Input
              label={t('serviceNameAr')}
              placeholder={t('serviceNameAr')}
              value={formData.nameAr}
              onChange={(e) => setFormData(prev => ({ ...prev, nameAr: e.target.value }))}
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('servicePrice')}
              type="number"
              min={0}
              step={0.01}
              value={formData.price}
              onChange={(e) => setFormData(prev => ({ ...prev, price: parseFloat(e.target.value) || 0 }))}
              required
            />
            <Select
              label={t('status')}
              options={[
                { value: true, label: t('active') },
                { value: false, label: t('inactive') },
              ]}
              value={formData.isActive.toString()}
              onChange={(e) => setFormData(prev => ({ ...prev, isActive: e.target.value === 'true' }))}
            />
          </div>
          <div>
            <label className="label">{t('serviceDescription')}</label>
            <textarea
              value={formData.description}
              onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
              rows={3}
              className="input resize-y"
              placeholder={t('serviceDescription')}
            />
          </div>
          <div>
            <label className="label">{t('serviceDescriptionAr')}</label>
            <textarea
              value={formData.descriptionAr}
              onChange={(e) => setFormData(prev => ({ ...prev, descriptionAr: e.target.value }))}
              rows={3}
              className="input resize-y"
              placeholder={t('serviceDescriptionAr')}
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

      {/* Delete Modal */}
      <Modal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        title={t('deleteService')}
        size="sm"
      >
        <p className="text-secondary-600 mb-6">
          {t('areYouSure')} {t('thisActionCannotBeUndone')}
        </p>
        <p className="font-medium text-secondary-900 mb-6">{selectedService?.name}</p>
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