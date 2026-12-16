import { DAPODIK_INDICATORS } from '../data/initialData';
import {
  getUserRoles,
  type AppUser,
  type Assessment,
  type AssessmentCategory,
  type MonitoringFollowUpStatus,
} from '../types/simon';

const ADMIN_NOTE_MARKER = '\n[Catatan Admin]: ';
const FOLLOW_UP_STATUS_MARKER = '\n[Status Tindak Lanjut]: ';
const FOLLOW_UP_NOTES_MARKER = '\n[Tindak Lanjut]: ';
const FOLLOW_UP_RESPONSE_MARKER = '\n[Respon Tindak Lanjut]: ';

const ALL_MARKERS = [
  ADMIN_NOTE_MARKER,
  FOLLOW_UP_STATUS_MARKER,
  FOLLOW_UP_NOTES_MARKER,
  FOLLOW_UP_RESPONSE_MARKER,
] as const;

export function parseAssessmentNotes(rawNotes: string): {
  reporterNotes: string;
  adminNotes: string;
  followUpStatus: MonitoringFollowUpStatus;
  followUpNotes: string;
  followUpResponse: string;
} {
  if (!rawNotes) {
    return {
      reporterNotes: '',
      adminNotes: '',
      followUpStatus: 'Belum Ada',
      followUpNotes: '',
      followUpResponse: '',
    };
  }

  const normalized = rawNotes.startsWith('[') ? `\n${rawNotes}` : rawNotes;

  const findSectionPositions = () =>
    ALL_MARKERS.map((marker) => ({
      marker,
      idx: normalized.indexOf(marker),
    }))
      .filter((item) => item.idx !== -1)
      .sort((a, b) => a.idx - b.idx);

  const positions = findSectionPositions();
  if (positions.length === 0) {
    return {
      reporterNotes: rawNotes.trim(),
      adminNotes: '',
      followUpStatus: 'Belum Ada',
      followUpNotes: '',
      followUpResponse: '',
    };
  }

  const reporterNotes = normalized.slice(0, positions[0].idx).trim();
  const sectionValues: Record<string, string> = {};

  positions.forEach((pos, index) => {
    const start = pos.idx + pos.marker.length;
    const end =
      index + 1 < positions.length ? positions[index + 1].idx : normalized.length;
    sectionValues[pos.marker] = normalized.slice(start, end).trim();
  });

  const rawStatus = sectionValues[FOLLOW_UP_STATUS_MARKER] || '';
  const followUpStatus: MonitoringFollowUpStatus =
    rawStatus === 'Perlu Tindak Lanjut' ||
    rawStatus === 'Dalam Proses' ||
    rawStatus === 'Selesai'
      ? rawStatus
      : 'Belum Ada';

  return {
    reporterNotes,
    adminNotes: sectionValues[ADMIN_NOTE_MARKER] || '',
    followUpStatus,
    followUpNotes: sectionValues[FOLLOW_UP_NOTES_MARKER] || '',
    followUpResponse: sectionValues[FOLLOW_UP_RESPONSE_MARKER] || '',
  };
}

export function formatAssessmentNotes(
  reporterNotes: string,
  adminNotes: string,
  followUp?: {
    status?: MonitoringFollowUpStatus;
    notes?: string;
    response?: string;
  }
): string {
  const parts: string[] = [];
  const cleanReporter = reporterNotes.trim();
  const cleanAdmin = adminNotes.trim();
  const cleanFollowUpStatus =
    followUp?.status && followUp.status !== 'Belum Ada' ? followUp.status : '';
  const cleanFollowUpNotes = followUp?.notes?.trim() || '';
  const cleanFollowUpResponse = followUp?.response?.trim() || '';

  if (cleanReporter) parts.push(cleanReporter);
  if (cleanAdmin) parts.push(`${ADMIN_NOTE_MARKER.trimStart()}${cleanAdmin}`);
  if (cleanFollowUpStatus) {
    parts.push(`${FOLLOW_UP_STATUS_MARKER.trimStart()}${cleanFollowUpStatus}`);
  }
  if (cleanFollowUpNotes) {
    parts.push(`${FOLLOW_UP_NOTES_MARKER.trimStart()}${cleanFollowUpNotes}`);
  }
  if (cleanFollowUpResponse) {
    parts.push(
      `${FOLLOW_UP_RESPONSE_MARKER.trimStart()}${cleanFollowUpResponse}`
    );
  }

  return parts.join('\n');
}

export function isAwaitingAdminGrade(assessment: Pick<Assessment, 'status'>): boolean {
  return assessment.status === 'Menunggu Penilaian';
}

export interface AccountCompletionInfo {
  accountName: string;
  totalCount: number;
  executedCount: number;
  isComplete: boolean;
  items: Assessment[];
  missingIndicators: string[];
  awaitingGradeCount: number;
  gradedCount: number;
}

export function getAccountCompletionForUnit(
  assessments: Assessment[],
  category: AssessmentCategory,
  accountName: string
): AccountCompletionInfo {
  const indicators = DAPODIK_INDICATORS[category] || [];
  const totalCount = indicators.length;
  const matched: Assessment[] = [];
  const missingIndicators: string[] = [];

  for (const ind of indicators) {
    const found = assessments.find(
      (a) =>
        a.category === category &&
        a.teacher_name === accountName &&
        a.indicator === ind
    );
    if (found) {
      matched.push(found);
    } else {
      missingIndicators.push(ind);
    }
  }

  const awaitingGradeCount = matched.filter((a) => isAwaitingAdminGrade(a)).length;
  const gradedCount = matched.length - awaitingGradeCount;

  return {
    accountName,
    totalCount,
    executedCount: matched.length,
    isComplete: totalCount > 0 && matched.length === totalCount,
    items: matched,
    missingIndicators,
    awaitingGradeCount,
    gradedCount,
  };
}

export function getUnitCompletionSummary(
  assessments: Assessment[],
  users: AppUser[],
  category: AssessmentCategory
): {
  accountNames: string[];
  accountInfos: AccountCompletionInfo[];
  completedAccounts: string[];
  incompleteAccounts: string[];
  awaitingGradeAccounts: string[];
  gradedAccounts: string[];
  completedAssessments: Assessment[];
} {
  const nameSet = new Set<string>();

  users
    .filter((u) => getUserRoles(u).includes(category))
    .forEach((u) => {
      const name = u.full_name.trim();
      if (name) nameSet.add(name);
    });

  assessments
    .filter((a) => a.category === category)
    .forEach((a) => {
      const name = a.teacher_name.trim();
      if (name) nameSet.add(name);
    });

  const accountNames = Array.from(nameSet);
  const accountInfos = accountNames.map((name) =>
    getAccountCompletionForUnit(assessments, category, name)
  );

  const completedInfos = accountInfos.filter((info) => info.isComplete);
  const completedSet = new Set(completedInfos.map((info) => info.accountName));

  const completedAccounts = completedInfos.map((info) => info.accountName);
  const incompleteAccounts = accountInfos
    .filter((info) => !info.isComplete)
    .map((info) => info.accountName);
  const awaitingGradeAccounts = completedInfos
    .filter((info) => info.awaitingGradeCount > 0)
    .map((info) => info.accountName);
  const gradedAccounts = completedInfos
    .filter((info) => info.awaitingGradeCount === 0 && info.gradedCount > 0)
    .map((info) => info.accountName);

  const completedAssessments = assessments.filter(
    (a) => a.category === category && completedSet.has(a.teacher_name.trim())
  );

  return {
    accountNames,
    accountInfos,
    completedAccounts,
    incompleteAccounts,
    awaitingGradeAccounts,
    gradedAccounts,
    completedAssessments,
  };
}

export function getAllCompletedAssessments(assessments: Assessment[]): Assessment[] {
  const categories = Object.keys(DAPODIK_INDICATORS) as AssessmentCategory[];
  const completePairs = new Set<string>();

  for (const cat of categories) {
    const names = new Set(
      assessments
        .filter((a) => a.category === cat)
        .map((a) => a.teacher_name.trim())
        .filter(Boolean)
    );
    for (const name of names) {
      if (getAccountCompletionForUnit(assessments, cat, name).isComplete) {
        completePairs.add(`${cat}::${name}`);
      }
    }
  }

  return assessments.filter((a) =>
    completePairs.has(`${a.category}::${a.teacher_name.trim()}`)
  );
}

