import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  ChevronRight,
  ClipboardList,
  Clock,
  Download,
  ExternalLink,
  Eye,
  FileCheck2,
  FileText,
  Save,
  School,
  Users,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import {
  formatAssessmentNotes,
  getAllCompletedAssessments,
  getUnitCompletionSummary,
  isAwaitingAdminGrade,
  parseAssessmentNotes,
} from '../lib/assessmentUtils';
import { parseAttachmentMeta } from '../lib/crypto';
import {
  ASSESSMENT_CATEGORY_LABELS,
  type Assessment,
  type AssessmentCategory,
} from '../types/simon';
import { DocumentationThumb, PhotoPreviewModal } from './DocumentationMedia';

const UNIT_PROGRESS_CONFIG: Array<{
  key: AssessmentCategory;
  label: string;
  barClass: string;
}> = [
  { key: 'wakakur', label: 'Waka Kurikulum', barClass: 'bg-emerald-600' },
  { key: 'wakasis', label: 'Waka Kesiswaan', barClass: 'bg-teal-600' },
  { key: 'wakasarpras', label: 'Waka Sarpras', barClass: 'bg-cyan-600' },
  { key: 'bk', label: 'Bimbingan Konseling (BK)', barClass: 'bg-indigo-600' },
  { key: 'bendahara', label: 'Bendahara', barClass: 'bg-sky-600' },
  { key: 'guru', label: 'Guru', barClass: 'bg-amber-500' },
  { key: 'walikelas', label: 'Wali Kelas', barClass: 'bg-emerald-500' },
];

export const DashboardPage: React.FC = () => {
  const {
    users,
    teachers,
    assessments,
    attendance,
    schoolIdentity,
    activeRole,
    setActiveMenu,
    setActiveAssessmentTab,
    saveAssessment,
    saveSchoolIdentity,
  } = useSimon();

  const [isEditingKop, setIsEditingKop] = useState(false);
  const [kopNameInput, setKopNameInput] = useState('');
  const [kopSubtitleInput, setKopSubtitleInput] = useState('');
  const [isSavingKop, setIsSavingKop] = useState(false);

  const [previewItem, setPreviewItem] = useState<Assessment | null>(null);
  const [statusFilter, setStatusFilter] = useState<'all' | 'pending' | 'graded'>('all');
  const [unitFilter, setUnitFilter] = useState<'all' | AssessmentCategory>('all');
  const [gradingItem, setGradingItem] = useState<Assessment | null>(null);
  const [gradeScore, setGradeScore] = useState('90');
  const [gradeAdminNote, setGradeAdminNote] = useState('');
  const [hasReviewedInModal, setHasReviewedInModal] = useState(false);
  const [viewedItemIds, setViewedItemIds] = useState<Record<number, boolean>>({});
  const [isSavingGrade, setIsSavingGrade] = useState(false);

  const completedAssessments = useMemo(
    () => getAllCompletedAssessments(assessments),
    [assessments]
  );

  const gradedAssessments = useMemo(
    () => completedAssessments.filter((a) => !isAwaitingAdminGrade(a)),
    [completedAssessments]
  );

  const awaitingCount = useMemo(
    () => completedAssessments.filter((a) => isAwaitingAdminGrade(a)).length,
    [completedAssessments]
  );

  const photoEvidenceCount = useMemo(
    () => completedAssessments.filter((a) => Boolean(a.photo_url)).length,
    [completedAssessments]
  );

  const avgScore = useMemo(() => {
    if (gradedAssessments.length === 0) return 0;
    const total = gradedAssessments.reduce(
      (sum, item) => sum + Number(item.score || 0),
      0
    );
    return Math.round(total / gradedAssessments.length);
  }, [gradedAssessments]);

  const submittedAttendance = useMemo(
    () => attendance.filter((row) => row.report_status === 'Dilaporkan'),
    [attendance]
  );

  const reportedRombelCount = useMemo(
    () => new Set(submittedAttendance.map((row) => row.rombel)).size,
    [submittedAttendance]
  );

  const attSummary = useMemo(
    () =>
      submittedAttendance.reduce(
        (acc, row) => ({
          hadir: acc.hadir + Number(row.hadir || 0),
          izin: acc.izin + Number(row.izin || 0),
          sakit: acc.sakit + Number(row.sakit || 0),
          alpa: acc.alpa + Number(row.alpa || 0),
        }),
        { hadir: 0, izin: 0, sakit: 0, alpa: 0 }
      ),
    [submittedAttendance]
  );

  const filteredAssessments = useMemo(() => {
    return completedAssessments.filter((item) => {
      if (unitFilter !== 'all' && item.category !== unitFilter) return false;
      if (statusFilter === 'pending' && !isAwaitingAdminGrade(item)) return false;
      if (statusFilter === 'graded' && isAwaitingAdminGrade(item)) return false;
      return true;
    });
  }, [completedAssessments, unitFilter, statusFilter]);

  const handleOpenUnit = (unitKey: AssessmentCategory) => {
    setActiveAssessmentTab(unitKey);
    setActiveMenu('penilaian');
  };

  const handlePreviewEvidence = (item: Assessment) => {
    setViewedItemIds((prev) => ({ ...prev, [item.id]: true }));
    setPreviewItem(item);
  };

  const openGradingModal = (item: Assessment) => {
    const parsed = parseAssessmentNotes(item.notes);
    setGradingItem(item);
    setGradeScore(isAwaitingAdminGrade(item) ? '90' : String(item.score));
    setGradeAdminNote(parsed.adminNotes);
    setHasReviewedInModal(Boolean(viewedItemIds[item.id]) || !isAwaitingAdminGrade(item));
  };

  const handleConfirmGrade = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!gradingItem || !hasReviewedInModal) return;
    const parsed = parseAssessmentNotes(gradingItem.notes);
    const numericScore = Math.max(0, Math.min(100, Number(gradeScore || 0)));
    const combinedNotes = formatAssessmentNotes(
      parsed.reporterNotes,
      gradeAdminNote
    );

    setIsSavingGrade(true);
    const ok = await saveAssessment(
      {
        category: gradingItem.category,
        teacher_name: gradingItem.teacher_name,
        indicator: gradingItem.indicator,
        score: numericScore,
        status: 'Sudah Dinilai',
        notes: combinedNotes,
        created_at: gradingItem.created_at,
        photoFile: null,
        existingPhotoUrl: gradingItem.photo_url,
      },
      gradingItem.id
    );
    setIsSavingGrade(false);

    if (ok) {
      setViewedItemIds((prev) => ({ ...prev, [gradingItem.id]: true }));
      setGradingItem(null);
    }
  };

  const openKopEditor = () => {
    setKopNameInput(schoolIdentity.foundation_name || '');
    setKopSubtitleInput(schoolIdentity.foundation_subtitle || '');
    setIsEditingKop(true);
  };

  const handleSaveKop = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingKop(true);
    const ok = await saveSchoolIdentity({
      ...schoolIdentity,
      foundation_name: kopNameInput,
      foundation_subtitle: kopSubtitleInput,
    });
    setIsSavingKop(false);
    if (ok) {
      setIsEditingKop(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Ringkasan Identitas Sekolah dengan Logo Yayasan (Kiri) & Logo Sekolah (Kanan) */}
      <section className="bg-white px-5 py-4 rounded-xl border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Sebelah Kiri: Logo Yayasan + Upload */}
        <div className="flex items-center gap-3 shrink-0">
          <div className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
            {schoolIdentity.foundation_logo &&
            parseAttachmentMeta(schoolIdentity.foundation_logo).cleanUrl ? (
              <img
                src={parseAttachmentMeta(schoolIdentity.foundation_logo).cleanUrl}
                alt="Logo Yayasan"
                className="w-full h-full object-contain p-1"
              />
            ) : (
              <Building2 className="w-6 h-6 text-emerald-700" />
            )}
          </div>
          <div className="space-y-1">
            <p className="text-[11px] font-semibold text-slate-500">
              Logo Yayasan
            </p>
          </div>
        </div>

        {/* Tengah: Identitas Sekolah & 2 Kolom Kop Yayasan */}
        <div className="flex-1 min-w-0 text-left md:text-center space-y-1.5">
          {isEditingKop ? (
            <form
              onSubmit={handleSaveKop}
              className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-2xl md:mx-auto p-2.5 rounded-lg bg-slate-50 border border-slate-200 text-left"
            >
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Nama Yayasan (Kop Baris 1)
                </label>
                <input
                  type="text"
                  value={kopNameInput}
                  onChange={(e) => setKopNameInput(e.target.value)}
                  placeholder="YAYASAN PONDOK PESANTREN..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div>
                <label className="block text-[10px] font-semibold text-slate-600 mb-1">
                  Keterangan Yayasan (Kop Baris 2)
                </label>
                <input
                  type="text"
                  value={kopSubtitleInput}
                  onChange={(e) => setKopSubtitleInput(e.target.value)}
                  placeholder="BIDANG PENDIDIKAN / SK..."
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-md focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="sm:col-span-2 flex items-center justify-end gap-1.5">
                <button
                  type="button"
                  onClick={() => setIsEditingKop(false)}
                  className="px-2.5 py-1 text-[11px] font-semibold text-slate-600 bg-white border border-slate-200 rounded-md hover:bg-slate-100 cursor-pointer"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isSavingKop}
                  className="px-3 py-1 text-[11px] font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-md cursor-pointer"
                >
                  {isSavingKop ? 'Menyimpan...' : 'Simpan Kop'}
                </button>
              </div>
            </form>
          ) : schoolIdentity.foundation_name || schoolIdentity.foundation_subtitle ? (
            <div className="space-y-0.5 pb-1 border-b border-slate-200 max-w-xl md:mx-auto">
              {schoolIdentity.foundation_name && (
                <p className="text-xs font-bold uppercase tracking-wide text-emerald-800">
                  {schoolIdentity.foundation_name}
                </p>
              )}
              {schoolIdentity.foundation_subtitle && (
                <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                  {schoolIdentity.foundation_subtitle}
                </p>
              )}
            </div>
          ) : activeRole === 'admin' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-w-xl md:mx-auto pb-1">
              <button
                type="button"
                onClick={openKopEditor}
                className="px-3 py-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-medium text-slate-500 hover:text-emerald-800 transition-colors truncate cursor-pointer"
              >
                + Kolom Kop Yayasan 1
              </button>
              <button
                type="button"
                onClick={openKopEditor}
                className="px-3 py-1.5 rounded-md border border-dashed border-slate-300 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 text-[11px] font-medium text-slate-500 hover:text-emerald-800 transition-colors truncate cursor-pointer"
              >
                + Kolom Kop Yayasan 2
              </button>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center md:justify-center gap-x-2.5 gap-y-1 text-xs text-slate-600">
            <span className="font-display font-bold text-sm text-slate-900">
              {schoolIdentity.school_name.toUpperCase()}
            </span>
          </div>
          {schoolIdentity.accreditation && (
            <div className="text-xs font-medium text-slate-600">
              <span>Akreditasi {schoolIdentity.accreditation}</span>
            </div>
          )}
          {schoolIdentity.sk_number && (
            <div className="text-[11px] font-medium text-slate-600 font-mono tabular-nums">
              <span>SK Nomor: {schoolIdentity.sk_number}</span>
            </div>
          )}
          {schoolIdentity.address && (
            <div className="flex flex-wrap items-center md:justify-center gap-x-2.5 gap-y-1 text-xs text-slate-500">
              <span>{schoolIdentity.address}</span>
            </div>
          )}
        </div>

        {/* Sebelah Kanan: Logo Sekolah + Upload */}
        <div className="flex items-center justify-between md:justify-end gap-3 shrink-0">
          <div className="space-y-1 md:text-right">
            <p className="text-[11px] font-semibold text-slate-500">
              Logo Sekolah
            </p>
          </div>
          <div className="w-14 h-14 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
            {schoolIdentity.school_logo &&
            parseAttachmentMeta(schoolIdentity.school_logo).cleanUrl ? (
              <img
                src={parseAttachmentMeta(schoolIdentity.school_logo).cleanUrl}
                alt="Logo Sekolah"
                className="w-full h-full object-contain p-1"
              />
            ) : (
              <School className="w-6 h-6 text-emerald-700" />
            )}
          </div>
        </div>
      </section>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">Total Guru & Staf</p>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {teachers.length}
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-sky-50 text-sky-700 flex items-center justify-center shrink-0">
            <FileCheck2 className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Laporan Lengkap Masuk
            </p>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {completedAssessments.length}{' '}
              <span className="text-xs font-normal text-slate-500">
                ({photoEvidenceCount} Berkas)
              </span>
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center shrink-0">
            <Clock className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Menunggu Nilai Admin
            </p>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {awaitingCount}{' '}
              <span className="text-xs font-normal text-slate-500">Tugas</span>
            </p>
          </div>
        </div>

        <div className="bg-white p-5 rounded-xl border border-slate-200 flex items-center gap-4">
          <div className="w-11 h-11 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <p className="text-xs font-medium text-slate-500">
              Rata-rata Nilai Admin
            </p>
            <p className="font-display text-2xl font-bold text-slate-900 tabular-nums mt-0.5">
              {avgScore}%
            </p>
          </div>
        </div>
      </div>

      {/* Progres Tupoksi per Unit Akun & Rekap Kehadiran Siswa */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <section className="lg:col-span-2 bg-white p-6 rounded-xl border border-slate-200">
          <div className="flex items-center justify-between gap-4 mb-5">
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Pemantauan Tugas & Nilai per Akun Unit
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Admin menunggu setiap akun melengkapi seluruh tugas sebelum laporan, bukti file/foto, dan nilai dapat diproses
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveMenu('penilaian')}
              className="text-xs font-semibold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Buka Penilaian</span>
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="space-y-4">
            {UNIT_PROGRESS_CONFIG.map((unit) => {
              const summary = getUnitCompletionSummary(assessments, users, unit.key);
              const items = summary.completedAssessments;
              const graded = items.filter((a) => !isAwaitingAdminGrade(a));
              const pending = items.filter((a) => isAwaitingAdminGrade(a));
              const totalAccounts = summary.accountNames.length;
              const completedAccounts = summary.completedAccounts.length;
              const avg = graded.length
                ? Math.round(
                    graded.reduce((s, i) => s + Number(i.score || 0), 0) /
                      graded.length
                  )
                : 0;

              return (
                <div key={unit.key} className="space-y-1.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-slate-800">
                        {unit.label}
                      </span>
                      <span className="text-slate-400" aria-hidden="true">
                        ·
                      </span>
                      <span className="text-slate-500 font-mono tabular-nums">
                        {completedAccounts}/{totalAccounts} akun lengkap
                      </span>
                      {completedAccounts === 0 ? (
                        <>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-amber-700">
                            Menunggu laporan akun
                          </span>
                        </>
                      ) : pending.length > 0 ? (
                        <>
                          <span className="text-slate-400" aria-hidden="true">
                            ·
                          </span>
                          <span className="font-semibold text-sky-700">
                            {pending.length} tugas siap diperiksa
                          </span>
                        </>
                      ) : null}
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-slate-900 tabular-nums">
                        {graded.length > 0
                          ? `${avg}/100`
                          : completedAccounts === 0
                            ? 'Menunggu'
                            : 'Siap Dinilai'}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleOpenUnit(unit.key)}
                        className="text-xs font-semibold text-emerald-700 hover:text-emerald-900 hover:underline whitespace-nowrap cursor-pointer"
                      >
                        Pantau & Nilai
                      </button>
                    </div>
                  </div>
                  <div className="w-full h-2.5 bg-slate-100 rounded-sm overflow-hidden">
                    <div
                      className={`h-full ${unit.barClass} rounded-sm transition-all duration-300`}
                      style={{ width: `${avg}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        <section className="bg-white p-6 rounded-xl border border-slate-200 flex flex-col justify-between gap-5">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              Rekap Kehadiran Siswa
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 mb-5">
              {submittedAttendance.length === 0
                ? 'Menunggu laporan kehadiran siswa dari masing-masing akun guru'
                : `Akumulasi laporan resmi dari ${reportedRombelCount} rombel`}
            </p>

            <div className="grid grid-cols-2 gap-3">
              <div className="p-3.5 rounded-lg bg-emerald-50 border border-emerald-200">
                <span className="text-xs font-semibold text-emerald-800">
                  Hadir (H)
                </span>
                <p className="font-display text-2xl font-bold text-emerald-950 tabular-nums mt-1">
                  {attSummary.hadir}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-sky-50 border border-sky-200">
                <span className="text-xs font-semibold text-sky-800">
                  Izin (I)
                </span>
                <p className="font-display text-2xl font-bold text-sky-950 tabular-nums mt-1">
                  {attSummary.izin}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-amber-50 border border-amber-200">
                <span className="text-xs font-semibold text-amber-800">
                  Sakit (S)
                </span>
                <p className="font-display text-2xl font-bold text-amber-950 tabular-nums mt-1">
                  {attSummary.sakit}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-rose-50 border border-rose-200">
                <span className="text-xs font-semibold text-rose-800">
                  Alpa (A)
                </span>
                <p className="font-display text-2xl font-bold text-rose-950 tabular-nums mt-1">
                  {attSummary.alpa}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setActiveMenu('rombel')}
            className="w-full py-2.5 px-4 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold transition-colors flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <ClipboardList className="w-4 h-4" />
            <span>Kelola Rombel & Absensi</span>
          </button>
        </section>
      </div>

      {/* Tabel Tugas Sudah Dilaksanakan & Bukti Foto Setiap Akun */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              Laporan Lengkap & Bukti Lampiran Setiap Akun
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Menampilkan laporan lengkap beserta bukti foto atau dokumen dari akun Guru dan seluruh Waka yang telah mengisi semua tugasnya
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Filter Unit Akun"
              value={unitFilter}
              onChange={(e) =>
                setUnitFilter(e.target.value as 'all' | AssessmentCategory)
              }
              className="px-3 py-1.5 text-xs font-medium border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="all">Semua Unit Akun</option>
              {UNIT_PROGRESS_CONFIG.map((u) => (
                <option key={u.key} value={u.key}>
                  {u.label}
                </option>
              ))}
            </select>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setStatusFilter('all')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'all'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('pending')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'pending'
                    ? 'bg-white text-amber-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Menunggu Nilai ({awaitingCount})
              </button>
              <button
                type="button"
                onClick={() => setStatusFilter('graded')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  statusFilter === 'graded'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Sudah Dinilai
              </button>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3">Unit / Jabatan</th>
                <th className="px-4 py-3">Akun / Pelapor</th>
                <th className="px-4 py-3">Tugas Dapodik & Realisasi</th>
                <th className="px-4 py-3">Bukti Foto / File</th>
                <th className="px-4 py-3 text-right">Nilai Admin</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredAssessments.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    Menunggu akun guru dan waka melengkapi seluruh tugas mereka sebelum laporan dan bukti tampil di sini.
                  </td>
                </tr>
              ) : (
                filteredAssessments.map((item) => {
                  const awaiting = isAwaitingAdminGrade(item);
                  const parsed = parseAssessmentNotes(item.notes);
                  const fileMeta = item.photo_url
                    ? parseAttachmentMeta(item.photo_url)
                    : null;

                  return (
                    <tr
                      key={item.id}
                      className="hover:bg-slate-50 transition-colors"
                    >
                      <td className="px-4 py-3 text-xs font-medium text-emerald-800 whitespace-nowrap">
                        {ASSESSMENT_CATEGORY_LABELS[item.category]}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-semibold text-slate-900">
                          {item.teacher_name}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                          {item.created_at}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700 max-w-sm">
                        <p className="font-semibold text-slate-900 line-clamp-1">
                          {item.indicator}
                        </p>
                        {parsed.reporterNotes && (
                          <p className="text-[11px] text-slate-500 line-clamp-1 mt-0.5">
                            {parsed.reporterNotes}
                          </p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        {item.photo_url ? (
                          <div className="flex items-center gap-2">
                            <DocumentationThumb
                              photoUrl={item.photo_url}
                              alt={item.teacher_name}
                              onClick={() => handlePreviewEvidence(item)}
                              className="w-16 h-11"
                            />
                            <button
                              type="button"
                              onClick={() => handlePreviewEvidence(item)}
                              className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700 hover:text-emerald-900 px-2 py-1 rounded-lg hover:bg-emerald-50 transition-colors whitespace-nowrap cursor-pointer"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>
                                {fileMeta?.kind === 'image' ? 'Lihat Foto' : 'Lihat File'}
                              </span>
                            </button>
                          </div>
                        ) : (
                          <span className="text-[11px] text-slate-400">
                            Tanpa lampiran
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        {awaiting ? (
                          <span className="text-xs font-semibold text-amber-700">
                            Belum Dinilai
                          </span>
                        ) : (
                          <span className="font-mono text-xs font-bold text-emerald-700 tabular-nums">
                            {item.score}/100
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openGradingModal(item)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer"
                        >
                          {awaiting ? 'Periksa & Nilai' : 'Ubah Nilai'}
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      <PhotoPreviewModal
        isOpen={Boolean(previewItem)}
        photoUrl={previewItem?.photo_url || ''}
        title={
          previewItem
            ? `${previewItem.teacher_name} · ${ASSESSMENT_CATEGORY_LABELS[previewItem.category]}`
            : ''
        }
        caption={previewItem?.indicator || ''}
        onClose={() => setPreviewItem(null)}
      />

      {/* Modal Tinjau Bukti Foto / File & Pemberian Nilai Admin */}
      {gradingItem && (() => {
        const meta = gradingItem.photo_url
          ? parseAttachmentMeta(gradingItem.photo_url)
          : null;

        return (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/70 backdrop-blur-xs"
            onClick={() => setGradingItem(null)}
            role="dialog"
            aria-modal="true"
            aria-labelledby="admin-grade-modal-title"
          >
            <div
              className="bg-white rounded-xl max-w-2xl w-full overflow-hidden border border-slate-200 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <h3
                    id="admin-grade-modal-title"
                    className="font-display font-bold text-sm text-slate-900 truncate"
                  >
                    Tinjau Laporan & Bukti Lampiran Sebelum Beri Nilai
                  </h3>
                  <p className="text-xs text-slate-500 truncate mt-0.5">
                    {gradingItem.teacher_name} ·{' '}
                    {ASSESSMENT_CATEGORY_LABELS[gradingItem.category]} ·{' '}
                    {gradingItem.created_at}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setGradingItem(null)}
                  className="p-1.5 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-100 transition-colors cursor-pointer"
                  aria-label="Tutup modal penilaian"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form onSubmit={handleConfirmGrade} className="p-5 space-y-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-slate-900">
                    {gradingItem.indicator}
                  </p>
                  <p className="text-xs text-slate-600">
                    <span className="font-semibold text-slate-700">
                      Keterangan Pelapor:
                    </span>{' '}
                    {parseAssessmentNotes(gradingItem.notes).reporterNotes || '-'}
                  </p>
                </div>

                <div className="rounded-xl bg-slate-950 p-4 flex items-center justify-center min-h-[200px] max-h-[300px] overflow-hidden">
                  {meta?.kind === 'svg' ? (
                    <div className="w-full rounded-lg border border-emerald-500/30 bg-gradient-to-br from-emerald-950 via-slate-900 to-emerald-900 p-6 text-white space-y-2">
                      <span className="text-xs text-emerald-300">
                        Arsip Dokumentasi Tupoksi Dapodik
                      </span>
                      <p className="font-display text-base font-bold">
                        {meta.cleanUrl.replace('svg-preview:', '').split('|')[0]}
                      </p>
                      <p className="text-xs text-slate-300">
                        {meta.cleanUrl.replace('svg-preview:', '').split('|')[1]}
                      </p>
                    </div>
                  ) : meta?.kind === 'image' ? (
                    <img
                      src={meta.cleanUrl}
                      alt={gradingItem.indicator}
                      referrerPolicy="no-referrer"
                      className="max-w-full max-h-[260px] rounded-lg object-contain"
                    />
                  ) : meta?.kind === 'pdf' ? (
                    <iframe
                      src={meta.cleanUrl}
                      title={meta.fileName}
                      className="w-full h-[250px] rounded-lg bg-white"
                    />
                  ) : meta ? (
                    <div className="w-full rounded-lg border border-slate-700 bg-slate-900 p-5 text-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-10 rounded-lg bg-emerald-600/20 border border-emerald-500/40 flex items-center justify-center shrink-0">
                          <FileText className="w-5 h-5 text-emerald-300" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-bold truncate">{meta.fileName}</p>
                          <p className="text-[11px] text-slate-400">
                            Berkas {meta.extension.toUpperCase()} · Siap diunduh & diperiksa
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <a
                          href={meta.cleanUrl}
                          download={meta.fileName}
                          onClick={() => setHasReviewedInModal(true)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Download className="w-3.5 h-3.5" />
                          <span>Unduh</span>
                        </a>
                        <a
                          href={meta.cleanUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setHasReviewedInModal(true)}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                          <span>Buka</span>
                        </a>
                      </div>
                    </div>
                  ) : (
                    <div className="text-center text-slate-400 space-y-1.5">
                      <FileText className="w-7 h-7 mx-auto" />
                      <p className="text-xs">Tidak ada berkas lampiran.</p>
                    </div>
                  )}
                </div>

                <label className="flex items-start gap-2.5 p-3 rounded-lg bg-sky-50 border border-sky-200 text-xs text-sky-900 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={hasReviewedInModal}
                    onChange={(e) => setHasReviewedInModal(e.target.checked)}
                    className="mt-0.5 rounded border-sky-400 text-emerald-600 focus:ring-emerald-600"
                  />
                  <span>
                    Saya sudah melihat hasil laporan dan memeriksa bukti foto/file yang diunggah akun ini sebelum memberikan nilai.
                  </span>
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
                  <div className="sm:col-span-3">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Nilai Admin (0–100)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={100}
                      required
                      disabled={!hasReviewedInModal}
                      value={gradeScore}
                      onChange={(e) => setGradeScore(e.target.value)}
                      className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                  <div className="sm:col-span-9">
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      Catatan Evaluasi Admin (Opsional)
                    </label>
                    <input
                      type="text"
                      disabled={!hasReviewedInModal}
                      value={gradeAdminNote}
                      onChange={(e) => setGradeAdminNote(e.target.value)}
                      placeholder="Tulis catatan penilaian atau arahan untuk akun pelapor..."
                      className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg disabled:bg-slate-100 focus:outline-none focus:border-emerald-600"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                  <button
                    type="button"
                    onClick={() => setGradingItem(null)}
                    className="px-4 py-2 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold transition-colors cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    disabled={isSavingGrade || !hasReviewedInModal}
                    className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{isSavingGrade ? 'Menyimpan...' : 'Simpan Nilai'}</span>
                  </button>
                </div>
              </form>
            </div>
          </div>
        );
      })()}
    </div>
  );
};
