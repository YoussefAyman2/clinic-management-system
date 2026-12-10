import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { useLanguage } from '../contexts/LanguageContext';
import api from '../services/api';
import toast from 'react-hot-toast';
import { Database, Download, Upload, AlertTriangle, CheckCircle2, ShieldAlert } from 'lucide-react';
import Button from '../components/ui/Button';
import { Card, CardBody } from '../components/ui/Card';

export default function AdminBackupRestore() {
  const { t, isRTL } = useLanguage();
  const { isAdmin } = useAuth();
  const [isExporting, setIsExporting] = useState(false);
  const [isImporting, setIsImporting] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);

  if (!isAdmin) {
    return (
      <div className="space-y-6">
        <div className="page-header">
          <div>
            <h1 className="page-title">{t('backup')}</h1>
          </div>
        </div>
        <Card>
          <CardBody className="text-center py-12">
            <ShieldAlert className="w-16 h-16 text-secondary-300 mx-auto mb-4" />
            <h3 className="text-lg font-medium text-secondary-900 mb-2">Access Denied</h3>
            <p className="text-secondary-500">Only administrators can access backup and restore.</p>
          </CardBody>
        </Card>
      </div>
    );
  }

  const handleExport = async () => {
    try {
      setIsExporting(true);
      const response = await api.get('/backup/export', { responseType: 'blob' });

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      const fileName = `clinic-backup-${new Date().toISOString().split('T')[0]}.json`;
      link.setAttribute('download', fileName);
      document.body.appendChild(link);
      link.click();
      link.remove();

      toast.success(t('operationSuccess') || 'Backup exported successfully');
    } catch (error) {
      console.error('Export failed:', error);
      toast.error(t('operationFailed') || 'Failed to export backup');
    } finally {
      setIsExporting(false);
    }
  };

  const handleFileChange = (e) => {
    if (e.target.files && e.target.files[0]) {
      setSelectedFile(e.target.files[0]);
    }
  };

  const handleImport = async () => {
    if (!selectedFile) {
      toast.error('Please select a file first');
      return;
    }

    if (!window.confirm('WARNING: This will overwrite all current data. Are you sure you want to proceed?')) {
      return;
    }

    try {
      setIsImporting(true);
      const reader = new FileReader();

      reader.onload = async (e) => {
        try {
          const content = JSON.parse(e.target.result);
          await api.post('/backup/import', content);
          toast.success(t('operationSuccess') || 'Backup restored successfully');
          setSelectedFile(null);
          setTimeout(() => window.location.reload(), 2000);
        } catch (error) {
          console.error('Import failed:', error);
          toast.error(error.response?.data?.message || 'Failed to restore backup: Invalid file content');
        } finally {
          setIsImporting(false);
        }
      };

      reader.readAsText(selectedFile);
    } catch (error) {
      console.error('Import process failed:', error);
      toast.error('Failed to read file');
      setIsImporting(false);
    }
  };

  return (
    <div className="space-y-6" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="page-header">
        <div>
          <h1 className="page-title">{t('backup')}</h1>
          <p className="text-secondary-500">Export and restore system data</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Export Card */}
        <Card>
          <CardBody className="p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-primary-50 text-primary-600 rounded-lg">
                <Download className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-secondary-900">Export Backup</h3>
                <p className="text-sm text-secondary-500">Download a complete copy of the system data</p>
              </div>
            </div>

            <div className="bg-secondary-50 border border-secondary-100 rounded-lg p-4 mb-6 text-sm text-secondary-600">
              <ul className="list-disc list-inside space-y-1">
                <li>All patients and medical records</li>
                <li>Visit history and financial records</li>
                <li>Inventory and services data</li>
                <li>Users and system settings</li>
              </ul>
            </div>

            <Button
              fullWidth
              onClick={handleExport}
              loading={isExporting}
              leftIcon={<Download className="w-4 h-4" />}
            >
              Generate & Download Backup
            </Button>
          </CardBody>
        </Card>

        {/* Import Card */}
        <Card>
          <CardBody className="p-6">
            <div className="flex items-center gap-4 mb-6">
              <div className="p-3 bg-orange-50 text-orange-600 rounded-lg">
                <Upload className="w-6 h-6" />
              </div>
              <div>
                <h3 className="text-lg font-semibold text-secondary-900">Restore Backup</h3>
                <p className="text-sm text-secondary-500">Restore data from a previously exported file</p>
              </div>
            </div>

            <div className="bg-orange-50 border border-orange-100 rounded-lg p-4 mb-6 text-sm text-orange-700 flex gap-3">
              <AlertTriangle className="w-5 h-5 flex-shrink-0" />
              <p>
                <strong>Warning:</strong> Restoring a backup will delete all current data and replace it with the file contents. This action cannot be undone.
              </p>
            </div>

            <div className="space-y-4">
              <div className="relative">
                <input
                  type="file"
                  accept=".json"
                  onChange={handleFileChange}
                  className="hidden"
                  id="backup-file-upload"
                />
                <label
                  htmlFor="backup-file-upload"
                  className="flex items-center justify-center w-full px-4 py-3 border-2 border-dashed border-secondary-300 rounded-lg hover:border-primary-400 hover:bg-secondary-50 cursor-pointer transition-all"
                >
                  <div className="text-center">
                    <Database className="w-8 h-8 text-secondary-400 mx-auto mb-2" />
                    <span className="text-sm text-secondary-600 block truncate max-w-xs">
                      {selectedFile ? selectedFile.name : 'Click to select backup file'}
                    </span>
                  </div>
                </label>
              </div>

              <Button
                fullWidth
                variant="danger"
                disabled={!selectedFile}
                loading={isImporting}
                onClick={handleImport}
                leftIcon={<Upload className="w-4 h-4" />}
              >
                Restore Selected Backup
              </Button>
            </div>
          </CardBody>
        </Card>
      </div>

      {/* Info Section */}
      <Card>
        <CardBody className="p-6">
          <div className="flex gap-4">
            <div className="p-3 bg-blue-50 text-blue-600 rounded-lg h-fit">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-lg font-semibold text-secondary-900">Security & Integrity</h3>
              <p className="text-sm text-secondary-600 mt-1">
                Backups are generated as JSON files containing all clinic data. Your current login session is preserved during the restore process to prevent lockout. We recommend taking regular backups before any major data changes.
              </p>
            </div>
          </div>
        </CardBody>
      </Card>
    </div>
  );
}