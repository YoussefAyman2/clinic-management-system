import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useParams } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Users, Calendar, Phone, MapPin, Stethoscope, FileText, ArrowLeft, Save } from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';

const patientSchema = z.object({
  fullName: z.string().min(1, { message: 'Full name is required' }),
  phone: z.string().min(1, { message: 'Phone is required' }),
  dateOfBirth: z.string().optional(),
  age: z.number().min(0).max(150).optional().nullable(),
  address: z.string().optional(),
  mainComplaint: z.string().optional(),
  medicalNotes: z.string().optional(),
});

export default function EditPatient() {
  const { isAdmin, isReception } = useAuth();
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();
  const { id: patientId } = useParams();

  const [loading, setLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(patientSchema),
    defaultValues: {
      dateOfBirth: '',
      age: null,
    },
  });

  const dateOfBirth = watch('dateOfBirth');

  useEffect(() => {
    fetchPatient();
  }, [patientId]);

  const fetchPatient = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/patients/${patientId}`);
      const p = response.data;
      setValue('fullName', p.fullName);
      setValue('phone', p.phone);
      setValue('dateOfBirth', p.dateOfBirth ? p.dateOfBirth.slice(0, 10) : '');
      setValue('age', p.age);
      setValue('address', p.address || '');
      setValue('mainComplaint', p.mainComplaint || '');
      setValue('medicalNotes', p.medicalNotes || '');
    } catch (error) {
      toast.error(error.response?.data?.message || t('patientNotFound'));
      navigate('/patients');
    } finally {
      setLoading(false);
    }
  };

  // Auto-calculate age from dateOfBirth
  const calculateAge = (dob) => {
    if (!dob) return null;
    const birth = new Date(dob);
    const today = new Date();
    let age = today.getFullYear() - birth.getFullYear();
    const monthDiff = today.getMonth() - birth.getMonth();
    if (monthDiff < 0 || (monthDiff === 0 && today.getDate() < birth.getDate())) {
      age--;
    }
    return age;
  };

  // Update age when dateOfBirth changes
  useState(() => {
    const subscription = watch((value, { name }) => {
      if (name === 'dateOfBirth' && value.dateOfBirth) {
        setValue('age', calculateAge(value.dateOfBirth));
      }
    });
    return () => subscription.unsubscribe();
  }, [watch, setValue]);

  const onSubmit = async (data) => {
    if (!isAdmin && !isReception) {
      toast.error('Access denied');
      return;
    }

    setIsSubmitting(true);
    try {
      const payload = {
        ...data,
        dateOfBirth: data.dateOfBirth || null,
        age: data.age || null,
      };
      await api.put(`/patients/${patientId}`, payload);
      toast.success(t('patientUpdated'));
      navigate('/patients');
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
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
            <h1 className="page-title">{t('editPatient')}</h1>
            <p className="text-secondary-500">{t('patientManagement')}</p>
          </div>
        </div>
      </div>

      <div className="card">
        <div className="card-body">
          <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
            {/* Personal Information */}
            <div>
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Users className="w-5 h-5 text-primary-600" />
                {t('personalInformation')}
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <Input
                  label={t('fullName')}
                  placeholder={t('fullName')}
                  leftIcon={<Users className="w-5 h-5 text-secondary-400" />}
                  error={errors.fullName?.message}
                  {...register('fullName')}
                />
                <Input
                  label={t('phone')}
                  placeholder={t('phone')}
                  type="tel"
                  leftIcon={<Phone className="w-5 h-5 text-secondary-400" />}
                  error={errors.phone?.message}
                  {...register('phone')}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
                <Input
                  label={t('dateOfBirth')}
                  type="date"
                  leftIcon={<Calendar className="w-5 h-5 text-secondary-400" />}
                  error={errors.dateOfBirth?.message}
                  {...register('dateOfBirth')}
                />
                <Input
                  label={t('age')}
                  type="number"
                  min={0}
                  max={150}
                  leftIcon={<Calendar className="w-5 h-5 text-secondary-400" />}
                  error={errors.age?.message}
                  {...register('age', { valueAsNumber: true })}
                />
              </div>
              <Input
                label={t('address')}
                placeholder={t('address')}
                leftIcon={<MapPin className="w-5 h-5 text-secondary-400" />}
                className="mt-4"
                {...register('address')}
              />
            </div>

            {/* Medical Information */}
            <div className="pt-6 border-t border-secondary-200">
              <h3 className="text-lg font-semibold text-secondary-900 mb-4 flex items-center gap-2">
                <Stethoscope className="w-5 h-5 text-primary-600" />
                {t('medicalInformation')}
              </h3>
              <Input
                label={t('mainComplaint')}
                placeholder={t('mainComplaint')}
                leftIcon={<FileText className="w-5 h-5 text-secondary-400" />}
                className="mb-4"
                {...register('mainComplaint')}
              />
              <div>
                <label className="label">{t('medicalNotes')}</label>
                <textarea
                  {...register('medicalNotes')}
                  rows={4}
                  className="input resize-y"
                  placeholder={t('medicalNotes')}
                />
              </div>
            </div>

            {/* Actions */}
            <div className="pt-6 border-t border-secondary-200 flex justify-end gap-3">
              <Button variant="outline" onClick={() => navigate(-1)}>
                <ArrowLeft className="w-4 h-4 mr-2" />
                {t('cancel')}
              </Button>
              <Button type="submit" loading={isSubmitting} leftIcon={<Save className="w-4 h-4" />}>
                {t('save')}
              </Button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}