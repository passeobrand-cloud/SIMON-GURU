import React, { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Save,
  Search,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import {
  getDayNameFromDate,
  getUserRoles,
  type JadwalSubTab,
  type TeacherAttendanceRecord,
  type TeacherAttendanceStatus,
  type TeacherAttendanceType,
} from '../types/simon';

const ATTENDANCE_STATUSES: TeacherAttendanceStatus[] = [
  'Hadir',
  'Terlambat',
  'Izin',
  'Sakit',
  'Tugas Luar',
  'Tidak Hadir',
];

const PIKET_GERBANG_SHIFTS = [
  'Piket Gerbang Pagi (06.45 - 08.00)',
  'Piket Gerbang & Upacara',
  'Piket Gerbang Kepulangan',
  'Piket Gerbang Penuh Harian',
];

const PIKET_KEBERSIHAN_SHIFTS = [
  'Piket Kebersihan Pagi (07.00 - 10.00)',
  'Piket Kebersihan Siang (10.00 - 14.00)',
  'Piket Kebersihan Lingkungan & Kelas',
  'Piket Kebersihan Penuh Harian',
];

const PIKET_SHIFTS = [
  ...PIKET_GERBANG_SHIFTS,
  ...PIKET_KEBERSIHAN_SHIFTS,
];

const PIKET_GERBANG_AREAS = [
  'Piket Gerbang',
  'Piket Gerbang Utama',
  'Piket Gerbang & Upacara',
];

const PIKET_KEBERSIHAN_AREAS = [
  'Piket Kebersihan',
  'Piket Kebersihan Kelas & Koridor',
  'Piket Kebersihan Halaman & Sanitasi',
];

function getStatusClass(status: TeacherAttendanceStatus): string {
  switch (status) {
    case 'Hadir':
      return 'text-emerald-700';
    case 'Terlambat':
      return 'text-amber-700';
    case 'Izin':
    case 'Tugas Luar':
      return 'text-sky-700';
    case 'Sakit':
      return 'text-orange-700';
    case 'Tidak Hadir':
      return 'text-rose-700';
    default:
      return 'text-slate-700';
  }
}

const DAY_FILTER_OPTIONS: Array<{ id: JadwalSubTab; label: string }> = [
  { id: 'ALL', label: 'Semua Hari' },
  { id: 'Senin', label: 'Senin' },
  { id: 'Selasa', label: 'Selasa' },
  { id: 'Rabu', label: 'Rabu' },
  { id: 'Kamis', label: 'Kamis' },
  { id: 'Jumat', label: 'Jumat' },
  { id: 'Sabtu', label: 'Sabtu' },
];

interface TeacherDutyAttendanceSectionProps {
  mode?: 'piket_gerbang' | 'piket_kebersihan' | 'piket' | 'kelas' | 'all';
  selectedDay?: JadwalSubTab;
  onSelectDay?: (day: JadwalSubTab) => void;
}

export const TeacherDutyAttendanceSection: React.FC<
  TeacherDutyAttendanceSectionProps
> = ({ mode = 'all', selectedDay, onSelectDay }) => {
  const {
    currentUser,
    activeRole,
    activeGuruDay,
    setActiveGuruDay,
    rombels,
    teachers,
    users,
    teacherAttendance,
    saveTeacherAttendance,
    submitTeacherAttendanceReport,
    deleteTeacherAttendance,
  } = useSimon();

  const activeDay = selectedDay ?? activeGuruDay;
  const setActiveDay = onSelectDay ?? setActiveGuruDay;

  const isAdmin = activeRole === 'admin';
  const todayStr = new Date().toISOString().split('T')[0];
  const isPiketGerbang = mode === 'piket_gerbang';
  const isPiketKebersihan = mode === 'piket_kebersihan';
  const isAnyPiketMode = mode === 'piket' || isPiketGerbang || isPiketKebersihan;
  const fixedDutyType: TeacherAttendanceType | null = isAnyPiketMode
    ? 'Guru Piket'
    : mode === 'kelas'
      ? 'Guru Kelas'
      : null;
  const fixedPiketArea: 'Piket Gerbang' | 'Piket Kebersihan' | undefined =
    isPiketGerbang
      ? 'Piket Gerbang'
      : isPiketKebersihan
        ? 'Piket Kebersihan'
        : undefined;
  const activeShiftOptions = isPiketGerbang
    ? PIKET_GERBANG_SHIFTS
    : isPiketKebersihan
      ? PIKET_KEBERSIHAN_SHIFTS
      : PIKET_SHIFTS;
  const scopeLabel = isPiketGerbang
    ? 'Piket Gerbang'
    : isPiketKebersihan
      ? 'Piket Kebersihan'
      : mode === 'piket'
        ? 'Guru Piket'
        : mode === 'kelas'
          ? 'Guru Kelas'
          : 'Guru Piket & Kelas';

  const wakakurAccountLabel = useMemo(() => {
    const wakakurUser = users.find((u) => getUserRoles(u).includes('wakakur'));
    if (wakakurUser) {
      return `${wakakurUser.full_name} (@${wakakurUser.username})`;
    }
    const wakakurTeacher = teachers.find((t) =>
      t.role_title.toLowerCase().includes('kurikulum')
    );
    return wakakurTeacher?.name || 'Akun Waka Kurikulum';
  }, [users, teachers]);

  const teacherNameOptions = useMemo(() => {
    const seen = new Set<string>();
    const list: string[] = [];
    teachers.forEach((t) => {
      if (t.name && !seen.has(t.name)) {
        seen.add(t.name);
        list.push(t.name);
      }
    });
    users
      .filter((u) => getUserRoles(u).some((r) => r !== 'admin'))
      .forEach((u) => {
        if (u.full_name && !seen.has(u.full_name)) {
          seen.add(u.full_name);
          list.push(u.full_name);
        }
      });
    return list;
  }, [teachers, users]);

  const defaultAreaForMode = isPiketGerbang
    ? 'Piket Gerbang'
    : isPiketKebersihan
      ? 'Piket Kebersihan'
      : mode === 'kelas'
        ? rombels[0] || ''
        : 'Piket Gerbang';

  const [editingId, setEditingId] = useState<number | null>(null);
  const [date, setDate] = useState(todayStr);
  const [dutyType, setDutyType] = useState<TeacherAttendanceType>(
    fixedDutyType || 'Guru Piket'
  );
  const [teacherName, setTeacherName] = useState(teacherNameOptions[0] || '');
  const [rombel, setRombel] = useState(defaultAreaForMode);
  const [scheduleSlot, setScheduleSlot] = useState(
    mode === 'kelas' ? '' : activeShiftOptions[0]
  );
  const [status, setStatus] = useState<TeacherAttendanceStatus>('Hadir');
  const [checkInTime, setCheckInTime] = useState('07:00');
  const [notes, setNotes] = useState('');
  const [isSaving, setIsSaving] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const [filterType, setFilterType] = useState<'ALL' | TeacherAttendanceType>(
    fixedDutyType || 'ALL'
  );
  const [filterRombel, setFilterRombel] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');

  useEffect(() => {
    setEditingId(null);
    if (isPiketGerbang) {
      setDutyType('Guru Piket');
      setRombel('Piket Gerbang');
      setScheduleSlot(PIKET_GERBANG_SHIFTS[0]);
      setFilterType('Guru Piket');
      setFilterRombel('ALL');
    } else if (isPiketKebersihan) {
      setDutyType('Guru Piket');
      setRombel('Piket Kebersihan');
      setScheduleSlot(PIKET_KEBERSIHAN_SHIFTS[0]);
      setFilterType('Guru Piket');
      setFilterRombel('ALL');
    } else if (mode === 'piket') {
      setDutyType('Guru Piket');
      setRombel('Piket Gerbang');
      setScheduleSlot(PIKET_SHIFTS[0]);
      setFilterType('Guru Piket');
      setFilterRombel('ALL');
    } else if (mode === 'kelas') {
      setDutyType('Guru Kelas');
      setRombel(rombels[0] || '');
      setScheduleSlot('');
      setFilterType('Guru Kelas');
      setFilterRombel('ALL');
    } else {
      setDutyType('Guru Piket');
      setRombel('Piket Gerbang');
      setScheduleSlot(PIKET_SHIFTS[0]);
      setFilterType('ALL');
      setFilterRombel('ALL');
    }
  }, [mode, isPiketGerbang, isPiketKebersihan, rombels]);

  const scopedAttendance = useMemo(
    () =>
      teacherAttendance.filter((r) => {
        if (fixedDutyType && r.duty_type !== fixedDutyType) return false;
        if (isPiketGerbang) {
          const area = (r.rombel || '').toLowerCase();
          return area.includes('gerbang') || area.includes('piket sekolah');
        }
        if (isPiketKebersihan) {
          const area = (r.rombel || '').toLowerCase();
          return area.includes('kebersihan');
        }
        return true;
      }),
    [teacherAttendance, fixedDutyType, isPiketGerbang, isPiketKebersihan]
  );

  const submittedRecords = useMemo(
    () => scopedAttendance.filter((r) => r.report_status === 'Dilaporkan'),
    [scopedAttendance]
  );

  const draftRecords = useMemo(
    () => scopedAttendance.filter((r) => r.report_status !== 'Dilaporkan'),
    [scopedAttendance]
  );

  const handleDutyTypeChange = (nextType: TeacherAttendanceType) => {
    setDutyType(nextType);
    if (!editingId) {
      if (nextType === 'Guru Piket') {
        setRombel(fixedPiketArea || 'Piket Gerbang');
        setScheduleSlot(activeShiftOptions[0]);
      } else {
        setRombel(rombels[0] || '');
        setScheduleSlot('');
      }
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setDate(todayStr);
    setDutyType(fixedDutyType || 'Guru Piket');
    setTeacherName(teacherNameOptions[0] || '');
    setRombel(defaultAreaForMode);
    setScheduleSlot(mode === 'kelas' ? '' : activeShiftOptions[0]);
    setStatus('Hadir');
    setCheckInTime('07:00');
    setNotes('');
  };

  const handleEdit = (row: TeacherAttendanceRecord) => {
    setEditingId(row.id);
    setDate(row.date);
    setDutyType(row.duty_type);
    setTeacherName(row.teacher_name);
    setRombel(row.rombel);
    setScheduleSlot(row.schedule_slot);
    setStatus(row.status);
    setCheckInTime(row.check_in_time === '-' ? '07:00' : row.check_in_time);
    setNotes(row.notes);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const activeDutyType = fixedDutyType || dutyType;
    const existingRow = editingId
      ? teacherAttendance.find((r) => r.id === editingId)
      : undefined;
    const ok = await saveTeacherAttendance(
      {
        date,
        duty_type: activeDutyType,
        teacher_name: teacherName.trim() || teacherNameOptions[0] || 'Guru',
        rombel:
          activeDutyType === 'Guru Piket'
            ? rombel.trim() || fixedPiketArea || 'Piket Gerbang'
            : rombel,
        schedule_slot:
          scheduleSlot.trim() ||
          (activeDutyType === 'Guru Piket' ? activeShiftOptions[0] : 'Jam Pelajaran'),
        status,
        check_in_time:
          status === 'Tidak Hadir' || status === 'Izin' || status === 'Sakit'
            ? '-'
            : checkInTime || '07:00',
        notes: notes.trim() || '-',
        recorded_by: currentUser?.full_name || 'Waka Kurikulum',
        report_status: existingRow?.report_status || 'Draft',
        submitted_at: existingRow?.submitted_at || '',
      },
      editingId
    );
    setIsSaving(false);
    if (ok) resetForm();
  };

  const handleSendReportToAdmin = async () => {
    setIsSubmittingReport(true);
    await submitTeacherAttendanceReport(
      currentUser?.full_name || 'Waka Kurikulum',
      fixedDutyType || undefined,
      fixedPiketArea
    );
    setIsSubmittingReport(false);
  };

  const visibleSourceRecords = isAdmin ? submittedRecords : scopedAttendance;

  const dayScopedRecords = useMemo(() => {
    if (activeDay === 'ALL') return visibleSourceRecords;
    return visibleSourceRecords.filter(
      (row) => getDayNameFromDate(row.date) === activeDay
    );
  }, [visibleSourceRecords, activeDay]);

  const summary = useMemo(() => {
    const piketCount = dayScopedRecords.filter(
      (r) => r.duty_type === 'Guru Piket' && r.status === 'Hadir'
    ).length;
    const classCount = dayScopedRecords.filter(
      (r) => r.duty_type === 'Guru Kelas' && r.status === 'Hadir'
    ).length;
    const lateCount = dayScopedRecords.filter(
      (r) => r.status === 'Terlambat'
    ).length;
    const issueCount = dayScopedRecords.filter(
      (r) => r.status !== 'Hadir'
    ).length;
    const absentLeaveCount = dayScopedRecords.filter(
      (r) => r.status !== 'Hadir' && r.status !== 'Terlambat'
    ).length;
    return {
      total: dayScopedRecords.length,
      piketCount,
      classCount,
      lateCount,
      issueCount,
      absentLeaveCount,
    };
  }, [dayScopedRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return dayScopedRecords.filter((row) => {
      if (filterType !== 'ALL' && row.duty_type !== filterType) return false;
      if (filterRombel !== 'ALL' && row.rombel !== filterRombel) return false;
      if (
        q &&
        !row.teacher_name.toLowerCase().includes(q) &&
        !row.schedule_slot.toLowerCase().includes(q) &&
        !row.rombel.toLowerCase().includes(q) &&
        !row.notes.toLowerCase().includes(q) &&
        !getDayNameFromDate(row.date).toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [dayScopedRecords, filterType, filterRombel, searchQuery]);

  const latestSubmissionInfo = useMemo(() => {
    if (submittedRecords.length === 0) return null;
    const first = submittedRecords[0];
    return {
      reporter: first.recorded_by || wakakurAccountLabel,
      submittedAt: first.submitted_at || first.date,
    };
  }, [submittedRecords, wakakurAccountLabel]);

  return (
    <div className="space-y-6">
      {/* Ringkasan Absensi */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">
            {isAdmin
              ? `Laporan ${scopeLabel} Diterima`
              : `Total Catatan ${scopeLabel}`}
          </p>
          <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-1">
            {summary.total}
          </p>
        </div>

        {mode !== 'kelas' && (
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">
              {isPiketGerbang
                ? 'Piket Gerbang Hadir'
                : isPiketKebersihan
                  ? 'Piket Kebersihan Hadir'
                  : 'Guru Piket Hadir'}
            </p>
            <p className="font-display text-2xl font-bold text-emerald-700 tabular-nums mt-1">
              {summary.piketCount}
            </p>
          </div>
        )}

        {!isAnyPiketMode && (
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">
              Guru Kelas Hadir
            </p>
            <p className="font-display text-2xl font-bold text-sky-700 tabular-nums mt-1">
              {summary.classCount}
            </p>
          </div>
        )}

        {mode !== 'all' && (
          <div className="bg-white p-4 rounded-xl border border-slate-200">
            <p className="text-xs font-medium text-slate-500">Terlambat</p>
            <p className="font-display text-2xl font-bold text-amber-700 tabular-nums mt-1">
              {summary.lateCount}
            </p>
          </div>
        )}

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <p className="text-xs font-medium text-slate-500">
            {mode === 'all'
              ? 'Izin / Sakit / Terlambat'
              : 'Izin / Sakit / Tidak Hadir'}
          </p>
          <p className="font-display text-2xl font-bold text-rose-700 tabular-nums mt-1">
            {mode === 'all' ? summary.issueCount : summary.absentLeaveCount}
          </p>
        </div>
      </div>

      {/* Section 1: Status Laporan (Admin) atau Formulir Input & Kirim Laporan (Waka Kurikulum / Petugas) */}
      {isAdmin ? (
        <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                {isPiketGerbang
                  ? 'Absensi Guru Piket Gerbang'
                  : isPiketKebersihan
                    ? 'Absensi Guru Piket Kebersihan'
                    : mode === 'piket'
                      ? 'Absensi Kehadiran Guru Piket Harian'
                      : mode === 'kelas'
                        ? 'Absensi Kehadiran Mengajar Guru di Kelas'
                        : 'Absensi Guru Piket & Kehadiran Mengajar di Kelas'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Rekapitulasi kehadiran {scopeLabel.toLowerCase()} yang dilaporkan oleh akun Waka Kurikulum
              </p>
            </div>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap self-start sm:self-auto ${
                submittedRecords.length === 0
                  ? 'bg-amber-50 border-amber-200 text-amber-800'
                  : 'bg-emerald-50 border-emerald-200 text-emerald-800'
              }`}
            >
              {submittedRecords.length === 0 ? (
                <>
                  <Clock className="w-3.5 h-3.5" />
                  <span>Menunggu Laporan Waka Kurikulum</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>{submittedRecords.length} Laporan Diterima</span>
                </>
              )}
            </span>
          </div>

          {submittedRecords.length === 0 ? (
            <div className="p-4 rounded-lg bg-amber-50/70 border border-amber-200 flex items-start gap-3 text-amber-900">
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div className="space-y-1">
                <p className="text-xs font-bold">
                  Admin menunggu laporan {scopeLabel.toLowerCase()} dari {wakakurAccountLabel}
                </p>
                <p className="text-xs text-amber-800">
                  Akun Waka Kurikulum sedang mengisi data absensi {scopeLabel.toLowerCase()}. Setelah seluruh absensi diisi dan dikirim oleh Waka Kurikulum, laporan lengkap otomatis tampil pada tabel di bawah ini.
                </p>
              </div>
            </div>
          ) : (
            <div className="p-4 rounded-lg bg-emerald-50/70 border border-emerald-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 text-emerald-900">
              <div className="flex items-start gap-3">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5 text-emerald-700" />
                <div>
                  <p className="text-xs font-bold">
                    Laporan lengkap absensi {scopeLabel.toLowerCase()} telah dikirimkan oleh {latestSubmissionInfo?.reporter}
                  </p>
                  <p className="text-xs text-emerald-800 mt-0.5">
                    Tanggal laporan masuk:{' '}
                    <span className="font-mono tabular-nums font-semibold">
                      {latestSubmissionInfo?.submittedAt}
                    </span>{' '}
                    · Total {submittedRecords.length} catatan siap diperiksa di tabel rekap.
                  </p>
                </div>
              </div>
            </div>
          )}
        </section>
      ) : (
        <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                {editingId
                  ? `Edit Absensi ${scopeLabel}`
                  : isPiketGerbang
                    ? 'Catat Absensi Guru Piket Gerbang'
                    : isPiketKebersihan
                      ? 'Catat Absensi Guru Piket Kebersihan'
                      : mode === 'piket'
                        ? 'Catat Absensi Guru Piket Harian'
                        : mode === 'kelas'
                          ? 'Catat Absensi Kehadiran Mengajar Guru di Kelas'
                          : 'Catat Absensi Guru Piket & Kehadiran Mengajar di Kelas'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Isi seluruh absensi {scopeLabel.toLowerCase()} terlebih dahulu, lalu kirimkan laporan lengkap ke Admin
              </p>
            </div>

            <div className="flex items-center gap-2">
              {mode === 'all' && (
                <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                  <button
                    type="button"
                    onClick={() => handleDutyTypeChange('Guru Piket')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      dutyType === 'Guru Piket'
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Guru Piket
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDutyTypeChange('Guru Kelas')}
                    className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      dutyType === 'Guru Kelas'
                        ? 'bg-white text-emerald-800 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    Guru di Kelas
                  </button>
                </div>
              )}

              {editingId && (
                <button
                  type="button"
                  onClick={resetForm}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal</span>
                </button>
              )}
            </div>
          </div>

          <form
            onSubmit={handleSubmit}
            className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
          >
            <div className="lg:col-span-2">
              <div className="flex items-center justify-between gap-1 mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Tanggal
                </label>
                <span className="text-[11px] font-semibold text-emerald-700">
                  {getDayNameFromDate(date)}
                </span>
              </div>
              <input
                type="date"
                required
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nama Guru
              </label>
              <select
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
              >
                {teacherNameOptions.map((name) => (
                  <option key={name} value={name}>
                    {name}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dutyType === 'Guru Piket' ? 'Area Tugas Piket' : 'Kelas / Rombel'}
              </label>
              {dutyType === 'Guru Piket' ? (
                isPiketGerbang || isPiketKebersihan ? (
                  <select
                    value={rombel}
                    onChange={(e) => setRombel(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                  >
                    {Array.from(
                      new Set([
                        ...(isPiketGerbang
                          ? PIKET_GERBANG_AREAS
                          : PIKET_KEBERSIHAN_AREAS),
                        ...(rombel ? [rombel] : []),
                      ])
                    ).map((area) => (
                      <option key={area} value={area}>
                        {area}
                      </option>
                    ))}
                  </select>
                ) : (
                  <input
                    type="text"
                    required
                    value={rombel}
                    onChange={(e) => setRombel(e.target.value)}
                    placeholder="Piket Gerbang / Piket Kebersihan"
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                )
              ) : (
                <select
                  value={rombel}
                  onChange={(e) => setRombel(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                >
                  {rombels.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}
            </div>

            <div className="lg:col-span-3">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                {dutyType === 'Guru Piket'
                  ? 'Shift / Sesi Piket'
                  : 'Jam Ke- & Mata Pelajaran'}
              </label>
              {dutyType === 'Guru Piket' ? (
                <select
                  value={scheduleSlot}
                  onChange={(e) => setScheduleSlot(e.target.value)}
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                >
                  {Array.from(
                    new Set([
                      ...activeShiftOptions,
                      ...(scheduleSlot ? [scheduleSlot] : []),
                    ])
                  ).map((shift) => (
                    <option key={shift} value={shift}>
                      {shift}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  value={scheduleSlot}
                  onChange={(e) => setScheduleSlot(e.target.value)}
                  placeholder="Contoh: Jam 1-3 · Produktif TKJ"
                  className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              )}
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Status Kehadiran
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as TeacherAttendanceStatus)
                }
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
              >
                {ATTENDANCE_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-2">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Jam Hadir
              </label>
              <input
                type="time"
                value={checkInTime}
                onChange={(e) => setCheckInTime(e.target.value)}
                disabled={
                  status === 'Tidak Hadir' || status === 'Izin' || status === 'Sakit'
                }
                className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-8">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Keterangan Piket / Catatan Kelas
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Catatan piket harian, keterlambatan, atau guru pengganti jika berhalangan..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="sm:col-span-2 lg:col-span-2">
              <button
                type="submit"
                disabled={isSaving}
                className="w-full py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                {editingId ? (
                  <Save className="w-3.5 h-3.5" />
                ) : (
                  <Plus className="w-3.5 h-3.5" />
                )}
                <span>{editingId ? 'Update' : 'Simpan Draft'}</span>
              </button>
            </div>
          </form>

          {/* Bar Pengiriman Laporan Lengkap ke Admin */}
          <div className="pt-4 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="text-xs text-slate-600">
              <span className="font-semibold text-slate-800">
                Status Pengiriman Laporan:
              </span>{' '}
              <span className="font-mono font-bold text-amber-700 tabular-nums">
                {draftRecords.length} Draft
              </span>{' '}
              siap dikirim ·{' '}
              <span className="font-mono font-bold text-emerald-700 tabular-nums">
                {submittedRecords.length} Terkirim ke Admin
              </span>
            </div>

            <button
              type="button"
              disabled={isSubmittingReport || draftRecords.length === 0}
              onClick={handleSendReportToAdmin}
              className="py-2 px-4 bg-slate-900 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" />
              <span>
                {isSubmittingReport
                  ? 'Mengirim Laporan...'
                  : draftRecords.length > 0
                    ? `Selesai & Kirim ${draftRecords.length} Laporan ke Admin`
                    : 'Semua Laporan Sudah Terkirim ke Admin'}
              </span>
            </button>
          </div>
        </section>
      )}

      {/* Section 2: Tabel Rekap Absensi */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              {isAdmin
                ? `Laporan Absensi ${scopeLabel} dari Waka Kurikulum (${filteredRecords.length})`
                : `Rekap Absensi ${scopeLabel} (${filteredRecords.length})`}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {isAdmin
                ? `Daftar lengkap kehadiran ${scopeLabel.toLowerCase()} yang sudah diisi dan dikirim oleh Waka Kurikulum`
                : `Pantau dan lengkapi kehadiran ${scopeLabel.toLowerCase()} sebelum dikirim ke Admin`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {mode === 'all' && (
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
                {(['ALL', 'Guru Piket', 'Guru Kelas'] as const).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => setFilterType(t)}
                    className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                      filterType === t
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {t === 'ALL' ? 'Semua' : t}
                  </button>
                ))}
              </div>
            )}

            {!isAnyPiketMode && (
              <select
                aria-label="Filter kelas absensi guru"
                value={filterRombel}
                onChange={(e) => setFilterRombel(e.target.value)}
                className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:outline-none focus:border-emerald-600"
              >
                <option value="ALL">Semua Kelas</option>
                {mode === 'all' && (
                  <>
                    <option value="Piket Gerbang">Piket Gerbang</option>
                    <option value="Piket Kebersihan">Piket Kebersihan</option>
                  </>
                )}
                {rombels.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            )}

            <div className="relative w-full sm:w-56">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari hari, guru, kelas..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>
        </div>

        <div className="px-6 py-2.5 bg-slate-50/70 border-b border-slate-200 flex flex-wrap items-center gap-1.5">
          <span className="text-[11px] font-semibold text-slate-500 mr-1">
            Hari:
          </span>
          {DAY_FILTER_OPTIONS.map((d) => {
            const isSelected = activeDay === d.id;
            const count =
              d.id === 'ALL'
                ? visibleSourceRecords.length
                : visibleSourceRecords.filter(
                    (r) => getDayNameFromDate(r.date) === d.id
                  ).length;
            return (
              <button
                key={d.id}
                type="button"
                onClick={() => setActiveDay(d.id)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  isSelected
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <span>{d.label}</span>
                <span
                  className={`text-[10px] font-mono tabular-nums px-1 py-0.2 rounded ${
                    isSelected
                      ? 'bg-emerald-700 text-emerald-50'
                      : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Hari &amp; Tanggal</th>
                <th className="px-4 py-3">
                  {isAnyPiketMode
                    ? 'Area Tugas Piket'
                    : mode === 'kelas'
                      ? 'Kelas / Rombel'
                      : 'Jenis & Kelas'}
                </th>
                <th className="px-4 py-3">Nama Guru</th>
                <th className="px-4 py-3">
                  {isAnyPiketMode
                    ? 'Shift / Sesi Piket'
                    : mode === 'kelas'
                      ? 'Jam Ke- & Mata Pelajaran'
                      : 'Shift / Jam & Mapel'}
                </th>
                <th className="px-4 py-3">Jam Hadir</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Laporan</th>
                {!isAdmin && <th className="px-4 py-3 text-right">Aksi</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td
                    colSpan={isAdmin ? 8 : 9}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    {isAdmin
                      ? submittedRecords.length === 0
                        ? `Belum ada laporan diterima. Admin menunggu akun ${wakakurAccountLabel} mengisi lengkap absensi ${scopeLabel.toLowerCase()} lalu mengirimkannya.`
                        : 'Tidak ada laporan absensi yang sesuai dengan filter ini.'
                      : `Belum ada catatan absensi ${scopeLabel.toLowerCase()} yang sesuai filter.`}
                  </td>
                </tr>
              ) : (
                filteredRecords.map((row) => {
                  const isSent = row.report_status === 'Dilaporkan';
                  return (
                    <tr
                      key={row.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs font-semibold text-slate-900">
                          {getDayNameFromDate(row.date)}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {row.date}
                        </p>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <p className="text-xs font-semibold text-emerald-800">
                          {row.duty_type}
                        </p>
                        <p className="text-[11px] text-slate-500">{row.rombel}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900">
                          {row.teacher_name}
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Pelapor: {row.recorded_by || '-'}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {row.schedule_slot}
                      </td>
                      <td className="px-4 py-3 text-xs font-mono text-slate-700 tabular-nums whitespace-nowrap">
                        {row.check_in_time}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center gap-1 text-xs font-semibold ${getStatusClass(
                            row.status
                          )}`}
                        >
                          {row.status === 'Hadir' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" />
                          )}
                          <span>{row.status}</span>
                        </span>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-600 max-w-xs">
                        <span className="line-clamp-2">{row.notes || '-'}</span>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        {isSent ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-emerald-200 bg-emerald-50 text-emerald-800 text-[11px] font-semibold">
                            <CheckCircle2 className="w-3 h-3" />
                            <span>Dilaporkan</span>
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md border border-amber-200 bg-amber-50 text-amber-800 text-[11px] font-semibold">
                            <Clock className="w-3 h-3" />
                            <span>Draft</span>
                          </span>
                        )}
                      </td>
                      {!isAdmin && (
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleEdit(row)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                              title="Edit Absensi Guru"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteTeacherAttendance(row.id)}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                              title="Hapus Absensi Guru"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      )}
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
