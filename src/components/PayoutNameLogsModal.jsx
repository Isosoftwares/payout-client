import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useAxiosPrivate from '../hooks/useAxiosPrivate';
import useAuth from '../hooks/useAuth';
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
  ShieldCheckIcon,
  BoltIcon,
} from '@heroicons/react/24/outline';

export default function PayoutNameLogsModal({ isOpen, onClose, payoutNameId, payoutNameTitle }) {
  const axios = useAxiosPrivate();
  const { auth } = useAuth();

  // Role detection
  const userRoles = useMemo(() => {
    return [
      ...(Array.isArray(auth?.roles) ? auth.roles : []),
      auth?.role,
      auth?.user?.role,
    ]
      .filter(Boolean)
      .map((r) => String(r).toLowerCase());
  }, [auth]);

  const isClient = userRoles.includes('client') && !userRoles.includes('admin');
  const canAddNote = !isClient; // Only admins / staff can add operational notes

  const [loading, setLoading] = useState(false);
  const [logs, setLogs] = useState([]);
  const [payoutName, setPayoutName] = useState(null);
  const [narration, setNarration] = useState('');
  const [submittingNote, setSubmittingNote] = useState(false);
  const [copiedField, setCopiedField] = useState(null);
  const [filterType, setFilterType] = useState('all'); // 'all' | 'payments' | 'notes' | 'lifecycle'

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
      toast.warning('Please enter an operational note.');
      return;
    }

    setSubmittingNote(true);
    try {
      const res = await axios.post(`/payout-names/${payoutNameId}/logs/narration`, {
        narration: narration.trim(),
      });
      if (res.data?.success) {
        toast.success('Operational note saved successfully.');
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
    if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
      e.preventDefault();
      handleAddNarration();
    }
  };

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
          iconBg: 'bg-emerald-100 text-emerald-700 ring-emerald-200',
          badgeStyle: 'text-emerald-700 bg-emerald-50 border-emerald-200',
          cardBorder: 'border-emerald-200/90 bg-gradient-to-r from-emerald-50/50 via-white to-white',
          icon: <BanknotesIcon className="w-4 h-4 text-emerald-600" />,
          isPayment: true,
        };
      case 'paid':
        return {
          label: 'Disbursed / Paid Out',
          iconBg: 'bg-purple-100 text-purple-700 ring-purple-200',
          badgeStyle: 'text-purple-700 bg-purple-50 border-purple-200',
          cardBorder: 'border-purple-200/90 bg-gradient-to-r from-purple-50/50 via-white to-white',
          icon: <CheckCircleIcon className="w-4 h-4 text-purple-600" />,
          isPayment: true,
        };
      case 'payment_reversed':
        return {
          label: 'Payment Reversed',
          iconBg: 'bg-rose-100 text-rose-700 ring-rose-200',
          badgeStyle: 'text-rose-700 bg-rose-50 border-rose-200',
          cardBorder: 'border-rose-200/90 bg-gradient-to-r from-rose-50/40 via-white to-white',
          icon: <ArrowUturnLeftIcon className="w-4 h-4 text-rose-600" />,
          isPayment: true,
        };
      case 'matured':
        return {
          label: 'Marked as Matured',
          iconBg: 'bg-blue-100 text-blue-700 ring-blue-200',
          badgeStyle: 'text-blue-700 bg-blue-50 border-blue-200',
          cardBorder: 'border-blue-100 bg-white',
          icon: <ClockIcon className="w-4 h-4 text-blue-600" />,
          isPayment: false,
        };
      case 'narration_note':
        return {
          label: 'Operational Note',
          iconBg: 'bg-indigo-100 text-indigo-700 ring-indigo-200',
          badgeStyle: 'text-indigo-700 bg-indigo-50 border-indigo-200',
          cardBorder: 'border-indigo-150 bg-gradient-to-r from-indigo-50/30 to-white',
          icon: <ChatBubbleLeftEllipsisIcon className="w-4 h-4 text-indigo-600" />,
          isPayment: false,
        };
      case 'claimed':
        return {
          label: 'Claimed by Client',
          iconBg: 'bg-amber-100 text-amber-700 ring-amber-200',
          badgeStyle: 'text-amber-700 bg-amber-50 border-amber-200',
          cardBorder: 'border-amber-100 bg-white',
          icon: <SparklesIcon className="w-4 h-4 text-amber-600" />,
          isPayment: false,
        };
      case 'allocated':
        return {
          label: 'Allocated to Client',
          iconBg: 'bg-cyan-100 text-cyan-700 ring-cyan-200',
          badgeStyle: 'text-cyan-700 bg-cyan-50 border-cyan-200',
          cardBorder: 'border-cyan-100 bg-white',
          icon: <UserIcon className="w-4 h-4 text-cyan-600" />,
          isPayment: false,
        };
      case 'created':
        return {
          label: 'Payout Name Created',
          iconBg: 'bg-slate-100 text-slate-700 ring-slate-200',
          badgeStyle: 'text-slate-700 bg-slate-50 border-slate-200',
          cardBorder: 'border-slate-100 bg-white',
          icon: <DocumentTextIcon className="w-4 h-4 text-slate-600" />,
          isPayment: false,
        };
      default:
        return {
          label: action ? action.replace(/_/g, ' ') : 'Activity Log',
          iconBg: 'bg-gray-100 text-gray-700 ring-gray-200',
          badgeStyle: 'text-gray-700 bg-gray-50 border-gray-200',
          cardBorder: 'border-gray-200 bg-white',
          icon: <ClockIcon className="w-4 h-4 text-gray-500" />,
          isPayment: false,
        };
    }
  };

  const getActorLabel = (log) => {
    // If current viewer is a client, hide which admin performed the action log
    if (isClient) {
      if (log.performedByRole === 'admin' || log.performedBy?.role === 'admin') {
        return null;
      }
      if (log.performedByRole === 'system' || !log.performedBy) {
        return null;
      }
      const user = log.performedBy;
      const name =
        user.profile?.companyName ||
        [user.profile?.firstName, user.profile?.lastName].filter(Boolean).join(' ') ||
        user.username ||
        user.email;
      return name || null;
    }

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

  // Grouping & sorting logs: payment received & paid out first, then others
  const paymentActions = ['payment_received', 'paid', 'payment_reversed'];

  // Calculate quick stats from logs
  const { totalReceivedUSD, totalPaidUSD, paymentReceivedCount } = useMemo(() => {
    let rec = 0;
    let paid = 0;
    let count = 0;
    logs.forEach((l) => {
      const amt = Number(l.amount) || 0;
      if (l.action === 'payment_received') {
        rec += amt;
        count++;
      } else if (l.action === 'payment_reversed') {
        rec -= amt;
        count = Math.max(0, count - 1);
      } else if (l.action === 'paid') {
        paid += amt;
      }
    });
    return {
      totalReceivedUSD: Math.max(0, rec),
      totalPaidUSD: paid,
      paymentReceivedCount: count,
    };
  }, [logs]);

  // Sort logs by requirement: payment received & paid out logs first, then others (each group newest first)
  const sortedLogs = useMemo(() => {
    const paymentsList = [];
    const othersList = [];

    logs.forEach((log) => {
      if (paymentActions.includes(log.action)) {
        paymentsList.push(log);
      } else {
        othersList.push(log);
      }
    });

    const sortByDateDesc = (a, b) => {
      const tA = new Date(a.timestamp || a.createdAt || 0).getTime();
      const tB = new Date(b.timestamp || b.createdAt || 0).getTime();
      return tB - tA;
    };

    paymentsList.sort(sortByDateDesc);
    othersList.sort(sortByDateDesc);

    return {
      all: [...paymentsList, ...othersList],
      payments: paymentsList,
      others: othersList,
    };
  }, [logs]);

  // Filtered list based on active filter tab
  const displayedLogs = useMemo(() => {
    if (filterType === 'payments') return sortedLogs.payments;
    if (filterType === 'notes') return logs.filter((l) => l.action === 'narration_note');
    if (filterType === 'lifecycle') return sortedLogs.others;
    return sortedLogs.all; // Default: payments first, then others
  }, [filterType, sortedLogs, logs]);

  const notesCount = logs.filter((l) => l.action === 'narration_note').length;
  const paymentCount = sortedLogs.payments.length;
  const othersCount = sortedLogs.others.length;

  if (!isOpen) return null;

  return (
    <div
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 overflow-y-auto bg-black/60 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 transition-all animate-in fade-in duration-150"
    >
      <div className="bg-white rounded-2xl sm:rounded-3xl shadow-2xl border border-gray-200/90 w-full max-w-3xl overflow-hidden flex flex-col max-h-[92vh] transition-all">
        {/* Modal Top Header */}
        <div className="px-5 sm:px-6 py-4 flex items-center justify-between border-b border-gray-100 bg-white">
          <div className="flex items-center space-x-3">
            <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 border border-blue-100 flex items-center justify-center shadow-xs">
              <BanknotesIcon className="w-5 h-5" />
            </span>
            <div>
              <div className="flex items-center space-x-2">
                <h2 className="text-base font-bold text-gray-900 leading-tight">
                  Payout Name Activity & Ledger
                </h2>
                <span className="text-[10px] font-semibold tracking-wider uppercase px-2 py-0.5 rounded-full bg-slate-100 text-slate-600 border border-slate-200">
                  Audit Trail
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5">
                Complete timeline of payments received, disbursements, maturity, and operational history.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-2 rounded-xl transition-colors cursor-pointer"
            title="Close (Esc)"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {/* Entity Financial & Details Card */}
        <div className="px-5 sm:px-6 py-3.5 bg-gradient-to-r from-slate-50 via-gray-50 to-slate-50 border-b border-gray-200/80">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Left: Name, Account & Routing */}
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm sm:text-base font-extrabold text-gray-900 tracking-tight">
                  {payoutName?.name || payoutNameTitle || 'Payout Name'}
                </span>

                {/* Multi-Payment Badge if applicable */}
                {(paymentReceivedCount > 1 || payoutName?.paymentReceivedCount > 1) && (
                  <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded-md text-[11px] font-bold bg-amber-100 text-amber-800 border border-amber-300 shadow-2xs">
                    <BoltIcon className="w-3.5 h-3.5" />
                    <span>
                      {Math.max(paymentReceivedCount, payoutName?.paymentReceivedCount || 0)}x Payments Received
                    </span>
                  </span>
                )}

                {/* Subaccount Tag */}
                {payoutName?.claimedForSubaccount ? (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-blue-700 border border-blue-200">
                    Broker: {payoutName.claimedForSubaccount.username}
                  </span>
                ) : (
                  <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-gray-100 text-gray-700 border border-gray-200">
                    Main Account (Self)
                  </span>
                )}
              </div>

              {/* Account and Routing with 1-Click Copy */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                {payoutName?.accountNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy(payoutName.accountNumber, 'acc')}
                    title="Click to copy account number"
                    className="inline-flex items-center space-x-1 font-mono text-[11px] bg-white hover:bg-blue-50/50 text-gray-700 px-2.5 py-1 rounded-lg border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                  >
                    <span className="text-gray-400 font-sans">Acct:</span>
                    <span className="font-bold">{payoutName.accountNumber}</span>
                    {copiedField === 'acc' ? (
                      <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ClipboardDocumentIcon className="w-3.5 h-3.5 text-gray-400" />
                    )}
                  </button>
                )}

                {payoutName?.routingNumber && (
                  <button
                    type="button"
                    onClick={() => handleCopy(payoutName.routingNumber, 'rout')}
                    title="Click to copy routing number"
                    className="inline-flex items-center space-x-1 font-mono text-[11px] bg-white hover:bg-blue-50/50 text-gray-700 px-2.5 py-1 rounded-lg border border-gray-200 shadow-2xs transition-colors cursor-pointer"
                  >
                    <span className="text-gray-400 font-sans">Routing:</span>
                    <span className="font-bold">{payoutName.routingNumber}</span>
                    {copiedField === 'rout' ? (
                      <ClipboardDocumentCheckIcon className="w-3.5 h-3.5 text-emerald-600" />
                    ) : (
                      <ClipboardDocumentIcon className="w-3.5 h-3.5 text-gray-400" />
                    )}
                  </button>
                )}
              </div>
            </div>

            {/* Right: Quick Financial Metric Chips */}
            <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
              {/* Payment Status Pill */}
              {payoutName?.paymentStatus && (
                <div
                  className={`inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-xl text-xs font-bold border capitalize shadow-2xs ${
                    payoutName.paymentStatus === 'paid'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : payoutName.paymentStatus === 'matured'
                      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                      : payoutName.paymentStatus === 'received'
                      ? 'bg-blue-50 text-blue-700 border-blue-200'
                      : 'bg-gray-100 text-gray-700 border-gray-200'
                  }`}
                >
                  <span
                    className={`w-2 h-2 rounded-full ${
                      payoutName.paymentStatus === 'paid'
                        ? 'bg-purple-500'
                        : payoutName.paymentStatus === 'matured'
                        ? 'bg-green-500'
                        : payoutName.paymentStatus === 'received'
                        ? 'bg-blue-500'
                        : 'bg-gray-400'
                    }`}
                  />
                  <span>{payoutName.paymentStatus.replace('_', ' ')}</span>
                </div>
              )}

              {/* Active Current Balance */}
              <div className="bg-white px-3 py-1.5 rounded-xl border border-gray-200 shadow-2xs text-right">
                <div className="text-[10px] text-gray-400 uppercase font-semibold leading-none">
                  Active Balance
                </div>
                <div className="text-sm font-mono font-bold text-gray-900 mt-0.5">
                  ${payoutName?.amount ? payoutName.amount.toFixed(2) : '0.00'}
                </div>
              </div>

              {/* Lifetime Payments Received */}
              {totalReceivedUSD > 0 && (
                <div className="bg-emerald-50/70 px-3 py-1.5 rounded-xl border border-emerald-200 shadow-2xs text-right">
                  <div className="text-[10px] text-emerald-700 uppercase font-semibold leading-none">
                    Total Received
                  </div>
                  <div className="text-sm font-mono font-bold text-emerald-800 mt-0.5">
                    ${totalReceivedUSD.toFixed(2)}
                  </div>
                </div>
              )}

              {/* Total Paid Out */}
              {totalPaidUSD > 0 && (
                <div className="bg-purple-50/70 px-3 py-1.5 rounded-xl border border-purple-200 shadow-2xs text-right">
                  <div className="text-[10px] text-purple-700 uppercase font-semibold leading-none">
                    Paid Out
                  </div>
                  <div className="text-sm font-mono font-bold text-purple-800 mt-0.5">
                    ${totalPaidUSD.toFixed(2)}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Modal Scrollable Body */}
        <div className="p-4 sm:p-6 overflow-y-auto space-y-5 flex-1 bg-gray-50/60">
          {/* Note Composer: ADMIN ONLY (Clients have view-only permission) */}
          {canAddNote ? (
            <div className="bg-white rounded-2xl p-4 border border-gray-200/90 shadow-xs space-y-2.5">
              <div className="flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wider text-gray-700 flex items-center space-x-1.5">
                  <ChatBubbleLeftEllipsisIcon className="w-4 h-4 text-blue-600" />
                  <span>Add Operational / Bank Note</span>
                </label>
                <span className="text-[11px] text-gray-400 hidden sm:inline font-mono">
                  Ctrl + Enter to save
                </span>
              </div>
              <form onSubmit={handleAddNarration} className="space-y-2.5">
                <textarea
                  value={narration}
                  onChange={(e) => setNarration(e.target.value)}
                  onKeyDown={handleKeyDownInTextarea}
                  placeholder="Enter internal operational notes, reference numbers, or bank verification notes..."
                  rows={2}
                  className="w-full text-xs text-gray-800 placeholder-gray-400 px-3.5 py-2.5 rounded-xl border border-gray-200 focus:border-blue-500 focus:ring-2 focus:ring-blue-100 outline-none transition-all resize-none leading-relaxed bg-slate-50/40 focus:bg-white"
                />
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-gray-400">
                    Logged under administrator audit trail
                  </span>
                  <button
                    type="submit"
                    disabled={submittingNote || !narration.trim()}
                    className="inline-flex items-center space-x-1.5 px-4 py-2 bg-blue-600 hover:bg-blue-700 disabled:opacity-40 disabled:cursor-not-allowed text-white text-xs font-semibold rounded-xl shadow-xs transition-all cursor-pointer"
                  >
                    {submittingNote ? (
                      <>
                        <ArrowPathIcon className="w-3.5 h-3.5 animate-spin" />
                        <span>Saving...</span>
                      </>
                    ) : (
                      <>
                        <PaperAirplaneIcon className="w-3.5 h-3.5" />
                        <span>Save Note</span>
                      </>
                    )}
                  </button>
                </div>
              </form>
            </div>
          ) : (
            // Client view-only notice
            <div className="flex items-center justify-between px-4 py-2.5 bg-blue-50/60 rounded-xl border border-blue-100 text-xs text-blue-800">
              
            </div>
          )}

          {/* Timeline Feed Controls */}
          <div className="space-y-3">
            {/* Filter and Refresh Bar */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setFilterType('all')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filterType === 'all'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900 bg-white border border-gray-200'
                  }`}
                >
                  All Activity ({logs.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('payments')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filterType === 'payments'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900 bg-white border border-gray-200'
                  }`}
                >
                  Payments & Disbursements ({paymentCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('notes')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filterType === 'notes'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900 bg-white border border-gray-200'
                  }`}
                >
                  Notes ({notesCount})
                </button>
                <button
                  type="button"
                  onClick={() => setFilterType('lifecycle')}
                  className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                    filterType === 'lifecycle'
                      ? 'bg-blue-600 text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900 bg-white border border-gray-200'
                  }`}
                >
                  Lifecycle ({othersCount})
                </button>
              </div>

              <button
                type="button"
                onClick={fetchLogs}
                disabled={loading}
                className="inline-flex items-center space-x-1.5 px-2.5 py-1 text-xs text-gray-600 hover:text-blue-600 font-medium bg-white rounded-lg border border-gray-200 hover:border-blue-200 transition-colors cursor-pointer"
              >
                <ArrowPathIcon className={`w-3.5 h-3.5 ${loading ? 'animate-spin text-blue-600' : ''}`} />
                <span>Refresh</span>
              </button>
            </div>

            {/* Timeline Content */}
            {loading ? (
              <div className="py-14 text-center text-gray-400 space-y-2">
                <ArrowPathIcon className="w-6 h-6 animate-spin mx-auto text-blue-600" />
                <p className="text-xs font-medium">Loading ledger events...</p>
              </div>
            ) : displayedLogs.length === 0 ? (
              <div className="bg-white rounded-2xl p-8 text-center border border-dashed border-gray-200 space-y-2">
                <DocumentTextIcon className="w-8 h-8 text-gray-300 mx-auto" />
                <p className="text-sm font-bold text-gray-800">
                  {filterType === 'all'
                    ? 'No activity logs recorded yet'
                    : `No ${filterType} entries found`}
                </p>
                <p className="text-xs text-gray-400 max-w-sm mx-auto">
                  {filterType === 'all'
                    ? 'Payment uploads, payouts, maturity transitions, and operational notes will appear here.'
                    : 'Switch back to "All Activity" to view the complete history.'}
                </p>
              </div>
            ) : (
              /* Vertical Timeline Feed */
              <div className="space-y-4">
                {/* Note indicating payment logs appear first */}
                {filterType === 'all' && paymentCount > 0 && (
                  <div className="flex items-center justify-between text-[11px] font-bold text-gray-500 uppercase tracking-wider px-1">
                    <span className="flex items-center space-x-1">
                      <BanknotesIcon className="w-3.5 h-3.5 text-emerald-600" />
                      <span>Payment Receipts & Disbursements</span>
                    </span>
                    <span className="text-gray-400 font-normal">Shown First</span>
                  </div>
                )}

                <div className="relative pl-7 sm:pl-8 space-y-3.5 before:absolute before:left-[13px] sm:before:left-[15px] before:top-3 before:bottom-3 before:w-0.5 before:bg-gradient-to-b before:from-blue-300 before:via-gray-200 before:to-gray-200">
                  {displayedLogs.map((log, index) => {
                    const cfg = getActionConfig(log.action);
                    const isPayment = paymentActions.includes(log.action);
                    const isFirstOther =
                      filterType === 'all' &&
                      !isPayment &&
                      index > 0 &&
                      paymentActions.includes(displayedLogs[index - 1]?.action);
                    const actorLabel = getActorLabel(log);

                    return (
                      <React.Fragment key={log._id}>
                        {/* Section Divider when transitioning from payments to lifecycle */}
                        {isFirstOther && (
                          <div className="relative -left-7 sm:-left-8 py-2">
                            <div className="flex items-center space-x-2 text-[11px] font-bold text-gray-500 uppercase tracking-wider px-2">
                              <span className="h-px flex-1 bg-gray-200" />
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 text-gray-600 border border-gray-200">
                                Account Lifecycle & Other Activity
                              </span>
                              <span className="h-px flex-1 bg-gray-200" />
                            </div>
                          </div>
                        )}

                        <div className="relative group">
                          {/* Node Icon on Timeline */}
                          <div
                            className={`absolute -left-7 sm:-left-8 top-1.5 w-7 h-7 rounded-full flex items-center justify-center ring-4 ring-gray-50 shadow-xs transition-transform group-hover:scale-105 ${cfg.iconBg}`}
                            title={cfg.label}
                          >
                            {cfg.icon}
                          </div>

                          {/* Event Card */}
                          <div
                            className={`rounded-2xl border p-4 shadow-2xs hover:shadow-xs transition-all space-y-2.5 ${cfg.cardBorder}`}
                          >
                            {/* Card Header */}
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="text-xs font-bold text-gray-900">
                                  {cfg.label}
                                </span>

                                {/* Monetary Amount Badge */}
                                {log.amount !== null && log.amount !== undefined && (
                                  <span
                                    className={`text-xs font-mono font-bold px-2 py-0.5 rounded-md border ${
                                      log.action === 'payment_received'
                                        ? 'bg-emerald-100/70 text-emerald-800 border-emerald-300'
                                        : log.action === 'paid'
                                        ? 'bg-purple-100/70 text-purple-800 border-purple-300'
                                        : log.action === 'payment_reversed'
                                        ? 'bg-rose-100/70 text-rose-800 border-rose-300 line-through'
                                        : 'bg-gray-100 text-gray-700 border-gray-200'
                                    }`}
                                  >
                                    {log.action === 'payment_received'
                                      ? `+$${Number(log.amount).toFixed(2)}`
                                      : log.action === 'payment_reversed'
                                      ? `-$${Number(log.amount).toFixed(2)}`
                                      : log.action === 'paid'
                                      ? `Paid Out $${Number(log.amount).toFixed(2)}`
                                      : `$${Number(log.amount).toFixed(2)}`}
                                  </span>
                                )}
                              </div>

                              <div className="text-gray-400">
                                {formatDate(log.timestamp || log.createdAt)}
                              </div>
                            </div>

                            {/* Narration Note / File Text only admins cab view */}
                            {log.narration && (
                              log.action === 'narration_note' ? (
                                <div className="text-xs text-gray-800 bg-white border-l-3 border-indigo-500 p-2.5 rounded-r-xl shadow-2xs leading-relaxed">
                                  {log.narration}
                                </div>
                              ) : (
                                <div className="text-xs text-gray-600 leading-relaxed font-normal">
                                  { isClient ? '' : log.narration }
                                </div>
                              )
                            )}

                            {/* Contextual Dates & Source Footer */}
                            {(log.paymentDate || log.maturityDate || actorLabel) && (
                              <div className="pt-2 border-t border-gray-100/80 flex flex-wrap items-center justify-between gap-x-3 gap-y-1.5  text-gray-500">
                                <div className="flex flex-wrap items-center gap-2.5">
                                  {log.paymentDate && (
                                    <span className="inline-flex items-center space-x-1 font-medium bg-blue-50 text-blue-700 px-2 py-0.5 rounded-md border border-blue-100">
                                      <CalendarDaysIcon className="w-3.5 h-3.5" />
                                      <span className="text-blue-500">Received Date:</span>
                                      <span className="">{formatUtcDate(log.paymentDate)}</span>
                                    </span>
                                  )}
                                  {log.maturityDate && (
                                    <span className="inline-flex items-center space-x-1  bg-amber-50 text-amber-800 px-2 py-0.5 rounded-md border border-amber-200">
                                      <ClockIcon className="w-3.5 h-3.5" />
                                      <span className="text-amber-600">Maturity Date:</span>
                                      <span className=" ">{formatUtcDate(log.maturityDate)}</span>
                                    </span>
                                  )}                                </div>

                                {actorLabel && (
                                  <div className="text-gray-400 text-[11px]">
                                    Actor:{' '}
                                    <span className="text-gray-700 font-semibold">
                                      {actorLabel}
                                    </span>
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Modal Bottom Footer */}
        <div className="px-5 sm:px-6 py-3 border-t border-gray-100 bg-slate-50 flex items-center justify-between text-xs text-gray-500">
          <span className="text-[11px] text-gray-500 font-medium">
            Showing <strong>{displayedLogs.length}</strong> of <strong>{logs.length}</strong> total events
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-white hover:bg-gray-100 text-gray-700 text-xs font-semibold rounded-xl border border-gray-200 transition-colors shadow-2xs cursor-pointer"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
