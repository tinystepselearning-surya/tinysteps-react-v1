import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { collection, doc, getDoc, getDocs, query, Timestamp, where } from 'firebase/firestore';
import {
  CheckCircle2,
  CircleDot,
  ClipboardCheck,
  Clock3,
  MessageCircle,
  Search,
  Settings2,
} from 'lucide-react';
import { Badge } from '@components/ui/badge';
import { Button } from '@components/ui/button';
import { Card } from '@components/ui/card';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@components/ui/dialog';
import { Input } from '@components/ui/input';
import { Label } from '@components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@components/ui/select';
import { Textarea } from '@components/ui/textarea';
import { useToast } from '@components/hooks/use-toast';
import { db } from '../../lib/firebaseConfig';
import { buildLeadAttributionDisplay } from '../../lib/leadAttributionDisplay';
import { normalizeDemoStatus } from '../../lib/statuses';
import type { DemoConversionStatus, DemoSession } from '../../types/models';
import {
  listenDemoSessionsByIds,
  listenDemoSessionPrivatePhonesByIds,
  reassignDemoSession,
  updateDemoConversion,
} from '../../services/demoSessionsService';
import {
  adminDeleteLeadWorkflowRecord,
  adminRetryLeadDemoRequest,
  adminUpdateLeadWorkflowRecord,
} from '../../services/leadsAdminService';
import { buildNewWebsiteLeadToastDescription } from './leadsRealtime';
import {
  LEAD_PAGE_SIZE_OPTIONS,
  usePagedLeads,
  leadReceivedAtMillis,
  leadLatestInquiryAtMillis,
  isReturningWebsiteEnquiryInRange,
  type LeadPageSize,
} from './leadsPaged';
import LegacyLeadsInquiriesWorkspace from './LeadsInquiriesWorkspaceLegacy';
import LeadAdminToolsMenu from './LeadAdminToolsMenu';
import { compareDueAdminFollowUps, isAdminFollowUpDue, parseAdminFollowUpDateIstMs } from './leadsDueFollowUps';
import {
  isSimpleFollowUpDecision,
  resolveSimpleLeadAction,
  resolveSimpleLeadBucket,
  resolveSimpleStatusLabel,
  resolveRecordedDemoOutcome,
  resolveLeadTriage,
  resolveEnquiryContactPreference,
  labelEnquiryContactPreference,
  type EnquiryContactPreference,
  simpleOutcomeNeedsReason,
  type SimpleLeadAction,
  type SimpleLeadBucket,
} from './leadsWorkflowBuckets';

export type LeadsWorkspaceView = 'leads' | 'demos';

type LeadStatus =
  | 'new'
  | 'attempted_contact'
  | 'contacted'
  | 'qualified'
  | 'demo_pending_schedule'
  | 'demo_booked'
  | 'demo_completed'
  | 'admission_follow_up'
  | 'admitted_confirmed'
  | 'not_interested'
  | 'wrong_fit'
  | 'no_response'
  | 'lost';

interface LeadRecord {
  id: string;
  archived?: boolean;
  parentName?: string;
  primaryPhone?: string;
  phoneNormalized?: string;
  whatsappNumber?: string;
  parentEmail?: string | null;
  childName?: string;
  childAge?: number | null;
  childAgeBand?: '13+' | null;
  childGrade?: string | null;
  interestTrack?: string | null;
  programInterest?: string | null;
  mainConcern?: string | null;
  urgency?: string | null;
  classFormatPreference?: string | null;
  contactPreference?: string | null;
  contactPermission?: boolean | null;
  source?: string | null;
  sourceDetail?: string | null;
  acquisitionChannel?: string | null;
  acquisitionSource?: string | null;
  landingPage?: string | null;
  conversionPage?: string | null;
  attribution?: {
    utm_source?: string | null;
    utm_medium?: string | null;
    utm_campaign?: string | null;
    referrerDomain?: string | null;
  } | null;
  preferredTimingText?: string | null;
  timezone?: string | null;
  notes?: string | null;
  status?: LeadStatus | null;
  nextFollowUpAt?: Timestamp | null;
  demoSessionId?: string | null;
  createdAt?: Timestamp | null;
  updatedAt?: Timestamp | null;
  lastInquiryAt?: Timestamp | null;
  dedupeCanonicalLeadId?: string | null;
}

interface TeacherOption {
  id: string;
  name: string;
}

interface SimpleRow {
  id: string;
  lead: LeadRecord | null;
  demo: DemoSession | null;
  bucket: SimpleLeadBucket;
  parentName: string;
  childName: string;
  parentPhone: string;
  course: string;
  source: string;
  acquisitionLabel: string;
  contentInfluenceLabel: string | null;
  attributionDetail: string | null;
  teacherName: string;
  createdAtMs: number;
  originalEnquiryAtMs: number;
  returningEnquiry: boolean;
  updatedAtMs: number;
  followUpAtMs: number;
  statusLabel: string;
  classFormatPreference: string;
  contactPreference: EnquiryContactPreference | null;
  triage: ReturnType<typeof resolveLeadTriage>;
}

interface OutcomeFormState {
  conversionStatus: DemoConversionStatus | 'none';
  followUpDate: string;
  recommendedCourse: string;
  recommendedFrequency: string;
  feeDiscussed: string;
  reason: string;
}

interface LeadEditFormState {
  parentName: string;
  parentPhone: string;
  parentEmail: string;
  childName: string;
  childAge: string;
  childGrade: string;
  course: string;
  source: string;
  preferredTimingText: string;
  timezone: string;
  notes: string;
}

interface LeadsInquiriesWorkspaceProps {
  view?: LeadsWorkspaceView;
  onViewChange?: (nextView: LeadsWorkspaceView) => void;
}

const OUTCOME_OPTIONS: Array<{ value: DemoConversionStatus; label: string; help: string }> = [
  { value: 'interested', label: 'Interested — follow up', help: 'Keep in Admin Review and set the next follow-up date.' },
  { value: 'follow_up_later', label: 'Follow up later', help: 'Keep in Admin Review and set the next follow-up date.' },
  { value: 'enrolled', label: 'Enrolled', help: 'Move to Closed.' },
  { value: 'not_interested', label: 'Not interested', help: 'Move to Closed. Add a short reason.' },
  { value: 'wrong_fit', label: 'Wrong fit', help: 'Move to Closed. Add a short reason.' },
  { value: 'no_response', label: 'No response — close', help: 'Move to Closed after follow-up is complete.' },
];

const EMPTY_OUTCOME: OutcomeFormState = {
  conversionStatus: 'none',
  followUpDate: '',
  recommendedCourse: '',
  recommendedFrequency: '',
  feeDiscussed: '',
  reason: '',
};

const EMPTY_EDIT_FORM: LeadEditFormState = {
  parentName: '',
  parentPhone: '',
  parentEmail: '',
  childName: '',
  childAge: '',
  childGrade: '',
  course: '',
  source: '',
  preferredTimingText: '',
  timezone: '',
  notes: '',
};

const normalizeText = (value: unknown): string => String(value || '').trim();
const phoneDigits = (value: unknown): string => normalizeText(value).replace(/[^\d]/g, '');
// Dashboard distinctness is deliberately conservative: formatting is ignored, but
// different digit strings are different leads. We do not guess/correct country codes.
const normalizeIdentityPhone = (value: unknown): string => phoneDigits(value);
const normalizeIdentityChild = (value: unknown): string =>
  normalizeText(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '');

export const buildLeadDemoUiIdentity = (phone: unknown, childName: unknown): string | null => {
  const normalizedPhone = normalizeIdentityPhone(phone);
  const normalizedChild = normalizeIdentityChild(childName);
  if (normalizedPhone.length < 7 || normalizedChild.length < 2) return null;
  return `${normalizedPhone}|${normalizedChild}`;
};

const isSyntheticLeadId = (value: unknown): boolean => normalizeText(value).startsWith('demo_');
const isArchived = (value: unknown): boolean =>
  Boolean(value && typeof value === 'object' && (value as { archived?: boolean }).archived);

const toMs = (value: unknown): number => {
  if (!value) return 0;
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'object' && value !== null) {
    const candidate = value as { toMillis?: () => number; seconds?: number };
    if (typeof candidate.toMillis === 'function') return candidate.toMillis();
    if (typeof candidate.seconds === 'number') return candidate.seconds * 1000;
  }
  return 0;
};

const dateBoundaryMs = (value: string, endOfDay = false): number => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return 0;
  const suffix = endOfDay ? 'T23:59:59.999+05:30' : 'T00:00:00.000+05:30';
  const parsed = Date.parse(`${value}${suffix}`);
  return Number.isFinite(parsed) ? parsed : 0;
};

const todayDateInputIST = (): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === 'year')?.value || '';
  const month = parts.find((part) => part.type === 'month')?.value || '';
  const day = parts.find((part) => part.type === 'day')?.value || '';
  return year && month && day ? `${year}-${month}-${day}` : '';
};

const monthKeyFromMs = (ms: number): string => {
  if (!ms) return '';
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit',
  }).formatToParts(new Date(ms));
  const year = parts.find((part) => part.type === 'year')?.value || '';
  const month = parts.find((part) => part.type === 'month')?.value || '';
  return year && month ? `${year}-${month}` : '';
};

const formatMonthKey = (value: string): string => {
  const [year, month] = value.split('-').map(Number);
  if (!year || !month) return value;
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', month: 'short', year: 'numeric',
  }).format(new Date(year, month - 1, 15, 12, 0, 0, 0));
};

const monthDateRangeMs = (value: string): { fromMs: number; toMs: number } => {
  if (!/^\d{4}-\d{2}$/.test(value)) return { fromMs: 0, toMs: 0 };
  const [year, month] = value.split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return { fromMs: 0, toMs: 0 };
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const monthText = String(month).padStart(2, '0');
  return {
    fromMs: dateBoundaryMs(`${year}-${monthText}-01`),
    toMs: dateBoundaryMs(`${year}-${monthText}-${String(lastDay).padStart(2, '0')}`, true),
  };
};

const buildRecentMonthOptions = (count = 36): Array<{ value: string; label: string }> => {
  const currentMonthKey = monthKeyFromMs(Date.now());
  const [currentYear, currentMonth] = currentMonthKey.split('-').map(Number);
  if (!currentYear || !currentMonth) return [];
  return Array.from({ length: count }, (_, index) => {
    const date = new Date(Date.UTC(currentYear, currentMonth - 1 - index, 15, 12, 0, 0));
    const value = `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
    return { value, label: formatMonthKey(value) };
  });
};

const formatTrack = (value: unknown): string =>
  normalizeText(value)
    .split('_')
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');

const formatUpdated = (ms: number): string => {
  if (!ms) return '—';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: true,
  }).format(new Date(ms));
};
const formatFollowUp = (ms: number): string => {
  if (!ms) return '';
  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short',
  }).format(new Date(ms));
};
const buildWhatsAppUrl = (phone: string): string => `https://wa.me/${phoneDigits(phone)}`;

const bucketMeta: Record<SimpleLeadBucket, { title: string; subtitle: string; icon: React.ElementType; accent: string }> = {
  open: { title: 'Open', subtitle: 'New enquiries and demo requests needing admin action', icon: CircleDot, accent: 'border-blue-200 bg-blue-50/70 text-blue-950' },
  in_progress: { title: 'With Teacher', subtitle: 'Assigned to teacher for the demo', icon: Clock3, accent: 'border-amber-200 bg-amber-50/70 text-amber-950' },
  admin_review: { title: 'Admin Review', subtitle: 'Teacher finished — admin action needed', icon: ClipboardCheck, accent: 'border-violet-200 bg-violet-50/70 text-violet-950' },
  closed: { title: 'Closed', subtitle: 'Final admin decision saved', icon: CheckCircle2, accent: 'border-emerald-200 bg-emerald-50/70 text-emerald-950' },
};

const bucketGuidance: Record<SimpleLeadBucket, string> = {
  open: 'Open includes unassigned demos and enquiries needing format or demo-link review. No teacher assignment without a linked open demo.',
  in_progress: 'Teacher owns this bucket until the demo is completed.',
  admin_review: 'Teacher work is finished. Admin should review, follow up or close the lead.',
  closed: 'Final decision is saved. Admin tools remain available from the row menu.',
};

const isActiveTeacherStatus = (value: unknown): boolean => {
  const status = normalizeText(value).toLowerCase();
  return !['suspended', 'archived', 'inactive', 'terminated', 'disabled'].includes(status);
};

const rowTeacherWasAssigned = (row: SimpleRow): boolean => Boolean(row.demo?.assignedTeacherId);

export default function LeadsInquiriesWorkspaceV2({ view = 'leads', onViewChange }: LeadsInquiriesWorkspaceProps) {
  const { toast } = useToast();
  const [bucket, setBucket] = useState<SimpleLeadBucket>('open');
  const [dueTodayOnly, setDueTodayOnly] = useState(false);
  const [prioritiseParentTiming, setPrioritiseParentTiming] = useState(false);
  const [needsDetailsOnly, setNeedsDetailsOnly] = useState(false);
  const [pageSize, setPageSize] = useState<LeadPageSize>(25);
  const [pageIndex, setPageIndex] = useState(0);
  const [search, setSearch] = useState('');
  const [monthFilter, setMonthFilter] = useState('today');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [appliedRange, setAppliedRange] = useState({
    monthFilter: 'today',
    dateFrom: '',
    dateTo: '',
  });
  const [demos, setDemos] = useState<DemoSession[]>([]);
  const [demosLoaded, setDemosLoaded] = useState(false);
  const [demoPhones, setDemoPhones] = useState<Record<string, string>>({});
  const [teachers, setTeachers] = useState<TeacherOption[]>([]);
  const [teachersLoaded, setTeachersLoaded] = useState(false);
  const [teachersLoading, setTeachersLoading] = useState(false);
  const [assignRow, setAssignRow] = useState<SimpleRow | null>(null);
  const [assignTeacherId, setAssignTeacherId] = useState('');
  const [assignAssessmentFormat, setAssignAssessmentFormat] = useState<'one_to_one' | 'small_group' | ''>('');
  const [assignSaving, setAssignSaving] = useState(false);
  const [retryingLeadId, setRetryingLeadId] = useState<string | null>(null);
  const [outcomeRow, setOutcomeRow] = useState<SimpleRow | null>(null);
  const [outcomeForm, setOutcomeForm] = useState<OutcomeFormState>(EMPTY_OUTCOME);
  const [outcomeSaving, setOutcomeSaving] = useState(false);
  const [editRow, setEditRow] = useState<SimpleRow | null>(null);
  const [editForm, setEditForm] = useState<LeadEditFormState>(EMPTY_EDIT_FORM);
  const [editSaving, setEditSaving] = useState(false);
  const [deletingRowId, setDeletingRowId] = useState<string | null>(null);

  const serverDateRange = useMemo(() => {
    if (appliedRange.monthFilter === 'today') {
      const today = todayDateInputIST();
      return { fromMs: dateBoundaryMs(today), toMs: dateBoundaryMs(today, true) };
    }
    if (appliedRange.monthFilter === 'all') return { fromMs: 0, toMs: 0 };
    if (appliedRange.monthFilter === 'custom') {
      return {
        fromMs: dateBoundaryMs(appliedRange.dateFrom),
        toMs: dateBoundaryMs(appliedRange.dateTo, true),
      };
    }
    return monthDateRangeMs(appliedRange.monthFilter);
  }, [appliedRange]);

  const {
    leads,
    isLoading: leadsLoading,
    reloadPage,
  } = usePagedLeads<LeadRecord>({
    bucket: 'all',
    pageSize: 'all',
    dateFromMs: serverDateRange.fromMs,
    dateToMs: serverDateRange.toMs,
    onNewWebsiteLeads: (newLeads) => {
      toast({
        title: newLeads.length === 1 ? 'New demo enquiry received' : `${newLeads.length} new demo enquiries received`,
        description: buildNewWebsiteLeadToastDescription(newLeads, 0),
      });
    },
    onError: (error) => toast({ title: 'Could not load enquiries', description: error.message, variant: 'destructive' }),
  });

  const scopedDemoIdsKey = useMemo(
    () => Array.from(new Set(leads.map((lead) => normalizeText(lead.demoSessionId)).filter(Boolean))).sort().join('|'),
    [leads],
  );

  useEffect(() => {
    setDemosLoaded(false);
    const demoIds = scopedDemoIdsKey ? scopedDemoIdsKey.split('|') : [];
    return listenDemoSessionsByIds(
      demoIds,
      (next) => { setDemos(next); setDemosLoaded(true); },
      (error) => {
        setDemosLoaded(true);
        toast({ title: 'Could not load demos', description: error.message, variant: 'destructive' });
      },
    );
  }, [scopedDemoIdsKey, toast]);

  const privatePhoneDemoIdsKey = useMemo(() => {
    const leadById = new Map(leads.map((lead) => [lead.id, lead]));
    return Array.from(new Set(
      demos.filter((demo) => {
        const lead = leadById.get(normalizeText(demo.leadId));
        return !normalizeText(lead?.primaryPhone || lead?.whatsappNumber || lead?.phoneNormalized);
      }).map((demo) => demo.id),
    )).sort().join('|');
  }, [demos, leads]);

  useEffect(() => {
    const demoIds = privatePhoneDemoIdsKey ? privatePhoneDemoIdsKey.split('|') : [];
    if (demoIds.length === 0) {
      setDemoPhones({});
      return undefined;
    }
    return listenDemoSessionPrivatePhonesByIds(
      demoIds,
      setDemoPhones,
      (error) => console.error('[LeadsInquiriesWorkspaceV2] compatibility demo phone load failed', error),
    );
  }, [privatePhoneDemoIdsKey]);

  const refreshWorkflowSoon = useCallback(() => {
    window.setTimeout(() => reloadPage(), 500);
  }, [reloadPage]);

  const loadTeachersIfNeeded = useCallback(async () => {
    if (teachersLoaded || teachersLoading) return;
    setTeachersLoading(true);
    try {
      const snapshot = await getDocs(query(collection(db, 'users'), where('role', '==', 'teacher')));
      const next = snapshot.docs
        .map((item) => {
          const data = item.data() as Record<string, unknown>;
          if (!isActiveTeacherStatus(data.status) || data.isDeleted || data.archivedAt || data.deletedAt) return null;
          return { id: item.id, name: normalizeText(data.name || data.displayName || data.email) || 'Teacher' };
        })
        .filter((item): item is TeacherOption => Boolean(item))
        .sort((a, b) => a.name.localeCompare(b.name));
      setTeachers(next);
      setTeachersLoaded(true);
    } catch (error: any) {
      toast({ title: 'Could not load teachers', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally {
      setTeachersLoading(false);
    }
  }, [teachersLoaded, teachersLoading, toast]);

  const rows = useMemo<SimpleRow[]>(() => {
    const activeLeads = leads.filter((lead) => !isArchived(lead));
    const activeDemos = demos.filter((demo) => !isArchived(demo));
    const leadById = new Map(activeLeads.map((lead) => [lead.id, lead]));
    const identityToRealLeadIds = new Map<string, string[]>();

    activeLeads.forEach((lead) => {
      if (isSyntheticLeadId(lead.id)) return;
      const identity = buildLeadDemoUiIdentity(lead.primaryPhone || lead.whatsappNumber || lead.phoneNormalized, lead.childName);
      if (!identity) return;
      identityToRealLeadIds.set(identity, [...(identityToRealLeadIds.get(identity) || []), lead.id]);
    });

    const uniqueRealLeadForIdentity = (identity: string | null): string | null => {
      if (!identity) return null;
      const ids = identityToRealLeadIds.get(identity) || [];
      if (ids.length === 1) return ids[0];
      const canonical = ids.filter((id) => leadById.get(id)?.dedupeCanonicalLeadId === id);
      return canonical.length === 1 ? canonical[0] : null;
    };

    const effectiveLeadIdForDemo = new Map<string, string>();
    activeDemos.forEach((demo) => {
      const explicitLeadId = normalizeText(demo.leadId);
      if (explicitLeadId && !isSyntheticLeadId(explicitLeadId) && leadById.has(explicitLeadId)) {
        effectiveLeadIdForDemo.set(demo.id, explicitLeadId);
        return;
      }
      const explicitLead = explicitLeadId ? leadById.get(explicitLeadId) : undefined;
      const identityPhone = normalizeText(explicitLead?.primaryPhone || explicitLead?.whatsappNumber || explicitLead?.phoneNormalized) || demoPhones[demo.id];
      const recoveredLeadId = uniqueRealLeadForIdentity(buildLeadDemoUiIdentity(identityPhone, demo.childName));
      if (recoveredLeadId) effectiveLeadIdForDemo.set(demo.id, recoveredLeadId);
      else if (explicitLeadId && leadById.has(explicitLeadId)) effectiveLeadIdForDemo.set(demo.id, explicitLeadId);
    });

    const demoByLeadId = new Map<string, DemoSession>();
    activeDemos.forEach((demo) => {
      const effectiveLeadId = effectiveLeadIdForDemo.get(demo.id);
      if (!effectiveLeadId) return;
      const current = demoByLeadId.get(effectiveLeadId);
      if (!current || toMs(demo.lastUpdatedAt || demo.createdAt) > toMs(current.lastUpdatedAt || current.createdAt)) {
        demoByLeadId.set(effectiveLeadId, demo);
      }
    });

    const buildRow = (lead: LeadRecord | null, demo: DemoSession | null, id: string): SimpleRow => {
      const demoStatus = demo ? normalizeDemoStatus(demo.status) : '';
      const followUpAtMs = (demo ? parseAdminFollowUpDateIstMs(demo.followUpDate) : 0) || toMs(lead?.nextFollowUpAt);
      const originalEnquiryAtMs = lead
        ? leadReceivedAtMillis(lead as unknown as Record<string, unknown>)
        : toMs(demo?.createdAt);
      const returningEnquiry = Boolean(lead && isReturningWebsiteEnquiryInRange(
        lead as unknown as Record<string, unknown>,
        serverDateRange.fromMs,
        serverDateRange.toMs,
      ));
      const createdAtMs = returningEnquiry && lead
        ? leadLatestInquiryAtMillis(lead as unknown as Record<string, unknown>)
        : originalEnquiryAtMs || toMs(lead?.updatedAt) || toMs(demo?.lastUpdatedAt);
      const workflow = { leadStatus: lead?.status, demoStatus, conversionStatus: demo?.conversionStatus, hasDemo: Boolean(demo), hasFollowUp: followUpAtMs > 0, classFormatPreference: lead?.classFormatPreference };
      const attributionDisplay = buildLeadAttributionDisplay(lead || { source: demo?.source });
      const row = {
        id, lead, demo,
        // Re-show an existing parent in Open for this day's enquiry, without
        // changing stored demo, teacher assignment or enrolment decisions.
        bucket: returningEnquiry ? 'open' : resolveSimpleLeadBucket(workflow),
        parentName: normalizeText(demo?.parentName || lead?.parentName) || '—',
        childName: normalizeText(demo?.childName || lead?.childName) || '—',
        parentPhone: normalizeText(lead?.primaryPhone || lead?.whatsappNumber || lead?.phoneNormalized || (demo ? demoPhones[demo.id] : '')) || '—',
        course: normalizeText(demo?.courseInterested || lead?.programInterest) || formatTrack(lead?.interestTrack) || '—',
        source: normalizeText(demo?.source || lead?.source) || '—',
        acquisitionLabel: attributionDisplay.acquisitionLabel,
        contentInfluenceLabel: attributionDisplay.contentInfluenceLabel,
        attributionDetail: attributionDisplay.detailLabel,
        teacherName: normalizeText(demo?.assignedTeacherName) || (demo?.assignedTeacherId ? 'Assigned teacher' : '—'),
        createdAtMs,
        originalEnquiryAtMs,
        returningEnquiry,
        updatedAtMs: Math.max(toMs(lead?.updatedAt || lead?.createdAt), toMs(demo?.lastUpdatedAt || demo?.createdAt)),
        followUpAtMs,
        statusLabel: returningEnquiry ? 'Returning enquiry · Needs review' : resolveSimpleStatusLabel(workflow),
        classFormatPreference: normalizeText(lead?.classFormatPreference) || 'one_to_one',
        contactPreference: resolveEnquiryContactPreference(lead),
      };
      return {
        ...row,
        triage: resolveLeadTriage({
          parentName: row.parentName,
          parentPhone: row.parentPhone,
          childName: row.childName,
          childAge: lead?.childAgeBand === '13+' ? '13+' : lead?.childAge ?? demo?.childAge,
          course: row.course,
          mainConcern: lead?.mainConcern,
          source: row.source,
          urgency: lead?.urgency,
        }),
      };
    };

    const next: SimpleRow[] = [];
    activeLeads.forEach((lead) => {
      if (isSyntheticLeadId(lead.id)) {
        const demoId = normalizeText(lead.demoSessionId) || lead.id.slice('demo_'.length);
        const effectiveLeadId = effectiveLeadIdForDemo.get(demoId);
        if (effectiveLeadId && effectiveLeadId !== lead.id) return;
      }
      next.push(buildRow(lead, demoByLeadId.get(lead.id) || null, `lead_${lead.id}`));
    });
    activeDemos.forEach((demo) => {
      const effectiveLeadId = effectiveLeadIdForDemo.get(demo.id);
      if (effectiveLeadId && leadById.has(effectiveLeadId)) return;
      next.push(buildRow(null, demo, `demo_${demo.id}`));
    });

    // One visible workflow row per exact phone-digits + child identity. This removes
    // stale duplicate lead documents from the operational tiles without guessing that
    // a different phone number (including a mistyped/double country code) is the same lead.
    const bucketRank: Record<SimpleLeadBucket, number> = {
      open: 1,
      in_progress: 2,
      admin_review: 3,
      closed: 4,
    };
    const distinct = new Map<string, SimpleRow>();
    next.forEach((row) => {
      const identity = buildLeadDemoUiIdentity(row.parentPhone, row.childName) || `row:${row.id}`;
      const current = distinct.get(identity);
      if (!current) {
        distinct.set(identity, row);
        return;
      }
      const currentDemoFreshness = current.demo
        ? toMs(current.demo.lastUpdatedAt || current.demo.createdAt)
        : 0;
      const nextDemoFreshness = row.demo
        ? toMs(row.demo.lastUpdatedAt || row.demo.createdAt)
        : 0;
      const currentFreshness = Math.max(current.updatedAtMs, current.createdAtMs);
      const nextFreshness = Math.max(row.updatedAtMs, row.createdAtMs);
      const eitherHasDemo = Boolean(current.demo || row.demo);
      const shouldReplace = eitherHasDemo
        ? (
            nextDemoFreshness > currentDemoFreshness ||
            (
              nextDemoFreshness === currentDemoFreshness &&
              (
                bucketRank[row.bucket] > bucketRank[current.bucket] ||
                (
                  bucketRank[row.bucket] === bucketRank[current.bucket] &&
                  nextFreshness > currentFreshness
                )
              )
            )
          )
        : (
            nextFreshness > currentFreshness ||
            (
              nextFreshness === currentFreshness &&
              bucketRank[row.bucket] > bucketRank[current.bucket]
            )
          );
      if (shouldReplace) distinct.set(identity, row);
    });
    return Array.from(distinct.values());
  }, [demoPhones, demos, leads, serverDateRange.fromMs, serverDateRange.toMs]);

  const monthOptions = useMemo(() => buildRecentMonthOptions(), []);

  const filteredRows = useMemo(() => {
    const needle = search.trim().toLowerCase();
    if (!needle) return rows;
    return rows.filter((row) =>
      [
        row.parentName,
        row.childName,
        row.parentPhone,
        row.course,
        row.classFormatPreference,
        row.triage.statedUrgency,
        row.triage.detailGaps.join(' '),
        row.source,
        row.acquisitionLabel,
        row.contentInfluenceLabel,
        row.attributionDetail,
        row.teacherName,
        row.statusLabel,
      ]
        .join(' ')
        .toLowerCase()
        .includes(needle));
  }, [rows, search]);

  const dateFiltersActive = appliedRange.monthFilter !== 'all';
  const textSearchActive = Boolean(search.trim());
  const filtersActive = Boolean(
    textSearchActive ||
    monthFilter !== 'today' ||
    dateFrom ||
    dateTo ||
    appliedRange.monthFilter !== 'today' ||
    appliedRange.dateFrom ||
    appliedRange.dateTo
  );

  const actionForRow = (row: SimpleRow): SimpleLeadAction => resolveSimpleLeadAction({
    leadStatus: row.lead?.status,
    demoStatus: row.demo ? normalizeDemoStatus(row.demo.status) : '',
    conversionStatus: row.demo?.conversionStatus,
    hasDemo: Boolean(row.demo),
    hasFollowUp: row.followUpAtMs > 0,
    classFormatPreference: row.lead?.classFormatPreference,
  });

  const stageCounts = useMemo(() => {
    const counts: Record<SimpleLeadBucket, number> = {
      open: 0,
      in_progress: 0,
      admin_review: 0,
      closed: 0,
    };
    rows.forEach((row) => { counts[row.bucket] += 1; });
    return counts;
  }, [rows]);

  const todayFollowUpKey = todayDateInputIST();
  const dueTodayCount = filteredRows.filter((row) => isAdminFollowUpDue(row, todayFollowUpKey)).length;
  const needsDetailsCount = filteredRows.filter((row) => row.bucket === 'open' && row.triage.detailGaps.length > 0).length;

  const sortedRows = useMemo(() => {
    const list = filteredRows.filter((row) =>
      row.bucket === bucket &&
      (!dueTodayOnly || isAdminFollowUpDue(row, todayFollowUpKey)) &&
      (bucket !== 'open' || !needsDetailsOnly || row.triage.detailGaps.length > 0));
    const rank: Record<SimpleLeadAction, number> = { review_outcome: 0, follow_up_lead: 1, assign_teacher: 1, wait_teacher: 3, view_outcome: 4 };
    return [...list].sort((a, b) => {
      if (bucket === 'open') {
        if (prioritiseParentTiming) {
          const urgencyDiff = a.triage.urgencyRank - b.triage.urgencyRank;
          if (urgencyDiff !== 0) return urgencyDiff;
        }
        return b.createdAtMs - a.createdAtMs;
      }
      if (bucket === 'closed') return b.updatedAtMs - a.updatedAtMs;
      if (bucket === 'admin_review') {
        const dueDiff = compareDueAdminFollowUps(a, b, todayFollowUpKey);
        if (dueDiff !== 0) return dueDiff;
      }
      const actionDiff = rank[actionForRow(a)] - rank[actionForRow(b)];
      if (actionDiff !== 0) return actionDiff;
      if (a.followUpAtMs && b.followUpAtMs) return a.followUpAtMs - b.followUpAtMs;
      return b.updatedAtMs - a.updatedAtMs;
    });
  }, [bucket, dueTodayOnly, filteredRows, needsDetailsOnly, prioritiseParentTiming, todayFollowUpKey]);

  const currentTotal = sortedRows.length;
  const totalPages = pageSize === 'all' ? 1 : Math.max(1, Math.ceil(currentTotal / pageSize));
  const pageNumber = Math.min(pageIndex + 1, totalPages);
  const visibleRows = useMemo(() => {
    if (pageSize === 'all') return sortedRows;
    const start = (pageNumber - 1) * pageSize;
    return sortedRows.slice(start, start + pageSize);
  }, [pageNumber, pageSize, sortedRows]);

  useEffect(() => {
    setPageIndex(0);
  }, [bucket, dueTodayOnly, needsDetailsOnly, prioritiseParentTiming, appliedRange.dateFrom, appliedRange.dateTo, appliedRange.monthFilter, pageSize, search]);

  const previousPage = () => setPageIndex((current) => Math.max(0, current - 1));
  const nextPage = () => setPageIndex((current) => Math.min(totalPages - 1, current + 1));
  const hasPrevious = pageNumber > 1;
  const hasNext = pageNumber < totalPages;

  const applyFilters = () => {
    const nextMonthFilter = monthFilter === 'custom' && !dateFrom && !dateTo ? 'today' : monthFilter;
    const nextDateFrom = nextMonthFilter === 'custom' ? dateFrom : '';
    const nextDateTo = nextMonthFilter === 'custom' ? dateTo : '';
    const fromMs = dateBoundaryMs(nextDateFrom);
    const toMs = dateBoundaryMs(nextDateTo, true);

    if (fromMs && toMs && fromMs > toMs) {
      toast({
        title: 'Check enquiry dates',
        description: 'The From date must be on or before the To date.',
        variant: 'destructive',
      });
      return;
    }

    const unchanged =
      appliedRange.monthFilter === nextMonthFilter &&
      appliedRange.dateFrom === nextDateFrom &&
      appliedRange.dateTo === nextDateTo;

    setAppliedRange({
      monthFilter: nextMonthFilter,
      dateFrom: nextDateFrom,
      dateTo: nextDateTo,
    });
    setPageIndex(0);

    // A deliberate second click on the same filter still forces a fresh server read.
    if (unchanged) reloadPage(true);
  };

  const clearFilters = () => {
    setDueTodayOnly(false);
    setSearch('');
    setMonthFilter('today');
    setDateFrom('');
    setDateTo('');
    setAppliedRange({ monthFilter: 'today', dateFrom: '', dateTo: '' });
  };

  const selectMonth = (value: string) => {
    setMonthFilter(value);
    setDateFrom('');
    setDateTo('');
  };

  const updateDateFrom = (value: string) => {
    setDateFrom(value);
    setMonthFilter(value || dateTo ? 'custom' : 'today');
  };

  const updateDateTo = (value: string) => {
    setDateTo(value);
    setMonthFilter(value || dateFrom ? 'custom' : 'today');
  };

  const openAssign = async (row: SimpleRow) => {
    if (retryingLeadId || assignSaving) return;
    let demo = row.demo;
    if (!demo) {
      // Existing unresolved enquiries are repaired only on an explicit admin action.
      // No page-load backfill or unguarded client-side Firestore write is permitted.
      const leadId = row.lead?.id;
      if (!leadId) {
        toast({ title: 'Cannot assign yet', description: 'The enquiry has no canonical lead record.', variant: 'destructive' });
        return;
      }
      setRetryingLeadId(leadId);
      try {
        const result = await adminRetryLeadDemoRequest(leadId);
        const demoSnap = await getDoc(doc(db, 'demoSessions', result.demoId));
        if (!demoSnap.exists()) throw new Error('The demo request was linked but cannot be loaded. Refresh and retry.');
        demo = { id: demoSnap.id, ...demoSnap.data() } as DemoSession;
        if (!['open', 'assigned'].includes(normalizeDemoStatus(demo.status))) {
          throw new Error('This demo is no longer open for assignment. Review its current status.');
        }
        reloadPage();
      } catch (error: any) {
        toast({ title: 'Cannot prepare demo request', description: error?.message || 'Please review lead identity and demo ownership.', variant: 'destructive' });
        return;
      } finally {
        setRetryingLeadId(null);
      }
    }
    setAssignRow({ ...row, demo });
    setAssignTeacherId(demo.assignedTeacherId || '');
    setAssignAssessmentFormat(demo.assessmentFormat || (demo.leadType === '1:1' ? 'one_to_one' : demo.leadType === 'Group Class' ? 'small_group' : ''));
    void loadTeachersIfNeeded();
  };

  const submitAssign = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!assignRow?.demo || !assignTeacherId || !assignAssessmentFormat) return;
    const teacher = teachers.find((item) => item.id === assignTeacherId);
    if (!teacher) return;
    setAssignSaving(true);
    try {
      await reassignDemoSession({ demoId: assignRow.demo.id, assignedTeacherId: teacher.id, assignedTeacherName: teacher.name, assessmentFormat: assignAssessmentFormat });
      const wasAssigned = rowTeacherWasAssigned(assignRow);
      setAssignRow(null);
      refreshWorkflowSoon();
      toast({ title: wasAssigned ? 'Teacher reassigned' : 'Teacher assigned', description: 'The demo ownership state updates automatically.' });
    } catch (error: any) {
      toast({ title: 'Could not assign teacher', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally { setAssignSaving(false); }
  };

  const openOutcome = (row: SimpleRow) => {
    if (!row.demo) return;
    setOutcomeRow(row);
    setOutcomeForm({
      conversionStatus: row.demo.conversionStatus || 'none',
      followUpDate: row.demo.followUpDate || '',
      recommendedCourse: row.demo.recommendedCourse || row.course || '',
      recommendedFrequency: row.demo.recommendedFrequency || '',
      feeDiscussed: row.demo.feeDiscussed || '',
      reason: row.demo.admissionNotConfirmedReason || '',
    });
  };

  const submitOutcome = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!outcomeRow?.demo || outcomeForm.conversionStatus === 'none') return;
    const conversionStatus = outcomeForm.conversionStatus as DemoConversionStatus;
    const needsFollowUp = isSimpleFollowUpDecision(conversionStatus);
    if (needsFollowUp && !outcomeForm.followUpDate) { toast({ title: 'Follow-up date required', variant: 'destructive' }); return; }
    if (simpleOutcomeNeedsReason(conversionStatus) && !outcomeForm.reason.trim()) { toast({ title: 'Add a short closing reason', variant: 'destructive' }); return; }
    setOutcomeSaving(true);
    try {
      await updateDemoConversion({
        demoId: outcomeRow.demo.id,
        conversionStatus,
        recommendedCourse: outcomeForm.recommendedCourse.trim() || null,
        recommendedFrequency: outcomeForm.recommendedFrequency.trim() || null,
        feeDiscussed: outcomeForm.feeDiscussed.trim() || null,
        followUpDate: needsFollowUp ? outcomeForm.followUpDate : null,
        admissionNotConfirmedReason: outcomeForm.reason.trim() || null,
      });
      const closesLead = ['enrolled', 'not_interested', 'wrong_fit', 'no_response'].includes(conversionStatus);
      setOutcomeRow(null);
      refreshWorkflowSoon();
      toast({ title: closesLead ? 'Lead closed' : 'Admin follow-up saved', description: closesLead ? 'The final decision moves this lead to Closed automatically.' : 'This lead remains in Admin Review until a final decision is saved.' });
    } catch (error: any) {
      toast({ title: 'Could not save decision', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally { setOutcomeSaving(false); }
  };

  const openEdit = (row: SimpleRow) => {
    setEditRow(row);
    setEditForm({
      parentName: row.parentName === '—' ? '' : row.parentName,
      parentPhone: row.parentPhone === '—' ? '' : row.parentPhone,
      parentEmail: row.lead?.parentEmail || '',
      childName: row.childName === '—' ? '' : row.childName,
      childAge: typeof row.demo?.childAge === 'number' ? String(row.demo.childAge) : typeof row.lead?.childAge === 'number' ? String(row.lead.childAge) : '',
      childGrade: normalizeText(row.demo?.childGrade || row.lead?.childGrade),
      course: row.course === '—' ? '' : row.course,
      source: row.source === '—' ? 'Manual' : row.source,
      preferredTimingText: normalizeText(row.demo?.preferredDateTimeText || row.lead?.preferredTimingText),
      timezone: normalizeText(row.demo?.timezone || row.lead?.timezone) || 'IST',
      notes: normalizeText(row.demo?.adminNotes || row.lead?.notes),
    });
  };

  const submitEdit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!editRow) return;
    if (!editForm.parentName.trim() || !editForm.parentPhone.trim() || !editForm.childName.trim() || !editForm.course.trim()) {
      toast({ title: 'Required details missing', description: 'Parent name, phone, child name and course are required.', variant: 'destructive' }); return;
    }
    const ageText = editForm.childAge.trim();
    const childAge = ageText ? Number(ageText) : null;
    if (ageText && (!Number.isFinite(childAge) || Number(childAge) < 0)) { toast({ title: 'Enter a valid child age', variant: 'destructive' }); return; }
    setEditSaving(true);
    try {
      await adminUpdateLeadWorkflowRecord({
        leadId: editRow.lead?.id || null, demoId: editRow.demo?.id || null,
        parentName: editForm.parentName.trim(), parentPhone: editForm.parentPhone.trim(), parentEmail: editForm.parentEmail.trim() || null,
        childName: editForm.childName.trim(), childAge, childGrade: editForm.childGrade.trim() || null,
        course: editForm.course.trim(), source: editForm.source.trim() || null,
        preferredTimingText: editForm.preferredTimingText.trim() || null, timezone: editForm.timezone.trim() || null, notes: editForm.notes.trim() || null,
      });
      setEditRow(null);
      reloadPage();
      toast({ title: 'Lead updated', description: 'The lead and linked demo details are now in sync.' });
    } catch (error: any) {
      toast({ title: 'Could not update lead', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally { setEditSaving(false); }
  };

  const deleteRow = async (row: SimpleRow) => {
    if (deletingRowId) return;
    if (!window.confirm(`Delete ${row.parentName} / ${row.childName} from Leads & Enquiries?\n\nThis removes the record from the active workflow. Demo audit and financial history are preserved.`)) return;
    setDeletingRowId(row.id);
    try {
      await adminDeleteLeadWorkflowRecord({ leadId: row.lead?.id || null, demoId: row.demo?.id || null });
      reloadPage();
      toast({ title: 'Lead deleted', description: 'The record was removed from the active leads workflow.' });
    } catch (error: any) {
      toast({ title: 'Could not delete lead', description: error?.message || 'Please try again.', variant: 'destructive' });
    } finally { setDeletingRowId(null); }
  };

  const renderAction = (row: SimpleRow) => {
    // A returning enquiry is a fresh staff task, not permission to create a
    // second demo or alter an already completed enrolment.
    if (row.returningEnquiry) {
      return <Button size="sm" variant="outline" onClick={() => openEdit(row)}>Review new enquiry</Button>;
    }
    const action = actionForRow(row);
    if (action === 'assign_teacher') return <Button size="sm" disabled={Boolean(retryingLeadId)} onClick={() => void openAssign(row)}>{retryingLeadId && retryingLeadId === row.lead?.id ? 'Preparing demo…' : 'Assign teacher'}</Button>;
    if (action === 'wait_teacher') return <Badge variant="outline" className="px-3 py-2">With teacher</Badge>;
    if (action === 'follow_up_lead') return <Button size="sm" variant="outline" onClick={() => openEdit(row)}>{row.classFormatPreference === 'small_group' || row.classFormatPreference === 'unsure' ? 'Review enquiry' : 'Open details'}</Button>;
    if (action === 'review_outcome') return <Button size="sm" onClick={() => openOutcome(row)}>{isSimpleFollowUpDecision(row.demo?.conversionStatus) ? 'Update follow-up' : 'Review & update'}</Button>;
    return <Button size="sm" variant="outline" onClick={() => openOutcome(row)}>View outcome</Button>;
  };

  if (view === 'demos') {
    return <div className="space-y-3">
      <Card className="flex flex-wrap items-center justify-between gap-3 p-4">
        <div><p className="font-semibold text-slate-900">Legacy / bulk tools</p><p className="text-sm text-slate-500">Reserved for exceptional corrections, exports and old-data maintenance.</p></div>
        <Button variant="outline" onClick={() => onViewChange?.('leads')}>Back to Leads & Enquiries</Button>
      </Card>
      <LegacyLeadsInquiriesWorkspace view="leads" />
    </div>;
  }

  const loading = leadsLoading || !demosLoaded;
  const pageLabel = `Page ${pageNumber} of ${totalPages}`;
  const listSummary = loading
    ? 'Checking workflow…'
    : textSearchActive
      ? `${currentTotal} text match${currentTotal === 1 ? '' : 'es'} · ${pageLabel}`
      : pageSize === 'all'
        ? `${currentTotal} distinct lead${currentTotal === 1 ? '' : 's'}`
        : `Showing ${visibleRows.length} of ${currentTotal} · ${pageLabel}`;

  return <div className="space-y-4">
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div><h1 className="text-xl font-bold text-slate-950">Leads & Enquiries</h1><p className="mt-1 text-sm text-slate-600">Open → With Teacher → Admin Review → Closed.</p></div>
        <Button variant="outline" className="gap-2" onClick={() => onViewChange?.('demos')}><Settings2 className="h-4 w-4" /> Legacy / bulk tools</Button>
      </div>
      <div className="mt-5 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
        <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-4 text-left text-slate-950">
          <div className="flex items-center justify-between gap-3"><div className="font-semibold">Total Leads</div><span className="text-2xl font-bold">{loading ? '—' : rows.length}</span></div>
          <p className="mt-2 text-sm text-slate-600">Unique parent + child with an enquiry in this range (including returning parents once)</p>
        </div>
        {(['open', 'in_progress', 'admin_review', 'closed'] as SimpleLeadBucket[]).map((item) => {
          const meta = bucketMeta[item]; const Icon = meta.icon;
          return <button key={item} type="button" onClick={() => { setBucket(item); setDueTodayOnly(false); }} className={`rounded-xl border p-4 text-left transition ${meta.accent} ${bucket === item ? 'ring-2 ring-slate-900/10 shadow-sm' : 'hover:shadow-sm'}`}>
            <div className="flex items-center justify-between gap-3"><div className="flex items-center gap-2 font-semibold"><Icon className="h-5 w-5" />{meta.title}</div><span className="text-2xl font-bold">{loading ? '—' : stageCounts[item]}</span></div>
            <p className="mt-2 text-sm opacity-75">{meta.subtitle}</p>
          </button>;
        })}
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button
          type="button"
          size="sm"
          variant={dueTodayOnly ? 'default' : 'outline'}
          aria-pressed={dueTodayOnly}
          onClick={() => {
            setBucket('admin_review');
            setDueTodayOnly((current) => !current);
          }}
        >
          Follow-ups due today ({loading ? '…' : dueTodayCount})
        </Button>
        {bucket === 'open' && (
          <>
            <Button
              type="button"
              size="sm"
              variant={prioritiseParentTiming ? 'default' : 'outline'}
              aria-pressed={prioritiseParentTiming}
              onClick={() => setPrioritiseParentTiming((current) => !current)}
            >
              Prioritise stated timing
            </Button>
            <Button
              type="button"
              size="sm"
              variant={needsDetailsOnly ? 'default' : 'outline'}
              aria-pressed={needsDetailsOnly}
              onClick={() => setNeedsDetailsOnly((current) => !current)}
            >
              Needs details ({loading ? '…' : needsDetailsCount})
            </Button>
            <p className="text-xs text-slate-500">
              Timing is stated by the parent, not verified intent. Needs details highlights missing or unclear information; neither control sends messages or changes lead records.
            </p>
          </>
        )}
        <p className="text-xs text-slate-500">
          Scheduled Admin Review follow-ups due by today (IST) within the selected enquiry period only.
          Due follow-ups appear first, earliest date first. This is not a complete backlog or proof of parent contact.
        </p>
      </div>
    </Card>

    <Card className="p-4"><div className="grid gap-3 lg:grid-cols-[minmax(260px,1fr)_180px_160px_160px_auto_auto] lg:items-end">
      <div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><Input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search parent, child, phone, course, teacher or attribution" className="pl-9" /></div>
      <div><Label className="mb-1 block text-xs text-slate-500">Enquiry period</Label><Select value={monthFilter} onValueChange={selectMonth}><SelectTrigger aria-label="Filter by enquiry period"><SelectValue placeholder="Today" /></SelectTrigger><SelectContent><SelectItem value="today">Today</SelectItem><SelectItem value="all">All months</SelectItem>{monthOptions.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select></div>
      <div><Label htmlFor="lead-date-from" className="mb-1 block text-xs text-slate-500">Enquiry from</Label><Input id="lead-date-from" type="date" value={dateFrom} onChange={(event) => updateDateFrom(event.target.value)} /></div>
      <div><Label htmlFor="lead-date-to" className="mb-1 block text-xs text-slate-500">Enquiry to</Label><Input id="lead-date-to" type="date" value={dateTo} onChange={(event) => updateDateTo(event.target.value)} /></div>
      <Button type="button" onClick={applyFilters} disabled={leadsLoading}>{leadsLoading ? 'Applying…' : 'Apply filter'}</Button>
      <Button type="button" variant="outline" onClick={clearFilters} disabled={!filtersActive}>Clear</Button>
    </div><p className="mt-3 text-xs text-slate-500">The workspace opens on Today and fetches only that enquiry range. Choose a month, All months, or custom dates, then select Apply filter to fetch that range. Clearing both custom dates returns to Today. Counts are distinct by exact phone digits + child name, and every workflow tile is derived from the same reconciled rows. A returning website enquiry on another IST date appears as a new task in Open, without a duplicate lead or any change to first-touch attribution. Same-day repeat submissions show once.</p></Card>

    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
        <div><h2 className="font-semibold text-slate-950">{bucketMeta[bucket].title}</h2><p className="text-sm text-slate-500">{listSummary}</p></div>
        {!loading && <p className="text-xs font-medium text-slate-500">{bucketGuidance[bucket]}</p>}
      </div>
      {loading ? <div className="p-8 text-center text-sm text-slate-500">Loading this page and demo ownership…</div> : <>
        {visibleRows.length === 0 ? <div className="p-8 text-center"><CheckCircle2 className="mx-auto h-8 w-8 text-slate-300" /><p className="mt-2 font-medium text-slate-700">Nothing here right now.</p>{dateFiltersActive ? <p className="mt-1 text-xs text-slate-500">No leads were found in the selected month or date range.</p> : textSearchActive ? <p className="mt-1 text-xs text-slate-500">Try clearing the text search or move to another page.</p> : null}</div> : <div className="divide-y">{visibleRows.map((row) => <div key={row.id} className="grid gap-3 px-4 py-4 lg:grid-cols-[1.35fr_1fr_1fr_1fr_auto] lg:items-center">
          <div><div className="font-semibold text-slate-950">{row.parentName}</div><div className="text-sm text-slate-600">{row.childName} · {row.parentPhone}</div></div>
          <div>
            <div className="text-sm font-medium text-slate-800">{row.course}</div>
            <div className="text-xs font-semibold text-orange-700">{row.classFormatPreference === 'small_group' ? 'Small-group interest · Awaiting match' : row.classFormatPreference === 'unsure' ? 'Format guidance requested' : 'Premium one-to-one'}</div>
            {row.contactPreference && (
              <div className="mt-1 text-xs font-semibold text-sky-800">Parent requested: {labelEnquiryContactPreference(row.contactPreference)}</div>
            )}
            {row.bucket === 'open' && row.triage.statedUrgency && (
              <div className="mt-1 text-xs font-medium text-slate-700">Parent-stated timing: {row.triage.statedUrgency}</div>
            )}
            {row.bucket === 'open' && row.triage.needsCourseGuidance && (
              <div className="mt-1 text-xs text-slate-600">Learning goal: parent needs guidance</div>
            )}
            <div className="text-xs text-slate-500">{row.source}</div>
            <div className="mt-1 text-xs font-semibold text-slate-700">{row.acquisitionLabel}</div>
            {row.contentInfluenceLabel && (
              <div
                className="mt-0.5 max-w-[260px] truncate text-xs text-slate-500"
                title={row.attributionDetail || row.contentInfluenceLabel}
              >
                {row.contentInfluenceLabel}
              </div>
            )}
          </div>
          <div><div className="text-sm font-medium text-slate-800">{row.teacherName}</div><div className="text-xs text-slate-500">Teacher</div></div>
          <div>
            {row.returningEnquiry ? <Badge className="mb-1 bg-blue-100 text-blue-900 hover:bg-blue-100">New enquiry · Returning parent</Badge> : null}
            <Badge variant="outline">{row.statusLabel}</Badge>
            {row.bucket === 'admin_review' && row.demo && (
              <div className="mt-1 text-xs text-slate-600">
                Demo: {resolveRecordedDemoOutcome(normalizeDemoStatus(row.demo.status), row.demo.outcome)}
              </div>
            )}
            {row.bucket === 'open' && row.triage.detailGaps.length > 0 && (
              <div className="mt-1 max-w-[220px] text-[11px] text-amber-800" title={row.triage.detailGaps.join(', ')}>
                Check details: {row.triage.detailGaps.slice(0, 2).join(', ')}{row.triage.detailGaps.length > 2 ? ` +${row.triage.detailGaps.length - 2} more` : ''}
              </div>
            )}
            <div className="mt-1 text-xs font-medium text-slate-600">Enquired {formatUpdated(row.createdAtMs)}</div>
            {row.returningEnquiry ? (
              <div className="text-[11px] text-slate-500">
                Previous enquiry {formatUpdated(row.originalEnquiryAtMs)} · Existing history retained
              </div>
            ) : null}
            {row.updatedAtMs > row.createdAtMs + 60_000 && <div className="text-[11px] text-slate-400">Updated {formatUpdated(row.updatedAtMs)}</div>}
            {row.followUpAtMs > 0 && <div className={`text-[11px] ${isAdminFollowUpDue(row, todayFollowUpKey) ? 'font-semibold text-amber-800' : 'text-slate-500'}`}>{isAdminFollowUpDue(row, todayFollowUpKey) ? 'Follow-up due' : 'Follow-up'} {formatFollowUp(row.followUpAtMs)}</div>}
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {row.parentPhone !== '—' && row.contactPreference !== 'phone' && <Button size="sm" variant="ghost" className="gap-1" title="Open WhatsApp; this does not confirm a sent or received message" onClick={() => window.open(buildWhatsAppUrl(row.parentPhone), '_blank', 'noopener,noreferrer')}><MessageCircle className="h-4 w-4" /> Open WhatsApp</Button>}
            {row.parentPhone !== '—' && row.contactPreference === 'phone' && (
              <a href={`tel:${row.parentPhone.replace(/[^+\d]/g, '')}`} className="inline-flex items-center rounded-lg border px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50">
                Call parent
              </a>
            )}
            {renderAction(row)}
            <LeadAdminToolsMenu row={row as any} deleting={deletingRowId === row.id} showQuickLogButton={row.bucket !== 'closed'} onEdit={() => openEdit(row)} onDelete={() => void deleteRow(row)} onReassign={() => void openAssign(row)} onOutcome={() => openOutcome(row)} onWorkflowChanged={refreshWorkflowSoon} />
          </div>
        </div>)}</div>}
        {currentTotal > 0 && <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50/60 px-4 py-3">
          <div className="flex items-center gap-2"><Label className="text-xs text-slate-500">Rows per page</Label><Select value={String(pageSize)} onValueChange={(value) => setPageSize(value === 'all' ? 'all' : Number(value) as LeadPageSize)}><SelectTrigger className="h-9 w-[130px] bg-white" aria-label="Rows per page"><SelectValue /></SelectTrigger><SelectContent>{LEAD_PAGE_SIZE_OPTIONS.map((size) => <SelectItem key={size} value={String(size)}>{size}</SelectItem>)}<SelectItem value="all">All ({currentTotal})</SelectItem></SelectContent></Select></div>
          <div className="flex items-center gap-2"><Button type="button" size="sm" variant="outline" onClick={previousPage} disabled={!hasPrevious || leadsLoading}>Previous</Button><span className="min-w-[92px] text-center text-xs font-medium text-slate-600">{pageLabel}</span><Button type="button" size="sm" variant="outline" onClick={nextPage} disabled={!hasNext || leadsLoading}>Next</Button></div>
        </div>}
      </>}
    </Card>

    <Dialog open={Boolean(assignRow)} onOpenChange={(open) => !open && setAssignRow(null)}><DialogContent className="max-w-md"><DialogHeader><DialogTitle>{assignRow && rowTeacherWasAssigned(assignRow) ? 'Reassign teacher' : 'Assign teacher'}</DialogTitle><DialogDescription>Teacher options load only when this dialog is opened; there is no background teacher listener. Choose the assessment delivery separately from the parent's class preference; no session is scheduled automatically.</DialogDescription></DialogHeader><form onSubmit={submitAssign} className="space-y-4"><div className="rounded-lg bg-slate-50 p-3 text-sm"><span className="font-semibold">{assignRow?.childName}</span> · {assignRow?.course}<div className="mt-1 text-xs text-slate-600">Parent preference: {assignRow?.classFormatPreference === 'small_group' ? 'Group classes' : assignRow?.classFormatPreference === 'unsure' ? 'Help me choose' : 'One-to-one classes'}</div></div><div><Label>Assessment delivery *</Label><Select value={assignAssessmentFormat} onValueChange={(value) => setAssignAssessmentFormat(value as 'one_to_one' | 'small_group')}><SelectTrigger className="mt-1"><SelectValue placeholder="Choose assessment delivery" /></SelectTrigger><SelectContent><SelectItem value="one_to_one">Individual assessment</SelectItem><SelectItem value="small_group">Small-group assessment</SelectItem></SelectContent></Select></div><div><Label>Teacher *</Label><Select value={assignTeacherId} onValueChange={setAssignTeacherId}><SelectTrigger className="mt-1"><SelectValue placeholder={teachersLoading ? 'Loading teachers…' : teachersLoaded ? 'Select active teacher' : 'Teacher list not loaded'} /></SelectTrigger><SelectContent>{teachers.map((teacher) => <SelectItem key={teacher.id} value={teacher.id}>{teacher.name}</SelectItem>)}</SelectContent></Select></div><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setAssignRow(null)}>Cancel</Button><Button type="submit" disabled={teachersLoading || !teachersLoaded || !assignTeacherId || !assignAssessmentFormat || assignSaving}>{assignSaving ? 'Saving…' : assignRow && rowTeacherWasAssigned(assignRow) ? 'Reassign teacher' : 'Assign teacher'}</Button></div></form></DialogContent></Dialog>

    <Dialog open={Boolean(outcomeRow)} onOpenChange={(open) => !open && setOutcomeRow(null)}><DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>{outcomeRow?.bucket === 'closed' ? 'Outcome' : 'Review teacher response & update'}</DialogTitle><DialogDescription>{outcomeRow?.bucket === 'closed' ? 'The final workflow decision is read-only here. Admin tools remain available from the row menu.' : 'Teacher completion is in Admin Review. Save a final decision to close, or a follow-up decision to keep it here.'}</DialogDescription></DialogHeader>
      {outcomeRow?.demo && (
        <div className="space-y-3 rounded-xl border bg-slate-50 p-4 text-sm">
          <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">Teacher response</div>
          <div className="grid gap-2 sm:grid-cols-2">
            <div><span className="text-slate-500">Recorded demo outcome:</span> {resolveRecordedDemoOutcome(normalizeDemoStatus(outcomeRow.demo.status), outcomeRow.demo.outcome)}</div>
            <div><span className="text-slate-500">Original enquiry course:</span> {outcomeRow.course}</div>
            <div className="break-words"><span className="text-slate-500">Remarks:</span> {outcomeRow.demo.teacherRemarks || 'Not submitted yet'}</div>
            <div className="break-words"><span className="text-slate-500">Recommendation:</span> {outcomeRow.demo.teacherRecommendation || 'Not recorded'}</div>
            <div><span className="text-slate-500">Next step:</span> {formatTrack(outcomeRow.demo.recommendedNextStep) || 'Not recorded'}</div>
          </div>
          <div className="border-t pt-3">
            <p className="text-xs font-semibold text-slate-700">Recorded learning observations</p>
            {[
              ['Overall level', outcomeRow.demo.childLevelObserved],
              ['Reading', outcomeRow.demo.readingLevel],
              ['Phonics', outcomeRow.demo.phonicsAwareness],
              ['Grammar', outcomeRow.demo.grammarEvaluation],
              ['Speaking confidence', outcomeRow.demo.speakingConfidence],
              ['Attention', outcomeRow.demo.attentionSpan],
              ['Parent goal', outcomeRow.demo.parentExpectation],
            ].some(([, value]) => Boolean(value)) ? (
              <dl className="mt-2 grid gap-2 sm:grid-cols-2">
                {[
                  ['Overall level', outcomeRow.demo.childLevelObserved],
                  ['Reading', outcomeRow.demo.readingLevel],
                  ['Phonics', outcomeRow.demo.phonicsAwareness],
                  ['Grammar', outcomeRow.demo.grammarEvaluation],
                  ['Speaking confidence', outcomeRow.demo.speakingConfidence],
                  ['Attention', outcomeRow.demo.attentionSpan],
                  ['Parent goal', outcomeRow.demo.parentExpectation],
                ].filter(([, value]) => Boolean(value)).map(([label, value]) => (
                  <div key={label}><dt className="text-xs text-slate-500">{label}</dt><dd>{formatTrack(value)}</dd></div>
                ))}
              </dl>
            ) : <p className="mt-1 text-xs text-slate-500">No learning observations recorded for this attempt.</p>}
          </div>
          <p className="text-xs leading-5 text-slate-600">Review the recorded outcome before deciding the next action. A completed workflow does not always mean an assessment was delivered. Fees discussed and an enrolment decision are not proof of payment.</p>
        </div>
      )}
      {outcomeRow?.bucket === 'closed' ? <div className="space-y-4"><div className="rounded-xl border p-4"><Badge>{outcomeRow.statusLabel}</Badge>{outcomeRow.demo?.admissionNotConfirmedReason && <p className="mt-3 text-sm text-slate-700">{outcomeRow.demo.admissionNotConfirmedReason}</p>}</div><div className="flex justify-end"><Button variant="outline" onClick={() => setOutcomeRow(null)}>Close</Button></div></div> : <form onSubmit={submitOutcome} className="space-y-4"><div><Label>Admin decision *</Label><Select value={outcomeForm.conversionStatus} onValueChange={(value) => setOutcomeForm((current) => ({ ...current, conversionStatus: value as DemoConversionStatus | 'none' }))}><SelectTrigger className="mt-1"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="none">Not decided</SelectItem>{OUTCOME_OPTIONS.map((option) => <SelectItem key={option.value} value={option.value}>{option.label}</SelectItem>)}</SelectContent></Select>{outcomeForm.conversionStatus !== 'none' && <p className="mt-1 text-xs text-slate-500">{OUTCOME_OPTIONS.find((item) => item.value === outcomeForm.conversionStatus)?.help}</p>}</div>
        {isSimpleFollowUpDecision(outcomeForm.conversionStatus) && <div><Label>Next follow-up date *</Label><Input type="date" className="mt-1" value={outcomeForm.followUpDate} onChange={(event) => setOutcomeForm((current) => ({ ...current, followUpDate: event.target.value }))} /></div>}
        <div className="grid gap-3 sm:grid-cols-2"><div><Label>Fee discussed</Label><Input className="mt-1" value={outcomeForm.feeDiscussed} onChange={(event) => setOutcomeForm((current) => ({ ...current, feeDiscussed: event.target.value }))} placeholder="Example: ₹4,800 / 12 classes" /></div><div><Label>Recommended course</Label><p className="mt-1 text-xs text-slate-500">If no recommendation is saved, the enquiry course is prefilled. Confirm the suitable course before saving.</p><Input className="mt-1" value={outcomeForm.recommendedCourse} onChange={(event) => setOutcomeForm((current) => ({ ...current, recommendedCourse: event.target.value }))} /></div><div><Label>Recommended frequency</Label><Input className="mt-1" value={outcomeForm.recommendedFrequency} onChange={(event) => setOutcomeForm((current) => ({ ...current, recommendedFrequency: event.target.value }))} placeholder="Example: 3 classes / week" /></div></div>
        <div>
          <Label>{simpleOutcomeNeedsReason(outcomeForm.conversionStatus) ? 'Reason / note *' : 'Reason / note'}</Label>
          <Textarea className="mt-1" value={outcomeForm.reason} onChange={(event) => setOutcomeForm((current) => ({ ...current, reason: event.target.value }))} placeholder="Add only what the next admin needs to know" />
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="mt-2"
            onClick={() => setOutcomeForm((current) => ({
              ...current,
              reason: current.reason.includes('Parent says fees are too high')
                ? current.reason
                : [current.reason.trim(), 'Parent says fees are too high.'].filter(Boolean).join(' '),
            }))}
          >
            Add pricing concern
          </Button>
          <p className="mt-1 text-xs text-slate-500">Records only the parent's stated objection; does not change the selected admission decision.</p>
        </div><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setOutcomeRow(null)}>Cancel</Button><Button type="submit" disabled={outcomeSaving || outcomeForm.conversionStatus === 'none'}>{outcomeSaving ? 'Saving…' : 'Save decision'}</Button></div></form>}
    </DialogContent></Dialog>

    <Dialog open={Boolean(editRow)} onOpenChange={(open) => !open && setEditRow(null)}><DialogContent className="max-h-[90vh] max-w-2xl overflow-y-auto"><DialogHeader><DialogTitle>Edit lead information</DialogTitle><DialogDescription>Update parent, child and enquiry details. Workflow status and teacher outcome are not changed here.</DialogDescription></DialogHeader><form onSubmit={submitEdit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2"><div><Label>Parent name *</Label><Input className="mt-1" value={editForm.parentName} onChange={(event) => setEditForm((current) => ({ ...current, parentName: event.target.value }))} /></div><div><Label>Parent phone *</Label><Input className="mt-1" value={editForm.parentPhone} onChange={(event) => setEditForm((current) => ({ ...current, parentPhone: event.target.value }))} /></div><div className="sm:col-span-2"><Label>Parent email</Label><Input type="email" className="mt-1" value={editForm.parentEmail} onChange={(event) => setEditForm((current) => ({ ...current, parentEmail: event.target.value }))} /></div></div>
      <div className="grid gap-3 sm:grid-cols-3"><div><Label>Child name *</Label><Input className="mt-1" value={editForm.childName} onChange={(event) => setEditForm((current) => ({ ...current, childName: event.target.value }))} /></div><div><Label>Child age</Label><Input inputMode="numeric" className="mt-1" value={editForm.childAge} onChange={(event) => setEditForm((current) => ({ ...current, childAge: event.target.value }))} /></div><div><Label>Child grade</Label><Input className="mt-1" value={editForm.childGrade} onChange={(event) => setEditForm((current) => ({ ...current, childGrade: event.target.value }))} /></div></div>
      <div className="grid gap-3 sm:grid-cols-2"><div><Label>Course *</Label><Input className="mt-1" value={editForm.course} onChange={(event) => setEditForm((current) => ({ ...current, course: event.target.value }))} /></div><div><Label>Source</Label><Input className="mt-1" value={editForm.source} onChange={(event) => setEditForm((current) => ({ ...current, source: event.target.value }))} /></div><div className="sm:col-span-2"><Label>Preferred timing</Label><Input className="mt-1" value={editForm.preferredTimingText} onChange={(event) => setEditForm((current) => ({ ...current, preferredTimingText: event.target.value }))} /></div><div><Label>Timezone</Label><Input className="mt-1" value={editForm.timezone} onChange={(event) => setEditForm((current) => ({ ...current, timezone: event.target.value }))} /></div></div>
      <div><Label>Admin notes</Label><Textarea className="mt-1" rows={4} value={editForm.notes} onChange={(event) => setEditForm((current) => ({ ...current, notes: event.target.value }))} /></div><div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => setEditRow(null)}>Cancel</Button><Button type="submit" disabled={editSaving}>{editSaving ? 'Saving…' : 'Save changes'}</Button></div>
    </form></DialogContent></Dialog>
  </div>;
}
