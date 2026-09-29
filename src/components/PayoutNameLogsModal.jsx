import React, { useState, useEffect, useCallback } from 'react';
import useAxiosPrivate from '../hooks/useAxiosPrivate';
import { toast } from 'react-toastify';
import {
  XMarkIcon,
  ClockIcon,
  ArrowPathIcon,
  DocumentTextIcon,
  PaperAirplaneIcon,
  BanknotesIcon,
  CheckCircleIcon,
  SparklesIcon,
  ChatBubbleLeftEllipsisIcon,
  CalendarDaysIcon,
  ClipboardDocumentIcon,
  ClipboardDocumentCheckIcon,
  ArrowUturnLeftIcon,
  UserIcon,
} from '@heroicons/react/24/outline';

export default function PayoutNameLogsModal({ isOpen, onClose, payoutNameId, payoutNameTitle }) {
  const axios = useAxiosPrivate();
  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [payoutName, setPayoutName] = useState(null);
  const [narration, setNarration] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'payments' | 'notes'

  const fetchLogs = useCallback(async () => {
    if (!payoutNameId) return;
    setLoading(true);
    try {
      const res = await axios.get(`/payout-names/${payoutNameId}/logs`);
      if (res.data?.success) {
        setLogs(res.data.logs || []);
        setPayoutName(res.data.payoutName || null);
      }
    } catch (err) {
      console.error('Error fetching logs:', err);
      toast.error(err.response?.data?.message || 'Failed to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, [axios, payoutNameId]);

  useEffect(() => {
    if (isOpen && payoutNameId) {
      setNarration('');
      setFilterType('all');
      fetchLogs();
    }
  }, [isOpen, payoutNameId, fetchLogs]);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, onClose]);

  const handleCopy = (text, fieldName) => {
    if (!text) return;
    navigator.clipboard.writeText(text);
    setCopiedField(fieldName);
    setTimeout(() => {
      setCopiedField((curr) => (curr === fieldName ? null : curr));
    }, 1800);
  };

  const handleAddNarration = async (e) => {
    if (e) e.preventDefault();
    if (!narration.trim()) {
      toast.warning('Please enter a narration or note.');
      return;
    }

    setSubmittingNote(true);
    try {
      const res = await axios.post(`/payout-names/${payoutNameId}/logs/narration`, {
        narration: narration.trim(),
      });
      if (res.data?.success) {
        toast.success('Operational note added.');
        setNarration('');
        if (res.data.log) {
          setLogs((prev) => [res.data.log, ...prev]);
        } else {
          fetchLogs();
        }
      }
    } catch (err) {
      console.error('Error adding narration:', err);
      toast.error(err.response?.data?.message || 'Failed to add operational note.');
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleKeyDownInTextarea = (e) => {
    // Ctrl + Enter or Cmd + Enter to submit
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAddNarration();
    }
  };

  if (!isOpen) return null;

  const formatDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return isNaN(d.getTime())
      ? '—'
      : d.toLocaleString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
          hour: 'numeric',
          minute: '2-digit',
          hour12: true,
        });
  };

  const formatUtcDate = (dateStr) => {
    if (!dateStr) return '—';
    const d = new Date(dateStr);
    return isNaN(d.getTime())
      ? '—'
      : d.toLocaleDateString('en-US', {
          timeZone: 'UTC',
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });
  };

  const getActionConfig = (action) => {
    switch (action) {
      case 'payment_received':
        return {
          label: 'Payment Received',
          iconBg: 'bg-emerald-50 border border-emerald-200 text-emerald-600',
          badgeStyle: 'text-emerald-700 bg-emerald-50 border-emerald-200',
          icon: <BanknotesIcon className="w-3.5 h-3.5" />,
          isPayment: true,
        };
      case 'payment_reversed':
        return {
          label: 'Payment Reversed',
          iconBg: 'bg-rose-50 border border-rose-200 text-rose-600',
          badgeStyle: 'text-rose-700 bg-rose-50 border-rose-200',
          icon: <ArrowUturnLeftIcon className="w-3.5 h-3.5" />,
          isPayment: true,
        };
      case 'matured':
        return {
          label: 'Marked as Matured',
          iconBg: 'bg-blue-50 border border-blue-200 text-blue-600',
          badgeStyle: 'text-blue-700 bg-blue-50 border-blue-200',
          icon: <ClockIcon className="w-3.5 h-3.5" />,
          isPayment: true,
        };
      case 'paid':
        return {
          label: 'Disbursed / Paid',
          iconBg: 'bg-purple-50 border border-purple-200 text-purple-600',
          badgeStyle: 'text-purple-700 bg-purple-50 border-purple-200',
          icon: <CheckCircleIcon className="w-3.5 h-3.5" />,
          isPayment: true,
        };
      case 'claimed':
        return {
          label: 'Claimed by Client',
          iconBg: 'bg-amber-50 border border-amber-200 text-amber-600',
          badgeStyle: 'text-amber-700 bg-amber-50 border-amber-200',
          icon: <SparklesIcon className="w-3.5 h-3.5" />,
          isPayment: false,
        };
      case 'allocated':
        return {
          label: 'Allocated to Client',
          iconBg: 'bg-cyan-50 border border-cyan-200 text-cyan-600',
          badgeStyle: 'text-cyan-700 bg-cyan-50 border-cyan-200',
          icon: <UserIcon className="w-3.5 h-3.5" />,
          isPayment: false,
        };
      case 'created':
        return {
          label: 'Payout Name Created',
          iconBg: 'bg-slate-50 border border-slate-200 text-slate-600',
          badgeStyle: 'text-slate-700 bg-slate-50 border-slate-200',
          icon: <DocumentTextIcon className="w-3.5 h-3.5" />,
          isPayment: false,
        };
      case 'narration_note':
        return {
          label: 'Operational Note',
          iconBg: 'bg-indigo-50 border border-indigo-200 text-indigo-600',
          badgeStyle: 'text-indigo-700 bg-indigo-50 border-indigo-200',
          icon: <ChatBubbleLeftEllipsisIcon className="w-3.5 h-3.5" />,
          isPayment: false,
        };
      default:
        return {
          label: action ? action.replace(/_/g, ' ') : 'Activity Log',
          iconBg: 'bg-gray-50 border border-gray-200 text-gray-600',
          badgeStyle: 'text-gray-700 bg-gray-50 border-gray-200',
          icon: <ClockIcon className="w-3.5 h-3.5" />,
          isPayment: false,
        };
    }
  };

  const getActorLabel = (log) => {
    if (log.performedByRole === 'system' || !log.performedBy) {
      return 'Automated System';
    }
    const user = log.performedBy;
    const name =
      user.profile?.companyName ||
      [user.profile?.firstName, user.profile?.lastName].filter(Boolean).join(' ') ||
      user.username ||
      user.email;
    const roleTag = user.role === 'admin' ? 'Admin' : 'Client';
    return `${name} (${roleTag})`;
  };

  // Filter logs
  const paymentActions = ['payment_received', 'payment_reversed', 'matured', 'paid'];
  const filteredLogs = logs.filter((log) => {
    if (filterType === 'payments') return paymentActions.includes(log.action);
    if (filterType === 'notes') return log.action === 'narration_note';
    return true;
  });

  const paymentCount = logs.filter((l) => paymentActions.includes(l.action)).length;
  const notesCount = logs.filter((l) => l.action === 'narration_note').length;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 transition-all"
    >
      <div className="bg-white rounded-2xl shadow-xl border border-gray-200/80 w-full max-w-2xl overflow-hidden flex flex-col max-h-[90vh] transition-all">
        {/* Modal Top Header */}
        <div className="px-5 py-3.5 flex items-center justify-between border-b border-gray-100 bg-white">
          <div className="flex items-center space-x-2.5">
            <span className="w-7 h-7 rounded-lg bg-blue-50 text-blue-600 border border-blue-100/80 flex items-center justify-center">
              <ClockIcon className="w-4 h-4" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-sm font-bold text-gray-900 leading-none">
                  Activity Logs & Narration
                </h2>
                <span className="text-[10px] font-medium tracking-wide uppercase px-1.5 py-0.5 rounded bg-gray-100 text-gray-500">
                  Audit Trail
                </span>
              </div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 hover:bg-gray-100 p-1.5 rounded-lg transition-colors"
            title="Close (Esc)"
          >
            <XMarkIcon className="w-4 h-4" />
          </button>
        </div>

        {/* Entity Metadata Sub-Bar */}
        <div className="px-5 py-2.5 bg-slate-50/70 border-b border-gray-100 flex flex-wrap items-center justify-between gap-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-gray-900 text-xs sm:text-[13px]">
              {payoutName?.name || payoutNameTitle || 'Payout Name'}
            </span>

            {/* Account Number with Copy */}
            {payoutName?.accountNumber && (
              <button
                type="button"
                onClick={() => handleCopy(payoutName.accountNumber, 'acc')}
                title="Click to copy account number"
                className="group inline-flex items-center space-x-1 font-mono text-[11px] bg-white hover:bg-gray-50 text-gray-700 px-2 py-0.5 rounded border border-gray-200 transition-colors cursor-pointer"
              >
                <span className="text-gray-400">Acc:</span>
                <span>{payoutName.accountNumber}</span>
                {copiedField === 'acc' ? (
                  <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <ClipboardDocumentIcon className="w-3 h-3 text-gray-400 group-hover:text-gray-600" />
                )}
              </button>
            )}

            {/* Routing Number with Copy */}
            {payoutName?.routingNumber && (
              <button
                type="button"
                onClick={() => handleCopy(payoutName.routingNumber, 'rout')}
                title="Click to copy routing number"
                className="group inline-flex items-center space-x-1 font-mono text-[11px] bg-white hover:bg-gray-50 text-gray-700 px-2 py-0.5 rounded border border-gray-200 transition-colors cursor-pointer"
              >
                <span className="text-gray-400">Rout:</span>
                <span>{payoutName.routingNumber}</span>
                {copiedField === 'rout' ? (
                  <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                ) : (
                  <ClipboardDocumentIcon className="w-3 h-3 text-gray-400 group-hover:text-gray-600" />
                )}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            {payoutName?.paymentStatus && (
              <span
                className={`inline-flex items-center space-x-1 text-[11px] font-medium px-2 py-0.5 rounded-full capitalize border ${
                  payoutName.paymentStatus === 'paid'
                    ? 'bg-purple-50 text-purple-700 border-purple-200'
                    : payoutName.paymentStatus === 'matured'
                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                    : payoutName.paymentStatus === 'received'
                    ? 'bg-blue-50 text-blue-700 border-blue-200'
                    : 'bg-gray-50 text-gray-600 border-gray-200'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    payoutName.paymentStatus === 'paid'
                      ? 'bg-purple-500'
                      : payoutName.paymentStatus === 'matured'
                      ? 'bg-emerald-500'
                      : payoutName.paymentStatus === 'received'
                      ? 'bg-blue-500'
                      : 'bg-gray-400'
                  }`}
                />
                <span>{payoutName.paymentStatus.replace('_', ' ')}</span>
              </span>
            )}

            {payoutName?.amount > 0 && (
              <span className="text-[11px] font-semibold text-gray-800 bg-white px-2 py-0.5 rounded border border-gray-200 shadow-2xs">
                ${payoutName.amount.toFixed(2)}
              </span>
            )}
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-4 flex-1 bg-gray-50/50">
          {/* Compact Add Narration Composer */}
          <div className="bg-white rounded-xl p-3 border border-gray-200/90 shadow-2xs space-y-2">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-semibold uppercase tracking-wider text-gray-500 flex items-center space-x-1.5">
                <ChatBubbleLeftEllipsisIcon className="w-3.5 h-3.5 text-blue-500" />
                <span>Add Operational Note</span>
              </label>
              <span className="text-[10px] text-gray-400 hidden sm:inline">
                Ctrl + Enter to save
              </span>
            </div>
            <form onSubmit={handleAddNarration} className="space-y-2">
              <textarea
                value={narration}
                onChange={(e) => setNarration(e.target.value)}
                onKeyDown={handleKeyDownInTextarea}
                placeholder="Type an operational note, bank reference, or payment verification note..."
                rows={2}
                className="w-full text-xs text-gray-800 placeholder-gray-400 px-3 py-2 rounded-lg border border-gray-200 focus:border-blue-500 focus:ring-1 focus:ring-blue-100 outline-none transition-all resize-none leading-relaxed"
              />
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={submittingNote || !narration.trim()}
                  className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-medium rounded-lg shadow-2xs transition-all cursor-pointer"
                >
                  {submittingNote ? (
                    <>
                      <ArrowPathIcon className="w-3 h-3 animate-spin" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    <>
                      <PaperAirplaneIcon className="w-3 h-3" />
                      <span>Save Note</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* Timeline Feed Section */}
          <div className="space-y-3">
            {/* Filter and Refresh Bar */}
            <div className="flex items-center justify-between text-xs">
              <div className="flex items-center space-x-1.5">
                <span className="text-[11px] font-bold uppercase tracking-wider text-gray-500 mr-1">
                  Timeline
                </span>
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    filterType === 'all'
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/80'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  All ({logs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('payments')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    filterType === 'payments'
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/80'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  Payments ({paymentCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('notes')}
                  className={`px-2 py-0.5 rounded text-[11px] font-medium transition-colors ${
                    filterType === 'notes'
                      ? 'bg-blue-50 text-blue-700 font-semibold border border-blue-200/80'
                      : 'text-gray-500 hover:text-gray-700 hover:bg-gray-100'
                  }`}
                >
                  Notes ({notesCount})
                </button>
              </div>

              <button
                type="button"
                onClick={fetchLogs}
                disabled={loading}
                className="inline-flex items-center space-x-1 text-[11px] text-gray-500 hover:text-blue-600 font-medium transition-colors"
              >
                <ArrowPathIcon className={`w-3 h-3 ${loading ? 'animate-spin' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {loading ? (
              <div className="py-10 text-center text-gray-400 space-y-2">
                <ArrowPathIcon className="w-5 h-5 animate-spin mx-auto text-blue-500" />
                <p className="text-xs">Loading activity logs...</p>
              </div>
            ) : filteredLogs.length === 0 ? (
              <div className="bg-white rounded-xl p-6 text-center border border-dashed border-gray-200 space-y-1.5">
                <DocumentTextIcon className="w-6 h-6 text-gray-300 mx-auto" />
                <p className="text-xs font-semibold text-gray-700">
                  {filterType === 'all'
                    ? 'No activity logs recorded yet'
                    : `No ${filterType} entries found`}
                </p>
                <p className="text-[11px] text-gray-400">
                  {filterType === 'all'
                    ? 'Payment uploads, maturity updates, and notes will appear here.'
                    : 'Switch back to "All" to view full timeline history.'}
                </p>
              </div>
            ) : (
              /* Vertical Timeline Feed */
              <div className="relative pl-6 sm:pl-7 space-y-3 before:absolute before:left-[11px] sm:before:left-[13px] before:top-2 before:bottom-2 before:w-px before:bg-gray-200/90">
                {filteredLogs.map((log) => {
                  const cfg = getActionConfig(log.action);
                  return (
                    <div key={log._id} className="relative group">
                      {/* Node Icon on Timeline */}
                      <div
                        className={`absolute -left-6 sm:-left-7 top-1 w-6 h-6 rounded-full flex items-center justify-center ring-4 ring-white shadow-2xs ${cfg.iconBg}`}
                        title={cfg.label}
                      >
                        {cfg.icon}
                      </div>

                      {/* Event Card */}
                      <div className="bg-white rounded-xl border border-gray-200/80 p-3 sm:p-3.5 shadow-2xs hover:border-gray-300 transition-all space-y-2">
                        {/* Event Header */}
                        <div className="flex flex-wrap items-center justify-between gap-1.5">
                          <div className="flex items-center space-x-2">
                            <span className="text-xs font-semibold text-gray-900">
                              {cfg.label}
                            </span>

                            {log.amount !== null && log.amount !== undefined && (
                              <span
                                className={`text-[11px] font-semibold px-1.5 py-0.2 rounded border ${
                                  log.action === 'payment_received'
                                    ? 'bg-emerald-50 text-emerald-700 border-emerald-200/70'
                                    : log.action === 'payment_reversed'
                                    ? 'bg-rose-50 text-rose-700 border-rose-200/70'
                                    : log.action === 'paid'
                                    ? 'bg-purple-50 text-purple-700 border-purple-200/70'
                                    : 'bg-gray-100 text-gray-700 border-gray-200'
                                }`}
                              >
                                {log.action === 'payment_received'
                                  ? `+$${log.amount.toFixed(2)}`
                                  : log.action === 'payment_reversed'
                                  ? `-$${log.amount.toFixed(2)}`
                                  : `$${log.amount.toFixed(2)}`}
                              </span>
                            )}
                          </div>

                          <div className="text-[11px] text-gray-400 font-normal">
                            {formatDate(log.timestamp || log.createdAt)}
                          </div>
                        </div>

                        {/* Narration / Note Text */}
                        {log.narration && (
                          log.action === 'narration_note' ? (
                            <div className="text-xs text-gray-800 bg-indigo-50/40 border-l-2 border-indigo-400 px-2.5 py-1.5 rounded-r-md leading-relaxed">
                              {log.narration}
                            </div>
                          ) : (
                            <div className="text-xs text-gray-600 leading-relaxed font-normal">
                              {log.narration}
                            </div>
                          )
                        )}

                        {/* Contextual Dates & Actor Footer */}
                        {(log.paymentDate || log.maturityDate || log.performedBy || log.performedByRole) && (
                          <div className="pt-2 border-t border-gray-100 flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-[11px] text-gray-500">
                            <div className="flex flex-wrap items-center gap-2.5">
                              {log.paymentDate && (
                                <span className="inline-flex items-center space-x-1">
                                  <CalendarDaysIcon className="w-3 h-3 text-blue-500" />
                                  <span className="text-gray-400">Payment:</span>
                                  <span className="text-gray-700 font-medium">
                                    {formatUtcDate(log.paymentDate)}
                                  </span>
                                </span>
                              )}
                              {log.maturityDate && (
                                <span className="inline-flex items-center space-x-1">
                                  <CalendarDaysIcon className="w-3 h-3 text-amber-500" />
                                  <span className="text-gray-400">Maturity:</span>
                                  <span className="text-gray-700 font-medium">
                                    {formatUtcDate(log.maturityDate)}
                                  </span>
                                </span>
                              )}
                            </div>

                            <div className="text-gray-400">
                              By{' '}
                              <span className="text-gray-700 font-medium">
                                {getActorLabel(log)}
                              </span>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Modal Bottom Footer */}
        <div className="px-5 py-2.5 border-t border-gray-100 bg-slate-50/70 flex items-center justify-between text-xs text-gray-500">
          <span className="text-[11px] text-gray-400">
            Showing {filteredLogs.length} of {logs.length} events
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-3.5 py-1.5 bg-white hover:bg-gray-100 text-gray-700 text-xs font-medium rounded-lg border border-gray-200 transition-colors shadow-2xs"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
