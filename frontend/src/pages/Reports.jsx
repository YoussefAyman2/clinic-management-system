import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  LineChart, Line, PieChart, Pie, Cell,
  AreaChart, Area,
} from 'recharts';
import {
  DollarSign,
  Users,
  TrendingUp,
  Calendar,
  Filter,
  Download,
  BarChart2,
  PieChart as PieChartIcon,
  Activity,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import { Card } from '../components/ui/Card';

const COLORS = ['#3B82F6', '#10B981', '#F59E0B', '#EF4444', '#8B5CF6', '#EC4899', '#06B6D4', '#84CC16'];

export default function Reports() {
  const { isAdmin, isDoctor, user, preferences } = useAuth();
  const { isRTL, t } = useLanguage();

  const [activeReport, setActiveReport] = useState('revenue');
  const [dateRange, setDateRange] = useState({ from: '', to: '' });
  const [doctorFilter, setDoctorFilter] = useState('');
  const [loading, setLoading] = useState(false);

  // Report data
  const [revenueData, setRevenueData] = useState({ daily: [], monthly: [], byService: [], byDoctor: [] });
  const [patientData, setPatientData] = useState({ new: [], returning: [], byAge: [], byGender: [] });
  const [visitData, setVisitData] = useState({ byStatus: [], byDoctor: [], byService: [], trends: [] });
  const [doctorPerformance, setDoctorPerformance] = useState([]);
  const [inventoryData, setInventoryData] = useState({ lowStock: [], expiring: [], movements: [] });
  const [financialSummary, setFinancialSummary] = useState({ revenue: 0, expenses: 0, net: 0, outstanding: 0 });
  const [myCommissionReport, setMyCommissionReport] = useState(null);

  const [doctors, setDoctors] = useState([]);

  const fetchDoctors = async () => {
    try {
      const response = await api.get('/users/doctors');
      setDoctors(response.data.map(d => ({ id: d.id, name: d.name })));
    } catch (error) {
      console.error('Failed to fetch doctors');
    }
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params = {
        ...dateRange,
        ...(doctorFilter && { doctorId: doctorFilter }),
        ...(isDoctor && { doctorId: user.doctor?.id })
      };

      // Fetch reports based on role permissions
      // DOCTOR can access: revenue, visits, doctor/:id
      // ADMIN can access: all
      // RECEPTION can access: revenue, patients, visits, inventory
      const promises = [
        api.get('/reports/revenue', { params }),
        api.get('/reports/visits', { params }),
      ];

      // Add doctor's own commission report for DOCTOR role
      if (isDoctor && user.doctor?.id) {
        promises.push(api.get(`/reports/doctor/${user.doctor.id}`, { params }));
      }

      // Add doctor-performance and financial-summary for ADMIN only
      if (isAdmin) {
        promises.push(
          api.get('/reports/doctor-performance', { params }),
          api.get('/reports/financial-summary', { params })
        );
      }

      // Add patients and inventory for ADMIN and RECEPTION
      if (isAdmin || !isDoctor) {
        promises.push(
          api.get('/reports/patients', { params }),
          api.get('/reports/inventory', { params })
        );
      }

      const results = await Promise.all(promises);

      setRevenueData(results[0].data);
      setVisitData(results[1].data);

      let idx = 2;
      if (isDoctor && user.doctor?.id) {
        setMyCommissionReport(results[idx++].data);
      }
      if (isAdmin) {
        setDoctorPerformance(results[idx++].data);
        setFinancialSummary(results[idx++].data);
      }
      if (isAdmin || !isDoctor) {
        setPatientData(results[idx++].data);
        setInventoryData(results[idx].data);
      }
    } catch (error) {
      toast.error('Failed to load reports');
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchDoctors();
  }, []);

  useEffect(() => {
    // Set default date range to current month
    const now = new Date();
    const firstDay = new Date(now.getFullYear(), now.getMonth(), 1);
    const lastDay = new Date(now.getFullYear(), now.getMonth() + 1, 0);
    setDateRange({
      from: firstDay.toISOString().split('T')[0],
      to: lastDay.toISOString().split('T')[0],
    });
  }, []);

  useEffect(() => {
    if (dateRange.from && dateRange.to) {
      fetchReports();
    }
  }, [dateRange, doctorFilter, activeReport]);

  const handleDateChange = (key, value) => {
    setDateRange(prev => ({ ...prev, [key]: value }));
  };

  const formatCurrency = (amount) => {
    const currency = preferences?.currency || 'EGP';
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency,
      minimumFractionDigits: 0,
    }).format(amount || 0);
  };

  const formatNumber = (num) => {
    return new Intl.NumberFormat().format(num || 0);
  };

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white p-3 border border-secondary-200 rounded-lg shadow-lg">
          <p className="font-medium text-secondary-900 mb-2">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {entry.payload.name === 'revenue' || entry.payload.name === 'amount' || entry.payload.name === 'expenses' || entry.payload.name === 'net'
                ? formatCurrency(entry.value)
                : formatNumber(entry.value)}
            </p>
          ))}
        </div>
      );
    }
    return null;
  };

  const reportTabs = [
    { id: 'revenue', label: t('revenueReport'), icon: DollarSign },
    { id: 'patients', label: t('patientReport'), icon: Users },
    { id: 'visits', label: t('visitReport'), icon: Activity },
    { id: 'doctors', label: t('doctorPerformance'), icon: TrendingUp },
    { id: 'inventory', label: t('inventoryReport'), icon: BarChart2 },
    { id: 'financial', label: t('financialSummary'), icon: PieChartIcon },
    { id: 'myCommission', label: t('myCommission'), icon: DollarSign },
  ];

  const renderRevenueReport = () => (
    <div className="space-y-6">
      {/* Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalRevenue')}</p>
              <p className="stat-value">{formatCurrency(financialSummary.revenue)}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalExpenses')}</p>
              <p className="stat-value text-red-600">{formatCurrency(financialSummary.expenses)}</p>
            </div>
            <div className="bg-red-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('netProfit')}</p>
              <p className="stat-value text-primary-600">{formatCurrency(financialSummary.net)}</p>
            </div>
            <div className="bg-primary-100 p-3 rounded-xl">
              <TrendingUp className="w-6 h-6 text-primary-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('outstandingBalances')}</p>
              <p className="stat-value text-orange-600">{formatCurrency(financialSummary.outstanding)}</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </Card>
      </div>

      {/* Daily Revenue Chart */}
      <Card>
        <div className="card-header flex items-center justify-between">
          <h3 className="text-lg font-semibold text-secondary-900">{t('dailyRevenue')}</h3>
        </div>
        <div className="card-body h-80">
          {revenueData.daily.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={revenueData.daily} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <defs>
                  <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                <YAxis stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                <Tooltip content={<CustomTooltip />} />
                <Area type="monotone" dataKey="revenue" stroke="#3B82F6" fillOpacity={1} fill="url(#colorRevenue)" strokeWidth={2} />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
          )}
        </div>
      </Card>

      {/* Revenue by Service & Doctor */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('revenueByService')}</h3>
          </div>
          <div className="card-body h-80">
            {revenueData.byService.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={revenueData.byService}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    fill="#8884d8"
                    dataKey="amount"
                    nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {revenueData.byService.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('revenueByDoctor')}</h3>
          </div>
          <div className="card-body h-80">
            {revenueData.byDoctor.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={revenueData.byDoctor} layout="vertical" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                  <YAxis type="category" dataKey="name" stroke="#9CA3AF" fontSize={12} width={120} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Bar dataKey="amount" fill="#10B981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );

  const renderPatientReport = () => (
    <div className="space-y-6">
      {/* Patient Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('newPatients')}</p>
              <p className="stat-value">{formatNumber(patientData.new?.reduce((a, b) => a + b.count, 0) || 0)}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <Users className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('returningPatients')}</p>
              <p className="stat-value">{formatNumber(patientData.returning?.reduce((a, b) => a + b.count, 0) || 0)}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Users className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </Card>
      </div>

      {/* Patient Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('patientsByAge')}</h3>
          </div>
          <div className="card-body h-80">
            {patientData.byAge.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={patientData.byAge} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="ageGroup" stroke="#9CA3AF" fontSize={12} />
                  <YAxis stroke="#9CA3AF" fontSize={12} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#3B82F6" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('patientsByGender')}</h3>
          </div>
          <div className="card-body h-80">
            {patientData.byGender.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={patientData.byGender}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="count"
                    nameKey="gender"
                    label={({ gender, percent }) => `${gender} ${(percent * 100).toFixed(0)}%`}
                  >
                    {patientData.byGender.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatNumber(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>
      </div>

      {/* New vs Returning Trends */}
      <Card>
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('newVsReturningTrends')}</h3>
        </div>
        <div className="card-body h-80">
          {(patientData.new?.length > 0 || patientData.returning?.length > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={patientData.new} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                <YAxis stroke="#9CA3AF" fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Line type="monotone" dataKey="count" stroke="#3B82F6" strokeWidth={2} dot={false} name={t('newPatients')} />
                <Line type="monotone" dataKey="count" stroke="#10B981" strokeWidth={2} dot={false} name={t('returningPatients')} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
          )}
        </div>
      </Card>
    </div>
  );

  const renderVisitReport = () => (
    <div className="space-y-6">
      {/* Visit Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalVisits')}</p>
              <p className="stat-value">{formatNumber(visitData.byStatus?.reduce((a, b) => a + b.count, 0) || 0)}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <Activity className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('completedVisits')}</p>
              <p className="stat-value text-green-600">
                {formatNumber(visitData.byStatus?.find(s => s.status === 'COMPLETED')?.count || 0)}
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Activity className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('cancelledVisits')}</p>
              <p className="stat-value text-red-600">
                {formatNumber(visitData.byStatus?.find(s => s.status === 'CANCELLED')?.count || 0)}
              </p>
            </div>
            <div className="bg-red-100 p-3 rounded-xl">
              <Activity className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('noShowVisits')}</p>
              <p className="stat-value text-orange-600">
                {formatNumber(visitData.byStatus?.find(s => s.status === 'NO_SHOW')?.count || 0)}
              </p>
            </div>
            <div className="bg-orange-100 p-3 rounded-xl">
              <Activity className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </Card>
      </div>

      {/* Visit Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('visitsByStatus')}</h3>
          </div>
          <div className="card-body h-80">
            {visitData.byStatus.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={visitData.byStatus}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="count"
                    nameKey="status"
                    label={({ status, percent }) => `${status} ${(percent * 100).toFixed(0)}%`}
                  >
                    {visitData.byStatus.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatNumber(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('visitsByDoctor')}</h3>
          </div>
          <div className="card-body h-80">
            {visitData.byDoctor.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={visitData.byDoctor} layout="vertical" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={12} />
                  <YAxis type="category" dataKey="name" stroke="#9CA3AF" fontSize={12} width={120} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="count" fill="#8B5CF6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>
      </div>

      {/* Visit Trends */}
      <Card>
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('visitTrends')}</h3>
        </div>
        <div className="card-body h-80">
          {visitData.trends.length > 0 ? (
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={visitData.trends} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                <YAxis stroke="#9CA3AF" fontSize={12} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Line type="monotone" dataKey="total" stroke="#3B82F6" strokeWidth={2} dot={false} name={t('totalVisits')} />
                <Line type="monotone" dataKey="completed" stroke="#10B981" strokeWidth={2} dot={false} name={t('completed')} />
              </LineChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
          )}
        </div>
      </Card>
    </div>
  );

  const renderDoctorReport = () => (
    <div className="space-y-6">
      <Card>
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('doctorPerformance')}</h3>
        </div>
        <div className="card-body p-0">
          {doctorPerformance.length > 0 ? (
            <div className="table-container">
              <table className="w-full">
                <thead>
                  <tr className="bg-secondary-50 border-b border-secondary-200">
                    <th className="px-4 py-3 text-left text-sm font-semibold text-secondary-500">{t('doctor')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('totalVisits')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('totalRevenue')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('totalCommission')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('paidCommission')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('pendingCommission')}</th>
                    <th className="px-4 py-3 text-center text-sm font-semibold text-secondary-500">{t('avgCommissionRate')}</th>
                  </tr>
                </thead>
                <tbody>
                  {doctorPerformance.map((doc, index) => (
                    <tr key={doc.doctorId} className={`border-b border-secondary-100 ${index % 2 === 0 ? 'bg-white' : 'bg-secondary-50'}`}>
                      <td className="px-4 py-3 font-medium text-secondary-900">{doc.doctorName}</td>
                      <td className="px-4 py-3 text-center text-secondary-700">{doc.totalVisits}</td>
                      <td className="px-4 py-3 text-center text-secondary-700">{formatCurrency(doc.totalRevenue)}</td>
                      <td className="px-4 py-3 text-center text-secondary-700">{formatCurrency(doc.totalCommission)}</td>
                      <td className="px-4 py-3 text-center text-green-600 font-medium">{formatCurrency(doc.paidCommission)}</td>
                      <td className="px-4 py-3 text-center text-orange-600 font-medium">{formatCurrency(doc.pendingCommission)}</td>
                      <td className="px-4 py-3 text-center text-secondary-700">{doc.avgCommissionRate}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-12">
              <Users className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500">No doctor performance data available</p>
            </div>
          )}
        </div>
      </Card>

      {/* Doctor Performance Charts */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('revenueByDoctor')}</h3>
          </div>
          <div className="card-body h-80">
            {doctorPerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={doctorPerformance} layout="vertical" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                  <YAxis type="category" dataKey="doctorName" stroke="#9CA3AF" fontSize={12} width={120} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="totalRevenue" fill="#3B82F6" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('commissionByDoctor')}</h3>
          </div>
          <div className="card-body h-80">
            {doctorPerformance.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={doctorPerformance} layout="vertical" margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis type="number" stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                  <YAxis type="category" dataKey="doctorName" stroke="#9CA3AF" fontSize={12} width={120} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Bar dataKey="paidCommission" fill="#10B981" radius={[0, 4, 4, 0]} name={t('paid')} />
                  <Bar dataKey="pendingCommission" fill="#F59E0B" radius={[0, 4, 4, 0]} name={t('pending')} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );

  const renderInventoryReport = () => (
    <div className="space-y-6">
      {/* Inventory Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('lowStockItems')}</p>
              <p className="stat-value text-red-600">{inventoryData.lowStock?.length || 0}</p>
            </div>
            <div className="bg-red-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('expiringItems')}</p>
              <p className="stat-value text-orange-600">{inventoryData.expiring?.length || 0}</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalMovements')}</p>
              <p className="stat-value">{formatNumber(inventoryData.movements?.length || 0)}</p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </Card>
      </div>

      {/* Low Stock & Expiring Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('lowStockItems')}</h3>
          </div>
          <div className="card-body p-0">
            {inventoryData.lowStock?.length > 0 ? (
              <div className="table-container max-h-80 overflow-y-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-secondary-50 border-b border-secondary-200">
                      <th className="px-4 py-2 text-left text-sm font-semibold text-secondary-500">{t('item')}</th>
                      <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('currentStock')}</th>
                      <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('minLevel')}</th>
                      <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('unit')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryData.lowStock.map((item) => (
                      <tr key={item.id} className="border-b border-secondary-100">
                        <td className="px-4 py-2 font-medium text-secondary-900">{item.name}</td>
                        <td className="px-4 py-2 text-center text-red-600 font-bold">{item.quantity}</td>
                        <td className="px-4 py-2 text-center text-secondary-700">{item.minStockLevel}</td>
                        <td className="px-4 py-2 text-center text-secondary-700">{item.unit}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">No low stock items</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('expiringItems')}</h3>
          </div>
          <div className="card-body p-0">
            {inventoryData.expiring?.length > 0 ? (
              <div className="table-container max-h-80 overflow-y-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-secondary-50 border-b border-secondary-200">
                      <th className="px-4 py-2 text-left text-sm font-semibold text-secondary-500">{t('item')}</th>
                      <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('expiryDate')}</th>
                      <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('daysLeft')}</th>
                      <td className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('quantity')}</td>
                    </tr>
                  </thead>
                  <tbody>
                    {inventoryData.expiring.map((item) => {
                      const daysLeft = Math.ceil((new Date(item.expirationDate) - new Date()) / (1000 * 60 * 60 * 24));
                      return (
                        <tr key={item.id} className="border-b border-secondary-100">
                          <td className="px-4 py-2 font-medium text-secondary-900">{item.name}</td>
                          <td className="px-4 py-2 text-center text-secondary-700">{new Date(item.expirationDate).toLocaleDateString()}</td>
                          <td className="px-4 py-2 text-center text-orange-600 font-bold">{daysLeft}</td>
                          <td className="px-4 py-2 text-center text-secondary-700">{item.quantity}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">No expiring items</div>
            )}
          </div>
        </Card>
      </div>

      {/* Stock Movements */}
      <Card>
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('recentStockMovements')}</h3>
        </div>
        <div className="card-body p-0">
          {inventoryData.movements?.length > 0 ? (
            <div className="table-container max-h-80 overflow-y-auto">
              <table className="w-full">
                <thead>
                  <tr className="bg-secondary-50 border-b border-secondary-200">
                    <th className="px-4 py-2 text-left text-sm font-semibold text-secondary-500">{t('date')}</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold text-secondary-500">{t('item')}</th>
                    <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('type')}</th>
                    <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('quantity')}</th>
                    <th className="px-4 py-2 text-center text-sm font-semibold text-secondary-500">{t('unitCost')}</th>
                    <th className="px-4 py-2 text-left text-sm font-semibold text-secondary-500">{t('notes')}</th>
                  </tr>
                </thead>
                <tbody>
                  {inventoryData.movements.slice(0, 20).map((movement) => (
                    <tr key={movement.id} className="border-b border-secondary-100">
                      <td className="px-4 py-2 text-secondary-700">{new Date(movement.createdAt).toLocaleDateString()}</td>
                      <td className="px-4 py-2 font-medium text-secondary-900">{movement.item?.name}</td>
                      <td className="px-4 py-2 text-center">
                        <Badge variant={
                          movement.type === 'PURCHASE' ? 'success' :
                          movement.type === 'CONSUMPTION' ? 'danger' :
                          movement.type === 'ADJUSTMENT' ? 'warning' : 'info'
                        }>{movement.type}</Badge>
                      </td>
                      <td className="px-4 py-2 text-center font-medium">{movement.quantity > 0 ? '+' : ''}{movement.quantity}</td>
                      <td className="px-4 py-2 text-center text-secondary-700">{formatCurrency(movement.unitCost)}</td>
                      <td className="px-4 py-2 text-secondary-500 text-sm">{movement.notes || '-'}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="text-center py-8 text-secondary-500">No stock movements</div>
          )}
        </div>
      </Card>
    </div>
  );

  const renderFinancialReport = () => (
    <div className="space-y-6">
      {/* Financial Summary */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalRevenue')}</p>
              <p className="stat-value text-green-600">{formatCurrency(financialSummary.revenue)}</p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalExpenses')}</p>
              <p className="stat-value text-red-600">{formatCurrency(financialSummary.expenses)}</p>
            </div>
            <div className="bg-red-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-red-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('netProfit')}</p>
              <p className="stat-value text-primary-600">{formatCurrency(financialSummary.net)}</p>
            </div>
            <div className="bg-primary-100 p-3 rounded-xl">
              <TrendingUp className="w-6 h-6 text-primary-500" />
            </div>
          </div>
        </Card>
        <Card className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('outstandingBalances')}</p>
              <p className="stat-value text-orange-600">{formatCurrency(financialSummary.outstanding)}</p>
            </div>
            <div className="bg-orange-100 p-3 rounded-xl">
              <DollarSign className="w-6 h-6 text-orange-500" />
            </div>
          </div>
        </Card>
      </div>

      {/* Revenue vs Expenses Chart */}
      <Card>
        <div className="card-header">
          <h3 className="text-lg font-semibold text-secondary-900">{t('revenueVsExpenses')}</h3>
        </div>
        <div className="card-body h-80">
          {(revenueData.monthly?.length > 0 || financialSummary.expensesByMonth?.length > 0) ? (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueData.monthly} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                <XAxis dataKey="month" stroke="#9CA3AF" fontSize={12} />
                <YAxis stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                <Tooltip content={<CustomTooltip />} />
                <Legend />
                <Bar dataKey="revenue" fill="#10B981" radius={[4, 4, 0, 0]} name={t('revenue')} />
                <Bar dataKey="expenses" fill="#EF4444" radius={[4, 4, 0, 0]} name={t('expenses')} />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
          )}
        </div>
      </Card>

      {/* Revenue Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('revenueByService')}</h3>
          </div>
          <div className="card-body h-80">
            {revenueData.byService.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={revenueData.byService}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="amount"
                    nameKey="name"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                  >
                    {revenueData.byService.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('expensesByCategory')}</h3>
          </div>
          <div className="card-body h-80">
            {financialSummary.expensesByCategory?.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={financialSummary.expensesByCategory}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={100}
                    dataKey="amount"
                    nameKey="category"
                    label={({ category, percent }) => `${category} ${(percent * 100).toFixed(0)}%`}
                  >
                    {financialSummary.expensesByCategory.map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(value) => formatCurrency(value)} />
                </PieChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>
      </div>
    </div>
  );

  const renderMyCommissionReport = () => {
    if (!myCommissionReport) {
      return (
        <div className="text-center py-12">
          <DollarSign className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
          <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
          <p className="text-secondary-500">No commission data available</p>
        </div>
      );
    }

    const { doctor, summary, details, chartData } = myCommissionReport;

    return (
      <div className="space-y-6">
        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalVisits')}</p>
                <p className="stat-value">{summary.totalCompletedVisits}</p>
              </div>
              <div className="bg-blue-100 p-3 rounded-xl">
                <Activity className="w-6 h-6 text-blue-500" />
              </div>
            </div>
          </Card>
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalRevenue')}</p>
                <p className="stat-value text-green-600">{formatCurrency(summary.totalServiceRevenue)}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </Card>
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('myCommissionRate')}</p>
                <p className="stat-value text-primary-600">{summary.commissionPercentage}%</p>
              </div>
              <div className="bg-primary-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-primary-500" />
              </div>
            </div>
          </Card>
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('totalCommissionEarned')}</p>
                <p className="stat-value text-purple-600">{formatCurrency(summary.totalCommissionEarned)}</p>
              </div>
              <div className="bg-purple-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-purple-500" />
              </div>
            </div>
          </Card>
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('commissionPaid')}</p>
                <p className="stat-value text-green-600">{formatCurrency(summary.commissionPaid)}</p>
              </div>
              <div className="bg-green-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-green-500" />
              </div>
            </div>
          </Card>
          <Card className="stat-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="stat-label">{t('pendingCommission')}</p>
                <p className="stat-value text-orange-600">{formatCurrency(summary.remainingCommissionBalance)}</p>
              </div>
              <div className="bg-orange-100 p-3 rounded-xl">
                <DollarSign className="w-6 h-6 text-orange-500" />
              </div>
            </div>
          </Card>
        </div>

        {/* Doctor Info */}
        <Card>
          <div className="card-header flex items-center justify-between">
            <h3 className="text-lg font-semibold text-secondary-900">{t('doctorInfo')}</h3>
            <Badge variant="info">{doctor.name}</Badge>
          </div>
          <div className="card-body">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <p className="text-sm text-secondary-500">{t('commissionRate')}</p>
                <p className="font-semibold text-secondary-900">{doctor.commissionRate}%</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('totalAssignedPatients')}</p>
                <p className="font-semibold text-secondary-900">{summary.totalAssignedPatients}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500">{t('netEligibleProfit')}</p>
                <p className="font-semibold text-secondary-900">{formatCurrency(summary.netEligibleProfit)}</p>
              </div>
            </div>
          </div>
        </Card>

        {/* Commission Chart */}
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('dailyCommissionTrends')}</h3>
          </div>
          <div className="card-body h-80">
            {chartData.length > 0 ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={chartData} margin={{ top: 10, right: 30, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="colorCommission" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#8B5CF6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#8B5CF6" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E5E7EB" />
                  <XAxis dataKey="date" stroke="#9CA3AF" fontSize={12} tickFormatter={(v) => new Date(v).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })} />
                  <YAxis stroke="#9CA3AF" fontSize={12} tickFormatter={formatCurrency} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend />
                  <Area type="monotone" dataKey="revenue" stroke="#3B82F6" fillOpacity={1} fill="url(#colorRevenue)" strokeWidth={2} name={t('revenue')} />
                  <Area type="monotone" dataKey="profit" stroke="#10B981" fillOpacity={1} fill="url(#colorCommission)" strokeWidth={2} name={t('netProfit')} />
                  <Area type="monotone" dataKey="commission" stroke="#8B5CF6" fillOpacity={1} fill="url(#colorCommission)" strokeWidth={2} name={t('commission')} />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-full text-secondary-500">No data available</div>
            )}
          </div>
        </Card>

        {/* Visit Details Table */}
        <Card>
          <div className="card-header">
            <h3 className="text-lg font-semibold text-secondary-900">{t('visitDetails')}</h3>
          </div>
          <div className="card-body p-0">
            {details.length > 0 ? (
              <div className="table-container max-h-96 overflow-y-auto">
                <table className="w-full">
                  <thead>
                    <tr className="bg-secondary-50 border-b border-secondary-200">
                      <th className="px-4 py-3 text-left text-sm font-semibold text-secondary-500">{t('visitDate')}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-secondary-500">{t('visitId')}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-secondary-500">{t('patient')}</th>
                      <th className="px-4 py-3 text-left text-sm font-semibold text-secondary-500">{t('services')}</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-secondary-500">{t('revenue')}</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-secondary-500">{t('directCosts')}</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-secondary-500">{t('netProfit')}</th>
                      <th className="px-4 py-3 text-right text-sm font-semibold text-secondary-500">{t('commission')}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {details.map((visit, index) => (
                      <tr key={visit.visitId} className={`border-b border-secondary-100 ${index % 2 === 0 ? 'bg-white' : 'bg-secondary-50'}`}>
                        <td className="px-4 py-3 text-secondary-700">{new Date(visit.visitDate).toLocaleDateString()}</td>
                        <td className="px-4 py-3 font-mono text-sm text-secondary-900">{visit.visitId}</td>
                        <td className="px-4 py-3 text-secondary-900">{visit.patientName}</td>
                        <td className="px-4 py-3 text-secondary-600 max-w-xs truncate">{visit.services}</td>
                        <td className="px-4 py-3 text-right text-secondary-700">{formatCurrency(visit.revenue)}</td>
                        <td className="px-4 py-3 text-right text-red-600">{formatCurrency(visit.directCosts)}</td>
                        <td className="px-4 py-3 text-right text-green-600 font-medium">{formatCurrency(visit.netProfit)}</td>
                        <td className="px-4 py-3 text-right text-purple-600 font-medium">{formatCurrency(visit.doctorCommission)} ({visit.appliedCommissionPercentage}%)</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="text-center py-8 text-secondary-500">No visit details available</div>
            )}
          </div>
        </Card>
      </div>
    );
  };

  const renderActiveReport = () => {
    switch (activeReport) {
      case 'revenue':
        return renderRevenueReport();
      case 'patients':
        return renderPatientReport();
      case 'visits':
        return renderVisitReport();
      case 'doctors':
        return renderDoctorReport();
      case 'inventory':
        return renderInventoryReport();
      case 'financial':
        return renderFinancialReport();
      case 'myCommission':
        return renderMyCommissionReport();
      default:
        return null;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('reports')}</h1>
          <p className="text-secondary-500">{t('analyticsReports')}</p>
        </div>
      </div>

      {/* Report Tabs */}
      <div className="card">
        <div className="card-body p-2">
          <div className="flex flex-wrap gap-2" role="tablist">
            {reportTabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeReport === tab.id}
                onClick={() => setActiveReport(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                  activeReport === tab.id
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

      {/* Filters */}
      <div className="card">
        <div className="card-body">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <Input
              label={t('dateFrom')}
              type="date"
              value={dateRange.from}
              onChange={(e) => handleDateChange('from', e.target.value)}
            />
            <Input
              label={t('dateTo')}
              type="date"
              value={dateRange.to}
              onChange={(e) => handleDateChange('to', e.target.value)}
            />
            {!isDoctor && doctors.length > 0 && (
              <Select
                label={t('doctor')}
                options={[{ value: '', label: t('allDoctors') }, ...doctors.map(d => ({ value: d.id, label: d.name }))]}
                value={doctorFilter}
                onChange={(e) => setDoctorFilter(e.target.value)}
              />
            )}
            <div className="flex items-end">
              <Button variant="outline" leftIcon={<Filter className="w-4 h-4" />} onClick={fetchReports} disabled={loading} fullWidth>
                {t('applyFilters')}
              </Button>
            </div>
          </div>
        </div>
      </div>

      {/* Report Content */}
      {loading ? (
        <div className="card">
          <div className="card-body flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
          </div>
        </div>
      ) : (
        renderActiveReport()
      )}
    </div>
  );
}