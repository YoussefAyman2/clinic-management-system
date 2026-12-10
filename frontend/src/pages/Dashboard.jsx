import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import { useNavigate } from 'react-router-dom';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users,
  User,
  Calendar,
  DollarSign,
  TrendingUp,
  CreditCard,
  Activity,
  AlertTriangle,
  Clock,
  Plus,
  ArrowRight,
  Stethoscope,
  FileText,
  BarChart2,
  Package,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Badge from '../components/ui/Badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const statCards = [
  { key: 'totalPatients', icon: Users, color: 'bg-blue-500', iconBg: 'bg-blue-100' },
  { key: 'todaysVisits', icon: Calendar, color: 'bg-green-500', iconBg: 'bg-green-100' },
  { key: 'totalRevenue', icon: DollarSign, color: 'bg-purple-500', iconBg: 'bg-purple-100' },
  { key: 'outstandingBalances', icon: CreditCard, color: 'bg-orange-500', iconBg: 'bg-orange-100' },
  { key: 'totalExpenses', icon: CreditCard, color: 'bg-red-500', iconBg: 'bg-red-100' },
  { key: 'netProfit', icon: TrendingUp, color: 'bg-emerald-500', iconBg: 'bg-emerald-100' },
];

export default function Dashboard() {
  const { user, isAdmin, isReception, isDoctor, preferences } = useAuth();
  const { isRTL, t } = useLanguage();
  const navigate = useNavigate();
  const [stats, setStats] = useState({});
  const [recentActivity, setRecentActivity] = useState([]);
  const [doctorPerformance, setDoctorPerformance] = useState([]);
  const [inventoryAlerts, setInventoryAlerts] = useState([]);
  const [todaysVisits, setTodaysVisits] = useState([]);
  const [selectedDate, setSelectedDate] = useState(new Date().toISOString().split('T')[0]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDashboardData();
  }, [user?.role, selectedDate]);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      let endpoint = '/dashboard/admin';
      if (isReception) endpoint = '/dashboard/reception';
      if (isDoctor) endpoint = '/dashboard/doctor';

      const params = endpoint === '/dashboard/admin' ? `?date=${selectedDate}` : '';
      const response = await api.get(endpoint + params);
      setStats(response.data.stats || {});
      setRecentActivity(response.data.recentActivities || []);
      setDoctorPerformance(response.data.doctorPerformance || []);
      setInventoryAlerts(response.data.inventoryAlerts || []);
      setTodaysVisits(response.data.todaysVisits || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to load dashboard');
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  const handleDateChange = (e) => {
    setSelectedDate(e.target.value);
  };

  const handleToday = () => {
    setSelectedDate(new Date().toISOString().split('T')[0]);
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
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-4 border-primary-600 border-t-transparent" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="text-center py-12">
        <AlertTriangle className="w-12 h-12 text-red-500 mx-auto mb-4" />
        <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('error')}</h3>
        <p className="text-secondary-500 mb-4">{error}</p>
        <Button onClick={fetchDashboardData}>{t('retry')}</Button>
      </div>
    );
  }

  const getStatLabel = (key) => {
    const labels = {
      totalPatients: t('totalPatients'),
      todaysVisits: t('todaysVisits'),
      totalRevenue: t('totalRevenue'),
      outstandingBalances: t('outstandingBalances'),
      totalExpenses: t('totalExpenses'),
      netProfit: t('netProfit'),
    };
    return labels[key] || key;
  };

  const renderAdminDashboard = () => (
    <div className="space-y-6">
      {/* Date Filter */}
      <div className="flex items-center gap-4 border-b border-secondary-200 pb-4">
        <div className="flex items-center gap-2">
          <label className="text-sm font-medium text-secondary-600">{t('selectDate')}</label>
          <input
            type="date"
            value={selectedDate}
            onChange={handleDateChange}
            className="px-2 py-1.5 rounded-lg border border-secondary-200 bg-white text-sm"
          />
          <Button variant="outline" size="sm" onClick={handleToday}>
            {t('today')}
          </Button>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
        {statCards.map((card) => (
          <div key={card.key} className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{getStatLabel(card.key)}</p>
                <p className="stat-value">
                  {card.key === 'totalRevenue' || card.key === 'outstandingBalances' || card.key === 'totalExpenses' || card.key === 'netProfit'
                    ? formatCurrency(stats[card.key])
                    : stats[card.key] || 0}
                </p>
              </div>
              <div className={`${card.iconBg} p-3 rounded-xl`}>
                <card.icon className={`w-6 h-6 ${card.color.replace('bg', 'text')}`} />
              </div>
            </div>
          </div>
        ))}
        {/* Today's Visit Count */}
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('todaysVisitCount')}</p>
              <p className="stat-value">{stats.todaysVisitsCount || 0}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <Calendar className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        {/* Today's Paid Amount */}
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('todaysPaidAmount')}</p>
              <p className="stat-value">{formatCurrency(stats.todaysPaidAmount || 0)}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Visit Status Breakdown */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold text-secondary-900">{t('visitStatus')}</h3>
          <Button variant="ghost" size="sm" onClick={() => navigate('/visits')}>
            {t('viewReports')}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-secondary-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-secondary-600">{t('arrived')}</p>
                <Badge variant="warning">{t('pending')}</Badge>
              </div>
              <p className="text-2xl font-bold text-secondary-900">{stats.visitStatusBreakdown?.arrived || 0}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-secondary-600">{t('noShow')}</p>
                <Badge variant="danger">{t('noShow')}</Badge>
              </div>
              <p className="text-2xl font-bold text-secondary-900">{stats.visitStatusBreakdown?.noShow || 0}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-secondary-600">{t('inProgress')}</p>
                <Badge variant="info">{t('inProgress')}</Badge>
              </div>
              <p className="text-2xl font-bold text-secondary-900">{stats.visitStatusBreakdown?.inProgress || 0}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <div className="flex items-center justify-between mb-2">
                <p className="text-sm text-secondary-600">{t('completed')}</p>
                <Badge variant="success">{t('completed')}</Badge>
              </div>
              <p className="text-2xl font-bold text-secondary-900">{stats.visitStatusBreakdown?.completed || 0}</p>
            </div>
          </div>
          {stats.visitStatusBreakdown?.total && (
            <div className="mt-4 border-t border-secondary-200 pt-4">
              <p className="text-sm text-secondary-500">{t('totalVisits')}</p>
              <p className="text-lg font-medium text-secondary-900">{stats.visitStatusBreakdown.total}</p>
            </div>
          )}
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Doctor Performance */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('doctorPerformance')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/reports')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('doctor')}</TableHead>
                    <TableHead align="center">{t('completedCases')}</TableHead>
                    <TableHead align="center">{t('commissionRate')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {doctorPerformance.length > 0 ? (
                    doctorPerformance.slice(0, 5).map((doc) => (
                      <TableRow key={doc.id}>
                        <TableCell>{doc.name}</TableCell>
                        <TableCell align="center">{doc.completedVisits}</TableCell>
                        <TableCell align="center">{doc.commissionRate}%</TableCell>
                      </TableRow>
                    ))
                  ) : (
                    <TableRow>
                      <TableCell colSpan={3} className="text-center py-8 text-secondary-500">
                        {t('noData')}
                        </TableCell>
                      </TableRow>
                  )}
                </TableBody>
              </Table>
            </div>
          </div>
        </div>

        {/* Inventory Alerts */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('inventoryAlerts')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/inventory')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            {inventoryAlerts.length > 0 ? (
              <div className="space-y-3">
                {inventoryAlerts.slice(0, 5).map((item) => (
                  <div key={item.id} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className={`p-2 rounded-lg ${item.alertType === 'low_stock' ? 'bg-yellow-100 text-yellow-600' : 'bg-red-100 text-red-600'}`}>
                        {item.alertType === 'low_stock' ? (
                          <AlertTriangle className="w-5 h-5" />
                        ) : (
                          <Clock className="w-5 h-5" />
                        )}
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">{item.name}</p>
                        <p className="text-sm text-secondary-500">
                          {item.alertType === 'low_stock'
                            ? `${t('lowStock')}: ${item.quantity} / ${item.minStockLevel}`
                            : `${t('expiringSoon')}: ${item.expirationDate ? new Date(item.expirationDate).toLocaleDateString() : 'N/A'}`}
                        </p>
                      </div>
                    </div>
                    <Badge variant={item.alertType === 'low_stock' ? 'warning' : 'danger'}>
                      {item.alertType === 'low_stock' ? t('lowStock') : t('expiringSoon')}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">
                <Package className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>{t('noData')}</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold text-secondary-900">{t('recentActivity')}</h3>
          <Button variant="ghost" size="sm" onClick={() => navigate('/audit-logs')}>
            {t('viewReports')}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="card-body">
          <div className="table-container">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>{t('action')}</TableHead>
                  <TableHead>{t('entity')}</TableHead>
                  <TableHead>{t('userName')}</TableHead>
                  <TableHead>{t('createdAt')}</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recentActivity.length > 0 ? (
                  recentActivity.slice(0, 10).map((activity) => (
                    <TableRow key={activity.id}>
                      <TableCell>
                        <Badge variant="info">{activity.action}</Badge>
                      </TableCell>
                      <TableCell>{activity.entity}</TableCell>
                      <TableCell>{activity.userName}</TableCell>
                      <TableCell>{formatDate(activity.createdAt)}</TableCell>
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
            </Table>
          </div>
        </div>
      </div>
    </div>
  );

  const renderReceptionDashboard = () => (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('todaysVisits')}</p>
              <p className="stat-value">{todaysVisits.length}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Calendar className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('newPatients')}</p>
              <p className="stat-value">{stats.newPatientsToday || 0}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <Users className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('pendingPayments')}</p>
              <p className="stat-value">{stats.pendingPayments || 0}</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-xl">
              <CreditCard className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalPatients')}</p>
              <p className="stat-value">{stats.totalPatients || 0}</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-xl">
              <Users className="w-6 h-6 text-purple-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Today's Visits */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('todaysVisits')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/visits')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            {todaysVisits.length > 0 ? (
              <div className="space-y-3">
                {todaysVisits.map((visit) => (
                  <div key={visit.id} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-primary-600" />
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">{visit.patient.fullName}</p>
                        <p className="text-sm text-secondary-500">{visit.patient.patientId} • {visit.doctor.user.fullName}</p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge
                        variant={
                          visit.status === 'COMPLETED' ? 'success' :
                          visit.status === 'IN_PROGRESS' ? 'info' :
                          visit.status === 'PENDING' ? 'warning' : 'danger'
                        }
                      >
                        {t(visit.status.toLowerCase())}
                      </Badge>
                      <Button variant="ghost" size="sm" onClick={() => navigate(`/visits/${visit.id}`)}>
                        <ArrowRight className="w-4 h-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">
                <Calendar className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>No visits scheduled for today</p>
              </div>
            )}
          </div>
        </div>

        {/* Recent Registrations */}
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('recentRegistrations')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/patients')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            {stats.recentRegistrations?.length > 0 ? (
              <div className="space-y-3">
                {stats.recentRegistrations.map((patient) => (
                  <div key={patient.id} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <Users className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">{patient.fullName}</p>
                        <p className="text-sm text-secondary-500">{patient.patientId} • {patient.phone}</p>
                      </div>
                    </div>
                    <Badge variant="success">{t('newPatient')}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">
                <Users className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>No recent registrations</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Quick Actions */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('quickActions')}</h3>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <Button
              variant="outline"
              size="lg"
              className="h-24 flex flex-col gap-2"
              onClick={() => navigate('/patients/add')}
            >
              <Users className="w-8 h-8 mx-auto" />
              <span>{t('newPatient')}</span>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-24 flex flex-col gap-2"
              onClick={() => navigate('/visits/add')}
            >
              <Calendar className="w-8 h-8 mx-auto" />
              <span>{t('newVisit')}</span>
            </Button>
            <Button
              variant="outline"
              size="lg"
              className="h-24 flex flex-col gap-2"
              onClick={() => navigate('/visits')}
            >
              <CreditCard className="w-8 h-8 mx-auto" />
              <span>{t('recordPayment')}</span>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );

  const renderDoctorDashboard = () => (
    <div className="space-y-6">
      {/* Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('todaysVisits')}</p>
              <p className="stat-value">{todaysVisits.length}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Calendar className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('completedCases')}</p>
              <p className="stat-value">{stats.completedCases || 0}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <Stethoscope className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('upcomingCases')}</p>
              <p className="stat-value">{stats.upcomingCases || 0}</p>
            </div>
            <div className="bg-purple-100 p-3 rounded-xl">
              <Clock className="w-6 h-6 text-purple-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('commissionEarned')}</p>
              <p className="stat-value">{formatCurrency(stats.totalCommissionEarned || 0)}</p>
            </div>
            <div className="bg-amber-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-amber-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Today's Visits & Upcoming */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('todaysVisits')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/visits')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            {todaysVisits.length > 0 ? (
              <div className="space-y-3">
                {todaysVisits.map((visit) => (
                  <div key={visit.id} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-primary-100 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-primary-600" />
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">{visit.patient.fullName}</p>
                        <p className="text-sm text-secondary-500">{visit.complaint}</p>
                      </div>
                    </div>
                    <Badge
                      variant={
                        visit.status === 'COMPLETED' ? 'success' :
                        visit.status === 'IN_PROGRESS' ? 'info' :
                        visit.status === 'PENDING' ? 'warning' : 'danger'
                      }
                    >
                      {t(visit.status.toLowerCase())}
                    </Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">
                <Calendar className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>No visits scheduled for today</p>
              </div>
            )}
          </div>
        </div>

        <div className="card">
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('upcomingCases')}</h3>
            <Button variant="ghost" size="sm" onClick={() => navigate('/visits')}>
              {t('viewReports')}
              <ArrowRight className="w-4 h-4" />
            </Button>
          </div>
          <div className="card-body">
            {stats.upcomingVisits?.length > 0 ? (
              <div className="space-y-3">
                {stats.upcomingVisits.map((visit) => (
                  <div key={visit.id} className="flex items-center justify-between p-3 bg-secondary-50 rounded-lg">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-green-100 rounded-full flex items-center justify-center">
                        <User className="w-5 h-5 text-green-600" />
                      </div>
                      <div>
                        <p className="font-medium text-secondary-900">{visit.patient.fullName}</p>
                        <p className="text-sm text-secondary-500">{formatDate(visit.visitDate)}</p>
                      </div>
                    </div>
                    <Badge variant="info">{t('pending')}</Badge>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">
                <Clock className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>No upcoming visits</p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Financial Summary */}
      <div className="card">
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold text-secondary-900">{t('financialSummary')}</h3>
          <Button variant="ghost" size="sm" onClick={() => navigate('/commissions')}>
            {t('viewReports')}
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-sm text-secondary-500">{t('totalServiceRevenue')}</p>
              <p className="text-2xl font-bold text-secondary-900">{formatCurrency(stats.totalServiceRevenue)}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-sm text-secondary-500">{t('totalConsumableCosts')}</p>
              <p className="text-2xl font-bold text-secondary-900">{formatCurrency(stats.totalConsumableCosts)}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-sm text-secondary-500">{t('netEligibleProfit')}</p>
              <p className="text-2xl font-bold text-secondary-900">{formatCurrency(stats.netEligibleProfit)}</p>
            </div>
            <div className="p-4 bg-secondary-50 rounded-lg">
              <p className="text-sm text-secondary-500">{t('remainingCommissionBalance')}</p>
              <p className="text-2xl font-bold text-primary-600">{formatCurrency(stats.remainingCommissionBalance)}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Activity */}
      <div className="card">
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('recentActivity')}</h3>
        </div>
        <div className="card-body">
          <div className="space-y-3">
            {stats.recentActivity?.slice(0, 5).map((activity, index) => (
              <div key={index} className="flex items-center gap-3 p-3 bg-secondary-50 rounded-lg">
                <div className="w-8 h-8 bg-primary-100 rounded-full flex items-center justify-center">
                  <Activity className="w-4 h-4 text-primary-600" />
                </div>
                <div>
                  <p className="font-medium text-secondary-900">{activity.patientName}</p>
                  <p className="text-sm text-secondary-500">{formatDate(activity.visitDate)}</p>
                </div>
              </div>
            ))}
            {(!stats.recentActivity || stats.recentActivity.length === 0) && (
              <div className="text-center py-8 text-secondary-500">
                <FileText className="w-12 h-12 mx-auto mb-4 text-secondary-300" />
                <p>No recent activity</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('dashboard')}</h1>
          <p className="text-secondary-500">{t('welcome')} {user?.fullName}</p>
        </div>
        <div className="flex items-center gap-2">
          <span className="px-3 py-1 bg-primary-100 text-primary-700 rounded-full text-sm font-medium capitalize">
            {user?.role.toLowerCase()}
          </span>
        </div>
      </div>

      {isAdmin && renderAdminDashboard()}
      {isReception && !isAdmin && renderReceptionDashboard()}
      {isDoctor && !isAdmin && renderDoctorDashboard()}
    </div>
  );
}