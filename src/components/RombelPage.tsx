import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Pencil,
  Plus,
  Save,
  School,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import {
  getDayNameFromDate,
  getUserRoles,
  type AttendanceRecord,
  type JadwalSubTab,
} from '../types/simon';
import { TeacherDutyAttendanceSection } from './TeacherDutyAttendanceSection';

const ROMBEL_DAY_OPTIONS: Array<{ id: JadwalSubTab; label: string }> = [
  { id: 'ALL', label: 'Semua Hari' },
  { id: 'Senin', label: 'Senin' },
  { id: 'Selasa', label: 'Selasa' },
  { id: 'Rabu', label: 'Rabu' },
  { id: 'Kamis', label: 'Kamis' },
  { id: 'Jumat', label: 'Jumat' },
  { id: 'Sabtu', label: 'Sabtu' },
];

export const RombelPage: React.FC = () => {
  const {
    currentUser,
    activeRole,
    activeRombelDay,
    setActiveRombelDay,
    users,
    rombels,
    attendance,
    saveAttendance,
    submitAttendanceReport,
    deleteAttendance,
  } = useSimon();

  const isAdmin = activeRole === 'admin';
  const todayStr = new Date().toISOString().split('T')[0];
  const [activeTab, setActiveTab] = useState<
    'siswa' | 'piket_gerbang' | 'piket_kebersihan' | 'kelas'
  >('siswa');

  const defaultRombel = useMemo(() => {
    const binaan = currentUser?.rombel_binaan?.trim();
    if (binaan && rombels.includes(binaan)) return binaan;
    return rombels[0] || '';
  }, [currentUser, rombels]);

  // State Absensi Siswa (H / I / S / A)
  const [editingAttId, setEditingAttId] = useState<number | null>(null);
  const [attDate, setAttDate] = useState(todayStr);
  const [attRombel, setAttRombel] = useState(defaultRombel);
  const [hadir, setHadir] = useState(28);
  const [izin, setIzin] = useState(0);
  const [sakit, setSakit] = useState(0);
  const [alpa, setAlpa] = useState(0);
  const [attFilterRombel, setAttFilterRombel] = useState('ALL');
  const [isSavingAtt, setIsSavingAtt] = useState(false);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  const rombelAccountStatus = useMemo(() => {
    return rombels.map((rombelName) => {
      const assignedUser = users.find(
        (u) =>
          u.rombel_binaan &&
          u.rombel_binaan.trim().toLowerCase() === rombelName.toLowerCase() &&
          getUserRoles(u).some((r) => r === 'walikelas' || r === 'guru')
      );
      const rombelSubmitted = attendance.filter(
        (a) => a.rombel === rombelName && a.report_status === 'Dilaporkan'
      );
      const rombelDrafts = attendance.filter(
        (a) => a.rombel === rombelName && a.report_status !== 'Dilaporkan'
      );
      const latestSubmitted = rombelSubmitted[0];
      return {
        rombel: rombelName,
        teacherLabel: assignedUser
          ? `${assignedUser.full_name} (@${assignedUser.username})`
          : latestSubmitted?.recorded_by || `Akun Guru / Wali Kelas ${rombelName}`,
        isReported: rombelSubmitted.length > 0,
        submittedCount: rombelSubmitted.length,
        draftCount: rombelDrafts.length,
        submittedAt: latestSubmitted?.submitted_at || latestSubmitted?.date || '',
      };
    });
  }, [rombels, users, attendance]);

  const submittedAttendance = useMemo(
    () => attendance.filter((a) => a.report_status === 'Dilaporkan'),
    [attendance]
  );

  const visibleAttendance = isAdmin ? submittedAttendance : attendance;

  const filteredAttendance = useMemo(
    () =>
      visibleAttendance.filter((a) => {
        if (attFilterRombel !== 'ALL' && a.rombel !== attFilterRombel) {
          return false;
        }
        if (
          activeRombelDay !== 'ALL' &&
          getDayNameFromDate(a.date) !== activeRombelDay
        ) {
          return false;
        }
        return true;
      }),
    [visibleAttendance, attFilterRombel, activeRombelDay]
  );

  const reportedRombelCount = useMemo(
    () => rombelAccountStatus.filter((r) => r.isReported).length,
    [rombelAccountStatus]
  );

  const pendingRombelCount = Math.max(0, rombels.length - reportedRombelCount);

  const draftCountForFilter = useMemo(
    () =>
      attendance.filter(
        (a) =>
          a.report_status !== 'Dilaporkan' &&
          (attFilterRombel === 'ALL' || a.rombel === attFilterRombel)
      ).length,
    [attendance, attFilterRombel]
  );

  const submittedCountForFilter = useMemo(
    () =>
      submittedAttendance.filter(
        (a) => attFilterRombel === 'ALL' || a.rombel === attFilterRombel
      ).length,
    [submittedAttendance, attFilterRombel]
  );

  const selectedRombelInfo = useMemo(
    () => rombelAccountStatus.find((r) => r.rombel === attFilterRombel) || null,
    [rombelAccountStatus, attFilterRombel]
  );

  const resetAttForm = () => {
    setEditingAttId(null);
    setAttDate(todayStr);
    setAttRombel(defaultRombel);
    setHadir(28);
    setIzin(0);
    setSakit(0);
    setAlpa(0);
  };

  const handleAttSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const h = Math.max(0, Number(hadir));
    const i = Math.max(0, Number(izin));
    const s = Math.max(0, Number(sakit));
    const a = Math.max(0, Number(alpa));
    const existingRow = editingAttId
      ? attendance.find((row) => row.id === editingAttId)
      : undefined;

    setIsSavingAtt(true);
    const ok = await saveAttendance(
      {
        date: attDate,
        rombel: attRombel,
        total_students: h + i + s + a,
        hadir: h,
        izin: i,
        sakit: s,
        alpa: a,
        recorded_by: currentUser?.full_name || 'Guru Kelas',
        report_status: existingRow?.report_status || 'Draft',
        submitted_at: existingRow?.submitted_at || '',
      },
      editingAttId
    );
    setIsSavingAtt(false);
    if (ok) resetAttForm();
  };

  const handleSendReportToAdmin = async () => {
    setIsSubmittingReport(true);
    await submitAttendanceReport(
      currentUser?.full_name || 'Guru Kelas',
      attFilterRombel
    );
    setIsSubmittingReport(false);
  };

  const handleEditAtt = (att: AttendanceRecord) => {
    setEditingAttId(att.id);
    setAttDate(att.date);
    setAttRombel(att.rombel);
    setHadir(att.hadir);
    setIzin(att.izin);
    setSakit(att.sakit);
    setAlpa(att.alpa);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setActiveTab('siswa')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'siswa'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Rombel & Absensi Siswa
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('piket_gerbang')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'piket_gerbang'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Piket Gerbang
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('piket_kebersihan')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'piket_kebersihan'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Piket Kebersihan
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('kelas')}
          className={`px-4 py-2 text-xs font-semibold rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
            activeTab === 'kelas'
              ? 'bg-white text-emerald-800 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Absensi Guru Kelas
        </button>
      </div>

      {activeTab === 'piket_gerbang' ? (
        <TeacherDutyAttendanceSection
          mode="piket_gerbang"
          selectedDay={activeRombelDay}
          onSelectDay={setActiveRombelDay}
        />
      ) : activeTab === 'piket_kebersihan' ? (
        <TeacherDutyAttendanceSection
          mode="piket_kebersihan"
          selectedDay={activeRombelDay}
          onSelectDay={setActiveRombelDay}
        />
      ) : activeTab === 'kelas' ? (
        <TeacherDutyAttendanceSection
          mode="kelas"
          selectedDay={activeRombelDay}
          onSelectDay={setActiveRombelDay}
        />
      ) : (
        <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div className="flex items-start gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <School className="w-5 h-5" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Absensi Kehadiran Siswa per Rombel ({rombels.length} Kelas)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  {isAdmin
                    ? 'Admin menunggu pengiriman laporan absensi kehadiran siswa dari masing-masing akun guru per rombel'
                    : 'Catat jumlah siswa Hadir (H), Izin (I), Sakit (S), dan Alpa (A) per rombel, lalu kirim laporan ke Admin'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {isAdmin && (
                <span
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold whitespace-nowrap ${
                    reportedRombelCount === 0 || pendingRombelCount > 0
                      ? 'bg-amber-50 border-amber-200 text-amber-800'
                      : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                  }`}
                >
                  {reportedRombelCount === 0 ? (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>Menunggu Laporan Guru</span>
                    </>
                  ) : pendingRombelCount > 0 ? (
                    <>
                      <Clock className="w-3.5 h-3.5" />
                      <span>
                        {reportedRombelCount}/{rombels.length} Rombel Dilaporkan
                      </span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5" />
                      <span>Seluruh Rombel Dilaporkan</span>
                    </>
                  )}
                </span>
              )}
              {!isAdmin && editingAttId && (
                <button
                  type="button"
                  onClick={resetAttForm}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Batal Edit</span>
                </button>
              )}
              <select
                value={attFilterRombel}
                onChange={(e) => setAttFilterRombel(e.target.value)}
                aria-label="Filter absensi berdasarkan kelas"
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

          {/* Filter Nama Hari */}
          <div className="p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-semibold text-slate-500 mr-1">
              Hari:
            </span>
            {ROMBEL_DAY_OPTIONS.map((d) => {
              const isSelected = activeRombelDay === d.id;
              const count =
                d.id === 'ALL'
                  ? visibleAttendance.length
                  : visibleAttendance.filter(
                      (a) => getDayNameFromDate(a.date) === d.id
                    ).length;
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => setActiveRombelDay(d.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-emerald-600 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <span>{d.label}</span>
                  <span
                    className={`text-[10px] font-mono tabular-nums px-1 rounded ${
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

          {/* Ringkasan Status Pengiriman Laporan per Rombel */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {rombelAccountStatus.map((item) => {
              const isSelected = attFilterRombel === item.rombel;
              return (
                <button
                  key={item.rombel}
                  type="button"
                  onClick={() =>
                    setAttFilterRombel((prev) =>
                      prev === item.rombel ? 'ALL' : item.rombel
                    )
                  }
                  className={`text-left p-3.5 rounded-lg border transition-colors cursor-pointer ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/40'
                      : 'border-slate-200 bg-slate-50/60 hover:border-slate-300'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-display font-bold text-xs text-slate-900">
                      {item.rombel}
                    </span>
                    <span
                      className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                        item.isReported
                          ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                          : 'bg-amber-50 border-amber-200 text-amber-800'
                      }`}
                    >
                      {item.isReported ? (
                        <>
                          <CheckCircle2 className="w-3 h-3" />
                          <span>Dilaporkan</span>
                        </>
                      ) : (
                        <>
                          <Clock className="w-3 h-3" />
                          <span>Menunggu Laporan</span>
                        </>
                      )}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600 mt-1.5 truncate">
                    {item.teacherLabel}
                  </p>
                  <p className="text-[11px] text-slate-500 mt-0.5">
                    {item.isReported
                      ? `${item.submittedCount} laporan diterima (${item.submittedAt})`
                      : 'Belum dikirim oleh akun guru'}
                  </p>
                </button>
              );
            })}
          </div>

          {!isAdmin && (
            <>
              <form
                onSubmit={handleAttSubmit}
                className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-3 items-end"
              >
                <div>
                  <div className="flex items-center justify-between gap-1 mb-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      Tanggal
                    </label>
                    <span className="text-[11px] font-semibold text-emerald-700">
                      {getDayNameFromDate(attDate)}
                    </span>
                  </div>
                  <input
                    type="date"
                    required
                    value={attDate}
                    onChange={(e) => setAttDate(e.target.value)}
                    className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kelas / Rombel
                  </label>
                  <select
                    value={attRombel}
                    onChange={(e) => setAttRombel(e.target.value)}
                    className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
                  >
                    {rombels.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-emerald-800 mb-1">
                    Hadir (H)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={hadir}
                    onChange={(e) => setHadir(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-emerald-200 bg-emerald-50/50 rounded-lg focus:outline-none focus:border-emerald-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-sky-800 mb-1">
                    Izin (I)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={izin}
                    onChange={(e) => setIzin(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-sky-200 bg-sky-50/50 rounded-lg focus:outline-none focus:border-sky-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-amber-800 mb-1">
                    Sakit (S)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={sakit}
                    onChange={(e) => setSakit(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-amber-200 bg-amber-50/50 rounded-lg focus:outline-none focus:border-amber-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-rose-800 mb-1">
                    Alpa (A)
                  </label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={alpa}
                    onChange={(e) => setAlpa(Number(e.target.value))}
                    className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-rose-200 bg-rose-50/50 rounded-lg focus:outline-none focus:border-rose-600"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSavingAtt}
                  className="col-span-2 sm:col-span-1 py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
                >
                  {editingAttId ? (
                    <Save className="w-3.5 h-3.5" />
                  ) : (
                    <Plus className="w-3.5 h-3.5" />
                  )}
                  <span>{editingAttId ? 'Update' : 'Simpan Draft'}</span>
                </button>
              </form>

              <div className="p-3.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    Status Pengiriman Laporan{attFilterRombel !== 'ALL' ? ` (${attFilterRombel})` : ''}:
                  </span>{' '}
                  <span className="font-mono tabular-nums font-semibold text-amber-700">
                    {draftCountForFilter} draft
                  </span>{' '}
                  menunggu dikirim ·{' '}
                  <span className="font-mono tabular-nums font-semibold text-emerald-700">
                    {submittedCountForFilter} telah dilaporkan
                  </span>{' '}
                  ke Admin.
                </div>
                <button
                  type="button"
                  disabled={isSubmittingReport || draftCountForFilter === 0}
                  onClick={handleSendReportToAdmin}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 disabled:bg-slate-200 disabled:text-slate-500 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
                >
                  <Send className="w-3.5 h-3.5" />
                  <span>
                    {draftCountForFilter === 0
                      ? 'Laporan Sudah Dikirim'
                      : attFilterRombel !== 'ALL'
                        ? `Kirim Laporan ${attFilterRombel} ke Admin (${draftCountForFilter})`
                        : `Selesai & Kirim Laporan ke Admin (${draftCountForFilter})`}
                  </span>
                </button>
              </div>
            </>
          )}

          {isAdmin && filteredAttendance.length === 0 ? (
            <div className="p-5 rounded-lg bg-amber-50/70 border border-amber-200 flex items-start gap-3 text-amber-900">
              <Clock className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
              <div className="space-y-1">
                <p className="text-xs font-bold">
                  {attFilterRombel === 'ALL'
                    ? 'Menunggu Laporan dari Masing-Masing Akun Guru'
                    : `Menunggu Laporan dari ${selectedRombelInfo?.teacherLabel || `Akun Guru ${attFilterRombel}`}`}
                </p>
                <p className="text-xs text-amber-800">
                  {attFilterRombel === 'ALL'
                    ? 'Belum ada akun guru / wali kelas yang mengirim laporan absensi kehadiran siswa. Selama laporan belum dikirim, Admin belum dapat melihat rincian kehadiran dan status tetap Menunggu Laporan.'
                    : `Akun guru untuk kelas ${attFilterRombel} belum mengirim laporan absensi kehadiran siswa. Admin baru dapat melihat data kehadiran kelas ${attFilterRombel} setelah laporan dikirim oleh akun guru tersebut.`}
                </p>
              </div>
            </div>
          ) : (
            <>
              {isAdmin && attFilterRombel === 'ALL' && pendingRombelCount > 0 && (
                <div className="p-3.5 rounded-lg bg-amber-50/70 border border-amber-200 flex items-center gap-2.5 text-xs text-amber-900">
                  <Clock className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>
                    <strong className="font-semibold">
                      {pendingRombelCount} rombel masih berstatus Menunggu Laporan.
                    </strong>{' '}
                    Hanya absensi dari rombel yang sudah dikirimkan oleh akun gurunya yang ditampilkan di bawah ini.
                  </span>
                </div>
              )}

              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                      <th className="px-4 py-2.5">Hari &amp; Tanggal</th>
                      <th className="px-4 py-2.5">Rombel</th>
                      <th className="px-4 py-2.5 text-right text-emerald-800">
                        Hadir (H)
                      </th>
                      <th className="px-4 py-2.5 text-right text-sky-800">
                        Izin (I)
                      </th>
                      <th className="px-4 py-2.5 text-right text-amber-800">
                        Sakit (S)
                      </th>
                      <th className="px-4 py-2.5 text-right text-rose-800">
                        Alpa (A)
                      </th>
                      <th className="px-4 py-2.5 text-right">Total</th>
                      <th className="px-4 py-2.5">Akun Guru / Pelapor</th>
                      <th className="px-4 py-2.5">Status Laporan</th>
                      {!isAdmin && <th className="px-4 py-2.5 text-right">Aksi</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredAttendance.length === 0 ? (
                      <tr>
                        <td
                          colSpan={isAdmin ? 9 : 10}
                          className="px-4 py-8 text-center text-xs text-slate-500"
                        >
                          Belum ada catatan absensi siswa untuk filter ini.
                        </td>
                      </tr>
                    ) : (
                      filteredAttendance.map((att) => {
                        const isReported = att.report_status === 'Dilaporkan';
                        return (
                          <tr
                            key={att.id}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <p className="text-xs font-semibold text-slate-900">
                                {getDayNameFromDate(att.date)}
                              </p>
                              <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                                {att.date}
                              </p>
                            </td>
                            <td className="px-4 py-2.5 text-xs font-bold text-slate-900 whitespace-nowrap">
                              {att.rombel}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-emerald-700 tabular-nums">
                              {att.hadir}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-sky-700 tabular-nums">
                              {att.izin}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-amber-700 tabular-nums">
                              {att.sakit}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs font-mono font-bold text-rose-700 tabular-nums">
                              {att.alpa}
                            </td>
                            <td className="px-4 py-2.5 text-right text-xs font-mono font-semibold text-slate-700 tabular-nums">
                              {att.total_students}
                            </td>
                            <td className="px-4 py-2.5 text-xs text-slate-600">
                              {att.recorded_by || '-'}
                            </td>
                            <td className="px-4 py-2.5 whitespace-nowrap">
                              <span
                                className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border text-[11px] font-semibold ${
                                  isReported
                                    ? 'bg-emerald-50 border-emerald-200 text-emerald-700'
                                    : 'bg-amber-50 border-amber-200 text-amber-800'
                                }`}
                              >
                                {isReported ? (
                                  <>
                                    <CheckCircle2 className="w-3 h-3" />
                                    <span>Dilaporkan</span>
                                  </>
                                ) : (
                                  <>
                                    <Clock className="w-3 h-3" />
                                    <span>Draft (Belum Dikirim)</span>
                                  </>
                                )}
                              </span>
                            </td>
                            {!isAdmin && (
                              <td className="px-4 py-2.5 text-right whitespace-nowrap">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => handleEditAtt(att)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                                    title="Edit Absensi"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteAttendance(att.id)}
                                    className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                                    title="Hapus Absensi"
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
            </>
          )}
        </section>
      )}
    </div>
  );
};
