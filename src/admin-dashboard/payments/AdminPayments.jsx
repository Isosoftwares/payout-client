import React, { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import useAxiosPrivate from '../../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import { ArrowUpTrayIcon, ArrowDownTrayIcon, Cog6ToothIcon, CheckCircleIcon, ArrowUturnLeftIcon, InformationCircleIcon } from '@heroicons/react/24/outline';
import ReverseUploadModal from './ReverseUploadModal';

export default function AdminPayments() {
  const axios = useAxiosPrivate();
  const queryClient = useQueryClient();
  const [file, setFile] = useState(null);
  const [uploadReport, setUploadReport] = useState(null);
  const [showSettings, setShowSettings] = useState(false);
  const [isDragging, setIsDragging] = useState(false);

  // Reversal State
  const [reversalHistoryId, setReversalHistoryId] = useState(null);
  const [showReversalModal, setShowReversalModal] = useState(false);

  const handleOpenReverseModal = (id) => {
    setReversalHistoryId(id);
    setShowReversalModal(true);
  };
  
  // Settings State
  const [localSettings, setLocalSettings] = useState([]);

  const { data: settingsData, isLoading: isLoadingSettings } = useQuery({
    queryKey: ['maturity-settings'],
    queryFn: () => axios.get('/payments/maturity-settings')
  });

  const { data: historiesData, isLoading: isLoadingHistories } = useQuery({
    queryKey: ['payment-upload-histories'],
    queryFn: () => axios.get('/payments/upload-histories')
  });
  const histories = historiesData?.data?.data || [];

  React.useEffect(() => {
    if (settingsData?.data?.data) {
      setLocalSettings(settingsData.data.data);
    }
  }, [settingsData]);

  const { mutate: uploadFile, isPending: isUploading } = useMutation({
    mutationFn: (formData) => axios.post('/payments/upload', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
    onSuccess: (res) => {
      toast.success(res.data.message);
      setUploadReport(res.data);
      queryClient.invalidateQueries(['admin-payout-names']);
      queryClient.invalidateQueries(['payment-upload-histories']);
      setFile(null);
      document.getElementById('csv-upload').value = '';
      
      if (res.data.historyId) {
        // Automatically download full report or offer it
        handleDownloadReport(res.data.historyId);
      }
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to upload payments file'),
  });

  const { mutate: updateSettings, isPending: isUpdatingSettings } = useMutation({
    mutationFn: (data) => axios.put('/payments/maturity-settings', { settings: data }),
    onSuccess: (res) => {
      toast.success('Maturity settings updated');
      queryClient.invalidateQueries(['maturity-settings']);
      setShowSettings(false);
    },
    onError: (err) => toast.error(err?.response?.data?.message || 'Failed to update settings'),
  });

  const handleUpload = (e) => {
    e.preventDefault();
    if (!file) return;
    const formData = new FormData();
    formData.append('file', file);
    uploadFile(formData);
  };

  const handleSettingChange = (id, newOffset) => {
    setLocalSettings(prev => prev.map(s => s._id === id ? { ...s, offsetDays: Number(newOffset) } : s));
  };

  const handleDownloadReport = async (historyId) => {
    try {
      const response = await axios.get(`/payments/upload-histories/${historyId}/download`, {
        responseType: 'blob'
      });
      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement('a');
      link.href = url;
      link.setAttribute('download', `payment_upload_report_${historyId}.csv`);
      document.body.appendChild(link);
      link.click();
      link.parentNode.removeChild(link);
    } catch (error) {
      toast.error('Failed to download report');
    }
  };

  const handleDragEnter = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    e.stopPropagation();
    e.dataTransfer.dropEffect = 'copy';
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget)) return;
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const droppedFile = e.dataTransfer.files[0];
      const ext = droppedFile.name.split('.').pop().toLowerCase();
      if (['csv', 'xlsx', 'xls'].includes(ext)) {
        setFile(droppedFile);
      } else {
        toast.error('Please upload a CSV or Excel (.xlsx, .xls) file');
      }
      e.dataTransfer.clearData();
    }
  };

  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-8" onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()}>
      <div className="sm:flex sm:items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Payment Receipts</h1>
          <p className="mt-2 text-sm text-gray-700">
            Upload CSV or Excel files with payment details to automatically update payout balances and trigger maturity periods.
          </p>
        </div>
        <div className="mt-4 sm:mt-0">
          <button
            onClick={() => {
              if (settingsData?.data?.data) setLocalSettings(settingsData.data.data);
              setShowSettings(true);
            }}
            className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 rounded-lg shadow-sm text-sm font-medium text-gray-700 hover:bg-gray-50"
          >
            <Cog6ToothIcon className="h-5 w-5 text-gray-400" />
            Maturity Settings
          </button>
        </div>
      </div>

      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Upload Payments (CSV or Excel)</h2>
        <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
          <form onSubmit={handleUpload} onDragOver={(e) => e.preventDefault()} onDrop={(e) => e.preventDefault()} className="flex-1 max-w-2xl">
            <div className="flex items-center gap-4">
              <label 
                htmlFor="csv-upload"
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                className={`flex-1 flex justify-center w-full px-4 py-6 border-2 border-dashed rounded-lg cursor-pointer transition-all ${
                  isDragging 
                    ? 'border-blue-500 bg-blue-100 ring-2 ring-blue-400 scale-[1.01]' 
                    : 'border-gray-300 hover:border-blue-500 hover:bg-blue-50'
                }`}
              >
                <div className="space-y-1 text-center pointer-events-none">
                  <ArrowUpTrayIcon className={`mx-auto h-8 w-8 ${isDragging ? 'text-blue-600 animate-bounce' : 'text-gray-400'}`} />
                  <div className="text-sm text-gray-600">
                    <span className="font-medium text-blue-600 hover:text-blue-500">
                      Upload a file
                    </span>{' '}
                    or drag and drop
                  </div>
                  <p className="text-xs text-gray-500">CSV or Excel (.xlsx, .xls) must contain: Name, Amount, Date</p>
                  {file && (
                    <p className="text-sm font-semibold text-green-600 mt-2">
                      Selected: {file.name}
                    </p>
                  )}
                </div>
                <input 
                  type="file" 
                  id="csv-upload"
                  accept=".csv, .xlsx, .xls, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel"
                  className="sr-only"
                  onChange={(e) => {
                    if (e.target.files && e.target.files[0]) {
                      setFile(e.target.files[0]);
                    }
                  }}
                />
              </label>
              <button 
                type="submit" 
                disabled={!file || isUploading}
                className="px-6 py-6 h-full bg-blue-600 text-white font-medium rounded-lg hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                {isUploading ? 'Uploading...' : 'Process File'}
              </button>
            </div>
            
            <div className="mt-4 flex items-center justify-between">
              <p className="text-xs text-gray-500">
                <strong>Format Example:</strong> Name, Amount, Date (CSV, XLSX, or XLS)
              </p>
              <a 
                href="/sample-payments.csv" 
                download
                className="text-sm text-blue-600 hover:text-blue-800 font-medium"
              >
                Download Sample CSV
              </a>
            </div>
          </form>
        </div>

        {uploadReport && (
          <div className="mt-6 p-4 rounded-xl bg-gray-50 border border-gray-200">
            <div className="flex items-center justify-between mb-2">
              <div className="flex items-center gap-2">
                <CheckCircleIcon className="h-5 w-5 text-green-500" />
                <h3 className="font-semibold text-gray-900">Upload Report</h3>
              </div>
              {uploadReport.historyId && (
                <button
                  type="button"
                  onClick={() => handleDownloadReport(uploadReport.historyId)}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                >
                  <ArrowDownTrayIcon className="w-4 h-4" />
                  <span>Download Full Report CSV</span>
                </button>
              )}
            </div>
            <p className="text-sm text-gray-700 mb-2">{uploadReport.message}</p>
            
            {uploadReport.errors && uploadReport.errors.length > 0 && (
              <div className="mt-3">
                <p className="font-medium text-red-600 text-sm mb-1">Errors/Skipped Details:</p>
                <div className="max-h-40 overflow-y-auto text-xs text-red-500 bg-red-50 p-3 rounded-md border border-red-100 space-y-1">
                  {uploadReport.errors.map((err, idx) => (
                    <div key={idx}>Row {err.rowNum}: {err.reason}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* History Table */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-200">
        <h2 className="text-lg font-medium text-gray-900 mb-4">Upload History</h2>
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">File Name</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Uploaded By</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Total</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Matched</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Errors</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Status</th>
                <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Action</th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-200">
              {isLoadingHistories ? (
                <tr><td colSpan="8" className="px-4 py-4 text-center text-sm text-gray-500">Loading history...</td></tr>
              ) : histories.length === 0 ? (
                <tr><td colSpan="8" className="px-4 py-4 text-center text-sm text-gray-500">No upload history found.</td></tr>
              ) : (
                histories.map((history) => {
                  const diffHours = (Date.now() - new Date(history.createdAt).getTime()) / (1000 * 60 * 60);
                  const isExpired = diffHours > 48;

                  return (
                    <tr key={history._id} className={history.isReversed ? "bg-rose-50/20" : ""}>
                      <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap">
                        {new Date(history.createdAt).toLocaleString()}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-700 font-medium whitespace-nowrap">
                        {history.fileName}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-500 whitespace-nowrap">
                        {history.uploadedBy?.profile?.firstName 
                          ? `${history.uploadedBy.profile.firstName} ${history.uploadedBy.profile.lastName || ''}`
                          : history.uploadedBy?.email || 'Unknown'}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900 whitespace-nowrap font-mono">
                        {history.totalProcessed}
                      </td>
                      <td className="px-4 py-3 text-sm text-green-600 font-medium whitespace-nowrap font-mono">
                        {history.totalMatched}
                      </td>
                      <td className="px-4 py-3 text-sm text-red-600 font-medium whitespace-nowrap font-mono">
                        {history.errors?.length || 0}
                      </td>
                      <td className="px-4 py-3 text-xs whitespace-nowrap">
                        {history.isReversed ? (
                          <div className="flex flex-col">
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold bg-rose-50 text-rose-700 border border-rose-200 w-max">
                              Reversed
                            </span>
                            {history.reversedAt && (
                              <span className="text-[10px] text-gray-400 mt-0.5">
                                {new Date(history.reversedAt).toLocaleDateString()}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full font-bold bg-emerald-50 text-emerald-700 border border-emerald-200 w-max">
                            Applied
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium whitespace-nowrap">
                        <div className="flex items-center space-x-2">
                          <button
                            onClick={() => handleDownloadReport(history._id)}
                            className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md border border-blue-200 transition-colors"
                            title="Download CSV report"
                          >
                            <ArrowDownTrayIcon className="w-3.5 h-3.5" />
                            <span>CSV</span>
                          </button>

                          {history.isReversed ? (
                            <button
                              onClick={() => handleOpenReverseModal(history._id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-medium text-gray-600 bg-gray-100 hover:bg-gray-200 rounded-md border border-gray-300 transition-colors"
                              title="View reversal details"
                            >
                              <InformationCircleIcon className="w-3.5 h-3.5 text-gray-500" />
                              <span>Details</span>
                            </button>
                          ) : isExpired ? (
                            <span
                              className="text-[11px] text-gray-400 font-medium px-2 py-1 bg-gray-50 rounded border border-gray-200 cursor-not-allowed"
                              title="Cannot reverse: Uploaded more than 48 hours ago"
                            >
                              Expired (&gt;48h)
                            </span>
                          ) : (
                            <button
                              onClick={() => handleOpenReverseModal(history._id)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-md border border-rose-200 transition-colors shadow-2xs"
                              title="Reverse this payment upload and roll back amounts"
                            >
                              <ArrowUturnLeftIcon className="w-3.5 h-3.5" />
                              <span>Reverse</span>
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showSettings && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black bg-opacity-50 backdrop-blur-sm">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-6 py-4 border-b border-gray-200 bg-gray-50">
              <h2 className="text-lg font-bold text-gray-900">Maturity Rules</h2>
              <p className="text-xs text-gray-500 mt-1">Configure how many days until a payment matures based on the day it was received.</p>
            </div>
            
            <div className="p-6 space-y-4 max-h-[60vh] overflow-y-auto">
              {isLoadingSettings ? (
                <div className="flex justify-center items-center py-8">
                  <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600"></div>
                </div>
              ) : localSettings.length === 0 ? (
                <div className="text-center py-8 text-gray-500 text-sm">
                  No maturity settings found.
                </div>
              ) : (
                <div className="divide-y divide-gray-100">
                  {localSettings.map((setting) => (
                    <div key={setting._id} className="flex items-center justify-between py-3">
                      <span className="text-sm font-medium text-gray-700 w-24">{setting.dayName}</span>
                      <div className="flex items-center gap-2">
                        <span className="text-sm text-gray-500">+</span>
                        <input
                          type="number"
                          min="0"
                          max="14"
                          value={setting.offsetDays}
                          onChange={(e) => handleSettingChange(setting._id, e.target.value)}
                          className="w-20 px-3 py-1.5 text-sm border border-gray-300 rounded-md text-center focus:ring-blue-500 focus:border-blue-500 outline-none transition-shadow"
                        />
                        <span className="text-sm text-gray-500">days</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            
            <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex justify-end gap-3">
              <button 
                onClick={() => setShowSettings(false)}
                className="px-4 py-2 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg hover:bg-gray-50"
              >
                Cancel
              </button>
              <button 
                onClick={() => updateSettings(localSettings)}
                disabled={isUpdatingSettings}
                className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              >
                {isUpdatingSettings ? 'Saving...' : 'Save Rules'}
              </button>
            </div>
          </div>
        </div>
      )}
      {/* Reversal Confirmation & Preview Modal */}
      <ReverseUploadModal
        isOpen={showReversalModal}
        onClose={() => {
          setShowReversalModal(false);
          setReversalHistoryId(null);
        }}
        historyId={reversalHistoryId}
        onSuccess={() => {
          queryClient.invalidateQueries(['payment-upload-histories']);
          queryClient.invalidateQueries(['admin-payout-names']);
          queryClient.invalidateQueries(['daily-report']);
        }}
      />
    </div>
  );
}
