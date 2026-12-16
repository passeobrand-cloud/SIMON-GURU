import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Eye,
  Pencil,
  Plus,
  Save,
  Send,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import { DAYS_OF_WEEK } from '../data/initialData';
import {
  normalizeSubjectCategory,
  SUBJECT_CATEGORIES,
  type JadwalSubTab,
  type MonitoringFollowUpStatus,
  type ScheduleRecord,
} from '../types/simon';

const SCHEDULE_FOLLOW_UP_OPTIONS: MonitoringFollowUpStatus[] = [
  'Belum Ada',
  'Perlu Tindak Lanjut',
  'Dalam Proses',
  'Selesai',
];

function getFollowUpStyle(status?: MonitoringFollowUpStatus): string {
  switch (status) {
    case 'Perlu Tindak Lanjut':
      return 'bg-rose-50 border-rose-200 text-rose-800';
    case 'Dalam Proses':
      return 'bg-amber-50 border-amber-200 text-amber-800';
    case 'Selesai':
      return 'bg-emerald-50 border-emerald-200 text-emerald-800';
    default:
      return 'bg-slate-100 border-slate-200 text-slate-600';
  }
}

const DAY_ORDER: Record<string, number> = {
  Senin: 1,
  Selasa: 2,
  Rabu: 3,
  Kamis: 4,
  Jumat: 5,
  Sabtu: 6,
};

type TeachingPresenceResult =
  | {
      key: 'reported';
      label: string;
      detail: string;
    }
  | {
      key: 'waiting';
      label: string;
      detail: string;
    }
  | {
      key: 'absent';
      label: string;
      detail: string;
    };

function getTeachingPresenceStatus(
  sch: ScheduleRecord,
  now: Date
): TeachingPresenceResult {
  if (sch.teaching_report_status === 'Dilaporkan') {
    const reporter = sch.reported_by || sch.teacher_name || 'Akun Guru';
    const timeNote = sch.reported_at ? ` · pkl ${sch.reported_at}` : '';
    return {
      key: 'reported',
      label: 'Hadir Mengajar (Dilaporkan)',
      detail: `${reporter}${timeNote}`,
    };
  }

  const schDayOrder = DAY_ORDER[sch.day] ?? 0;
  const todayOrder = now.getDay(); // 0 = Minggu, 1 = Senin ... 6 = Sabtu
  const isPast14Today = now.getHours() >= 14;

  const isDeadlinePassed =
    todayOrder !== 0 &&
    schDayOrder > 0 &&
    (schDayOrder < todayOrder || (schDayOrder === todayOrder && isPast14Today));

  if (isDeadlinePassed) {
    return {
      key: 'absent',
      label: 'Tidak Masuk Kelas / Tidak Mengajar',
      detail: 'Belum mengirim laporan sampai jam 14.00',
    };
  }

  return {
    key: 'waiting',
    label: 'Menunggu Laporan',
    detail: 'Menunggu akun guru (batas s.d. 14.00)',
  };
}

export const SchedulePage: React.FC = () => {
  const {
    currentUser,
    activeRole,
    users,
    teachers,
    rombels,
    schedules,
    subjects,
    activeJadwalTab,
    setActiveJadwalTab,
    saveSchedule,
    saveSchedulesBulk,
    saveScheduleMonitoring,
    submitScheduleTeachingReport,
    deleteSchedule,
  } = useSimon();

  const isAdmin = activeRole === 'admin';
  const [now, setNow] = useState<Date>(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(new Date());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  const [editingSchId, setEditingSchId] = useState<number | null>(null);
  const [schDay, setSchDay] = useState(DAYS_OF_WEEK[0]);
  const [schTime, setSchTime] = useState('');
  const [schRombel, setSchRombel] = useState(rombels[0] || '');
  const [schSubject, setSchSubject] = useState('');
  const [manualSubjectMode, setManualSubjectMode] = useState(false);
  const [schTeacher, setSchTeacher] = useState(teachers[0]?.name || '');
  const [schSubstitute, setSchSubstitute] = useState('');
  const [schFilterRombel, setSchFilterRombel] = useState('ALL');
  const [isSavingSch, setIsSavingSch] = useState(false);
  const [submittingId, setSubmittingId] = useState<number | 'ALL' | null>(null);

  // Pantau, Nilai & Tindak Lanjut Akun Guru di Kelas
  const [monitoringTarget, setMonitoringTarget] = useState<{
    title: string;
    subtitle: string;
    scheduleIds: number[];
    teacherName: string;
    rombel: string;
  } | null>(null);
  const [monStatus, setMonStatus] = useState<'Belum Dipantau' | 'Terpantau'>(
    'Terpantau'
  );
  const [monNotes, setMonNotes] = useState('');
  const [monScore, setMonScore] = useState('90');
  const [monFollowUpStatus, setMonFollowUpStatus] =
    useState<MonitoringFollowUpStatus>('Belum Ada');
  const [monFollowUpNotes, setMonFollowUpNotes] = useState('');
  const [isSavingMonitoring, setIsSavingMonitoring] = useState(false);

  useEffect(() => {
    if (!editingSchId && activeJadwalTab !== 'ALL') {
      setSchDay(activeJadwalTab);
    }
  }, [activeJadwalTab, editingSchId]);

  const classSubjects = useMemo(() => {
    if (schRombel !== 'ALL') {
      return subjects.filter((s) => s.rombel === schRombel);
    }
    const seen = new Set<string>();
    return subjects.filter((s) => {
      const key = s.subject_name.trim().toLowerCase();
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [subjects, schRombel]);

  const filteredSchedules = useMemo(
    () =>
      schedules.filter((s) => {
        const matchRombel =
          schFilterRombel === 'ALL' || s.rombel === schFilterRombel;
        const matchDay =
          activeJadwalTab === 'ALL' || s.day === activeJadwalTab;
        return matchRombel && matchDay;
      }),
    [schedules, schFilterRombel, activeJadwalTab]
  );

  const reportStats = useMemo(() => {
    let reported = 0;
    let waiting = 0;
    let absent = 0;
    let monitored = 0;
    let needFollowUp = 0;
    filteredSchedules.forEach((sch) => {
      const st = getTeachingPresenceStatus(sch, now);
      if (st.key === 'reported') reported += 1;
      else if (st.key === 'absent') absent += 1;
      else waiting += 1;
      if (sch.monitoring_status === 'Terpantau') monitored += 1;
      if (
        sch.follow_up_status === 'Perlu Tindak Lanjut' ||
        sch.follow_up_status === 'Dalam Proses'
      ) {
        needFollowUp += 1;
      }
    });
    return {
      total: filteredSchedules.length,
      reported,
      waiting,
      absent,
      monitored,
      needFollowUp,
    };
  }, [filteredSchedules, now]);

  const teacherClassSummaries = useMemo(() => {
    const map = new Map<
      string,
      {
        key: string;
        teacherName: string;
        username: string;
        rombel: string;
        subjects: string[];
        schedules: ScheduleRecord[];
        monitoredCount: number;
        avgScore: number | null;
        followUpCount: number;
        latestFollowUpStatus: MonitoringFollowUpStatus;
        latestFollowUpNotes: string;
      }
    >();

    filteredSchedules.forEach((sch) => {
      const teacherName = sch.teacher_name?.trim() || 'Belum Ditentukan';
      const key = `${teacherName}::${sch.rombel}`;
      const matchedUser = users.find(
        (u) => u.full_name.trim().toLowerCase() === teacherName.toLowerCase()
      );
      let entry = map.get(key);
      if (!entry) {
        entry = {
          key,
          teacherName,
          username: matchedUser?.username || '',
          rombel: sch.rombel,
          subjects: [],
          schedules: [],
          monitoredCount: 0,
          avgScore: null,
          followUpCount: 0,
          latestFollowUpStatus: 'Belum Ada',
          latestFollowUpNotes: '',
        };
        map.set(key, entry);
      }

      entry.schedules.push(sch);
      if (sch.subject && !entry.subjects.includes(sch.subject)) {
        entry.subjects.push(sch.subject);
      }
      if (sch.monitoring_status === 'Terpantau') {
        entry.monitoredCount += 1;
      }
      if (
        sch.follow_up_status === 'Perlu Tindak Lanjut' ||
        sch.follow_up_status === 'Dalam Proses'
      ) {
        entry.followUpCount += 1;
      }
      if (sch.follow_up_status && sch.follow_up_status !== 'Belum Ada') {
        entry.latestFollowUpStatus = sch.follow_up_status;
      }
      if (sch.follow_up_notes) {
        entry.latestFollowUpNotes = sch.follow_up_notes;
      }
    });

    return Array.from(map.values()).map((item) => {
      const scored = item.schedules.filter(
        (s) =>
          s.monitoring_score !== null &&
          s.monitoring_score !== undefined &&
          !Number.isNaN(Number(s.monitoring_score))
      );
      const avgScore =
        scored.length > 0
          ? Math.round(
              scored.reduce((acc, s) => acc + Number(s.monitoring_score || 0), 0) /
                scored.length
            )
          : null;
      return { ...item, avgScore };
    });
  }, [filteredSchedules, users]);

  const unreportedFilteredIds = useMemo(
    () =>
      filteredSchedules
        .filter((sch) => sch.teaching_report_status !== 'Dilaporkan')
        .map((sch) => sch.id),
    [filteredSchedules]
  );

  const currentTimeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
    now.getMinutes()
  ).padStart(2, '0')}`;

  const resetSchForm = () => {
    setEditingSchId(null);
    setSchDay(activeJadwalTab !== 'ALL' ? activeJadwalTab : DAYS_OF_WEEK[0]);
    setSchTime('');
    setSchRombel(rombels[0] || '');
    setSchSubject('');
    setManualSubjectMode(false);
    setSchTeacher(teachers[0]?.name || '');
    setSchSubstitute('');
  };

  const handleSchSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSch(true);
    let ok = false;

    if (!editingSchId && schRombel === 'ALL') {
      const payloads = rombels.map((targetRombel) => ({
        day: schDay,
        time_slot: schTime.trim(),
        rombel: targetRombel,
        subject: schSubject.trim(),
        teacher_name: schTeacher || '-',
        substitute_teacher: schSubstitute || '-',
        teaching_report_status: 'Draft' as const,
        reported_by: '',
        reported_at: '',
        reported_date: '',
      }));
      ok = await saveSchedulesBulk(payloads);
    } else {
      const existingRow = editingSchId
        ? schedules.find((s) => s.id === editingSchId)
        : undefined;
      ok = await saveSchedule(
        {
          day: schDay,
          time_slot: schTime.trim(),
          rombel: schRombel === 'ALL' ? rombels[0] || '' : schRombel,
          subject: schSubject.trim(),
          teacher_name: schTeacher || '-',
          substitute_teacher: schSubstitute || '-',
          teaching_report_status: existingRow?.teaching_report_status || 'Draft',
          reported_by: existingRow?.reported_by || '',
          reported_at: existingRow?.reported_at || '',
          reported_date: existingRow?.reported_date || '',
        },
        editingSchId
      );
    }

    setIsSavingSch(false);
    if (ok) resetSchForm();
  };

  const handleEditSch = (sch: ScheduleRecord) => {
    const matchesConfigured = subjects.some(
      (s) => s.rombel === sch.rombel && s.subject_name === sch.subject
    );
    setEditingSchId(sch.id);
    setSchDay(sch.day);
    setSchTime(sch.time_slot);
    setSchRombel(sch.rombel);
    setSchSubject(sch.subject);
    setManualSubjectMode(!matchesConfigured);
    setSchTeacher(
      sch.teacher_name && sch.teacher_name !== '-' ? sch.teacher_name : ''
    );
    setSchSubstitute(
      sch.substitute_teacher && sch.substitute_teacher !== '-'
        ? sch.substitute_teacher
        : ''
    );
  };

  const handleSubmitSingleReport = async (scheduleId: number) => {
    setSubmittingId(scheduleId);
    await submitScheduleTeachingReport(
      [scheduleId],
      currentUser?.full_name || 'Akun Guru'
    );
    setSubmittingId(null);
  };

  const handleSubmitAllReports = async () => {
    if (unreportedFilteredIds.length === 0) return;
    setSubmittingId('ALL');
    await submitScheduleTeachingReport(
      unreportedFilteredIds,
      currentUser?.full_name || 'Akun Guru'
    );
    setSubmittingId(null);
  };

  const openMonitoringForSchedule = (sch: ScheduleRecord) => {
    setMonitoringTarget({
      title: `Pantau, Nilai & Tindak Lanjut — ${sch.teacher_name || 'Guru'}`,
      subtitle: `${sch.rombel} · ${sch.day} (${sch.time_slot}) · ${sch.subject}`,
      scheduleIds: [sch.id],
      teacherName: sch.teacher_name,
      rombel: sch.rombel,
    });
    setMonStatus(
      sch.monitoring_status === 'Terpantau' ? 'Terpantau' : 'Terpantau'
    );
    setMonNotes(sch.monitoring_notes || '');
    setMonScore(
      sch.monitoring_score !== null && sch.monitoring_score !== undefined
        ? String(sch.monitoring_score)
        : '90'
    );
    setMonFollowUpStatus(sch.follow_up_status || 'Belum Ada');
    setMonFollowUpNotes(sch.follow_up_notes || '');
  };

  const openMonitoringForTeacherClass = (
    summary: (typeof teacherClassSummaries)[number]
  ) => {
    const sample =
      summary.schedules.find(
        (s) =>
          s.monitoring_status === 'Terpantau' ||
          (s.follow_up_status && s.follow_up_status !== 'Belum Ada')
      ) || summary.schedules[0];

    setMonitoringTarget({
      title: `Pantau, Nilai & Tindak Lanjut — ${summary.teacherName}`,
      subtitle: `Kelas ${summary.rombel} (${summary.schedules.length} jadwal: ${summary.subjects.join(', ')})`,
      scheduleIds: summary.schedules.map((s) => s.id),
      teacherName: summary.teacherName,
      rombel: summary.rombel,
    });
    setMonStatus('Terpantau');
    setMonNotes(sample?.monitoring_notes || '');
    setMonScore(
      summary.avgScore !== null
        ? String(summary.avgScore)
        : sample?.monitoring_score !== null &&
            sample?.monitoring_score !== undefined
          ? String(sample.monitoring_score)
          : '90'
    );
    setMonFollowUpStatus(
      summary.latestFollowUpStatus || sample?.follow_up_status || 'Belum Ada'
    );
    setMonFollowUpNotes(
      summary.latestFollowUpNotes || sample?.follow_up_notes || ''
    );
  };

  const handleSaveMonitoring = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!monitoringTarget) return;
    setIsSavingMonitoring(true);
    const parsedScore =
      monScore.trim() === '' ? null : Number(monScore.trim());
    const resolvedFollowUp: MonitoringFollowUpStatus =
      monFollowUpNotes.trim() && monFollowUpStatus === 'Belum Ada'
        ? 'Perlu Tindak Lanjut'
        : monFollowUpStatus;

    const ok = await saveScheduleMonitoring(monitoringTarget.scheduleIds, {
      monitoring_status: monStatus,
      monitoring_notes: monNotes,
      monitoring_score:
        parsedScore !== null && !Number.isNaN(parsedScore) ? parsedScore : null,
      follow_up_status: resolvedFollowUp,
      follow_up_notes: monFollowUpNotes,
      monitored_by: currentUser?.full_name || 'Admin',
    });
    setIsSavingMonitoring(false);
    if (ok) {
      setMonitoringTarget(null);
    }
  };

  return (
    <div className="space-y-6">
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <CalendarDays className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Jadwal Mata Pelajaran Sesuai Kelas ({filteredSchedules.length})
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {isAdmin
                  ? 'Admin memantau laporan kehadiran mengajar akun guru per kelas/rombel sesuai jadwal (batas laporan pukul 14.00)'
                  : 'Pengaturan jadwal mata pelajaran dan pengiriman laporan kehadiran mengajar akun guru per kelas/rombel'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-slate-50 text-xs font-mono tabular-nums text-slate-700 whitespace-nowrap">
              <Clock className="w-3.5 h-3.5 text-slate-500" />
              <span>{currentTimeLabel} · Batas 14.00</span>
            </span>
            {editingSchId && (
              <button
                type="button"
                onClick={resetSchForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal Edit</span>
              </button>
            )}
            <select
              value={activeJadwalTab}
              onChange={(e) => setActiveJadwalTab(e.target.value as JadwalSubTab)}
              aria-label="Filter jadwal berdasarkan hari"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-emerald-600"
            >
              <option value="ALL">Semua Hari</option>
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
            <select
              value={schFilterRombel}
              onChange={(e) => setSchFilterRombel(e.target.value)}
              aria-label="Filter jadwal berdasarkan kelas"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-emerald-600"
            >
              <option value="ALL">Semua Kelas</option>
              {rombels.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Ringkasan Status Laporan Kehadiran, Pantau & Tindak Lanjut Guru di Kelas */}
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="p-3 rounded-lg bg-slate-50 border border-slate-200">
            <p className="text-[11px] font-medium text-slate-500">
              Total Jadwal Kelas
            </p>
            <p className="font-display text-xl font-bold text-slate-900 tabular-nums mt-0.5">
              {reportStats.total}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-emerald-50/60 border border-emerald-200">
            <p className="text-[11px] font-medium text-emerald-800">
              Hadir Mengajar (Dilaporkan)
            </p>
            <p className="font-display text-xl font-bold text-emerald-700 tabular-nums mt-0.5">
              {reportStats.reported}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-amber-50/70 border border-amber-200">
            <p className="text-[11px] font-medium text-amber-800">
              Menunggu / Absen (≥ 14.00)
            </p>
            <p className="font-display text-xl font-bold text-amber-700 tabular-nums mt-0.5">
              {reportStats.waiting} / {reportStats.absent}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-sky-50/70 border border-sky-200">
            <p className="text-[11px] font-medium text-sky-800">
              Jadwal Terpantau
            </p>
            <p className="font-display text-xl font-bold text-sky-700 tabular-nums mt-0.5">
              {reportStats.monitored}
            </p>
          </div>
          <div className="p-3 rounded-lg bg-violet-50/70 border border-violet-200 col-span-2 lg:col-span-1">
            <p className="text-[11px] font-medium text-violet-800">
              Perlu Tindak Lanjut
            </p>
            <p className="font-display text-xl font-bold text-violet-700 tabular-nums mt-0.5">
              {reportStats.needFollowUp}
            </p>
          </div>
        </div>

        {isAdmin ? (
          <div
            className={`p-3.5 rounded-lg border flex items-start gap-3 text-xs ${
              reportStats.absent > 0
                ? 'bg-rose-50/70 border-rose-200 text-rose-900'
                : reportStats.waiting > 0
                  ? 'bg-amber-50/70 border-amber-200 text-amber-900'
                  : 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
            }`}
          >
            {reportStats.absent > 0 ? (
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5 text-rose-700" />
            ) : reportStats.waiting > 0 ? (
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            ) : (
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
            )}
            <div className="space-y-0.5">
              <p className="font-bold">
                {reportStats.absent > 0
                  ? `${reportStats.absent} jadwal kelas berstatus Tidak Masuk Kelas / Tidak Mengajar Sesuai Kelas`
                  : reportStats.waiting > 0
                    ? `Admin menunggu laporan dari ${reportStats.waiting} jadwal kelas`
                    : 'Seluruh jadwal kelas telah dilaporkan hadir oleh akun guru'}
              </p>
              <p className="opacity-90">
                Admin menunggu laporan kehadiran dari masing-masing akun guru yang mengajar sesuai jadwal rombel. Jika belum mengirim sebelum jam 14.00 statusnya <strong>Menunggu Laporan</strong>, dan jika sampai pukul 14.00 belum mengirim otomatis berstatus <strong>Tidak Masuk Kelas / Tidak Mengajar Sesuai Kelas</strong>.
              </p>
            </div>
          </div>
        ) : (
          <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-900">
                Laporan Kehadiran Mengajar Akun Guru:
              </span>{' '}
              Kirim laporan hadir pada jadwal kelas/rombel Anda sebelum pukul{' '}
              <span className="font-mono font-semibold text-slate-800">14.00</span>
              . Jadwal yang belum dilaporkan setelah pukul 14.00 berstatus Tidak Masuk Kelas / Tidak Mengajar.
            </div>
            <button
              type="button"
              disabled={submittingId !== null || unreportedFilteredIds.length === 0}
              onClick={handleSubmitAllReports}
              className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {unreportedFilteredIds.length === 0
                  ? 'Semua Jadwal Dilaporkan'
                  : `Kirim Laporan Hadir (${unreportedFilteredIds.length})`}
              </span>
            </button>
          </div>
        )}

        <form
          onSubmit={handleSchSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-[100px_minmax(0,1fr)_120px_minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1.2fr)_auto] gap-3 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Hari
            </label>
            <select
              value={schDay}
              onChange={(e) => setSchDay(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              {DAYS_OF_WEEK.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Jam Pelajaran
            </label>
            <input
              type="text"
              required
              value={schTime}
              onChange={(e) => setSchTime(e.target.value)}
              placeholder="07.30 - 09.45 (Jam 1-3)"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kelas / Rombel
            </label>
            <select
              value={schRombel}
              onChange={(e) => {
                const nextRombel = e.target.value;
                setSchRombel(nextRombel);
                if (!editingSchId && !manualSubjectMode) {
                  setSchSubject('');
                }
              }}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              {!editingSchId && (
                <option value="ALL">
                  Semua Kelas ({rombels.length} Rombel)
                </option>
              )}
              {rombels.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex items-center justify-between gap-2 mb-1">
              <label className="block text-xs font-semibold text-slate-700">
                Mata Pelajaran
              </label>
              {classSubjects.length > 0 && manualSubjectMode && (
                <button
                  type="button"
                  onClick={() => setManualSubjectMode(false)}
                  className="text-[11px] font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
                >
                  Pilih Mapel Kelas
                </button>
              )}
            </div>
            {classSubjects.length > 0 && !manualSubjectMode ? (
              <select
                required
                value={schSubject}
                onChange={(e) => {
                  const val = e.target.value;
                  if (val === '__manual__') {
                    setManualSubjectMode(true);
                    setSchSubject('');
                    return;
                  }
                  setSchSubject(val);
                  const matched = classSubjects.find(
                    (s) => s.subject_name === val
                  );
                  if (matched?.teacher_name) {
                    setSchTeacher(
                      matched.teacher_name === '-' ? '' : matched.teacher_name
                    );
                  }
                }}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
              >
                <option value="">
                  {schRombel === 'ALL'
                    ? 'Pilih mapel semua kelas...'
                    : `Pilih mapel ${schRombel}...`}
                </option>
                {SUBJECT_CATEGORIES.map((cat) => {
                  const groupItems = classSubjects.filter(
                    (s) => normalizeSubjectCategory(s.category) === cat
                  );
                  if (groupItems.length === 0) return null;
                  return (
                    <optgroup key={cat} label={`Kelompok ${cat}`}>
                      {groupItems.map((s) => (
                        <option key={s.id} value={s.subject_name}>
                          {s.subject_name}
                        </option>
                      ))}
                    </optgroup>
                  );
                })}
                <option value="__manual__">+ Ketik Mapel Lainnya...</option>
              </select>
            ) : (
              <input
                type="text"
                required
                value={schSubject}
                onChange={(e) => setSchSubject(e.target.value)}
                placeholder="Nama Mata Pelajaran"
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Guru Pengampu
            </label>
            <select
              value={schTeacher}
              onChange={(e) => setSchTeacher(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="">- Tidak Ada -</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Guru Pengganti
            </label>
            <select
              value={schSubstitute}
              onChange={(e) => setSchSubstitute(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="">- Tidak Ada -</option>
              {teachers.map((t) => (
                <option key={t.id} value={t.name}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <button
            type="submit"
            disabled={isSavingSch}
            className="py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
          >
            {editingSchId ? (
              <Save className="w-3.5 h-3.5" />
            ) : (
              <Plus className="w-3.5 h-3.5" />
            )}
            <span>
              {editingSchId
                ? 'Update'
                : schRombel === 'ALL'
                  ? `Tambah ke ${rombels.length} Kelas`
                  : 'Tambah Jadwal'}
            </span>
          </button>
        </form>

        {/* Rekap Akun Guru di Kelas: Pantau, Nilai & Tindak Lanjut */}
        {teacherClassSummaries.length > 0 && (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserCheck className="w-4 h-4 text-emerald-700 shrink-0" />
                <h4 className="font-display text-xs font-bold text-slate-900">
                  Pantau, Nilai &amp; Tindak Lanjut Akun Guru di Kelas ({teacherClassSummaries.length})
                </h4>
              </div>
              <p className="text-[11px] text-slate-500">
                Pemantauan pelaksanaan mengajar, nilai kinerja, dan arahan tindak lanjut untuk setiap guru di rombelnya
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
              {teacherClassSummaries.map((item) => {
                const canUpdateFollowUp =
                  isAdmin ||
                  item.followUpCount > 0 ||
                  item.latestFollowUpStatus !== 'Belum Ada';
                return (
                  <div
                    key={item.key}
                    className="p-3.5 rounded-lg border border-slate-200 bg-slate-50/70 flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <p className="text-xs font-bold text-slate-900 truncate">
                            {item.teacherName}
                          </p>
                          <p className="text-[11px] text-slate-500 truncate">
                            {item.username
                              ? `Akun @${item.username} · `
                              : ''}
                            Kelas {item.rombel} ({item.schedules.length} jadwal)
                          </p>
                        </div>
                        <span className="px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 text-[10px] font-bold whitespace-nowrap shrink-0">
                          {item.rombel}
                        </span>
                      </div>

                      <p className="text-[11px] text-slate-600 line-clamp-1">
                        Mapel: {item.subjects.join(', ') || '-'}
                      </p>

                      <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                        <span
                          className={`px-2 py-0.5 rounded-md border font-semibold tabular-nums ${
                            item.monitoredCount > 0
                              ? 'bg-sky-50 border-sky-200 text-sky-800'
                              : 'bg-white border-slate-200 text-slate-600'
                          }`}
                        >
                          Pantau: {item.monitoredCount}/{item.schedules.length}
                        </span>
                        <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-slate-800 font-mono font-semibold tabular-nums">
                          Nilai: {item.avgScore !== null ? `${item.avgScore}/100` : '-'}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded-md border font-semibold ${getFollowUpStyle(
                            item.latestFollowUpStatus
                          )}`}
                        >
                          {item.latestFollowUpStatus === 'Belum Ada'
                            ? 'TL: Belum Ada'
                            : item.latestFollowUpStatus}
                        </span>
                      </div>

                      {item.latestFollowUpNotes && (
                        <p className="text-[11px] text-violet-900 bg-violet-50 border border-violet-200 rounded-md px-2 py-1 line-clamp-2">
                          TL: {item.latestFollowUpNotes}
                        </p>
                      )}
                    </div>

                    {canUpdateFollowUp && (
                      <button
                        type="button"
                        onClick={() => openMonitoringForTeacherClass(item)}
                        className="w-full py-1.5 px-3 rounded-md bg-white hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                      >
                        <ClipboardCheck className="w-3.5 h-3.5 shrink-0" />
                        <span>
                          {isAdmin
                            ? 'Pantau, Nilai & Tindak Lanjut'
                            : 'Lihat & Update Tindak Lanjut'}
                        </span>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {/* Panel Input Pantau, Nilai & Tindak Lanjut */}
        {monitoringTarget && (
          <form
            onSubmit={handleSaveMonitoring}
            className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-3"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <div>
                <h4 className="font-display text-xs font-bold text-slate-900">
                  {monitoringTarget.title}
                </h4>
                <p className="text-[11px] text-slate-600 mt-0.5">
                  {monitoringTarget.subtitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setMonitoringTarget(null)}
                className="self-start inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Tutup</span>
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Status Pantau
                </label>
                <select
                  disabled={!isAdmin}
                  value={monStatus}
                  onChange={(e) =>
                    setMonStatus(
                      e.target.value as 'Belum Dipantau' | 'Terpantau'
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white disabled:bg-slate-100 focus:outline-none focus:border-emerald-600"
                >
                  <option value="Terpantau">Terpantau</option>
                  <option value="Belum Dipantau">Belum Dipantau</option>
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Catatan Pemantauan Kelas
                </label>
                <input
                  type="text"
                  readOnly={!isAdmin}
                  value={monNotes}
                  onChange={(e) => setMonNotes(e.target.value)}
                  placeholder="Contoh: Pembelajaran tertib & perangkat lengkap..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white read-only:bg-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Nilai Mengajar (0–100)
                </label>
                <input
                  type="number"
                  min={0}
                  max={100}
                  readOnly={!isAdmin}
                  value={monScore}
                  onChange={(e) => setMonScore(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg bg-white read-only:bg-slate-100 focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="lg:col-span-2">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Status Tindak Lanjut
                </label>
                <select
                  value={monFollowUpStatus}
                  onChange={(e) =>
                    setMonFollowUpStatus(
                      e.target.value as MonitoringFollowUpStatus
                    )
                  }
                  className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                >
                  {SCHEDULE_FOLLOW_UP_OPTIONS.map((st) => (
                    <option key={st} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Arahan / Catatan Tindak Lanjut
                </label>
                <input
                  type="text"
                  value={monFollowUpNotes}
                  onChange={(e) => setMonFollowUpNotes(e.target.value)}
                  placeholder="Contoh: Pembinaan / lengkapi modul ajar..."
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                />
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={isSavingMonitoring}
                className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <Save className="w-3.5 h-3.5" />
                <span>
                  {isSavingMonitoring
                    ? 'Menyimpan...'
                    : 'Simpan Pantau, Nilai & Tindak Lanjut'}
                </span>
              </button>
            </div>
          </form>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-2.5">Hari</th>
                <th className="px-4 py-2.5">Waktu / Jam Ke-</th>
                <th className="px-4 py-2.5">Kelas</th>
                <th className="px-4 py-2.5">Mata Pelajaran</th>
                <th className="px-4 py-2.5">Guru Pengampu</th>
                <th className="px-4 py-2.5">Guru Pengganti</th>
                <th className="px-4 py-2.5">Status Kehadiran Mengajar</th>
                <th className="px-4 py-2.5">Pantau, Nilai &amp; Tindak Lanjut</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredSchedules.length === 0 ? (
                <tr>
                  <td
                    colSpan={9}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    Belum ada jadwal mata pelajaran untuk filter ini.
                  </td>
                </tr>
              ) : (
                filteredSchedules.map((sch) => {
                  const presence = getTeachingPresenceStatus(sch, now);
                  const badgeStyle =
                    presence.key === 'reported'
                      ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                      : presence.key === 'absent'
                        ? 'bg-rose-50 border-rose-200 text-rose-700'
                        : 'bg-amber-50 border-amber-200 text-amber-800';

                  return (
                    <tr key={sch.id} className="hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-2.5 text-xs font-bold text-slate-900 whitespace-nowrap">
                        {sch.day}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-mono text-slate-600 tabular-nums whitespace-nowrap">
                        {sch.time_slot}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-emerald-800 whitespace-nowrap">
                        {sch.rombel}
                      </td>
                      <td className="px-4 py-2.5 text-xs font-semibold text-slate-900">
                        {sch.subject}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {sch.teacher_name && sch.teacher_name !== '-' ? (
                          sch.teacher_name
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-xs text-slate-600">
                        {sch.substitute_teacher && sch.substitute_teacher !== '-' ? (
                          <span className="font-medium text-amber-800">
                            {sch.substitute_teacher}
                          </span>
                        ) : (
                          <span className="text-slate-400">-</span>
                        )}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="space-y-1">
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${badgeStyle}`}
                          >
                            {presence.key === 'reported' ? (
                              <CheckCircle2 className="w-3 h-3" />
                            ) : presence.key === 'absent' ? (
                              <AlertCircle className="w-3 h-3" />
                            ) : (
                              <Clock className="w-3 h-3" />
                            )}
                            <span>{presence.label}</span>
                          </span>
                          <p className="text-[11px] text-slate-500 whitespace-nowrap">
                            {presence.detail}
                          </p>
                        </div>
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="space-y-1 min-w-[190px]">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${
                                sch.monitoring_status === 'Terpantau'
                                  ? 'bg-sky-50 border-sky-200 text-sky-800'
                                  : 'bg-slate-50 border-slate-200 text-slate-600'
                              }`}
                            >
                              <Eye className="w-3 h-3" />
                              <span>
                                {sch.monitoring_status === 'Terpantau'
                                  ? 'Terpantau'
                                  : 'Belum Dipantau'}
                              </span>
                            </span>
                            <span className="px-2 py-0.5 rounded-md border border-slate-200 bg-white text-[10px] font-mono font-bold text-slate-800 tabular-nums whitespace-nowrap">
                              Nilai:{' '}
                              {sch.monitoring_score !== null &&
                              sch.monitoring_score !== undefined
                                ? `${sch.monitoring_score}/100`
                                : '-'}
                            </span>
                          </div>
                          {sch.monitoring_notes && (
                            <p className="text-[11px] text-slate-600 line-clamp-1">
                              {sch.monitoring_notes}
                            </p>
                          )}
                          {(sch.follow_up_status &&
                            sch.follow_up_status !== 'Belum Ada') ||
                          sch.follow_up_notes ? (
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span
                                className={`px-1.5 py-0.5 rounded-md border text-[10px] font-semibold whitespace-nowrap ${getFollowUpStyle(
                                  sch.follow_up_status
                                )}`}
                              >
                                {sch.follow_up_status || 'Perlu Tindak Lanjut'}
                              </span>
                              {sch.follow_up_notes && (
                                <span className="text-[11px] text-violet-900 line-clamp-1">
                                  {sch.follow_up_notes}
                                </span>
                              )}
                            </div>
                          ) : null}
                        </div>
                      </td>
                      <td className="px-4 py-2.5 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          {(isAdmin ||
                            (sch.follow_up_status &&
                              sch.follow_up_status !== 'Belum Ada') ||
                            Boolean(sch.follow_up_notes)) && (
                            <button
                              type="button"
                              onClick={() => openMonitoringForSchedule(sch)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                              title="Pantau, Nilai & Tindak Lanjut Guru"
                            >
                              <ClipboardCheck className="w-3 h-3" />
                              <span>
                                {isAdmin ? 'Pantau & Nilai' : 'Tindak Lanjut'}
                              </span>
                            </button>
                          )}
                          {!isAdmin &&
                            sch.teaching_report_status !== 'Dilaporkan' && (
                              <button
                                type="button"
                                disabled={submittingId !== null}
                                onClick={() => handleSubmitSingleReport(sch.id)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer"
                                title="Kirim Laporan Kehadiran Mengajar ke Admin"
                              >
                                <Send className="w-3 h-3" />
                                <span>Kirim Laporan</span>
                              </button>
                            )}
                          <button
                            type="button"
                            onClick={() => handleEditSch(sch)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                            title="Edit Jadwal"
                          >
                            <Pencil className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteSchedule(sch.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Hapus Jadwal"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
