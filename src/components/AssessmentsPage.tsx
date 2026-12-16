import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Paperclip,
  Save,
  Send,
  Trash2,
  User,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import { DAPODIK_INDICATORS } from '../data/initialData';
import {
  formatAssessmentNotes,
  getAccountCompletionForUnit,
  getUnitCompletionSummary,
  isAwaitingAdminGrade,
  parseAssessmentNotes,
} from '../lib/assessmentUtils';
import { parseAttachmentMeta } from '../lib/crypto';
import {
  ASSESSMENT_CATEGORY_LABELS,
  getUserRoles,
  ROLE_LABELS,
  type Assessment,
  type AssessmentCategory,
  type MonitoringFollowUpStatus,
} from '../types/simon';
import { DocumentationThumb, PhotoPreviewModal } from './DocumentationMedia';

interface ExecutionDraft {
  notes: string;
  followUpStatus?: MonitoringFollowUpStatus;
  followUpResponse?: string;
  photoFile: File | null;
  previewUrl: string;
}

interface AdminGradeDraft {
  score: string;
  adminNotes: string;
  followUpStatus: MonitoringFollowUpStatus;
  followUpNotes: string;
}

const FOLLOW_UP_STATUSES: MonitoringFollowUpStatus[] = [
  'Belum Ada',
  'Perlu Tindak Lanjut',
  'Dalam Proses',
  'Selesai',
];

function getFollowUpBadgeClass(status: MonitoringFollowUpStatus): string {
  switch (status) {
    case 'Perlu Tindak Lanjut':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    case 'Dalam Proses':
      return 'bg-amber-50 text-amber-800 border-amber-200';
    case 'Selesai':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    default:
      return 'bg-slate-100 text-slate-600 border-slate-200';
  }
}

const UNIT_TABS: Array<{ key: AssessmentCategory; label: string }> = [
  { key: 'wakakur', label: 'Waka Kurikulum' },
  { key: 'wakasis', label: 'Waka Kesiswaan' },
  { key: 'wakasarpras', label: 'Waka Sarpras' },
  { key: 'bk', label: 'BK' },
  { key: 'bendahara', label: 'Bendahara' },
  { key: 'guru', label: 'Guru' },
  { key: 'walikelas', label: 'Wali Kelas' },
];

const ROLE_TO_TITLE_HINT: Record<AssessmentCategory, string> = {
  wakakur: 'Waka Kurikulum',
  wakasis: 'Waka Kesiswaan',
  wakasarpras: 'Waka Sarpras',
  bk: 'Guru BK',
  bendahara: 'Bendahara',
  guru: 'Guru',
  walikelas: 'Wali Kelas',
};

export const AssessmentsPage: React.FC = () => {
  const {
    currentUser,
    activeRole,
    users,
    teachers,
    assessments,
    activeAssessmentTab,
    setActiveAssessmentTab,
    saveAssessment,
    deleteAssessment,
    addToast,
  } = useSimon();

  const userRole = activeRole || currentUser?.role || 'guru';
  const isAdmin = userRole === 'admin';
  const currentTab: AssessmentCategory = isAdmin
    ? activeAssessmentTab
    : (userRole as AssessmentCategory);

  const indicators = useMemo(
    () => DAPODIK_INDICATORS[currentTab] || [],
    [currentTab]
  );

  const unitAssessments = useMemo(
    () => assessments.filter((a) => a.category === currentTab),
    [assessments, currentTab]
  );

  const unitSummary = useMemo(
    () => getUnitCompletionSummary(assessments, users, currentTab),
    [assessments, users, currentTab]
  );

  // Daftar akun & GTK unit terkait untuk dipantau dan dinilai oleh Admin
  const accountOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: Array<{
      name: string;
      label: string;
      roleLabel: string;
      reportedCount: number;
      totalCount: number;
      isComplete: boolean;
      awaitingGradeCount: number;
      gradedCount: number;
      openFollowUpCount: number;
      doneFollowUpCount: number;
    }> = [];

    const addOption = (name: string, roleLabel: string) => {
      const trimmed = name.trim();
      if (!trimmed || seen.has(trimmed)) return;
      seen.add(trimmed);
      const completion = getAccountCompletionForUnit(assessments, currentTab, trimmed);
      let openFollowUpCount = 0;
      let doneFollowUpCount = 0;
      completion.items.forEach((item) => {
        const parsed = parseAssessmentNotes(item.notes || '');
        if (parsed.followUpStatus === 'Perlu Tindak Lanjut' || parsed.followUpStatus === 'Dalam Proses') {
          openFollowUpCount += 1;
        } else if (parsed.followUpStatus === 'Selesai') {
          doneFollowUpCount += 1;
        }
      });
      const statusSuffix = completion.isComplete
        ? completion.awaitingGradeCount > 0
          ? `Lengkap ${completion.executedCount}/${completion.totalCount} · Siap Diperiksa`
          : `Dinilai (${completion.executedCount}/${completion.totalCount})`
        : `Menunggu (${completion.executedCount}/${completion.totalCount})`;
      list.push({
        name: trimmed,
        label: `${trimmed} (${roleLabel} · ${statusSuffix})`,
        roleLabel,
        reportedCount: completion.executedCount,
        totalCount: completion.totalCount,
        isComplete: completion.isComplete,
        awaitingGradeCount: completion.awaitingGradeCount,
        gradedCount: completion.gradedCount,
        openFollowUpCount,
        doneFollowUpCount,
      });
    };

    users
      .filter((u) => getUserRoles(u).includes(currentTab))
      .forEach((u) => {
        addOption(u.full_name, `Akun @${u.username}`);
      });

    unitAssessments.forEach((a) => {
      addOption(a.teacher_name, 'Pelapor Unit');
    });

    const hint = ROLE_TO_TITLE_HINT[currentTab].toLowerCase();
    teachers
      .filter((t) => t.role_title.toLowerCase() === hint)
      .forEach((t) => {
        addOption(t.name, t.role_title);
      });

    if (list.length === 0) {
      teachers.forEach((t) => {
        addOption(t.name, t.role_title);
      });
    }

    return list;
  }, [users, assessments, unitAssessments, teachers, currentTab]);

  const defaultSelectedAccount = useMemo(() => {
    if (!isAdmin && currentUser?.full_name) {
      return currentUser.full_name;
    }
    return accountOptions[0]?.name || currentUser?.full_name || '';
  }, [isAdmin, currentUser, accountOptions]);

  const [selectedAccount, setSelectedAccount] = useState(defaultSelectedAccount);
  const [execDrafts, setExecDrafts] = useState<Record<string, ExecutionDraft>>({});
  const [gradeDrafts, setGradeDrafts] = useState<Record<string, AdminGradeDraft>>({});
  const [archiveScores, setArchiveScores] = useState<Record<number, string>>({});
  const [archiveFilter, setArchiveFilter] = useState<
    'all' | 'pending' | 'graded' | 'followup'
  >('all');
  const [savingKey, setSavingKey] = useState<string | null>(null);
  const [viewedTaskIds, setViewedTaskIds] = useState<Record<number, boolean>>({});
  const [bulkScore, setBulkScore] = useState('90');
  const [bulkAdminNote, setBulkAdminNote] = useState('');
  const [bulkFollowUpStatus, setBulkFollowUpStatus] =
    useState<MonitoringFollowUpStatus>('Belum Ada');
  const [bulkFollowUpNotes, setBulkFollowUpNotes] = useState('');
  const [previewModal, setPreviewModal] = useState<{
    url: string;
    title: string;
    caption: string;
  } | null>(null);

  const previewUrlsRef = useRef<string[]>([]);

  useEffect(() => {
    setSelectedAccount(defaultSelectedAccount);
    setGradeDrafts({});
    setBulkScore('90');
    setBulkAdminNote('');
    setBulkFollowUpStatus('Belum Ada');
    setBulkFollowUpNotes('');
  }, [defaultSelectedAccount, currentTab]);

  useEffect(() => {
    const urls = previewUrlsRef.current;
    return () => {
      urls.forEach((u) => URL.revokeObjectURL(u));
    };
  }, []);

  // Laporan tersimpan untuk akun yang sedang aktif / dipilih
  const matchedByIndicator = useMemo(() => {
    const map: Record<string, Assessment | undefined> = {};
    for (const ind of indicators) {
      map[ind] = unitAssessments.find(
        (a) => a.indicator === ind && a.teacher_name === selectedAccount
      );
    }
    return map;
  }, [indicators, unitAssessments, selectedAccount]);

  const selectedCompletion = useMemo(
    () => getAccountCompletionForUnit(assessments, currentTab, selectedAccount),
    [assessments, currentTab, selectedAccount]
  );

  const isSelectedAccountComplete = selectedCompletion.isComplete;

  const isAssessmentViewedByAdmin = (item: Assessment) =>
    Boolean(viewedTaskIds[item.id]) || !isAwaitingAdminGrade(item);

  const viewedCountForSelected = useMemo(
    () =>
      selectedCompletion.items.filter(
        (item) => Boolean(viewedTaskIds[item.id]) || !isAwaitingAdminGrade(item)
      ).length,
    [selectedCompletion.items, viewedTaskIds]
  );

  const hasAdminViewedAll =
    isSelectedAccountComplete &&
    selectedCompletion.items.length > 0 &&
    selectedCompletion.items.every(
      (item) => Boolean(viewedTaskIds[item.id]) || !isAwaitingAdminGrade(item)
    );

  const myAssessments = useMemo(
    () =>
      unitAssessments.filter(
        (a) => a.teacher_name === (currentUser?.full_name || selectedAccount)
      ),
    [unitAssessments, currentUser, selectedAccount]
  );

  // Statistik progres untuk akun terpilih & laporan lengkap pada unit
  const stats = useMemo(() => {
    const selectedItems = selectedCompletion.items;
    const executedCount = selectedCompletion.executedCount;
    const totalCount = selectedCompletion.totalCount;
    const percent = totalCount ? Math.round((executedCount / totalCount) * 100) : 0;

    const gradedSelected = selectedItems.filter((item) => !isAwaitingAdminGrade(item));
    const avgSelected = gradedSelected.length
      ? Math.round(
          gradedSelected.reduce((acc, item) => acc + Number(item.score || 0), 0) /
            gradedSelected.length
        )
      : 0;

    // Untuk Admin, hanya tampilkan laporan dari akun yang sudah melengkapi SELURUH tugas
    const completeAssessments = unitSummary.completedAssessments;
    const unitPhotoCount = completeAssessments.filter((a) =>
      Boolean(a.photo_url)
    ).length;
    const awaitingUnitCount = completeAssessments.filter((a) =>
      isAwaitingAdminGrade(a)
    ).length;
    const gradedUnitItems = completeAssessments.filter(
      (a) => !isAwaitingAdminGrade(a)
    );
    const avgUnitScore = gradedUnitItems.length
      ? Math.round(
          gradedUnitItems.reduce((acc, item) => acc + Number(item.score || 0), 0) /
            gradedUnitItems.length
        )
      : 0;

    const myPhotoCount = myAssessments.filter((a) => Boolean(a.photo_url)).length;
    const myGraded = myAssessments.filter((a) => !isAwaitingAdminGrade(a));
    const myAvgScore = myGraded.length
      ? Math.round(
          myGraded.reduce((acc, item) => acc + Number(item.score || 0), 0) /
            myGraded.length
        )
      : 0;

    return {
      executedCount,
      totalCount,
      percent,
      gradedSelectedCount: gradedSelected.length,
      avgSelected,
      unitPhotoCount,
      awaitingUnitCount,
      gradedUnitCount: gradedUnitItems.length,
      avgUnitScore,
      myPhotoCount,
      myGradedCount: myGraded.length,
      myAvgScore,
      completeAccountCount: unitSummary.completedAccounts.length,
      totalAccountCount: unitSummary.accountNames.length,
    };
  }, [selectedCompletion, unitSummary, myAssessments]);

  const followUpUnitCount = useMemo(
    () =>
      unitSummary.completedAssessments.filter((a) => {
        const p = parseAssessmentNotes(a.notes || '');
        return p.followUpStatus !== 'Belum Ada' || Boolean(p.followUpNotes);
      }).length,
    [unitSummary.completedAssessments]
  );

  const filteredUnitArchive = useMemo(() => {
    const completeList = unitSummary.completedAssessments;
    if (archiveFilter === 'pending') {
      return completeList.filter((a) => isAwaitingAdminGrade(a));
    }
    if (archiveFilter === 'graded') {
      return completeList.filter((a) => !isAwaitingAdminGrade(a));
    }
    if (archiveFilter === 'followup') {
      return completeList.filter((a) => {
        const p = parseAssessmentNotes(a.notes || '');
        return p.followUpStatus !== 'Belum Ada' || Boolean(p.followUpNotes);
      });
    }
    return completeList;
  }, [unitSummary.completedAssessments, archiveFilter]);

  // Helper draft non-admin
  const getExecDraft = (ind: string): ExecutionDraft => {
    const existing = matchedByIndicator[ind];
    const draft = execDrafts[ind];
    if (draft) return draft;
    const parsed = parseAssessmentNotes(existing?.notes || '');
    return {
      notes: parsed.reporterNotes,
      followUpStatus: parsed.followUpStatus,
      followUpResponse: parsed.followUpResponse,
      photoFile: null,
      previewUrl: existing?.photo_url || '',
    };
  };

  const handleSelectPhoto = (ind: string, file: File | null) => {
    if (!file) return;
    const objectUrl = `${URL.createObjectURL(file)}#name=${encodeURIComponent(file.name)}&type=${encodeURIComponent(file.type || 'application/octet-stream')}`;
    previewUrlsRef.current.push(objectUrl);
    setExecDrafts((prev) => {
      const base = prev[ind] || getExecDraft(ind);
      return {
        ...prev,
        [ind]: {
          ...base,
          photoFile: file,
          previewUrl: objectUrl,
        },
      };
    });
  };

  const handleSubmitExecution = async (ind: string) => {
    const existing = matchedByIndicator[ind];
    const draft = getExecDraft(ind);
    const hasFile = Boolean(draft.photoFile || existing?.photo_url);

    if (!hasFile) {
      addToast('Mohon unggah bukti foto atau dokumen pelaksanaan tugas terlebih dahulu.', 'error');
      return;
    }

    const parsedExisting = parseAssessmentNotes(existing?.notes || '');
    const combinedNotes = formatAssessmentNotes(
      draft.notes.trim() ||
        `Pelaksanaan tugas ${ASSESSMENT_CATEGORY_LABELS[currentTab]} telah dikerjakan.`,
      parsedExisting.adminNotes,
      {
        status: draft.followUpStatus || parsedExisting.followUpStatus,
        notes: parsedExisting.followUpNotes,
        response:
          draft.followUpResponse !== undefined
            ? draft.followUpResponse
            : parsedExisting.followUpResponse,
      }
    );

    setSavingKey(`exec-${ind}`);
    const ok = await saveAssessment(
      {
        category: currentTab,
        teacher_name: currentUser?.full_name || selectedAccount,
        indicator: ind,
        score: existing && !isAwaitingAdminGrade(existing) ? existing.score : 0,
        status:
          existing && !isAwaitingAdminGrade(existing)
            ? existing.status
            : 'Menunggu Penilaian',
        notes: combinedNotes,
        created_at: new Date().toISOString().split('T')[0],
        photoFile: draft.photoFile,
        existingPhotoUrl: existing?.photo_url || '',
      },
      existing?.id || null
    );
    setSavingKey(null);

    if (ok) {
      setExecDrafts((prev) => {
        const next = { ...prev };
        delete next[ind];
        return next;
      });
    }
  };

  const handleSaveFollowUpResponse = async (ind: string) => {
    const existing = matchedByIndicator[ind];
    if (!existing) return;
    const draft = getExecDraft(ind);
    const parsedExisting = parseAssessmentNotes(existing.notes || '');
    const nextStatus =
      draft.followUpStatus && draft.followUpStatus !== 'Belum Ada'
        ? draft.followUpStatus
        : parsedExisting.followUpStatus;
    const combinedNotes = formatAssessmentNotes(
      parsedExisting.reporterNotes,
      parsedExisting.adminNotes,
      {
        status: nextStatus,
        notes: parsedExisting.followUpNotes,
        response:
          draft.followUpResponse !== undefined
            ? draft.followUpResponse
            : parsedExisting.followUpResponse,
      }
    );

    setSavingKey(`followup-${ind}`);
    const ok = await saveAssessment(
      {
        category: existing.category,
        teacher_name: existing.teacher_name,
        indicator: existing.indicator,
        score: existing.score,
        status: existing.status,
        notes: combinedNotes,
        created_at: existing.created_at,
        photoFile: null,
        existingPhotoUrl: existing.photo_url || '',
      },
      existing.id
    );
    setSavingKey(null);
    if (ok) {
      addToast('Progres tindak lanjut berhasil disimpan.');
      setExecDrafts((prev) => {
        const next = { ...prev };
        delete next[ind];
        return next;
      });
    }
  };

  const handleAdminInspectItem = (item: Assessment) => {
    setViewedTaskIds((prev) => ({ ...prev, [item.id]: true }));
    if (item.photo_url) {
      setPreviewModal({
        url: item.photo_url,
        title: `${item.teacher_name} · ${ASSESSMENT_CATEGORY_LABELS[item.category]}`,
        caption: item.indicator,
      });
    } else {
      addToast(`Laporan "${item.indicator}" ditandai telah dilihat Admin.`);
    }
  };

  const handleMarkAllSelectedViewed = () => {
    if (!isSelectedAccountComplete) return;
    setViewedTaskIds((prev) => {
      const next = { ...prev };
      selectedCompletion.items.forEach((item) => {
        next[item.id] = true;
      });
      return next;
    });
    addToast(
      `Semua ${selectedCompletion.totalCount} laporan dan bukti milik ${selectedAccount} telah ditandai sudah dilihat. Penilaian Admin kini aktif.`
    );
  };

  // Helper draft penilaian & tindak lanjut Admin
  const getGradeDraft = (ind: string): AdminGradeDraft => {
    const existing = matchedByIndicator[ind];
    const draft = gradeDrafts[ind];
    if (draft) return draft;
    const parsed = parseAssessmentNotes(existing?.notes || '');
    return {
      score: existing
        ? isAwaitingAdminGrade(existing)
          ? '90'
          : String(existing.score)
        : '90',
      adminNotes: parsed.adminNotes,
      followUpStatus: parsed.followUpStatus,
      followUpNotes: parsed.followUpNotes,
    };
  };

  const handleSaveAdminGrade = async (ind: string) => {
    if (!isSelectedAccountComplete) {
      addToast(
        'Akun ini belum mengisi semua tugas. Tunggu seluruh laporan lengkap terlebih dahulu.',
        'error'
      );
      return;
    }
    if (!hasAdminViewedAll) {
      addToast(
        'Lihat dan periksa seluruh laporan serta bukti file/foto akun ini terlebih dahulu sebelum memberi nilai.',
        'error'
      );
      return;
    }

    const existing = matchedByIndicator[ind];
    if (!existing) return;
    const draft = getGradeDraft(ind);
    const numericScore = Math.max(0, Math.min(100, Number(draft.score || 0)));
    const parsedExisting = parseAssessmentNotes(existing.notes || '');

    const reporterText =
      parsedExisting.reporterNotes || 'Pelaksanaan tugas telah dilaporkan.';

    const resolvedFollowUpStatus: MonitoringFollowUpStatus =
      draft.followUpNotes.trim() && draft.followUpStatus === 'Belum Ada'
        ? 'Perlu Tindak Lanjut'
        : draft.followUpStatus;

    const combinedNotes = formatAssessmentNotes(
      reporterText,
      draft.adminNotes,
      {
        status: resolvedFollowUpStatus,
        notes: draft.followUpNotes,
        response: parsedExisting.followUpResponse,
      }
    );

    setSavingKey(`grade-${ind}`);
    const ok = await saveAssessment(
      {
        category: currentTab,
        teacher_name: selectedAccount,
        indicator: ind,
        score: numericScore,
        status: 'Sudah Dinilai',
        notes: combinedNotes,
        created_at: existing.created_at || new Date().toISOString().split('T')[0],
        photoFile: null,
        existingPhotoUrl: existing.photo_url || '',
      },
      existing.id
    );
    setSavingKey(null);

    if (ok) {
      setGradeDrafts((prev) => {
        const next = { ...prev };
        delete next[ind];
        return next;
      });
    }
  };

  const handleSaveAccountBulkGrade = async () => {
    if (!isSelectedAccountComplete || !hasAdminViewedAll) {
      addToast(
        'Pastikan seluruh laporan dan bukti akun ini sudah dilihat terlebih dahulu.',
        'error'
      );
      return;
    }
    const numericScore = Math.max(0, Math.min(100, Number(bulkScore || 0)));
    const resolvedBulkFollowUpStatus: MonitoringFollowUpStatus =
      bulkFollowUpNotes.trim() && bulkFollowUpStatus === 'Belum Ada'
        ? 'Perlu Tindak Lanjut'
        : bulkFollowUpStatus;

    setSavingKey('bulk-account');
    let successCount = 0;
    for (const item of selectedCompletion.items) {
      const parsedExisting = parseAssessmentNotes(item.notes || '');
      const combinedNotes = formatAssessmentNotes(
        parsedExisting.reporterNotes || 'Pelaksanaan tugas telah dilaporkan.',
        bulkAdminNote.trim() || parsedExisting.adminNotes,
        {
          status:
            resolvedBulkFollowUpStatus !== 'Belum Ada'
              ? resolvedBulkFollowUpStatus
              : parsedExisting.followUpStatus,
          notes: bulkFollowUpNotes.trim() || parsedExisting.followUpNotes,
          response: parsedExisting.followUpResponse,
        }
      );
      const ok = await saveAssessment(
        {
          category: currentTab,
          teacher_name: selectedAccount,
          indicator: item.indicator,
          score: numericScore,
          status: 'Sudah Dinilai',
          notes: combinedNotes,
          created_at: item.created_at,
          photoFile: null,
          existingPhotoUrl: item.photo_url || '',
        },
        item.id
      );
      if (ok) successCount += 1;
    }
    setSavingKey(null);
    if (successCount > 0) {
      setGradeDrafts({});
      addToast(
        `Nilai ${numericScore}/100 & tindak lanjut berhasil disimpan untuk ${successCount} tugas akun ${selectedAccount}.`
      );
    }
  };

  const handleSaveArchiveGrade = async (item: Assessment) => {
    const accountInfo = getAccountCompletionForUnit(
      assessments,
      item.category,
      item.teacher_name
    );
    const allViewed =
      accountInfo.isComplete &&
      accountInfo.items.every((x) => isAssessmentViewedByAdmin(x));

    if (!allViewed) {
      addToast(
        `Lihat semua laporan dan bukti milik ${item.teacher_name} terlebih dahulu sebelum memberikan nilai.`,
        'error'
      );
      return;
    }

    const raw = archiveScores[item.id];
    const scoreValue =
      raw !== undefined
        ? Number(raw)
        : isAwaitingAdminGrade(item)
          ? 90
          : item.score;
    const numericScore = Math.max(0, Math.min(100, scoreValue));

    setSavingKey(`archive-${item.id}`);
    const ok = await saveAssessment(
      {
        category: item.category,
        teacher_name: item.teacher_name,
        indicator: item.indicator,
        score: numericScore,
        status: 'Sudah Dinilai',
        notes: item.notes,
        created_at: item.created_at,
        photoFile: null,
        existingPhotoUrl: item.photo_url,
      },
      item.id
    );
    setSavingKey(null);

    if (ok) {
      setArchiveScores((prev) => {
        const next = { ...prev };
        delete next[item.id];
        return next;
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Ringkasan */}
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        {isAdmin && (
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg w-fit">
            {UNIT_TABS.map((tab) => {
              const active = currentTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveAssessmentTab(tab.key)}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        )}

        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-semibold text-emerald-700">
                {ASSESSMENT_CATEGORY_LABELS[currentTab]}
              </span>
              {!isAdmin &&
                currentUser?.rombel_binaan &&
                currentUser.rombel_binaan !== '-' && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>Rombel Binaan: {currentUser.rombel_binaan}</span>
                  </>
                )}
              <span aria-hidden="true">·</span>
              <span>{ROLE_LABELS[userRole]}</span>
              {!isAdmin && currentUser?.full_name && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium text-slate-800">
                    {currentUser.full_name}
                  </span>
                </>
              )}
            </div>

            <h3 className="font-display text-lg font-bold text-slate-900">
              {isAdmin
                ? `Pemantauan Tugas & Penilaian — ${ASSESSMENT_CATEGORY_LABELS[currentTab]}`
                : `Tugas Pokok Dapodik — ${ASSESSMENT_CATEGORY_LABELS[currentTab]}`}
            </h3>
            <p className="text-xs text-slate-500">
              {isAdmin
                ? 'Admin menunggu seluruh tugas diisi oleh setiap akun. Setelah lengkap, periksa semua hasil laporan & bukti file/foto sebelum memberi nilai.'
                : 'Isi semua tugas pokok sesuai Dapodik dan unggah bukti foto atau dokumen (PDF, Word, Excel, dll.) agar laporan dapat dilihat dan dinilai Admin.'}
            </p>
          </div>

          {/* Pemilih Akun Unit (Khusus Admin) */}
          {isAdmin && (
            <div className="w-full lg:w-80 shrink-0">
              <label
                htmlFor="unit-account-select"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Akun / Petugas Unit yang Dipantau
              </label>
              <div className="relative">
                <User className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <select
                  id="unit-account-select"
                  value={selectedAccount}
                  onChange={(e) => {
                    setSelectedAccount(e.target.value);
                    setGradeDrafts({});
                  }}
                  className="w-full pl-9 pr-3 py-2 text-xs font-medium border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
                >
                  {accountOptions.map((opt) => (
                    <option key={opt.name} value={opt.name}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}
        </div>

        {/* Daftar Status Akun pada Unit Ini (Khusus Admin) */}
        {isAdmin && accountOptions.length > 0 && (
          <div className="flex flex-wrap gap-2 pt-2 border-t border-slate-100">
            {accountOptions.map((opt) => {
              const isSelected = opt.name === selectedAccount;
              const badgeLabel = opt.isComplete
                ? opt.awaitingGradeCount > 0
                  ? 'Lengkap · Siap Diperiksa'
                  : 'Sudah Dinilai'
                : `Menunggu ${opt.reportedCount}/${opt.totalCount}`;

              return (
                <button
                  key={opt.name}
                  type="button"
                  onClick={() => {
                    setSelectedAccount(opt.name);
                    setGradeDrafts({});
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="truncate max-w-[160px]">{opt.name}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums ${
                      !opt.isComplete
                        ? 'bg-amber-100 text-amber-800'
                        : opt.awaitingGradeCount > 0
                          ? 'bg-sky-100 text-sky-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {badgeLabel}
                  </span>
                  {opt.openFollowUpCount > 0 && (
                    <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold bg-violet-100 text-violet-800 tabular-nums">
                      TL {opt.openFollowUpCount}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Strip Metrik Progres */}
        {isAdmin ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 pt-3 border-t border-slate-100">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  Kelengkapan Tugas Akun
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {stats.executedCount} / {stats.totalCount} ({stats.percent}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-sm transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-medium">
                Bukti Laporan Lengkap
              </span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {stats.unitPhotoCount} Berkas
              </span>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-medium">
                Akun Laporan Lengkap
              </span>
              <span className="font-mono text-sm font-bold text-sky-700 tabular-nums">
                {stats.completeAccountCount} / {stats.totalAccountCount} Akun
              </span>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-medium">
                Rata-rata Nilai Unit
              </span>
              <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                {stats.gradedUnitCount > 0 ? `${stats.avgUnitScore}/100` : '-'}
              </span>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t border-slate-100">
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-600 font-medium">
                  Tugas Dapodik Terlaksana
                </span>
                <span className="font-mono font-bold text-slate-900 tabular-nums">
                  {stats.executedCount} / {stats.totalCount} ({stats.percent}%)
                </span>
              </div>
              <div className="w-full h-2 bg-slate-100 rounded-sm overflow-hidden">
                <div
                  className="h-full bg-emerald-600 rounded-sm transition-all duration-300"
                  style={{ width: `${stats.percent}%` }}
                />
              </div>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-medium">
                Bukti Foto / File Terunggah
              </span>
              <span className="font-mono text-sm font-bold text-slate-900 tabular-nums">
                {stats.myPhotoCount} Berkas
              </span>
            </div>

            <div className="flex items-center justify-between px-3 py-2 rounded-lg bg-slate-50 border border-slate-200">
              <span className="text-xs text-slate-600 font-medium">
                Rata-rata Nilai Admin
              </span>
              <span className="font-mono text-sm font-bold text-emerald-700 tabular-nums">
                {stats.myGradedCount > 0
                  ? `${stats.myAvgScore}/100`
                  : 'Menunggu Nilai'}
              </span>
            </div>
          </div>
        )}

        {/* Banner Status Pelaporan Akun (Admin & Non-Admin) */}
        {isAdmin ? (
          <div
            className={`px-4 py-3 rounded-lg border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 ${
              !isSelectedAccountComplete
                ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                : !hasAdminViewedAll
                  ? 'bg-sky-50/70 border-sky-200 text-sky-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-start sm:items-center gap-2.5 min-w-0">
              {!isSelectedAccountComplete ? (
                <Clock className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-amber-700" />
              ) : !hasAdminViewedAll ? (
                <Eye className="w-4 h-4 shrink-0 mt-0.5 sm:mt-0 text-sky-700" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5 sm:mt-0" />
              )}
              <div className="min-w-0">
                <p className="text-xs font-bold">
                  {!isSelectedAccountComplete
                    ? `Menunggu laporan lengkap dari akun ${selectedAccount} (${ASSESSMENT_CATEGORY_LABELS[currentTab]})`
                    : !hasAdminViewedAll
                      ? `Semua ${stats.totalCount} tugas akun ${selectedAccount} telah diisi — silakan periksa semua laporan & bukti file/foto`
                      : `Semua laporan & bukti akun ${selectedAccount} sudah dilihat — Admin siap memberi nilai`}
                </p>
                <p className="text-[11px] opacity-90 mt-0.5">
                  {!isSelectedAccountComplete
                    ? `Akun baru mengisi ${stats.executedCount} dari ${stats.totalCount} tugas. Hasil laporan, bukti file/foto, dan penilaian Admin terbuka otomatis setelah seluruh tugas diisi.`
                    : !hasAdminViewedAll
                      ? `Telah dilihat Admin: ${viewedCountForSelected} / ${stats.totalCount} laporan. Buka bukti foto/file setiap tugas atau konfirmasi peninjauan untuk membuka kolom nilai.`
                      : 'Seluruh laporan telah diperiksa. Anda dapat memberi nilai per tugas maupun langsung memberi nilai keseluruhan akun ini.'}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              {isSelectedAccountComplete && !hasAdminViewedAll && (
                <button
                  type="button"
                  onClick={handleMarkAllSelectedViewed}
                  className="px-3 py-1.5 rounded-lg bg-sky-700 hover:bg-sky-800 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Konfirmasi Sudah Lihat Semua Laporan</span>
                </button>
              )}
              <span className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap">
                {stats.executedCount}/{stats.totalCount} Tugas
              </span>
            </div>
          </div>
        ) : (
          <div
            className={`px-4 py-3 rounded-lg border flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 ${
              stats.executedCount < stats.totalCount
                ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}
          >
            <div className="flex items-center gap-2.5">
              {stats.executedCount < stats.totalCount ? (
                <Clock className="w-4 h-4 text-amber-700 shrink-0" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
              )}
              <p className="text-xs font-medium">
                {stats.executedCount < stats.totalCount
                  ? `Lengkapi ${stats.totalCount - stats.executedCount} tugas lagi beserta bukti foto atau file dokumen agar seluruh laporan Anda dapat dilihat dan dinilai oleh Admin.`
                  : 'Seluruh tugas pokok Anda sudah lengkap terkirim dan dapat dilihat serta dinilai oleh Admin.'}
              </p>
            </div>
            <span className="font-mono text-xs font-semibold tabular-nums whitespace-nowrap shrink-0">
              {stats.executedCount}/{stats.totalCount} Lengkap
            </span>
          </div>
        )}

        {/* Panel Nilai Keseluruhan Akun (Hanya terbuka setelah seluruh tugas terisi & dilihat Admin) */}
        {isAdmin && isSelectedAccountComplete && (
          <div
            className={`p-4 rounded-xl border space-y-3 ${
              hasAdminViewedAll
                ? 'bg-emerald-50/50 border-emerald-200'
                : 'bg-slate-50 border-slate-200'
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                {hasAdminViewedAll ? (
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" />
                ) : (
                  <Lock className="w-4 h-4 text-slate-500 shrink-0" />
                )}
                <h4 className="font-display text-xs font-bold text-slate-900">
                  Penilaian Kinerja Akun — {selectedAccount}
                </h4>
              </div>
              <span className="text-[11px] font-mono tabular-nums text-slate-600">
                Laporan Dilihat: {viewedCountForSelected}/{stats.totalCount}
              </span>
            </div>

            {!hasAdminViewedAll ? (
              <p className="text-xs text-slate-600">
                Beri nilai masih terkunci. Silakan buka bukti foto/file pada setiap laporan di bawah ini (atau tekan{' '}
                <span className="font-semibold text-sky-800">
                  Konfirmasi Sudah Lihat Semua Laporan
                </span>
                ) sebelum memberikan nilai kepada akun ini.
              </p>
            ) : (
              <div className="space-y-3">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Nilai Akun (0–100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={bulkScore}
                      onChange={(e) => setBulkScore(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="lg:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Catatan Evaluasi Akun
                    </label>
                    <input
                      type="text"
                      value={bulkAdminNote}
                      onChange={(e) => setBulkAdminNote(e.target.value)}
                      placeholder="Evaluasi keseluruhan kinerja akun..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="lg:col-span-2">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Status Tindak Lanjut
                    </label>
                    <select
                      value={bulkFollowUpStatus}
                      onChange={(e) =>
                        setBulkFollowUpStatus(
                          e.target.value as MonitoringFollowUpStatus
                        )
                      }
                      className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                    >
                      {FOLLOW_UP_STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {st}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="lg:col-span-4">
                    <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                      Arahan Tindak Lanjut untuk Akun
                    </label>
                    <input
                      type="text"
                      value={bulkFollowUpNotes}
                      onChange={(e) => setBulkFollowUpNotes(e.target.value)}
                      placeholder="Contoh: Lengkapi revisi lampiran & koordinasi..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>
                <div className="flex justify-end">
                  <button
                    type="button"
                    disabled={savingKey === 'bulk-account'}
                    onClick={handleSaveAccountBulkGrade}
                    className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5 shrink-0" />
                    <span>
                      {savingKey === 'bulk-account'
                        ? 'Menyimpan...'
                        : 'Simpan Nilai & Tindak Lanjut Akun'}
                    </span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Daftar Tugas Pokok Dapodik */}
      {isAdmin && !isSelectedAccountComplete ? (
        <section className="bg-white p-6 rounded-xl border border-amber-200 space-y-4">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
            <div className="space-y-1">
              <h4 className="font-display text-sm font-bold text-slate-900">
                Menunggu Laporan Lengkap dari Akun {selectedAccount || '-'}
              </h4>
              <p className="text-xs text-slate-600">
                Admin baru dapat melihat hasil laporan, membuka bukti foto atau semua bentuk file yang diunggah, serta memberikan nilai setelah akun ini mengisi seluruh{' '}
                <span className="font-semibold text-slate-800">
                  {stats.totalCount} tugas pokok Dapodik
                </span>
                .
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 pt-2 border-t border-slate-100">
            {indicators.map((ind, idx) => {
              const filled = Boolean(matchedByIndicator[ind]);
              return (
                <div
                  key={`${currentTab}-gate-${ind}`}
                  className={`px-3.5 py-2.5 rounded-lg border flex items-center justify-between gap-3 text-xs ${
                    filled
                      ? 'bg-emerald-50/50 border-emerald-200 text-emerald-900'
                      : 'bg-slate-50 border-slate-200 text-slate-600'
                  }`}
                >
                  <span className="flex items-center gap-2 min-w-0">
                    <span className="font-mono font-bold tabular-nums shrink-0">
                      {String(idx + 1).padStart(2, '0')}.
                    </span>
                    <span className="truncate font-medium">{ind}</span>
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-md text-[10px] font-semibold whitespace-nowrap shrink-0 ${
                      filled
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {filled ? 'Sudah Diisi' : 'Belum Diisi'}
                  </span>
                </div>
              );
            })}
          </div>
        </section>
      ) : (
        <section className="space-y-3">
          {indicators.map((ind, index) => {
            const existing = matchedByIndicator[ind];
            const parsedNotes = parseAssessmentNotes(existing?.notes || '');
            const awaitingGrade = existing ? isAwaitingAdminGrade(existing) : false;

            if (!isAdmin) {
              // Tampilan Akun Unit (Waka Kurikulum, Waka Kesiswaan, Waka Sarpras, BK, Bendahara, Guru, Wali Kelas)
              const draft = getExecDraft(ind);
              const activePhotoUrl = draft.previewUrl || existing?.photo_url || '';
              const activeFileMeta = activePhotoUrl
                ? parseAttachmentMeta(activePhotoUrl)
                : null;
              const isSavingThis = savingKey === `exec-${ind}`;

              return (
                <div
                  key={`${currentTab}-${ind}`}
                  className="bg-white p-5 rounded-xl border border-slate-200 space-y-4"
                >
                  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className="font-mono font-bold text-emerald-700 tabular-nums">
                          {String(index + 1).padStart(2, '0')}.
                        </span>
                        {!existing ? (
                          <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                            <Clock className="w-3.5 h-3.5" />
                            <span>Belum Dilaporkan</span>
                          </span>
                        ) : awaitingGrade ? (
                          <span className="inline-flex items-center gap-1 font-semibold text-sky-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Sudah Dilaksanakan · Menunggu Nilai Admin ·{' '}
                              <span className="font-mono tabular-nums">
                                {existing.created_at}
                              </span>
                            </span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                            <CheckCircle2 className="w-3.5 h-3.5" />
                            <span>
                              Sudah Dilaksanakan · Nilai Admin:{' '}
                              <span className="font-mono tabular-nums">
                                {existing.score}/100
                              </span>{' '}
                              ·{' '}
                              <span className="font-mono tabular-nums">
                                {existing.created_at}
                              </span>
                            </span>
                          </span>
                        )}
                      </div>
                      <h4 className="font-display text-sm font-bold text-slate-900">
                        {ind}
                      </h4>
                      {parsedNotes.adminNotes && (
                        <p className="text-xs text-emerald-800 pt-0.5">
                          Catatan Evaluasi Admin: {parsedNotes.adminNotes}
                        </p>
                      )}
                    </div>

                    {existing && (
                      <button
                        type="button"
                        onClick={() => deleteAssessment(existing.id)}
                        className="self-start inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                        title="Hapus laporan tugas ini"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Hapus</span>
                      </button>
                    )}
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end pt-3 border-t border-slate-100">
                    <div className="lg:col-span-5">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Keterangan / Realisasi Kegiatan
                      </label>
                      <input
                        type="text"
                        value={draft.notes}
                        onChange={(e) =>
                          setExecDrafts((prev) => ({
                            ...prev,
                            [ind]: {
                              ...getExecDraft(ind),
                              notes: e.target.value,
                            },
                          }))
                        }
                        placeholder="Tuliskan detail pelaksanaan tugas, nomor SK, atau hasil kegiatan..."
                        className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                      />
                    </div>

                    <div className="lg:col-span-5">
                      <span className="block text-[11px] font-semibold text-slate-600 mb-1">
                        Bukti Foto atau Semua Bentuk File
                      </span>
                      <div className="flex items-center gap-2.5 min-w-0">
                        <label className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-semibold text-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer">
                          <Paperclip className="w-3.5 h-3.5 text-emerald-700" />
                          <span>
                            {activePhotoUrl ? 'Ganti File / Foto' : 'Unggah File / Foto'}
                          </span>
                          <input
                            type="file"
                            onChange={(e) =>
                              handleSelectPhoto(ind, e.target.files?.[0] || null)
                            }
                            className="sr-only"
                          />
                        </label>

                        {activePhotoUrl ? (
                          <div className="flex items-center gap-2 min-w-0">
                            <DocumentationThumb
                              photoUrl={activePhotoUrl}
                              alt={ind}
                              onClick={() =>
                                setPreviewModal({
                                  url: activePhotoUrl,
                                  title: `${currentUser?.full_name || selectedAccount} · ${ASSESSMENT_CATEGORY_LABELS[currentTab]}`,
                                  caption: ind,
                                })
                              }
                              className="w-16 h-9 shrink-0"
                            />
                            {activeFileMeta && (
                              <span
                                className="text-[11px] text-slate-600 truncate max-w-[140px]"
                                title={activeFileMeta.fileName}
                              >
                                {activeFileMeta.fileName}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400 truncate">
                            Foto, PDF, Word, Excel, dll.
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="lg:col-span-2 flex justify-end">
                      <button
                        type="button"
                        disabled={isSavingThis}
                        onClick={() => handleSubmitExecution(ind)}
                        className="w-full px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                      >
                        <Send className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isSavingThis
                            ? 'Mengirim...'
                            : existing
                              ? 'Perbarui Bukti'
                              : 'Kirim Bukti'}
                        </span>
                      </button>
                    </div>
                  </div>

                  {existing &&
                    (parsedNotes.followUpStatus !== 'Belum Ada' ||
                      parsedNotes.followUpNotes) && (
                      <div className="p-3.5 rounded-lg bg-violet-50/60 border border-violet-200 space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-xs font-bold text-violet-900">
                            Tindak Lanjut dari Admin
                          </span>
                          <span
                            className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getFollowUpBadgeClass(
                              parsedNotes.followUpStatus
                            )}`}
                          >
                            {parsedNotes.followUpStatus}
                          </span>
                        </div>
                        {parsedNotes.followUpNotes && (
                          <p className="text-xs text-slate-700">
                            <span className="font-semibold">Arahan Admin:</span>{' '}
                            {parsedNotes.followUpNotes}
                          </p>
                        )}
                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-2.5 items-end">
                          <div className="lg:col-span-3">
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Progres Tindak Lanjut
                            </label>
                            <select
                              value={
                                draft.followUpStatus &&
                                draft.followUpStatus !== 'Belum Ada'
                                  ? draft.followUpStatus
                                  : parsedNotes.followUpStatus
                              }
                              onChange={(e) =>
                                setExecDrafts((prev) => ({
                                  ...prev,
                                  [ind]: {
                                    ...getExecDraft(ind),
                                    followUpStatus: e.target
                                      .value as MonitoringFollowUpStatus,
                                  },
                                }))
                              }
                              className="w-full px-2.5 py-1.5 text-xs border border-violet-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                            >
                              <option value="Perlu Tindak Lanjut">
                                Perlu Tindak Lanjut
                              </option>
                              <option value="Dalam Proses">Dalam Proses</option>
                              <option value="Selesai">Selesai</option>
                            </select>
                          </div>
                          <div className="lg:col-span-7">
                            <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                              Catatan / Realisasi Tindak Lanjut Anda
                            </label>
                            <input
                              type="text"
                              value={draft.followUpResponse ?? ''}
                              onChange={(e) =>
                                setExecDrafts((prev) => ({
                                  ...prev,
                                  [ind]: {
                                    ...getExecDraft(ind),
                                    followUpResponse: e.target.value,
                                  },
                                }))
                              }
                              placeholder="Tuliskan langkah perbaikan atau tindak lanjut yang telah dilakukan..."
                              className="w-full px-3 py-1.5 text-xs border border-violet-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                            />
                          </div>
                          <div className="lg:col-span-2">
                            <button
                              type="button"
                              disabled={savingKey === `followup-${ind}`}
                              onClick={() => handleSaveFollowUpResponse(ind)}
                              className="w-full px-3 py-1.5 rounded-lg bg-violet-700 hover:bg-violet-800 disabled:opacity-60 text-white text-xs font-semibold flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
                            >
                              <Save className="w-3.5 h-3.5 shrink-0" />
                              <span>
                                {savingKey === `followup-${ind}`
                                  ? 'Menyimpan...'
                                  : 'Simpan TL'}
                              </span>
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                </div>
              );
            }

            // Tampilan Admin: Akun sudah melengkapi SEMUA tugas -> tampilkan hasil laporan, semua bukti file/foto, lalu buka penilaian setelah semua dilihat
            const gradeDraft = getGradeDraft(ind);
            const isSavingGrade = savingKey === `grade-${ind}`;
            const itemViewed = existing ? isAssessmentViewedByAdmin(existing) : false;
            const fileMeta = existing?.photo_url
              ? parseAttachmentMeta(existing.photo_url)
              : null;

            return (
              <div
                key={`${currentTab}-${ind}`}
                className="bg-white p-5 rounded-xl border border-slate-200 space-y-4"
              >
                <div className="flex flex-col lg:flex-row lg:items-start lg:justify-between gap-4">
                  <div className="space-y-1.5 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-emerald-700 tabular-nums">
                        {String(index + 1).padStart(2, '0')}.
                      </span>
                      {existing && awaitingGrade ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-amber-700">
                          <Clock className="w-3.5 h-3.5" />
                          <span>
                            Sudah Dilaksanakan · Menunggu Nilai Admin ·{' '}
                            <span className="font-mono tabular-nums">
                              {existing.created_at}
                            </span>
                          </span>
                        </span>
                      ) : existing ? (
                        <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          <span>
                            Sudah Dilaksanakan · Nilai Admin:{' '}
                            <span className="font-mono tabular-nums">
                              {existing.score}/100
                            </span>{' '}
                            ·{' '}
                            <span className="font-mono tabular-nums">
                              {existing.created_at}
                            </span>
                          </span>
                        </span>
                      ) : null}

                      {existing && (
                        <span
                          className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border ${
                            itemViewed
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
                              : 'bg-sky-50 text-sky-700 border-sky-200'
                          }`}
                        >
                          {itemViewed ? 'Sudah Dilihat Admin' : 'Belum Dilihat Admin'}
                        </span>
                      )}
                    </div>

                    <h4 className="font-display text-sm font-bold text-slate-900">
                      {ind}
                    </h4>

                    {existing && (
                      <p className="text-xs text-slate-600">
                        <span className="font-semibold text-slate-700">
                          Realisasi Pelapor:
                        </span>{' '}
                        {parsedNotes.reporterNotes || '-'}
                      </p>
                    )}
                  </div>

                  {/* Bukti Foto atau File yang Diunggah Akun Unit */}
                  {existing && (
                    <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                      {existing.photo_url ? (
                        <>
                          <DocumentationThumb
                            photoUrl={existing.photo_url}
                            alt={`${existing.teacher_name} - ${ind}`}
                            onClick={() => handleAdminInspectItem(existing)}
                            className="w-20 h-12"
                          />
                          <button
                            type="button"
                            onClick={() => handleAdminInspectItem(existing)}
                            className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>
                              {fileMeta?.kind === 'image'
                                ? 'Lihat Foto'
                                : 'Lihat / Unduh File'}
                            </span>
                          </button>
                        </>
                      ) : (
                        <button
                          type="button"
                          onClick={() => handleAdminInspectItem(existing)}
                          className="px-3 py-2 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Tandai Sudah Dilihat</span>
                        </button>
                      )}
                    </div>
                  )}
                </div>

                {/* Panel Pemberian Nilai Admin (Terbuka setelah Admin melihat semua laporan akun) */}
                {existing && (
                  hasAdminViewedAll ? (
                    <div className="space-y-3 pt-3 border-t border-slate-100">
                      <div className="grid grid-cols-1 lg:grid-cols-12 gap-3 items-end">
                        <div className="lg:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Nilai Admin (0–100)
                          </label>
                          <input
                            type="number"
                            min={0}
                            max={100}
                            value={gradeDraft.score}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [ind]: {
                                  ...getGradeDraft(ind),
                                  score: e.target.value,
                                },
                              }))
                            }
                            className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                        </div>

                        <div className="lg:col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Catatan Evaluasi Admin (Opsional)
                          </label>
                          <input
                            type="text"
                            value={gradeDraft.adminNotes}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [ind]: {
                                  ...getGradeDraft(ind),
                                  adminNotes: e.target.value,
                                },
                              }))
                            }
                            placeholder="Berikan apresiasi atau catatan evaluasi..."
                            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                        </div>

                        <div className="lg:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Status Tindak Lanjut
                          </label>
                          <select
                            value={gradeDraft.followUpStatus}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [ind]: {
                                  ...getGradeDraft(ind),
                                  followUpStatus: e.target
                                    .value as MonitoringFollowUpStatus,
                                },
                              }))
                            }
                            className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                          >
                            {FOLLOW_UP_STATUSES.map((st) => (
                              <option key={st} value={st}>
                                {st}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div className="lg:col-span-4">
                          <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                            Tindak Lanjut (Arahan / Perbaikan)
                          </label>
                          <input
                            type="text"
                            value={gradeDraft.followUpNotes}
                            onChange={(e) =>
                              setGradeDrafts((prev) => ({
                                ...prev,
                                [ind]: {
                                  ...getGradeDraft(ind),
                                  followUpNotes: e.target.value,
                                },
                              }))
                            }
                            placeholder="Contoh: Revisi lampiran / pembinaan lanjutan..."
                            className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                          />
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center justify-between gap-2">
                        {parsedNotes.followUpResponse ? (
                          <p className="text-xs text-violet-800">
                            <span className="font-semibold">
                              Respon Tindak Lanjut Akun:
                            </span>{' '}
                            {parsedNotes.followUpResponse}
                          </p>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Nilai dan arahan tindak lanjut otomatis tampil di akun terkait
                          </span>
                        )}
                        <button
                          type="button"
                          disabled={isSavingGrade}
                          onClick={() => handleSaveAdminGrade(ind)}
                          className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Save className="w-3.5 h-3.5 shrink-0" />
                          <span>
                            {isSavingGrade
                              ? 'Menyimpan...'
                              : 'Simpan Nilai & Tindak Lanjut'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs text-slate-500">
                      <span className="flex items-center gap-2">
                        <Lock className="w-3.5 h-3.5 text-sky-600 shrink-0" />
                        <span>
                          Penilaian terbuka setelah Admin melihat seluruh laporan & bukti akun {selectedAccount} ({viewedCountForSelected}/{stats.totalCount}).
                        </span>
                      </span>
                      {!itemViewed && (
                        <button
                          type="button"
                          onClick={() => handleAdminInspectItem(existing)}
                          className="text-xs font-semibold text-sky-700 hover:text-sky-900 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                        >
                          Lihat Laporan Ini
                        </button>
                      )}
                    </div>
                  )
                )}
              </div>
            );
          })}
        </section>
      )}

      {/* Rekap Tugas Sudah Dilaksanakan & Bukti Foto/File */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-sm text-slate-900">
              {isAdmin
                ? `Laporan Lengkap & Bukti Foto / File — ${ASSESSMENT_CATEGORY_LABELS[currentTab]} (${filteredUnitArchive.length})`
                : `Riwayat Pelaksanaan Tugas Saya (${myAssessments.length})`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? 'Hanya menampilkan laporan dari akun yang telah mengisi seluruh tugas. Lihat bukti laporan terlebih dahulu sebelum memberi nilai.'
                : 'Daftar bukti foto dan file pelaksanaan yang telah Anda kirim beserta status penilaian dari Admin.'}
            </p>
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg self-start sm:self-auto">
              <button
                type="button"
                onClick={() => setArchiveFilter('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  archiveFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua ({unitSummary.completedAssessments.length})
              </button>
              <button
                type="button"
                onClick={() => setArchiveFilter('pending')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  archiveFilter === 'pending'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Menunggu Nilai ({stats.awaitingUnitCount})
              </button>
              <button
                type="button"
                onClick={() => setArchiveFilter('graded')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  archiveFilter === 'graded'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sudah Dinilai ({stats.gradedUnitCount})
              </button>
              <button
                type="button"
                onClick={() => setArchiveFilter('followup')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  archiveFilter === 'followup'
                    ? 'bg-white text-violet-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Tindak Lanjut ({followUpUnitCount})
              </button>
            </div>
          )}
        </div>

        <div className="divide-y divide-slate-100">
          {(isAdmin ? filteredUnitArchive : myAssessments).length === 0 ? (
            <div className="p-8 text-center text-xs text-slate-500">
              {isAdmin
                ? `Menunggu akun pada unit ${ASSESSMENT_CATEGORY_LABELS[currentTab]} melengkapi seluruh laporan tugas sebelum ditampilkan di sini.`
                : 'Anda belum mengirimkan bukti pelaksanaan tugas pada unit ini.'}
            </div>
          ) : (
            (isAdmin ? filteredUnitArchive : myAssessments).map((item) => {
              const parsed = parseAssessmentNotes(item.notes);
              const awaiting = isAwaitingAdminGrade(item);
              const viewedItem = isAssessmentViewedByAdmin(item);
              const accountInfo = getAccountCompletionForUnit(
                assessments,
                item.category,
                item.teacher_name
              );
              const accountViewedCount = accountInfo.items.filter((x) =>
                isAssessmentViewedByAdmin(x)
              ).length;
              const accountAllViewed =
                accountInfo.isComplete &&
                accountInfo.items.every((x) => isAssessmentViewedByAdmin(x));
              const inlineScore =
                archiveScores[item.id] !== undefined
                  ? archiveScores[item.id]
                  : awaiting
                    ? '90'
                    : String(item.score);
              const isSavingRow = savingKey === `archive-${item.id}`;
              const fileMeta = item.photo_url
                ? parseAttachmentMeta(item.photo_url)
                : null;

              return (
                <div
                  key={item.id}
                  className="p-4 sm:px-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:bg-slate-50 transition-colors"
                >
                  <div className="space-y-1 min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                      <span className="font-semibold text-slate-900">
                        {item.teacher_name}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono text-[11px] text-slate-500 tabular-nums">
                        {item.created_at}
                      </span>
                      <span aria-hidden="true">·</span>
                      {awaiting ? (
                        <span className="font-semibold text-amber-700">
                          Menunggu Nilai Admin
                        </span>
                      ) : (
                        <span className="font-mono font-semibold text-emerald-700 tabular-nums">
                          Nilai {item.score}/100
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-bold text-slate-800">
                      {item.indicator}
                    </p>
                    {parsed.reporterNotes && (
                      <p className="text-xs text-slate-600">
                        {parsed.reporterNotes}
                      </p>
                    )}
                    {parsed.adminNotes && (
                      <p className="text-xs text-emerald-800">
                        Catatan Admin: {parsed.adminNotes}
                      </p>
                    )}
                    {(parsed.followUpStatus !== 'Belum Ada' ||
                      parsed.followUpNotes ||
                      parsed.followUpResponse) && (
                      <div className="flex flex-wrap items-center gap-2 pt-0.5 text-xs">
                        <span
                          className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold ${getFollowUpBadgeClass(
                            parsed.followUpStatus
                          )}`}
                        >
                          Tindak Lanjut: {parsed.followUpStatus}
                        </span>
                        {parsed.followUpNotes && (
                          <span className="text-violet-900">
                            {parsed.followUpNotes}
                          </span>
                        )}
                        {parsed.followUpResponse && (
                          <span className="text-slate-600">
                            · Respon: {parsed.followUpResponse}
                          </span>
                        )}
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                    {item.photo_url ? (
                      <>
                        <DocumentationThumb
                          photoUrl={item.photo_url}
                          alt={item.teacher_name}
                          onClick={() =>
                            isAdmin
                              ? handleAdminInspectItem(item)
                              : setPreviewModal({
                                  url: item.photo_url,
                                  title: `${item.teacher_name} · ${ASSESSMENT_CATEGORY_LABELS[item.category]}`,
                                  caption: item.indicator,
                                })
                          }
                          className="w-16 h-11"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            isAdmin
                              ? handleAdminInspectItem(item)
                              : setPreviewModal({
                                  url: item.photo_url,
                                  title: `${item.teacher_name} · ${ASSESSMENT_CATEGORY_LABELS[item.category]}`,
                                  caption: item.indicator,
                                })
                          }
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>
                            {fileMeta?.kind === 'image' ? 'Lihat Foto' : 'Lihat File'}
                          </span>
                        </button>
                      </>
                    ) : (
                      isAdmin && !viewedItem && (
                        <button
                          type="button"
                          onClick={() => handleAdminInspectItem(item)}
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>Tandai Dilihat</span>
                        </button>
                      )
                    )}

                    {isAdmin && (
                      accountAllViewed ? (
                        <div className="flex items-center gap-1.5 pl-1 border-l border-slate-200">
                          <input
                            type="number"
                            min={0}
                            max={100}
                            aria-label={`Nilai untuk ${item.teacher_name}`}
                            value={inlineScore}
                            onChange={(e) =>
                              setArchiveScores((prev) => ({
                                ...prev,
                                [item.id]: e.target.value,
                              }))
                            }
                            className="w-16 px-2 py-1.5 text-xs font-mono tabular-nums border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                          />
                          <button
                            type="button"
                            disabled={isSavingRow}
                            onClick={() => handleSaveArchiveGrade(item)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold whitespace-nowrap cursor-pointer"
                          >
                            {isSavingRow
                              ? '...'
                              : awaiting
                                ? 'Beri Nilai'
                                : 'Update Nilai'}
                          </button>
                        </div>
                      ) : (
                        <span className="px-2.5 py-1.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-semibold whitespace-nowrap tabular-nums">
                          {viewedItem
                            ? `Tunggu semua dilihat (${accountViewedCount}/${accountInfo.totalCount})`
                            : `Lihat bukti dulu (${accountViewedCount}/${accountInfo.totalCount})`}
                        </span>
                      )
                    )}

                    <button
                      type="button"
                      onClick={() => deleteAssessment(item.id)}
                      className="p-2 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                      title="Hapus Laporan"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <PhotoPreviewModal
        isOpen={Boolean(previewModal)}
        photoUrl={previewModal?.url || ''}
        title={previewModal?.title || ''}
        caption={previewModal?.caption || ''}
        onClose={() => setPreviewModal(null)}
      />
    </div>
  );
};
