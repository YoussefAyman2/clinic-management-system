import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import {
  Users as UsersIcon,
  Search,
  Plus,
  ChevronLeft,
  ChevronRight,
  Edit,
  Eye,
  Trash2,
  Shield,
  Stethoscope,
  Mail,
  Phone,
  Key,
  Save,
  ArrowLeft,
  UserPlus,
  UserCheck,
  UserX,
  UserIcon,
} from 'lucide-react';
import Button from '../components/ui/Button';
import Input from '../components/ui/Input';
import Select from '../components/ui/Select';
import Badge from '../components/ui/Badge';
import Modal from '../components/ui/Modal';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '../components/ui/Table';

const roles = [
  { value: 'ADMIN', label: 'Admin', icon: Shield },
  { value: 'RECEPTION', label: 'Reception', icon: Mail },
  { value: 'DOCTOR', label: 'Doctor', icon: Stethoscope },
];

export default function Users() {
  const { isAdmin } = useAuth();
  const { isRTL, t } = useLanguage();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [search, setSearch] = useState('');
  const [debouncedSearch, setDebouncedSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingUser, setEditingUser] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [selectedUser, setSelectedUser] = useState(null);
  const [activeTab, setActiveTab] = useState('list');

  const [formData, setFormData] = useState({
    email: '',
    password: '',
    fullName: '',
    phone: '',
    role: 'RECEPTION',
    isActive: true,
    commissionRate: 0,
  });
  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('users')}</h1>
            <p className="text-secondary-500">{t('userManagement')}</p>
          </div>
        </div>
        <div className="card">
          <div className="card-body text-center py-12">
            <Shield className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-secondary-900 mb-2">Access Denied</h3>
            <p className="text-secondary-500">Only administrators can manage users.</p>
          </div>
        </div>
      </div>
    );
  }



  const fetchUsers = async () => {
    try {
      setLoading(true);
      const response = await api.get('/users', {
        params: { page, limit: 20, search: debouncedSearch, role: roleFilter },
      });
      setUsers(response.data.users);
      setTotalPages(response.data.pagination.pages);
      setTotal(response.data.pagination.total);
    } catch (error) {
      toast.error(t('operationFailed'));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(search);
    }, 400);
    return () => clearTimeout(timer);
  }, [search]);

  useEffect(() => {
    fetchUsers();
  }, [page, debouncedSearch, roleFilter]);

  const handleSearch = (e) => {
    setSearch(e.target.value);
    setPage(1);
  };

  const handleRoleFilter = (e) => {
    setRoleFilter(e.target.value);
    setPage(1);
  };

  const openAddModal = () => {
    setEditingUser(null);
    setFormData({
      email: '',
      password: '',
      fullName: '',
      phone: '',
      role: 'RECEPTION',
      isActive: true,
      commissionRate: 0,
    });
    setShowModal(true);
  };

  const openEditModal = (user) => {
    setEditingUser(user);
    setFormData({
      email: user.email,
      password: '',
      fullName: user.fullName,
      phone: user.phone || '',
      role: user.role,
      isActive: user.isActive,
      commissionRate: user.doctor?.commissionRate || 0,
    });
    setShowModal(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const payload = {
        email: formData.email,
        fullName: formData.fullName,
        phone: formData.phone,
        role: formData.role,
        isActive: formData.isActive,
      };

      if (!editingUser) {
        payload.password = formData.password;
      } else if (formData.password) {
        payload.password = formData.password;
      }

      if (formData.role === 'DOCTOR') {
        payload.doctorData = {
          commissionRate: parseFloat(formData.commissionRate) || 0,
        };
      }

      if (editingUser) {
        await api.put(`/users/${editingUser.id}`, payload);
        toast.success(t('userUpdated'));
      } else {
        await api.post('/users', payload);
        toast.success(t('userCreated'));
      }
      setShowModal(false);
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!selectedUser) return;
    try {
      await api.delete(`/users/${selectedUser.id}`);
      toast.success(t('userDeleted'));
      setShowDeleteModal(false);
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    }
  };

  const toggleUserStatus = async (user) => {
    try {
      await api.put(`/users/${user.id}`, { isActive: !user.isActive });
      toast.success(user.isActive ? t('userDeactivated') : t('userActivated'));
      fetchUsers();
    } catch (error) {
      toast.error(error.response?.data?.message || t('operationFailed'));
    }
  };

  const formatDate = (date) => {
    return new Date(date).toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
    });
  };

  const getRoleBadge = (role) => {
    switch (role) {
      case 'ADMIN':
        return <Badge variant="danger">{t('admin')}</Badge>;
      case 'DOCTOR':
        return <Badge variant="success">{t('doctor')}</Badge>;
      case 'RECEPTION':
        return <Badge variant="info">{t('reception')}</Badge>;
      default:
        return <Badge variant="secondary">{role}</Badge>;
    }
  };

  const tabs = [
    { id: 'list', label: t('users'), icon: UsersIcon },
    { id: 'doctors', label: t('doctors'), icon: Stethoscope },
  ];

  const renderUserRow = (user) => (
    <TableRow key={user.id}>
      <TableCell>
        <div>
          <p className="font-medium text-secondary-900">{user.fullName}</p>
          <p className="text-sm text-secondary-500">{user.email}</p>
        </div>
      </TableCell>
      <TableCell>{user.phone || '-'}</TableCell>
      <TableCell align="center">{getRoleBadge(user.role)}</TableCell>
      <TableCell align="center">
        {user.isActive ? (
          <Badge variant="success" dot>{t('active')}</Badge>
        ) : (
          <Badge variant="secondary" dot>{t('inactive')}</Badge>
        )}
      </TableCell>
      <TableCell align="center">{formatDate(user.createdAt)}</TableCell>
      <TableCell>
        <div className="flex items-center gap-2">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => toggleUserStatus(user)}
            aria-label={user.isActive ? t('deactivate') : t('activate')}
            className={user.isActive ? 'text-orange-600 hover:text-orange-700' : 'text-green-600 hover:text-green-700'}
          >
            {user.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => openEditModal(user)}
            aria-label={t('edit')}
          >
            <Edit className="w-4 h-4" />
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => {
              setSelectedUser(user);
              setShowDeleteModal(true);
            }}
            aria-label={t('delete')}
            className="text-red-600 hover:text-red-700"
          >
            <Trash2 className="w-4 h-4" />
          </Button>
        </div>
      </TableCell>
    </TableRow>
  );

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('users')}</h1>
          <p className="text-secondary-500">{t('userManagement')}</p>
        </div>
        <Button onClick={openAddModal} leftIcon={<UserPlus className="w-4 h-4" />}>
          {t('addUser')}
        </Button>
      </div>

      {/* Tabs */}
      <div className="card">
        <div className="card-body p-2">
          <div className="flex gap-2" role="tablist">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                role="tab"
                aria-selected={activeTab === tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium transition-colors ${activeTab === tab.id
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

      {/* Search & Filters */}
      <div className="card">
        <div className="card-body">
          <div className="flex flex-col gap-4">
            <div className="relative">
              <Search className="absolute inset-y-0 left-0 pl-3 flex items-center text-secondary-400 pointer-events-none" />
              <input
                type="text"
                placeholder={t('searchUsers')}
                value={search}
                onChange={handleSearch}
                className="input pl-10 w-full lg:w-1/2"
              />
            </div>
            <Select
              label={t('role')}
              options={[{ value: '', label: t('allRoles') }, ...roles.map(r => ({ value: r.value, label: r.label }))]}
              value={roleFilter}
              onChange={handleRoleFilter}
              className="w-full lg:w-1/3"
            />
          </div>
        </div>
      </div>

      {/* Users Table */}
      <div className="card">
        <div className="card-body p-0">
          {loading ? (
            <div className="flex items-center justify-center h-64">
              <div className="animate-spin rounded-full h-8 w-8 border-4 border-primary-600 border-t-transparent" />
            </div>
          ) : users.length > 0 ? (
            <div className="table-container">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>{t('name')}</TableHead>
                    <TableHead>{t('phone')}</TableHead>
                    <TableHead align="center">{t('role')}</TableHead>
                    <TableHead align="center">{t('status')}</TableHead>
                    <TableHead align="center">{t('createdAt')}</TableHead>
                    <TableHead>{t('actions')}</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {activeTab === 'list'
                    ? users.map(renderUserRow)
                    : users
                      .filter(u => u.role === 'DOCTOR')
                      .map((user) => (
                        <TableRow key={user.id}>
                          <TableCell>
                            <div>
                              <p className="font-medium text-secondary-900">{user.fullName}</p>
                              <p className="text-sm text-secondary-500">{user.email}</p>
                            </div>
                          </TableCell>
                          <TableCell>{user.phone || '-'}</TableCell>
                          <TableCell align="center">{getRoleBadge(user.role)}</TableCell>
                          <TableCell align="center">
                            {user.isActive ? (
                              <Badge variant="success" dot>{t('active')}</Badge>
                            ) : (
                              <Badge variant="secondary" dot>{t('inactive')}</Badge>
                            )}
                          </TableCell>
                          <TableCell align="center">{formatDate(user.createdAt)}</TableCell>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => toggleUserStatus(user)}
                                aria-label={user.isActive ? t('deactivate') : t('activate')}
                                className={user.isActive ? 'text-orange-600 hover:text-orange-700' : 'text-green-600 hover:text-green-700'}
                              >
                                {user.isActive ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => openEditModal(user)}
                                aria-label={t('edit')}
                              >
                                <Edit className="w-4 h-4" />
                              </Button>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setSelectedUser(user);
                                  setShowDeleteModal(true);
                                }}
                                aria-label={t('delete')}
                                className="text-red-600 hover:text-red-700"
                              >
                                <Trash2 className="w-4 h-4" />
                              </Button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))}
                </TableBody>
              </Table>
            </div>
          ) : (
            <div className="text-center py-12">
              <UserIcon className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-secondary-900 mb-2">{t('noData')}</h3>
              <p className="text-secondary-500 mb-4">No users found</p>
              <Button onClick={openAddModal} leftIcon={<UserPlus className="w-4 h-4" />}>
                {t('addUser')}
              </Button>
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

      {/* Add/Edit Modal */}
      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingUser ? t('editUser') : t('addUser')}
        size="lg"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label={t('email')}
              type="email"
              placeholder={t('email')}
              value={formData.email}
              onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
              required={!editingUser}
              disabled={editingUser}
            />
            <Input
              label={t('phone')}
              placeholder={t('phone')}
              value={formData.phone}
              onChange={(e) => setFormData(prev => ({ ...prev, phone: e.target.value }))}
            />
          </div>
          <Input
            label={t('fullName')}
            placeholder={t('fullName')}
            value={formData.fullName}
            onChange={(e) => setFormData(prev => ({ ...prev, fullName: e.target.value }))}
            required
          />
          {!editingUser && (
            <Input
              label={t('password')}
              type="password"
              placeholder={t('password')}
              value={formData.password}
              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
              required
              minLength={6}
            />
          )}
          {editingUser && (
            <Input
              label={t('newPassword')}
              type="password"
              placeholder={t('leaveBlankToKeepCurrent')}
              value={formData.password}
              onChange={(e) => setFormData(prev => ({ ...prev, password: e.target.value }))}
              minLength={6}
            />
          )}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Select
              label={t('role')}
              options={roles.map(r => ({ value: r.value, label: r.label }))}
              value={formData.role}
              onChange={(e) => setFormData(prev => ({ ...prev, role: e.target.value }))}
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
          {formData.role === 'DOCTOR' && (
            <Input
              label={t('commissionRate')}
              type="number"
              min={0}
              max={100}
              step={0.1}
              value={formData.commissionRate}
              onChange={(e) => setFormData(prev => ({ ...prev, commissionRate: parseFloat(e.target.value) || 0 }))}
              placeholder="e.g., 15"
            />
          )}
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
        title={t('deleteUser')}
        size="sm"
      >
        <p className="text-secondary-600 mb-6">
          {t('areYouSure')} {t('thisActionCannotBeUndone')}
        </p>
        <p className="font-medium text-secondary-900 mb-6">{selectedUser?.fullName} ({selectedUser?.email})</p>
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