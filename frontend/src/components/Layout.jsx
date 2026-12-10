import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import {
  LayoutDashboard,
  Users,
  Calendar,
  Briefcase,
  Package,
  DollarSign,
  CreditCard,
  BarChart,
  Settings,
  User,
  LogOut,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  Bell,
  Shield,
  FileText,
  Check,
  Database
} from 'lucide-react';
import { useState, useEffect, useRef } from 'react';

const navigation = [
  { name: 'dashboard', href: '/dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { name: 'patients', href: '/patients', icon: Users, roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { name: 'visits', href: '/visits', icon: Calendar, roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { name: 'services', href: '/services', icon: Briefcase, roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
  { name: 'inventory', href: '/inventory', icon: Package, roles: ['ADMIN', 'RECEPTION'] },
  { name: 'commissions', href: '/commissions', icon: DollarSign, roles: ['ADMIN', 'DOCTOR'] },
  { name: 'expenses', href: '/expenses', icon: CreditCard, roles: ['ADMIN'] },
  { name: 'reports', href: '/reports', icon: BarChart, roles: ['ADMIN', 'DOCTOR'] },
  { name: 'users', href: '/users', icon: Shield, roles: ['ADMIN'] },
  { name: 'auditLogs', href: '/audit-logs', icon: FileText, roles: ['ADMIN'] },
  { name: 'backup', href: '/backup', icon: Database, roles: ['ADMIN'] },
  { name: 'settings', href: '/settings', icon: Settings, roles: ['ADMIN', 'RECEPTION', 'DOCTOR'] },
];

export default function Layout() {
  const { user, logout, unreadCount, notifications, fetchNotifications, markAsRead, markAllAsRead } = useAuth();
  const { language, toggleLanguage, isRTL, t } = useLanguage();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [notifDropdownOpen, setNotifDropdownOpen] = useState(false);
  const notifRef = useRef(null);

  const filteredNav = navigation.filter(item => item.roles.includes(user.role));

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  // Fetch notifications on mount and when user changes
  useEffect(() => {
    if (user) {
      fetchNotifications();
    }
  }, [user, fetchNotifications]);

  // Close dropdown on outside click
  useEffect(() => {
    function handleClickOutside(event) {
      if (notifRef.current && !notifRef.current.contains(event.target)) {
        setNotifDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleMarkAllRead = async () => {
    await markAllAsRead();
    setNotifDropdownOpen(false);
  };

  const handleMarkRead = async (id, event) => {
    event?.stopPropagation();
    await markAsRead(id);
  };

  const formatTime = (dateString) => {
    const date = new Date(dateString);
    const now = new Date();
    const diff = now - date;
    const minutes = Math.floor(diff / 60000);
    const hours = Math.floor(diff / 3600000);
    const days = Math.floor(diff / 86400000);

    if (minutes < 1) return 'Just now';
    if (minutes < 60) return `${minutes}m ago`;
    if (hours < 24) return `${hours}h ago`;
    if (days < 7) return `${days}d ago`;
    return date.toLocaleDateString();
  };

  return (
    <div className="min-h-screen bg-gray-50" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Mobile menu overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black/50 z-40 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed top-0 start-0 z-50 h-screen flex flex-col overflow-hidden bg-white border-e border-secondary-200 transition-all duration-300 ${
          sidebarOpen ? 'w-64' : 'w-20'
        } ${!sidebarOpen && 'lg:w-20'} ${mobileMenuOpen && sidebarOpen ? 'translate-x-0' : '-translate-x-full rtl:translate-x-full lg:translate-x-0 rtl:lg:translate-x-0'}`}
      >
        {/* Logo */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-secondary-200">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-primary-600 rounded-xl flex items-center justify-center">
              <Users className="w-6 h-6 text-white" />
            </div>
            {sidebarOpen && (
              <span className="text-lg sm:text-xl font-bold text-secondary-900 truncate max-w-[12rem]">{t('appName')}</span>
            )}
          </div>
          <button
            onClick={() => setSidebarOpen(!sidebarOpen)}
            className="p-2 rounded-lg hover:bg-secondary-100 text-secondary-500 lg:hidden"
            aria-label="Toggle sidebar"
          >
            {sidebarOpen ? <ChevronLeft className="w-5 h-5" /> : <ChevronRight className="w-5 h-5" />}
          </button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 min-h-0 px-3 py-4 space-y-1 overflow-y-auto scrollbar-thin" dir={isRTL ? 'rtl' : 'ltr'}>
          {filteredNav.map((item) => (
            <NavLink
              key={item.name}
              to={item.href}
              className={({ isActive }) =>
                `sidebar-link ${isActive ? 'sidebar-link-active' : ''} ${!sidebarOpen && 'justify-center'}`
              }
              onClick={() => setMobileMenuOpen(false)}
              title={sidebarOpen ? undefined : t(item.name)}
            >
              <item.icon className="w-5 h-5 flex-shrink-0" />
              {sidebarOpen && <span>{t(item.name)}</span>}
            </NavLink>
          ))}
        </nav>

        {/* Bottom section */}
        <div className="flex-shrink-0 p-3 border-t border-secondary-200 bg-white">
          {/* Language toggle */}
          <button
            onClick={toggleLanguage}
            className="flex items-center gap-3 w-full px-3 py-2 rounded-lg text-secondary-600 hover:bg-secondary-100 hover:text-secondary-900 transition-colors"
            title={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}
          >
            <div className="w-5 h-5 flex-shrink-0">
              {language === 'en' ? '🇺🇸' : '🇸🇦'}
            </div>
            {sidebarOpen && <span>{language === 'en' ? 'English' : 'العربية'}</span>}
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main
        className={`transition-all duration-300 ${sidebarOpen ? 'lg:ms-64' : 'lg:ms-20'}`}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 bg-white border-b border-secondary-200">
          <div className="flex items-center justify-between h-16 px-4 sm:px-6">
            <button
              onClick={() => { setSidebarOpen(true); setMobileMenuOpen(true); }}
              className="lg:hidden p-2 rounded-lg hover:bg-secondary-100 text-secondary-600"
              aria-label="Open menu"
            >
              <Menu className="w-6 h-6" />
            </button>

            <div className="flex-1"></div>

            <div className="flex items-center gap-4">
              {/* User menu next to bell */}
              <div className="flex items-center gap-3 ps-2 border-s border-secondary-200">
                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center flex-shrink-0">
                  <User className="w-4 h-4 text-primary-600" />
                </div>
                <div className="hidden sm:block text-start">
                  <p className="text-sm font-medium text-secondary-900 leading-tight">{user?.fullName}</p>
                  <p className="text-xs text-secondary-500 capitalize leading-tight">{user?.role?.toLowerCase()}</p>
                </div>
                <button
                  onClick={handleLogout}
                  className="p-1.5 rounded-lg hover:bg-red-50 text-secondary-500 hover:text-red-600 transition-colors"
                  title={t('logout')}
                  aria-label={t('logout')}
                >
                  <LogOut className="w-5 h-5" />
                </button>
              </div>

              {/* Notifications */}
              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifDropdownOpen(!notifDropdownOpen)}
                  className="relative p-2 rounded-lg hover:bg-secondary-100 text-secondary-600"
                  aria-label="Notifications"
                  aria-expanded={notifDropdownOpen}
                >
                  <Bell className="w-5 h-5" />
                  {unreadCount > 0 && (
                    <span className="absolute top-1 right-1 rtl:right-auto rtl:left-1 w-4 h-4 bg-red-500 rounded-full flex items-center justify-center text-xs text-white font-medium">
                      {unreadCount > 9 ? '9+' : unreadCount}
                    </span>
                  )}
                </button>

                {notifDropdownOpen && (
                  <div className="absolute right-0 rtl:right-auto rtl:left-0 mt-2 w-80 bg-white rounded-xl shadow-lg border border-secondary-200 z-50 overflow-hidden">
                    <div className="flex items-center justify-between px-4 py-3 border-b border-secondary-200">
                      <h3 className="text-sm font-semibold text-secondary-900">{t('notifications')}</h3>
                      {unreadCount > 0 && (
                        <button
                          onClick={handleMarkAllRead}
                          className="text-xs text-primary-600 hover:text-primary-700 font-medium"
                        >
                          {t('markAllRead')}
                        </button>
                      )}
                    </div>
                    <div className="max-h-96 overflow-y-auto">
                      {notifications.length === 0 ? (
                        <div className="px-4 py-8 text-center text-secondary-500 text-sm">
                          {t('noNotifications')}
                        </div>
                      ) : (
                        notifications.map((notif) => (
                          <button
                            key={notif.id}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleMarkRead(notif.id);
                              if (notif.entity === 'Visit' && notif.entityId) {
                                setNotifDropdownOpen(false);
                                navigate(`/visits/${notif.entityId}`);
                              }
                            }}
                            className={`w-full px-4 py-3 text-start hover:bg-secondary-50 transition-colors ${
                              !notif.read ? 'bg-primary-50' : ''
                            }`}
                          >
                            <div className="flex items-start gap-3">
                              <div className="flex-1 min-w-0">
                                <p className={`text-sm ${!notif.read ? 'font-semibold' : 'font-normal'} text-secondary-900`}>
                                  {isRTL ? (notif.titleAr || notif.title) : notif.title}
                                </p>
                                {notif.message && (
                                  <p className={`text-xs mt-0.5 ${!notif.read ? 'text-secondary-700' : 'text-secondary-500'}`}>
                                    {isRTL ? (notif.messageAr || notif.message) : notif.message}
                                  </p>
                                )}
                                <p className="text-xs text-secondary-400 mt-1">{formatTime(notif.createdAt)}</p>
                              </div>
                              {!notif.read && (
                                <div className="w-2 h-2 bg-primary-600 rounded-full mt-1.5 flex-shrink-0" />
                              )}
                            </div>
                          </button>
                        ))
                      )}
                    </div>
                    {notifications.length > 0 && (
                      <div className="px-4 py-2 border-t border-secondary-200">
                        <button
                          onClick={handleMarkAllRead}
                          className="w-full text-sm text-primary-600 hover:text-primary-700 font-medium"
                        >
                          {t('markAllRead')}
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Language toggle for collapsed sidebar */}
              {!sidebarOpen && (
                <button
                  onClick={toggleLanguage}
                  className="p-2 rounded-lg hover:bg-secondary-100 text-secondary-600"
                  title={language === 'en' ? 'Switch to Arabic' : 'Switch to English'}
                >
                  {language === 'en' ? '🇺🇸' : '🇸🇦'}
                </button>
              )}
            </div>
          </div>
        </header>

        {/* Page content */}
        <div className="p-4 sm:p-6 lg:p-8">
          <Outlet />
        </div>
      </main>
    </div>
  );
}