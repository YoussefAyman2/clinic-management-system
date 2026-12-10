import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Search,
  ChevronLeft,
  ChevronRight,
  Filter,
  Shield,
  Clock,
  User,
  Database,
  Download,
  Eye,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const actions = [
  { value: 'CREATE', label: 'Create', variant: 'success' },
  { value: 'UPDATE', label: 'Update', variant: 'warning' },
  { value: 'DELETE', label: 'Delete', variant: 'danger' },
  { value: 'LOGIN', label: 'Login', variant: 'info' },
  { value: 'LOGOUT', label: 'Logout', variant: 'secondary' },
  { value: 'EXPORT', label: 'Export', variant: 'info' },
  { value: 'PRINT', label: 'Print', variant: 'secondary' },
];

const entities = [
  { value: 'User', label: 'User' },
  { value: 'Patient', label: 'Patient' },
  { value: 'Visit', label: 'Visit' },
  { value: 'Service', label: 'Service' },
  { value: 'InventoryItem', label: 'Inventory Item' },
  { value: 'Expense', label: 'Expense' },
  { value: 'CommissionRate', label: 'Commission Rate' },
  { value: 'CommissionTransaction', label: 'Commission Transaction' },
  { value: 'CommissionPayment', label: 'Commission Payment' },
];

export default function AuditLogs() {
  const { isAdmin } = useAuth();
  const { isRTL, t } = useLanguage();

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('auditLogs')}</h1>
            <p className="text-secondary-500">{t('auditTrail')}</p>
          </div>
        </div>
        <div className="card">
          <div className="card-body text-center py-12">
            <Shield className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-secondary-900 mb-2">Access Denied</h3>
            <p className="text-secondary-500">Only administrators can view audit logs.</p>
          </div>
        </div>
      </div>
    );
  }

  const [logs, setLogs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [filters, setFilters] = useState({
    action: '',
    entity: '',
    userId: '',
    dateFrom: '',
    dateTo: '',
  });
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [selectedLog, setSelectedLog] = useState(null);

  const fetchLogs = async () => {
    try {
      setLoading(true);
      const response = await api.get('/audit', {
        params: { page, limit: 20, search, ...filters },
      });
      setLogs(response.data.logs);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLogs();
  }, [page, search, filters]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  };

  const openDetailModal = (log) => {
    setSelectedLog(log);
    setShowDetailModal(true);
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const getActionBadge = (action) => {
    const actionConfig = actions.find(a => a.value === action);
    return actionConfig ? (
      <Badge variant={actionConfig.variant}>{actionConfig.label}</Badge>
    ) : (
      <Badge variant="secondary">{action}</Badge>
    );
  };

  const formatChanges = (changes) => {
    if (!changes) return '-';
    try {
      const parsed = typeof changes === 'string' ? JSON.parse(changes) : changes;
      return Object.entries(parsed).map(([key, value]) => (
        <div key={key} className="text-sm">
          <span className="font-medium text-secondary-700">{key}:</span>{' '}
          <span className="text-secondary-900 font-mono text-xs">{JSON.stringify(value)}</span>
        </div>
      ));
    } catch {
      return <span className="text-secondary-500 text-sm">{changes}</span>;
    }
  };

  const formatMetadata = (metadata) => {
    if (!metadata) return '-';
    try {
      const parsed = typeof metadata === 'string' ? JSON.parse(metadata) : metadata;
      return Object.entries(parsed).map(([key, value]) => (
        <div key={key} className="text-sm">
          <span className="font-medium text-secondary-700">{key}:</span>{' '}
          <span className="text-secondary-900 font-mono text-xs">{JSON.stringify(value)}</span>
        </div>
      ));
    } catch {
      return <span className="text-secondary-500 text-sm">{metadata}</span>;
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('auditLogs')}</h1>
          <p className="text-secondary-500">{t('auditTrail')}</p>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('totalLogs')}</p>
              <p className="stat-value">{total}</p>
            </div>
            <div className="bg-primary-100 p-3 rounded-xl">
              <Database className="w-6 h-6 text-primary-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('todayLogs')}</p>
              <p className="stat-value">
                {logs.filter(l => new Date(l.createdAt).toDateString() === new Date().toDateString()).length}
              </p>
            </div>
            <div className="bg-green-100 p-3 rounded-xl">
              <Clock className="w-6 h-6 text-green-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('uniqueUsers')}</p>
              <p className="stat-value">
                {new Set(logs.map(l => l.userId).filter(Boolean)).size}
              </p>
            </div>
            <div className="bg-blue-100 p-3 rounded-xl">
              <User className="w-6 h-6 text-blue-500" />
            </div>
          </div>
        </div>
        <div className="stat-card">
          <div className="flex items-center justify-between">
            <div>
              <p className="stat-label">{t('entitiesTracked')}</p>
              <p className="stat-value">
                {new Set(logs.map(l => l.entity).filter(Boolean)).size}
              </p>
            </div>
            <div className="bg-purple-100 p-3 rounded-xl">
              <Shield className="w-6 h-6 text-purple-500" />
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="card">
        <div className="card-body">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <Search className="absolute inset-y-0 left-0 pl-3 flex items-center text-secondary-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t('searchLogs')}
                value={search}
                onChange={handleSearch}
                className="input pl-10 w-full lg:w-1/2"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <Select
                label={t('action')}
                options={[{ value: '', label: t('allActions') }, ...actions.map(a => ({ value: a.value, label: a.label }))]}
                value={filters.action}
                onChange={(e) => handleFilterChange('action', e.target.value)}
              />
              <Select
                label={t('entity')}
                options={[{ value: '', label: t('allEntities') }, ...entities.map(e => ({ value: e.value, label: e.label }))]}
                value={filters.entity}
                onChange={(e) => handleFilterChange('entity', e.target.value)}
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
            </div>
          </div>
        </div>
      </div>

      {/* Audit Logs Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : logs.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('dateTime')}</TableHead>
                    <TableHead>{t('user')}</TableHead>
                    <TableHead align="center">{t('action')}</TableHead>
                    <TableHead align="center">{t('entity')}</TableHead>
                    <TableHead>{t('entityId')}</TableHead>
                    <TableHead>{t('changes')}</TableHead>
                    <TableHead>{t('metadata')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {logs.map((log) => (
                    <TableRow key={log.id}>
                      <TableCell className="font-mono text-sm">{formatDate(log.createdAt)}</TableCell>
                      <TableCell>
                        <div>
                          <p className="font-medium text-secondary-900">{log.user?.fullName || t('system')}</p>
                          <p className="text-xs text-secondary-500">{log.user?.email || log.userId || '-'}</p>
                        </div>
                      </TableCell>
                      <TableCell align="center">{getActionBadge(log.action)}</TableCell>
                      <TableCell align="center">
                        <Badge variant="secondary">{log.entity}</Badge>
                      </TableCell>
                      <TableCell className="font-mono text-sm">{log.entityId || '-'}</TableCell>
                      <TableCell className="max-w-xs">
                        <div className="text-sm">{formatChanges(log.changes)}</div>
                      </TableCell>
                      <TableCell className="max-w-xs">
                        <div className="text-sm">{formatMetadata(log.metadata)}</div>
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => openDetailModal(log)}
                          aria-label={t('viewDetails')}
                        >
                          <Eye className="w-4 h-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <Database className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500">No audit logs found</p>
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
              <Button variant="outline" size="sm" onClick={() => setPage(page - 1)} disabled={page === 1}>
                <ChevronLeft className="w-4 h-4" />
              </Button>
              <span className="px-3 py-1 text-sm font-medium text-secondary-700">
                {t('page')} {page} {t('of')} {totalPages}
              </span>
              <Button variant="outline" size="sm" onClick={() => setPage(page + 1)} disabled={page === totalPages}>
                <ChevronRight className="w-4 h-4" />
              </Button>
            </div>
          </div>
        )}
      </div>

      {/* Detail Modal */}
      <Modal
        isOpen={showDetailModal}
        onClose={() => setShowDetailModal(false)}
        title={t('auditLogDetails')}
        size="lg"
      >
        {selectedLog && (
          <div className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('id')}</p>
                <p className="font-mono text-sm text-secondary-900">{selectedLog.id}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('dateTime')}</p>
                <p className="text-secondary-900">{formatDate(selectedLog.createdAt)}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('user')}</p>
                <p className="text-secondary-900">
                  {selectedLog.user?.fullName || t('system')}
                  {selectedLog.user?.email && <span className="text-sm text-secondary-500 ml-2">({selectedLog.user.email})</span>}
                </p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('ipAddress')}</p>
                <p className="font-mono text-sm text-secondary-900">{selectedLog.ipAddress || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('action')}</p>
                <p className="text-secondary-900">{getActionBadge(selectedLog.action)}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('entity')}</p>
                <p className="text-secondary-900"><Badge variant="secondary">{selectedLog.entity}</Badge></p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('entityId')}</p>
                <p className="font-mono text-sm text-secondary-900">{selectedLog.entityId || '-'}</p>
              </div>
              <div>
                <p className="text-sm text-secondary-500 mb-1">{t('userAgent')}</p>
                <p className="font-mono text-xs text-secondary-500 truncate">{selectedLog.userAgent || '-'}</p>
              </div>
            </div>

            {selectedLog.changes && (
              <div>
                <h4 className="font-semibold text-secondary-900 mb-3">{t('changes')}</h4>
                <div className="bg-secondary-50 p-4 rounded-lg font-mono text-sm max-h-60 overflow-y-auto">
                  {formatChanges(selectedLog.changes)}
                </div>
              </div>
            )}

            {selectedLog.metadata && (
              <div>
                <h4 className="font-semibold text-secondary-900 mb-3">{t('metadata')}</h4>
                <div className="bg-secondary-50 p-4 rounded-lg font-mono text-sm max-h-60 overflow-y-auto">
                  {formatMetadata(selectedLog.metadata)}
                </div>
              </div>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}