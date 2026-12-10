import { useState, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Settings as SettingsIcon,
  User,
  Bell,
  Shield,
  Palette,
  Globe,
  Database,
  Key,
  Save,
  Eye,
  EyeOff,
  Loader2,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

export default function Settings() {
  const { user, isAdmin, setPreferences: setGlobalPreferences } = useAuth();
  const { language, setLanguage, isRTL, t } = useLanguage();

  const [activeTab, setActiveTab] = useState('profile');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  // Forms
  const [profileForm, setProfileForm] = useState({
    fullName: user?.fullName || '',
    email: user?.email || '',
    phone: user?.phone || '',
  });

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  const [preferences, setPreferences] = useState({
    language: language,
    timezone: 'Africa/Cairo',
    dateFormat: 'DD/MM/YYYY',
    currency: 'EGP',
    notifications: true,
    emailNotifications: false,
  });

  const [clinicInfo, setClinicInfo] = useState({
    name: 'Al-Amal Dental Clinic',
    nameAr: 'عيادة الأمل لطب الأسنان',
    address: '',
    addressAr: '',
    phone: '+201228216674',
    email: 'info@alamal-clinic.com',
    taxNumber: '',
    licenseNumber: '',
  });

  const tabs = [
    { id: 'profile', label: t('profile'), icon: User },
    { id: 'security', label: t('security'), icon: Shield },
    { id: 'preferences', label: t('preferences'), icon: SettingsIcon },
    ...(isAdmin ? [{ id: 'clinic', label: t('clinicSettings'), icon: Database }] : []),
  ];

  const fetchPreferences = async () => {
    try {
      const response = await api.get('/settings/preferences');
      setPreferences(prev => ({ ...prev, ...response.data }));
    } catch (error) {
      console.error('Failed to fetch preferences');
    }
  };

  const fetchClinicInfo = async () => {
    if (!isAdmin) return;
    try {
      const response = await api.get('/settings/clinic');
      setClinicInfo(prev => ({ ...prev, ...response.data }));
    } catch (error) {
      console.error('Failed to fetch clinic info');
    }
  };

  useEffect(() => {
    fetchPreferences();
    fetchClinicInfo();
  }, []);

  const handleProfileSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put('/users/profile', profileForm);
      toast.success(t('profileUpdated'));
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePasswordSubmit = async (e) => {
    e.preventDefault();
    if (passwordForm.newPassword !== passwordForm.confirmPassword) {
      toast.error(t('passwordsDoNotMatch'));
      return;
    }
    if (passwordForm.newPassword.length < 6) {
      toast.error(t('passwordTooShort'));
      return;
    }
    setLoading(true);
    try {
      await api.post('/auth/change-password', {
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      toast.success(t('passwordChanged'));
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handlePreferencesSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      const response = await api.put('/settings/preferences', preferences);
      setPreferences(prev => ({ ...prev, ...response.data }));
      setGlobalPreferences(response.data);
      toast.success(t('preferencesSaved'));
      // Update language context if changed
      if (preferences.language !== language) {
        setLanguage(preferences.language);
      }
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleClinicSubmit = async (e) => {
    e.preventDefault();
    if (!isAdmin) return;
    setLoading(true);
    try {
      await api.put('/settings/clinic', clinicInfo);
      toast.success(t('clinicSettingsSaved'));
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleLanguageChange = (e) => {
    const newLang = e.target.value;
    setPreferences(prev => ({ ...prev, language: newLang }));
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('settings')}</h1>
          <p className="text-secondary-500">{t('manageSettings')}</p>
        </div>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="card-body p-2">
          <div className="flex flex-wrap gap-2" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeTab === tab.id
                    ? 'bg-primary-600 text-white'
                    : 'text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900'
                }`}
              >
                <tab.icon className="w-4 h-4" />
                {tab.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Profile Tab */}
      {activeTab === 'profile' && (
        <div className="space-y-6">
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                <User className="w-5 h-5 text-primary-600" />
                {t('profileInformation')}
              </h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleProfileSubmit} className="space-y-4 max-w-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('fullName')}
                    placeholder={t('fullName')}
                    value={profileForm.fullName}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, fullName: e.target.value }))}
                    required
                  />
                  <Input
                    label={t('email')}
                    type="email"
                    placeholder={t('email')}
                    value={profileForm.email}
                    onChange={(e) => setProfileForm(prev => ({ ...prev, email: e.target.value }))}
                    required
                    disabled
                  />
                </div>
                <Input
                  label={t('phone')}
                  placeholder={t('phone')}
                  value={profileForm.phone}
                  onChange={(e) => setProfileForm(prev => ({ ...prev, phone: e.target.value }))}
                />
                <div className="pt-4 border-t border-secondary-200">
                  <Button type="submit" loading={loading} leftIcon={<Save className="w-4 h-4" />}>
                    {t('saveChanges')}
                  </Button>
                </div>
              </form>
            </div>
          </Card>

          {/* User Info Card */}
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900">{t('accountInfo')}</h3>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 text-center">
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('role')}</p>
                  <Badge variant={
                    user?.role === 'ADMIN' ? 'danger' :
                    user?.role === 'DOCTOR' ? 'success' : 'info'
                  } className="text-base px-4 py-2">
                    {t(user?.role?.toLowerCase() || 'user')}
                  </Badge>
                </div>
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('memberSince')}</p>
                  <p className="font-medium text-secondary-900">
                    {user?.createdAt ? new Date(user.createdAt).toLocaleDateString(undefined, { year: 'numeric', month: 'long' }) : '-'}
                  </p>
                </div>
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('status')}</p>
                  <Badge variant={user?.isActive ? 'success' : 'secondary'} className="text-base px-4 py-2">
                    {user?.isActive ? t('active') : t('inactive')}
                  </Badge>
                </div>
                {user?.doctor && (
                  <div className="p-4 bg-secondary-50 rounded-lg">
                    <p className="text-sm text-secondary-500 mb-1">{t('commissionRate')}</p>
                    <p className="font-medium text-secondary-900">{user.doctor.commissionRate}%</p>
                  </div>
                )}
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Security Tab */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                <Key className="w-5 h-5 text-primary-600" />
                {t('changePassword')}
              </h3>
            </div>
            <div className="card-body">
              <form onSubmit={handlePasswordSubmit} className="space-y-4 max-w-2xl">
                <Input
                  label={t('currentPassword')}
                  type={showPassword ? 'text' : 'password'}
                  placeholder={t('currentPassword')}
                  value={passwordForm.currentPassword}
                  onChange={(e) => setPasswordForm(prev => ({ ...prev, currentPassword: e.target.value }))}
                  required
                  leftIcon={<Key className="w-5 h-5 text-secondary-400" />}
                  rightIcon={showPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  onRightIconClick={() => setShowPassword(!showPassword)}
                />
                <Input
                  label={t('newPassword')}
                  type={showNewPassword ? 'text' : 'password'}
                  placeholder={t('newPassword')}
                  value={passwordForm.newPassword}
                  onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                  required
                  minLength={6}
                  leftIcon={<Key className="w-5 h-5 text-secondary-400" />}
                  rightIcon={showNewPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  onRightIconClick={() => setShowNewPassword(!showNewPassword)}
                />
                <Input
                  label={t('confirmPassword')}
                  type={showConfirmPassword ? 'text' : 'password'}
                  placeholder={t('confirmPassword')}
                  value={passwordForm.confirmPassword}
                  onChange={(e) => setPasswordForm(prev => ({ ...prev, confirmPassword: e.target.value }))}
                  required
                  leftIcon={<Key className="w-5 h-5 text-secondary-400" />}
                  rightIcon={showConfirmPassword ? <EyeOff className="w-5 h-5" /> : <Eye className="w-5 h-5" />}
                  onRightIconClick={() => setShowConfirmPassword(!showConfirmPassword)}
                />
                <div className="pt-4 border-t border-secondary-200">
                  <Button type="submit" loading={loading} leftIcon={<Save className="w-4 h-4" />}>
                    {t('changePassword')}
                  </Button>
                </div>
              </form>
            </div>
          </Card>

          {/* Security Info */}
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900">{t('securityTips')}</h3>
            </div>
            <div className="card-body">
              <ul className="space-y-3 text-secondary-600">
                <li className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>Use a strong, unique password with at least 8 characters</span>
                </li>
                <li className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>Enable two-factor authentication when available</span>
                </li>
                <li className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>Never share your password with anyone</span>
                </li>
                <li className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>Log out from shared devices</span>
                </li>
                <li className="flex items-start gap-3">
                  <Shield className="w-5 h-5 text-green-500 flex-shrink-0 mt-0.5" />
                  <span>Report any suspicious activity to your administrator</span>
                </li>
              </ul>
            </div>
          </Card>
        </div>
      )}

      {/* Preferences Tab */}
      {activeTab === 'preferences' && (
        <div className="space-y-6">
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                <Palette className="w-5 h-5 text-primary-600" />
                {t('preferences')}
              </h3>
            </div>
            <div className="card-body">
              <form onSubmit={handlePreferencesSubmit} className="space-y-4 max-w-2xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label={t('language')}
                    options={[
                      { value: 'en', label: 'English' },
                      { value: 'ar', label: 'العربية' },
                    ]}
                    value={preferences.language}
                    onChange={handleLanguageChange}
                  />
                  <Select
                    label={t('timezone')}
                    options={[
                      { value: 'Africa/Cairo', label: 'Africa/Cairo (GMT+2)' },
                      { value: 'Asia/Riyadh', label: 'Asia/Riyadh (GMT+3)' },
                      { value: 'UTC', label: 'UTC (GMT+0)' },
                    ]}
                    value={preferences.timezone}
                    onChange={(e) => setPreferences(prev => ({ ...prev, timezone: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Select
                    label={t('dateFormat')}
                    options={[
                      { value: 'DD/MM/YYYY', label: 'DD/MM/YYYY' },
                      { value: 'MM/DD/YYYY', label: 'MM/DD/YYYY' },
                      { value: 'YYYY-MM-DD', label: 'YYYY-MM-DD' },
                    ]}
                    value={preferences.dateFormat}
                    onChange={(e) => setPreferences(prev => ({ ...prev, dateFormat: e.target.value }))}
                  />
                  <Select
                    label={t('currency')}
                    options={[
                      { value: 'EGP', label: 'EGP (Egyptian Pound)' },
                      { value: 'SAR', label: 'SAR (Saudi Riyal)' },
                      { value: 'USD', label: 'USD (US Dollar)' },
                      { value: 'EUR', label: 'EUR (Euro)' },
                    ]}
                    value={preferences.currency}
                    onChange={(e) => setPreferences(prev => ({ ...prev, currency: e.target.value }))}
                  />
                </div>
                <div className="space-y-3">
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.notifications}
                      onChange={(e) => setPreferences(prev => ({ ...prev, notifications: e.target.checked }))}
                      className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                    />
                    <span className="text-secondary-700">{t('enableNotifications')}</span>
                  </label>
                  <label className="flex items-center gap-3 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={preferences.emailNotifications}
                      onChange={(e) => setPreferences(prev => ({ ...prev, emailNotifications: e.target.checked }))}
                      className="w-4 h-4 text-primary-600 border-secondary-300 rounded focus:ring-primary-500"
                    />
                    <span className="text-secondary-700">{t('emailNotifications')}</span>
                  </label>
                </div>
                <div className="pt-4 border-t border-secondary-200">
                  <Button type="submit" loading={loading} leftIcon={<Save className="w-4 h-4" />}>
                    {t('savePreferences')}
                  </Button>
                </div>
              </form>
            </div>
          </Card>
        </div>
      )}

      {/* Clinic Settings Tab (Admin only) */}
      {activeTab === 'clinic' && isAdmin && (
        <div className="space-y-6">
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900 flex items-center gap-2">
                <Database className="w-5 h-5 text-primary-600" />
                {t('clinicInformation')}
              </h3>
            </div>
            <div className="card-body">
              <form onSubmit={handleClinicSubmit} className="space-y-4 max-w-3xl">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('clinicName')}
                    placeholder={t('clinicName')}
                    value={clinicInfo.name}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, name: e.target.value }))}
                    required
                  />
                  <Input
                    label={t('clinicNameAr')}
                    placeholder={t('clinicNameAr')}
                    value={clinicInfo.nameAr}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, nameAr: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('phone')}
                    placeholder={t('phone')}
                    value={clinicInfo.phone}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, phone: e.target.value }))}
                  />
                  <Input
                    label={t('email')}
                    type="email"
                    placeholder={t('email')}
                    value={clinicInfo.email}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, email: e.target.value }))}
                  />
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <Input
                    label={t('taxNumber')}
                    placeholder={t('taxNumber')}
                    value={clinicInfo.taxNumber}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, taxNumber: e.target.value }))}
                  />
                  <Input
                    label={t('licenseNumber')}
                    placeholder={t('licenseNumber')}
                    value={clinicInfo.licenseNumber}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, licenseNumber: e.target.value }))}
                  />
                </div>
                <div>
                  <label className="label">{t('address')}</label>
                  <textarea
                    value={clinicInfo.address}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, address: e.target.value }))}
                    rows={3}
                    className="input resize-y"
                    placeholder={t('address')}
                  />
                </div>
                <div>
                  <label className="label">{t('addressAr')}</label>
                  <textarea
                    value={clinicInfo.addressAr}
                    onChange={(e) => setClinicInfo(prev => ({ ...prev, addressAr: e.target.value }))}
                    rows={3}
                    className="input resize-y"
                    placeholder={t('addressAr')}
                  />
                </div>
                <div className="pt-4 border-t border-secondary-200">
                  <Button type="submit" loading={loading} leftIcon={<Save className="w-4 h-4" />}>
                    {t('saveClinicSettings')}
                  </Button>
                </div>
              </form>
            </div>
          </Card>

          {/* System Info */}
          <Card>
            <div className="card-header">
              <h3 className="text-lg font-semibold text-secondary-900">{t('systemInfo')}</h3>
            </div>
            <div className="card-body">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('version')}</p>
                  <p className="font-medium text-secondary-900">1.0.0</p>
                </div>
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('environment')}</p>
                  <p className="font-medium text-secondary-900">Production</p>
                </div>
                <div className="p-4 bg-secondary-50 rounded-lg">
                  <p className="text-sm text-secondary-500 mb-1">{t('database')}</p>
                  <p className="font-medium text-secondary-900">PostgreSQL</p>
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}
    </div>
  );
}