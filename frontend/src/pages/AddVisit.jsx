import React, { useState, useEffect } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Calendar,
  User,
  Stethoscope,
  Plus,
  Minus,
  Search,
  DollarSign,
  ArrowLeft,
  Save,
  Tag,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';

const serviceSchema = z.object({
  serviceId: z.string().min(1, { message: 'Service is required' }),
  quantity: z.number().min(1, { message: 'Quantity must be at least 1' }),
});

const visitSchema = z.object({
  patientId: z.string().min(1, { message: 'Patient is required' }),
  doctorId: z.string().min(1, { message: 'Doctor is required' }),
  complaint: z.string().optional(),
  discount: z.number().min(0).default(0),
  services: z.array(serviceSchema).min(1, { message: 'At least one service is required' }),
});

export default function AddVisit() {
  const { isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();

  const [patients, setPatients] = useState([]);
  const [doctors, setDoctors] = useState([]);
  const [services, setServices] = useState([]);
  const [visitDate, setVisitDate] = useState(new Date().toISOString().slice(0, 16));
  const [searchQuery, setSearchQuery] = useState('');
  const [patientSearchResults, setPatientSearchResults] = useState([]);
  const [showPatientSearch, setShowPatientSearch] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    control,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(visitSchema),
    defaultValues: {
      patientId: searchParams.get('patientId') || '',
      doctorId: '',
      complaint: '',
      discount: 0,
      services: [{ serviceId: '', quantity: 1, label: '' }],
    },
  });

  const { fields, append, remove } = useFieldArray({ control, name: 'services' });
  const watchedDiscount = watch('discount');

  useEffect(() => {
    fetchServices();
    fetchDoctors();
  }, []);

  useEffect(() => {
    if (searchQuery.length >= 2) {
      searchPatients(searchQuery);
    } else {
      setPatientSearchResults([]);
      setShowPatientSearch(false);
    }
  }, [searchQuery]);

  const fetchServices = async () => {
    try {
      const response = await api.get('/services', { params: { isActive: true, limit: 100 } });
      setServices(response.data.services);
    } catch (error) {
      console.error('Failed to fetch services');
    }
  };

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/users/doctors');
      setDoctors(response.data.map(d => ({ id: d.id, name: d.name })));
    } catch (error) {
      console.error('Failed to fetch doctors');
    }
  };

  const searchPatients = async (query) => {
    try {
      const response = await api.get('/patients', { params: { search: query, limit: 10 } });
      setPatientSearchResults(response.data.patients);
      setShowPatientSearch(true);
    } catch (error) {
      console.error('Failed to search patients');
    }
  };

  const selectPatient = (patient) => {
    setValue('patientId', patient.id);
    setSearchQuery(`${patient.fullName} (${patient.patientId})`);
    setPatientSearchResults([]);
    setShowPatientSearch(false);
  };

  const watchedServices = watch('services') || [];
  let subtotal = 0;
  watchedServices.forEach((service) => {
    const svc = services.find(s => s.id === service.serviceId);
    if (svc) {
      subtotal += Number(svc.price) * (Number(service.quantity) || 1);
    }
  });
  const totals = {
    subtotal,
    discount: watchedDiscount || 0,
    total: Math.max(0, subtotal - (watchedDiscount || 0)),
  };

  const onSubmit = async (data) => {
    if (!isAdmin && !isReception) {
      toast.error('Access denied');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        visitDate,
        services: data.services.map(s => ({
          serviceId: s.serviceId,
          quantity: s.quantity,
        })),
        discount: data.discount || 0,
      };
      await api.post('/visits', payload);
      toast.success(t('visitCreated'));
      navigate('/visits');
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

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div className="flex items-center gap-4">
          <Button variant="ghost" onClick={() => navigate(-1)} aria-label="Back">
            <ArrowLeft className="w-5 h-5" />
          </Button>
          <div>
            <h1 className="page-title">{t('addVisit')}</h1>
            <p className="text-secondary-500">{t('visitManagement')}</p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Form */}
        <div className="lg:col-span-2 space-y-6">
          <form id="add-visit-form" onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Patient Selection */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                  <User className="w-5 h-5 text-primary-600" />
                  {t('patient')}
                </h3>
              </div>
              <div className="card-body">
                <div className="relative">
                  <Input
                    label={t('searchPatient')}
                    placeholder={t('searchPatient')}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    leftIcon={<Search className="w-5 h-5 text-secondary-400" />}
                    error={errors.patientId?.message}
                  />
                  {showPatientSearch && patientSearchResults.length > 0 && (
                    <div className="absolute z-50 w-full mt-1 bg-white border border-secondary-200 rounded-lg shadow-lg max-h-60 overflow-y-auto">
                      {patientSearchResults.map((patient) => (
                        <button
                          key={patient.id}
                          onClick={() => selectPatient(patient)}
                          className="w-full px-4 py-3 text-right hover:bg-secondary-50 border-b border-secondary-100 last:border-0 flex items-center justify-between"
                        >
                          <div>
                            <p className="font-medium text-secondary-900">{patient.fullName}</p>
                            <p className="text-sm text-secondary-500">{patient.patientId} • {patient.phone}</p>
                          </div>
                          <Badge variant="secondary">{t('select')}</Badge>
                        </button>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Visit Details */}
            <div className="card">
              <div className="card-header">
                <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-primary-600" />
                  {t('visitDetails')}
                </h3>
              </div>
              <div className="card-body space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label={t('doctor')}
                    options={[{ value: '', label: t('selectDoctor') }, ...doctors.map(doc => ({ value: doc.id, label: doc.name }))]}
                    value={watch('doctorId')}
                    onChange={(e) => setValue('doctorId', e.target.value)}
                    error={errors.doctorId?.message}
                  />
                  <Input
                    label={t('visitDate')}
                    type="datetime-local"
                    value={visitDate}
                    onChange={(e) => setVisitDate(e.target.value)}
                  />
                </div>
                <Input
                  label={t('complaint')}
                  placeholder={t('complaint')}
                  error={errors.complaint?.message}
                  {...register('complaint')}
                />
              </div>
            </div>

            {/* Services */}
            <div className="card">
              <div className="card-header flex items-center justify-between">
                <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                  <Tag className="w-5 h-5 text-primary-600" />
                  {t('services')}
                </h3>
                <Button variant="outline" size="sm" type="button" onClick={() => append({ serviceId: '', quantity: 1, label: '' })}>
                  <Plus className="w-4 h-4 mr-2" />
                  {t('addService')}
                </Button>
              </div>
              <div className="card-body">
                {fields.map((field, index) => (
                  <div
                    key={field.id}
                    className="flex flex-col sm:flex-row gap-3 mb-4 p-4 bg-secondary-50 rounded-lg"
                  >
                    <Select
                      label={t('service')}
                      options={[
                        { value: '', label: t('selectService') },
                        ...services.map((svc) => ({
                          value: svc.id,
                          label: svc.name,
                        })),
                      ]}
                      value={watch(`services.${index}.serviceId`)}
                      onChange={(e) =>
                        setValue(`services.${index}.serviceId`, e.target.value)
                      }
                      className="flex-1"
                    />

                    <Input
                      label={t('quantity')}
                      type="number"
                      min={1}
                      value={watch(`services.${index}.quantity`)}
                      onChange={(e) =>
                        setValue(
                          `services.${index}.quantity`,
                          parseInt(e.target.value, 10) || 1
                        )
                      }
                      className="w-24"
                    />

                    {fields.length > 1 && (
                      <Button
                        variant="ghost"
                        size="sm"
                        type="button"
                        onClick={() => remove(index)}
                        className="mt-10 text-red-600 hover:text-red-700"
                        aria-label={t('remove')}
                      >
                        <Minus className="w-4 h-4" />
                      </Button>
                    )}
                  </div>
                ))}
                {fields.length === 0 && (
                  <p className="text-center text-secondary-500 py-8">
                    {t('noServicesAdded')}
                  </p>
                )}
              </div>
            </div>
          </form>
        </div>

        {/* Summary */}
        <div className="space-y-6">
          <div className="card sticky top-24">
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900">{t('summary')}</h3>
            </div>
            <div className="card-body space-y-4">
              <div className="space-y-2">
                <div className="flex justify-between text-sm">
                  <span className="text-secondary-500">{t('subtotal')}</span>
                  <span className="font-medium text-secondary-900">{formatCurrency(totals.subtotal)}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-secondary-500">{t('discount')}</span>
                  <span className="font-medium text-secondary-900">-{formatCurrency(totals.discount)}</span>
                </div>
                <div className="border-t border-secondary-200 pt-2">
                  <div className="flex justify-between text-lg font-bold">
                    <span className="text-secondary-900">{t('total')}</span>
                    <span className="text-primary-600">{formatCurrency(totals.total)}</span>
                  </div>
                </div>
              </div>

              <Input
                label={t('discount')}
                type="number"
                min={0}
                step={1}
                value={watchedDiscount}
                onChange={(e) => setValue('discount', parseFloat(e.target.value) || 0)}
                leftIcon={<DollarSign className="w-5 h-5 text-secondary-400" />}
              />

              <div className="pt-4 border-t border-secondary-200">
                <Button type="submit" form="add-visit-form" fullWidth size="lg" loading={isSubmitting} leftIcon={<Save className="w-5 h-5" />}>
                  {t('createVisit')}
                </Button>
                <Button variant="outline" fullWidth onClick={() => navigate(-1)} className="mt-2">
                  <ArrowLeft className="w-4 h-4 mr-2" />
                  {t('cancel')}
                </Button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}