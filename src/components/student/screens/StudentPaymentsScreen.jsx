import React, { useMemo } from 'react';
import { Receipt, Download, Wallet, Clock } from 'lucide-react';
import {
  Hero,
  OverlapCard,
  Card,
  ListRow,
  Tag,
  SectionHeader,
  EmptyState
} from '@/components/ui';
import {
  groupPaymentsByMonth,
  downloadPaymentReceiptPdf,
  downloadStudentStatementPdf
} from '../../../services/paymentsService';
import { useLanguage } from '../../../context/LanguageContext';

export const StudentPaymentsScreen = ({
  student,
  payments = [],
  dues = [],
  subscriptions = [],
  studentTargetAmount = 1000,
  wings = [],
  academicYear = '2026–2027',
  onBack
}) => {
  const { tr } = useLanguage();
  const wingsMap = useMemo(() => Object.fromEntries((wings || []).map((w) => [w.id, w])), [wings]);

  const mySubscriptions = useMemo(() => {
    if (!student) return [];
    return (subscriptions || []).filter((s) => {
      if (!s || s.isDemo || s.id?.startsWith('demo') || ['rec_2601', 'rec_2602', 'rec_2603', 'rec_2604', 'rec_2605'].includes(s.id)) return false;
      return s.studentId === student.id || (student.cicNo && String(s.studentCic || s.cicNo) === String(student.cicNo));
    });
  }, [subscriptions, student]);

  const myPayments = useMemo(() => {
    if (!student) return [];
    const basePayments = (payments || []).filter(
      (p) =>
        p.studentId === student.id ||
        (student.cicNo && p.cicNo === student.cicNo)
    );
    const subAsPayments = mySubscriptions.map((s) => ({
      id: s.id,
      receiptNo: s.receiptNo || 'SUB',
      studentId: student.id,
      studentName: student.name,
      cicNo: student.cicNo,
      amount: Number(s.amount || 0),
      purpose: s.remarks || `Annual Union Subscription (${academicYear})`,
      date: s.date || s.createdAt?.slice(0, 10) || '',
      status: 'paid',
      mode: s.paymentMode || 'Cash'
    }));
    return [...subAsPayments, ...basePayments];
  }, [payments, mySubscriptions, student, academicYear]);

  const subscriptionPaid = useMemo(
    () => mySubscriptions.reduce((sum, s) => sum + (Number(s.amount) || 0), 0),
    [mySubscriptions]
  );

  const subscriptionPending = Math.max(0, Number(studentTargetAmount || 1000) - subscriptionPaid);

  const myPendingDues = useMemo(() => {
    if (!student) return [];
    const explicit = (dues || []).filter(
      (d) =>
        (d.studentId === student.id || (student.cicNo && d.cicNo === student.cicNo)) &&
        d.status === 'pending'
    );
    if (subscriptionPending > 0) {
      return [
        {
          id: 'annual_union_sub_due',
          feeName: `Annual Union Subscription (${academicYear})`,
          amount: subscriptionPending,
          status: 'pending'
        },
        ...explicit
      ];
    }
    return explicit;
  }, [dues, student, subscriptionPending, academicYear]);

  const paidPayments = useMemo(
    () => myPayments.filter((p) => p.status !== 'void'),
    [myPayments]
  );

  const totalPaid = useMemo(
    () => paidPayments.reduce((sum, p) => sum + (Number(p.amount) || 0), 0),
    [paidPayments]
  );

  const totalPending = useMemo(
    () => myPendingDues.reduce((sum, d) => sum + (Number(d.amount) || 0), 0),
    [myPendingDues]
  );

  const lastPaymentDate = paidPayments[0]?.date || paidPayments[0]?.createdAt?.slice(0, 10) || '';
  const nextDue = myPendingDues[0] || null;
  const monthlyGroups = useMemo(() => groupPaymentsByMonth(myPayments), [myPayments]);

  return (
    <div className="space-y-6 pb-8 select-none">
      {/* 1. TEAL HERO + OVERLAPPING SUMMARY CARD */}
      <div>
        <Hero
          variant="inner"
          hasOverlap
          title={`₹${totalPaid.toLocaleString('en-IN')}`}
          subtitle={
            lastPaymentDate
              ? `${tr('Total paid', 'ആകെ അടച്ചത്')} (${academicYear}) • Last: ${lastPaymentDate}`
              : `${tr('Total paid', 'ആകെ അടച്ചത്')} (${academicYear}) • No payments yet`
          }
          onBack={onBack}
          action={
            <button
              type="button"
              onClick={() =>
                downloadStudentStatementPdf({
                  student,
                  academicYear,
                  payments: myPayments,
                  totalPaid,
                  totalPending
                })
              }
              className="min-h-[40px] px-3 py-1.5 rounded-[10px] bg-white/15 hover:bg-white/25 text-white text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              <span>{tr('Statement', 'സ്റ്റേറ്റ്‌മെന്റ്')}</span>
            </button>
          }
        />

        <OverlapCard>
          <div className="space-y-3">
            <div className="grid grid-cols-2 gap-3 pb-3 border-b border-[#E2E8F0] dark:border-white/[0.08]">
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Paid', 'അടച്ചത്')}
                </span>
                <span className="text-lg font-medium text-[#16A34A] dark:text-emerald-300 tabular-nums">
                  ₹{totalPaid.toLocaleString('en-IN')}
                </span>
              </div>
              <div>
                <span className="text-xs text-slate-500 dark:text-slate-400 block">
                  {tr('Pending', 'ബാക്കി')}
                </span>
                <span className="text-lg font-medium text-[#D97706] dark:text-amber-300 tabular-nums">
                  ₹{totalPending.toLocaleString('en-IN')}
                </span>
              </div>
            </div>

            {nextDue ? (
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="min-w-0">
                  <span className="text-slate-500 dark:text-slate-400">Next due: </span>
                  <span className="font-medium text-[#0F2A4A] dark:text-slate-100">
                    {nextDue.feeName || 'Union fee'}
                  </span>
                  {nextDue.dueDate && (
                    <span className="text-slate-500 dark:text-slate-400"> • {nextDue.dueDate}</span>
                  )}
                </div>
                <Tag variant="warning">₹{Number(nextDue.amount || 0).toLocaleString('en-IN')}</Tag>
              </div>
            ) : (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {tr('All assigned dues are settled', 'ബാക്കി തുകകളില്ല')}
              </p>
            )}
          </div>
        </OverlapCard>
      </div>

      <div className="px-4 sm:px-6 space-y-6">
        {/* Pending Dues List */}
        {myPendingDues.length > 0 && (
          <div className="space-y-2.5">
            <SectionHeader title={tr('Pending dues', 'ബാക്കി തുക')} count={myPendingDues.length} />
            <Card noPadding divided>
              {myPendingDues.map((due, idx) => (
                <ListRow
                  key={due.id || idx}
                  icon={Clock}
                  iconTone="amber"
                  title={due.feeName || 'Union fee'}
                  subtitle={[
                    due.wingId ? wingsMap[due.wingId]?.shortName || wingsMap[due.wingId]?.name : 'Union',
                    due.dueDate ? `Due ${due.dueDate}` : null
                  ]
                    .filter(Boolean)
                    .join(' • ')}
                  trailingText={`₹${Number(due.amount || 0).toLocaleString('en-IN')}`}
                  showChevron={false}
                  index={idx}
                />
              ))}
            </Card>
          </div>
        )}

        {/* Payments Grouped by Month */}
        {monthlyGroups.length === 0 ? (
          <EmptyState
            icon={Wallet}
            title={tr('No payments recorded yet', 'പേയ്മെന്റുകൾ ഒന്നും രേഖപ്പെടുത്തിയിട്ടില്ല')}
          />
        ) : (
          monthlyGroups.map((group) => (
            <div key={group.key} className="space-y-2.5">
              <SectionHeader
                title={group.label}
                subtitle={`Month total: ₹${group.totalPaid.toLocaleString('en-IN')}`}
              />
              <Card noPadding divided>
                {group.items.map((p, idx) => {
                  const wName = p.wingId ? wingsMap[p.wingId]?.shortName || wingsMap[p.wingId]?.name : 'Union';
                  const isVoid = p.status === 'void';
                  return (
                    <ListRow
                      key={p.id || idx}
                      icon={Receipt}
                      iconTone={isVoid ? 'red' : 'teal'}
                      title={p.purpose || 'Union fee'}
                      subtitle={[
                        wName,
                        p.date || p.createdAt?.slice(0, 10),
                        String(p.mode || 'cash').toUpperCase(),
                        p.receiptNo
                      ]
                        .filter(Boolean)
                        .join(' • ')}
                      statusBadge={isVoid ? <Tag variant="danger">Void</Tag> : null}
                      trailingText={`₹${Number(p.amount || 0).toLocaleString('en-IN')}`}
                      showChevron={false}
                      action={
                        !isVoid ? (
                          <button
                            type="button"
                            onClick={() => downloadPaymentReceiptPdf(p, student?.name)}
                            className="min-h-[38px] px-2.5 py-1 rounded-[8px] bg-[#E6F4F5] dark:bg-[#0E7C86]/20 text-[#0E7C86] dark:text-teal-300 text-xs font-medium inline-flex items-center gap-1 cursor-pointer shrink-0"
                            title="Download receipt PDF"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>PDF</span>
                          </button>
                        ) : null
                      }
                      index={idx}
                    />
                  );
                })}
              </Card>
            </div>
          ))
        )}
      </div>
    </div>
  );
};

export default StudentPaymentsScreen;
