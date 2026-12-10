import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { Users, Lock, Mail, Eye, EyeOff, Globe } from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';

const loginSchema = z.object({
  email: z.string().min(1, { message: 'Email is required' }).email({ message: 'Invalid email address' }),
  password: z.string().min(1, { message: 'Password is required' }),
});

export default function Login() {
  const { login, loading: authLoading } = useAuth();
  const { t, language, toggleLanguage, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm({
    resolver: zodResolver(loginSchema),
    defaultValues: {
      email: '',
      password: '',
    },
  });

  const onSubmit = async (data) => {
    setIsLoading(true);
    try {
      await login(data.email, data.password, rememberMe);
      toast.success(t('welcome'));
      navigate('/dashboard');
    } catch (error) {
      const message = error.response?.data?.message || t('invalidCredentials');
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 px-4" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="w-full max-w-md">
        {/* Logo */}
        <div className="text-center mb-8">
          <div className="inline-flex items-center justify-center w-20 h-20 bg-primary-600 rounded-2xl mb-6">
            <Users className="w-10 h-10 text-white" />
          </div>
          <h1 className="text-3xl font-bold text-secondary-900">{t('appName')}</h1>
          <p className="mt-2 text-secondary-500">{t('signInToAccount')}</p>
        </div>

        {/* Language toggle */}
        <div className="flex justify-end mb-6">
          <button
            onClick={toggleLanguage}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg border transition-colors ${
              language === 'en'
                ? 'bg-primary-100 border-primary-300 text-primary-700'
                : 'bg-secondary-100 border-secondary-300 text-secondary-700'
            }`}
          >
            <Globe className="w-4 h-4" />
            <span>{language === 'en' ? '🇺🇸 English' : '🇸🇦 العربية'}</span>
          </button>
        </div>

        {/* Login form */}
        <div className="card">
          <div className="card-body">
            <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
              <Input
                label={t('email')}
                type="email"
                placeholder="Email"
                leftIcon={<Mail className="w-5 h-5 text-secondary-400" />}
                error={errors.email?.message}
                {...register('email')}
              />

              <Input
                label={t('password')}
                type={showPassword ? 'text' : 'password'}
                placeholder="••••••••"
                leftIcon={<Lock className="w-5 h-5 text-secondary-400" />}
                rightIcon={showPassword ? <EyeOff className="w-5 h-5 text-secondary-400" /> : <Eye className="w-5 h-5 text-secondary-400" />}
                onRightIconClick={() => setShowPassword(!showPassword)}
                error={errors.password?.message}
                {...register('password')}
              />

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input type="checkbox"
                         className="w-4 h-4 rounded border-secondary-300 text-primary-600 focus:ring-primary-500"
                         checked={rememberMe}
                         onChange={() => setRememberMe(!rememberMe)}
                         aria-label="Remember me"
                />
                  <span className="text-sm text-secondary-600">{t('rememberMe')}</span>
                </label>
                <a href="#" className="text-sm text-primary-600 hover:text-primary-700">
                  {t('forgotPassword')}
                </a>
              </div>

              <Button
                type="submit"
                fullWidth
                loading={isLoading || authLoading}
                size="lg"
              >
                {t('login')}
              </Button>
            </form>
          </div>
        </div>

        {/* Footer */}
        <p className="mt-6 text-center text-sm text-secondary-500">
          © 2026 Eng Youssef Ayman. All rights reserved.
        </p>
      </div>
    </div>
  );
}