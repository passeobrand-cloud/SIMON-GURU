import React, { useMemo, useState } from 'react';
import {
  BookMarked,
  BookOpen,
  Building2,
  Calculator,
  Calendar,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  ClipboardCheck,
  ClipboardList,
  Database,
  GraduationCap,
  HeartHandshake,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  School,
  Settings,
  Sparkles,
  UserCheck,
  UserCog,
  Users,
  UsersRound,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import {
  getUnitCompletionSummary,
  parseAssessmentNotes,
} from '../lib/assessmentUtils';
import { isSafeImageUrl } from '../lib/crypto';
import {
  ASSESSMENT_CATEGORY_LABELS,
  getDayNameFromDate,
  getUserRoles,
  ROLE_LABELS,
  type AssessmentCategory,
  type GuruSubTab,
  type JadwalSubTab,
  type MapelSubTab,
  type MenuId,
  type SettingsSubTab,
  type UserRole,
} from '../types/simon';
import { AssessmentsPage } from './AssessmentsPage';
import { DashboardPage } from './DashboardPage';
import { RombelPage } from './RombelPage';
import { SchedulePage } from './SchedulePage';
import { SettingsPage } from './SettingsPage';
import { SubjectsPage } from './SubjectsPage';
import { TeachersPage } from './TeachersPage';

interface NavMenuItem {
  id: MenuId;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  roles: UserRole[];
}

const NAV_MENUS: NavMenuItem[] = [
  {
    id: 'dashboard',
    label: 'Dashboard',
    icon: LayoutDashboard,
    roles: ['admin'],
  },
  {
    id: 'penilaian',
    label: 'Manajemen Penilaian',
    icon: ClipboardCheck,
    roles: ['admin', 'wakakur', 'wakasis', 'wakasarpras', 'bk', 'bendahara', 'guru', 'walikelas'],
  },
  {
    id: 'guru',
    label: 'Absensi Piket & Guru',
    icon: Users,
    roles: ['admin', 'wakakur'],
  },
  {
    id: 'rombel',
    label: 'Rombel & Absensi',
    icon: School,
    roles: ['admin', 'guru', 'walikelas'],
  },
  {
    id: 'mapel',
    label: 'Mata Pelajaran',
    icon: BookMarked,
    roles: ['admin', 'guru', 'walikelas'],
  },
  {
    id: 'jadwal',
    label: 'Jadwal Pelajaran',
    icon: CalendarDays,
    roles: ['admin', 'guru', 'walikelas'],
  },
  {
    id: 'pengaturan',
    label: 'Pengaturan & Akun',
    icon: Settings,
    roles: ['admin'],
  },
];

const PAGE_HEADERS: Record<MenuId, { title: string; subtitle: string }> = {
  dashboard: {
    title: 'Dashboard Monitoring',
    subtitle:
      'Rekapitulasi menyeluruh kinerja guru, ketercapaian tupoksi Dapodik, dan absensi siswa',
  },
  guru: {
    title: 'Absensi Guru Piket, Kelas & Data Guru',
    subtitle:
      'Pencatatan kehadiran guru piket harian, absensi mengajar di kelas, serta master data GTK',
  },
  penilaian: {
    title: 'Manajemen Penilaian Tupoksi (Dapodik)',
    subtitle:
      'Input capaian tugas pokok sesuai Dapodik beserta unggah bukti fisik dokumentasi',
  },
  rombel: {
    title: 'Rombel & Absensi Siswa',
    subtitle:
      'Monitoring daftar rombongan belajar, kehadiran harian siswa (H/I/S/A), absensi guru piket, dan absensi guru kelas',
  },
  mapel: {
    title: 'Mata Pelajaran Sesuai Kelas',
    subtitle:
      'Pengaturan daftar mata pelajaran per kelas/rombel, kelompok mapel, alokasi jam pelajaran, dan guru pengampu',
  },
  jadwal: {
    title: 'Jadwal Mata Pelajaran',
    subtitle:
      'Pengaturan dan pemantauan jadwal mata pelajaran per hari, jam ke-, kelas, dan guru pengampu',
  },
  pengaturan: {
    title: 'Pengaturan Sistem & Manajemen Akun',
    subtitle:
      'Kelola akun pengguna berbasis peran dan koneksi langsung database Supabase',
  },
};

const ASSESSMENT_SUBMENUS: Array<{
  id: AssessmentCategory;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'wakakur', label: 'Waka Kurikulum', icon: BookOpen },
  { id: 'wakasis', label: 'Waka Kesiswaan', icon: UsersRound },
  { id: 'wakasarpras', label: 'Waka Sarpras', icon: Building2 },
  { id: 'bk', label: 'BK (Bimbingan Konseling)', icon: HeartHandshake },
  { id: 'bendahara', label: 'Bendahara', icon: Wallet },
  { id: 'guru', label: 'Guru', icon: GraduationCap },
  { id: 'walikelas', label: 'Wali Kelas', icon: UserCheck },
];

const GURU_SUBMENUS: Array<{
  id: GuruSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'piket_gerbang', label: 'Piket Gerbang', icon: ClipboardList },
  { id: 'piket_kebersihan', label: 'Piket Kebersihan', icon: Sparkles },
  { id: 'kelas', label: 'Absensi Guru Kelas', icon: UserCheck },
  { id: 'master', label: 'Master Data Guru', icon: Users },
];

const MAPEL_SUBMENUS: Array<{
  id: MapelSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ALL', label: 'Semua Mapel', icon: Layers },
  { id: 'Normatif', label: 'Normatif', icon: BookOpen },
  { id: 'Adaptif', label: 'Adaptif', icon: Calculator },
  { id: 'Kejuruan', label: 'Kejuruan', icon: Wrench },
  { id: 'Muatan Lokal', label: 'Muatan Lokal', icon: Sparkles },
];

const JADWAL_SUBMENUS: Array<{
  id: JadwalSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'ALL', label: 'Semua Hari', icon: Layers },
  { id: 'Senin', label: 'Senin', icon: Calendar },
  { id: 'Selasa', label: 'Selasa', icon: Calendar },
  { id: 'Rabu', label: 'Rabu', icon: Calendar },
  { id: 'Kamis', label: 'Kamis', icon: Calendar },
  { id: 'Jumat', label: 'Jumat', icon: Calendar },
  { id: 'Sabtu', label: 'Sabtu', icon: Calendar },
];

const SETTINGS_SUBMENUS: Array<{
  id: SettingsSubTab;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'identitas', label: 'Identitas Sekolah', icon: School },
  { id: 'akun', label: 'Manajemen Akun', icon: UserCog },
  { id: 'database', label: 'Koneksi Supabase', icon: Database },
];

export const AppShell: React.FC = () => {
  const {
    currentUser,
    activeRole,
    switchActiveRole,
    activeMenu,
    setActiveMenu,
    activeAssessmentTab,
    setActiveAssessmentTab,
    activeGuruTab,
    setActiveGuruTab,
    activeGuruDay,
    setActiveGuruDay,
    activeRombelDay,
    setActiveRombelDay,
    activeMapelTab,
    setActiveMapelTab,
    activeJadwalTab,
    setActiveJadwalTab,
    activeSettingsTab,
    setActiveSettingsTab,
    assessments,
    attendance,
    schedules,
    teacherAttendance,
    users,
    schoolIdentity,
    isConnected,
    logout,
  } = useSimon();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [penilaianExpanded, setPenilaianExpanded] = useState(true);
  const [guruExpanded, setGuruExpanded] = useState(true);
  const [guruDayExpanded, setGuruDayExpanded] = useState<
    Record<'piket_gerbang' | 'piket_kebersihan' | 'kelas', boolean>
  >({
    piket_gerbang: true,
    piket_kebersihan: true,
    kelas: true,
  });
  const [rombelExpanded, setRombelExpanded] = useState(true);
  const [mapelExpanded, setMapelExpanded] = useState(true);
  const [jadwalExpanded, setJadwalExpanded] = useState(true);
  const [settingsExpanded, setSettingsExpanded] = useState(true);

  const userRoles = useMemo(() => getUserRoles(currentUser), [currentUser]);

  const visibleMenus = useMemo(() => {
    return NAV_MENUS.filter((m) => m.roles.includes(activeRole));
  }, [activeRole]);

  const visibleAssessmentSubmenus = useMemo(() => {
    return activeRole === 'admin'
      ? ASSESSMENT_SUBMENUS
      : ASSESSMENT_SUBMENUS.filter((item) => item.id === activeRole);
  }, [activeRole]);

  const unitStatusMap = useMemo(() => {
    const map = {} as Record<
      AssessmentCategory,
      ReturnType<typeof getUnitCompletionSummary> & {
        openFollowUpCount: number;
        totalFollowUpCount: number;
      }
    >;
    for (const sub of ASSESSMENT_SUBMENUS) {
      const base = getUnitCompletionSummary(assessments, users, sub.id);
      const unitRows = assessments.filter((a) => a.category === sub.id);
      let openFollowUpCount = 0;
      let totalFollowUpCount = 0;
      for (const row of unitRows) {
        const parsed = parseAssessmentNotes(row.notes || '');
        if (parsed.followUpStatus !== 'Belum Ada' || parsed.followUpNotes) {
          totalFollowUpCount += 1;
          if (parsed.followUpStatus !== 'Selesai') {
            openFollowUpCount += 1;
          }
        }
      }
      map[sub.id] = {
        ...base,
        openFollowUpCount,
        totalFollowUpCount,
      };
    }
    return map;
  }, [assessments, users]);

  const initials = useMemo(() => {
    const name = currentUser?.full_name || 'SG';
    return name
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0])
      .join('')
      .toUpperCase();
  }, [currentUser]);

  const activeUnit: AssessmentCategory =
    activeRole === 'admin'
      ? activeAssessmentTab
      : ((activeRole as AssessmentCategory) || activeAssessmentTab);

  const headerInfo =
    activeMenu === 'penilaian'
      ? {
          title:
            activeRole === 'admin'
              ? `Manajemen Penilaian · ${ASSESSMENT_CATEGORY_LABELS[activeUnit]}`
              : `Tugas Dapodik · ${ASSESSMENT_CATEGORY_LABELS[activeUnit]}`,
          subtitle:
            activeRole === 'admin'
              ? 'Tunggu laporan lengkap setiap akun, periksa hasil & bukti, berikan nilai, dan catat tindak lanjut'
              : 'Lengkapi tugas pokok Dapodik beserta bukti pendukung dan pantau arahan tindak lanjut Admin',
        }
      : activeMenu === 'guru'
        ? {
            title:
              (activeGuruTab === 'piket_gerbang'
                ? 'Absensi Guru Piket · Piket Gerbang'
                : activeGuruTab === 'piket_kebersihan'
                  ? 'Absensi Guru Piket · Piket Kebersihan'
                  : activeGuruTab === 'kelas'
                    ? 'Absensi Piket & Guru · Absensi Guru Kelas'
                    : 'Absensi Piket & Guru · Master Data Guru') +
              (activeGuruTab !== 'master' && activeGuruDay !== 'ALL'
                ? ` · Hari ${activeGuruDay}`
                : ''),
            subtitle:
              (activeGuruTab === 'piket_gerbang'
                ? 'Pencatatan dan pelaporan kehadiran guru piket gerbang sekolah'
                : activeGuruTab === 'piket_kebersihan'
                  ? 'Pencatatan dan pelaporan kehadiran guru piket kebersihan sekolah'
                  : activeGuruTab === 'kelas'
                    ? 'Pencatatan dan pelaporan kehadiran guru mengajar di kelas per rombongan belajar'
                    : `Manajemen master data guru dan tenaga pendidik ${schoolIdentity.school_name}`) +
              (activeGuruTab !== 'master' && activeGuruDay !== 'ALL'
                ? ` (hari ${activeGuruDay})`
                : ''),
          }
        : activeMenu === 'rombel'
          ? {
              title:
                activeRombelDay === 'ALL'
                  ? PAGE_HEADERS.rombel.title
                  : `Rombel & Absensi · Hari ${activeRombelDay}`,
              subtitle:
                activeRombelDay === 'ALL'
                  ? PAGE_HEADERS.rombel.subtitle
                  : `Monitoring rombongan belajar, absensi siswa, guru piket, dan guru kelas untuk hari ${activeRombelDay}`,
            }
          : activeMenu === 'mapel'
            ? {
                title:
                  activeMapelTab === 'ALL'
                    ? 'Mata Pelajaran Sesuai Kelas'
                    : `Mata Pelajaran · Kelompok ${activeMapelTab}`,
                subtitle:
                  activeMapelTab === 'Normatif'
                    ? 'Pengelolaan mata pelajaran Normatif (Agama, Pancasila, Bahasa Indonesia, PJOK) per kelas'
                    : activeMapelTab === 'Adaptif'
                      ? 'Pengelolaan mata pelajaran Adaptif (Matematika, Bahasa Inggris, IPAS, Informatika) per kelas'
                      : activeMapelTab === 'Kejuruan'
                        ? 'Pengelolaan mata pelajaran Kejuruan (Kompetensi Keahlian DKV, Kuliner, dan TKJ) per kelas'
                        : activeMapelTab === 'Muatan Lokal'
                          ? 'Pengelolaan mata pelajaran Muatan Lokal ciri khas daerah dan sekolah per kelas'
                          : 'Pengaturan daftar mata pelajaran Normatif, Adaptif, Kejuruan, dan Muatan Lokal per kelas',
              }
            : activeMenu === 'jadwal'
              ? {
                  title:
                    activeJadwalTab === 'ALL'
                      ? 'Jadwal Mata Pelajaran'
                      : `Jadwal Pelajaran · Hari ${activeJadwalTab}`,
                  subtitle:
                    activeJadwalTab === 'ALL'
                      ? 'Pengaturan jadwal serta pemantauan, penilaian, dan tindak lanjut akun guru di setiap kelas'
                      : `Jadwal pelajaran hari ${activeJadwalTab} beserta pantau, nilai, dan tindak lanjut akun guru di kelas`,
                }
              : activeMenu === 'pengaturan'
                ? {
                    title:
                      activeSettingsTab === 'identitas'
                        ? 'Pengaturan & Akun · Identitas Sekolah'
                        : activeSettingsTab === 'akun'
                          ? 'Pengaturan & Akun · Manajemen Akun Pengguna'
                          : 'Pengaturan & Akun · Koneksi Supabase',
                    subtitle:
                      activeSettingsTab === 'identitas'
                        ? 'Atur profil resmi sekolah, NPSN, kepala sekolah, dan tahun ajaran aktif'
                        : activeSettingsTab === 'akun'
                          ? 'Buat dan kelola akun login Admin, Waka, BK, Bendahara, Guru, dan Wali Kelas beserta multi-role'
                          : 'Hubungkan aplikasi ke Supabase dan salin skema SQL tabel database',
                  }
                : PAGE_HEADERS[activeMenu];

  const handleNavigate = (menuId: MenuId) => {
    setActiveMenu(menuId);
    if (menuId === 'penilaian') {
      setPenilaianExpanded(true);
    }
    if (menuId === 'guru') {
      setGuruExpanded(true);
    }
    if (menuId === 'rombel') {
      setRombelExpanded(true);
    }
    if (menuId === 'mapel') {
      setMapelExpanded(true);
    }
    if (menuId === 'jadwal') {
      setJadwalExpanded(true);
    }
    if (menuId === 'pengaturan') {
      setSettingsExpanded(true);
    }
    setMobileMenuOpen(false);
  };

  const handleSelectAssessmentUnit = (unitId: AssessmentCategory) => {
    setActiveAssessmentTab(unitId);
    setActiveMenu('penilaian');
    setPenilaianExpanded(true);
    setMobileMenuOpen(false);
  };

  const handleSelectGuruSub = (subId: GuruSubTab) => {
    setActiveGuruTab(subId);
    setActiveMenu('guru');
    setGuruExpanded(true);
    if (subId !== 'master') {
      setGuruDayExpanded((prev) => ({ ...prev, [subId]: true }));
    }
    setMobileMenuOpen(false);
  };

  const handleSelectGuruDay = (
    subId: 'piket_gerbang' | 'piket_kebersihan' | 'kelas',
    dayId: JadwalSubTab
  ) => {
    setActiveGuruTab(subId);
    setActiveGuruDay(dayId);
    setActiveMenu('guru');
    setGuruExpanded(true);
    setGuruDayExpanded((prev) => ({ ...prev, [subId]: true }));
    setMobileMenuOpen(false);
  };

  const handleSelectRombelDay = (dayId: JadwalSubTab) => {
    setActiveRombelDay(dayId);
    setActiveMenu('rombel');
    setRombelExpanded(true);
    setMobileMenuOpen(false);
  };

  const handleSelectMapelSub = (subId: MapelSubTab) => {
    setActiveMapelTab(subId);
    setActiveMenu('mapel');
    setMapelExpanded(true);
    setMobileMenuOpen(false);
  };

  const handleSelectJadwalSub = (subId: JadwalSubTab) => {
    setActiveJadwalTab(subId);
    setActiveMenu('jadwal');
    setJadwalExpanded(true);
    setMobileMenuOpen(false);
  };

  const handleSelectSettingsSub = (subId: SettingsSubTab) => {
    setActiveSettingsTab(subId);
    setActiveMenu('pengaturan');
    setSettingsExpanded(true);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-slate-50">
      {/* Header Mobile */}
      <header className="lg:hidden bg-white border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-30">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center overflow-hidden shrink-0">
            {schoolIdentity.school_logo && isSafeImageUrl(schoolIdentity.school_logo) ? (
              <img
                src={schoolIdentity.school_logo}
                alt="Logo Sekolah"
                className="w-full h-full object-contain bg-white p-0.5"
              />
            ) : (
              <GraduationCap className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <p className="font-display font-bold text-sm text-slate-900 truncate">
              Simon Guru
            </p>
            <p className="text-[11px] text-emerald-700 font-medium truncate">
              {schoolIdentity.short_name || schoolIdentity.school_name}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileMenuOpen((v) => !v)}
          className="p-2 rounded-lg text-slate-700 hover:bg-slate-100"
          aria-label="Buka menu navigasi"
        >
          {mobileMenuOpen ? (
            <X className="w-5 h-5" />
          ) : (
            <Menu className="w-5 h-5" />
          )}
        </button>
      </header>

      {/* Overlay Mobile */}
      {mobileMenuOpen && (
        <div
          onClick={() => setMobileMenuOpen(false)}
          className="fixed inset-0 bg-slate-900/40 z-30 lg:hidden backdrop-blur-xs"
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed lg:sticky top-0 left-0 z-40 h-screen w-72 bg-white border-r border-slate-200 flex flex-col transition-transform duration-200 shrink-0 ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="p-5 border-b border-slate-200 flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center overflow-hidden shrink-0">
            {schoolIdentity.school_logo && isSafeImageUrl(schoolIdentity.school_logo) ? (
              <img
                src={schoolIdentity.school_logo}
                alt="Logo Sekolah"
                className="w-full h-full object-contain bg-white p-0.5 border border-slate-200 rounded-xl"
              />
            ) : (
              <GraduationCap className="w-5 h-5" />
            )}
          </div>
          <div className="min-w-0">
            <h1 className="font-display font-bold text-base text-slate-900 truncate">
              SISTEM MONITORING
            </h1>
            <p className="text-[11px] font-medium text-emerald-700 truncate">
              {schoolIdentity.short_name || schoolIdentity.school_name}
            </p>
          </div>
        </div>

        {/* Profil Pengguna Aktif & Pengalih Multi-Role */}
        <div className="px-4 py-3.5 mx-3 mt-4 rounded-lg bg-slate-50 border border-slate-200 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-full bg-emerald-100 text-emerald-800 font-bold text-xs flex items-center justify-center shrink-0">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-xs font-bold text-slate-900 truncate">
                {currentUser?.full_name}
              </p>
              <p className="text-[11px] font-medium text-emerald-700 truncate">
                {ROLE_LABELS[activeRole]}
              </p>
            </div>
          </div>

          {userRoles.length > 1 && (
            <div className="pt-2 border-t border-slate-200 space-y-1.5">
              <p className="text-[11px] font-semibold text-slate-500">
                Ganti Peran Aktif
              </p>
              <div className="flex flex-wrap gap-1">
                {userRoles.map((r) => {
                  const isCurrent = activeRole === r;
                  return (
                    <button
                      key={r}
                      type="button"
                      onClick={() => switchActiveRole(r)}
                      className={`px-2 py-1 rounded-md text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                        isCurrent
                          ? 'bg-emerald-600 text-white'
                          : 'bg-white border border-slate-200 text-slate-600 hover:text-slate-900 hover:border-slate-300'
                      }`}
                    >
                      {ROLE_LABELS[r]}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Navigasi */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-1">
          {visibleMenus.map((menu) => {
            const Icon = menu.icon;
            const active = activeMenu === menu.id;

            if (menu.id === 'penilaian') {
              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'penilaian') {
                        setPenilaianExpanded((prev) => !prev);
                      } else {
                        handleNavigate('penilaian');
                      }
                    }}
                    aria-expanded={penilaianExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">
                        {activeRole === 'admin' ? menu.label : 'Tugas Dapodik'}
                      </span>
                    </span>
                    {penilaianExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>

                  {penilaianExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {visibleAssessmentSubmenus.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeUnit === sub.id;
                        const summary = unitStatusMap[sub.id];
                        const completedCount = summary.completedAccounts.length;
                        const awaitingCount = summary.awaitingGradeAccounts.length;
                        const gradedCount = summary.gradedAccounts.length;

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectAssessmentUnit(sub.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                              subActive
                                ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2 min-w-0">
                              <SubIcon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </span>
                            {activeRole === 'admin' ? (
                              <span className="flex items-center gap-1 shrink-0">
                                {summary.openFollowUpCount > 0 && (
                                  <span
                                    title={`${summary.openFollowUpCount} tindak lanjut aktif`}
                                    className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold border bg-violet-50 text-violet-700 border-violet-200 whitespace-nowrap tabular-nums"
                                  >
                                    TL {summary.openFollowUpCount}
                                  </span>
                                )}
                                <span
                                  className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold border whitespace-nowrap shrink-0 tabular-nums ${
                                    completedCount === 0
                                      ? 'bg-amber-50 text-amber-700 border-amber-200'
                                      : awaitingCount > 0
                                        ? 'bg-sky-50 text-sky-700 border-sky-200'
                                        : 'bg-emerald-50 text-emerald-700 border-emerald-200'
                                  }`}
                                >
                                  {completedCount === 0
                                    ? 'Menunggu'
                                    : awaitingCount > 0
                                      ? `${completedCount} Lengkap`
                                      : `${gradedCount} Dinilai`}
                                </span>
                              </span>
                            ) : (
                              summary.openFollowUpCount > 0 && (
                                <span className="px-1.5 py-0.5 rounded-md text-[10px] font-semibold border bg-violet-50 text-violet-700 border-violet-200 whitespace-nowrap shrink-0 tabular-nums">
                                  TL {summary.openFollowUpCount}
                                </span>
                              )
                            )}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (menu.id === 'guru') {
              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'guru') {
                        setGuruExpanded((prev) => !prev);
                      } else {
                        handleNavigate('guru');
                      }
                    }}
                    aria-expanded={guruExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{menu.label}</span>
                    </span>
                    {guruExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>

                  {guruExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {GURU_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeGuruTab === sub.id;

                        if (sub.id === 'master') {
                          return (
                            <button
                              key={sub.id}
                              type="button"
                              onClick={() => handleSelectGuruSub(sub.id)}
                              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                                subActive
                                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                              }`}
                            >
                              <SubIcon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </button>
                          );
                        }

                        const dutyMode = sub.id;
                        const dayListOpen = guruDayExpanded[dutyMode];
                        const scopedDutyRecords = teacherAttendance.filter((row) => {
                          if (
                            activeRole === 'admin' &&
                            row.report_status !== 'Dilaporkan'
                          ) {
                            return false;
                          }
                          if (dutyMode === 'kelas') {
                            return row.duty_type === 'Guru Kelas';
                          }
                          if (row.duty_type !== 'Guru Piket') return false;
                          const area = (row.rombel || '').toLowerCase();
                          if (dutyMode === 'piket_gerbang') {
                            return (
                              area.includes('gerbang') ||
                              area.includes('piket sekolah')
                            );
                          }
                          return area.includes('kebersihan');
                        });

                        return (
                          <div key={sub.id} className="space-y-1">
                            <button
                              type="button"
                              onClick={() => {
                                if (subActive) {
                                  setGuruDayExpanded((prev) => ({
                                    ...prev,
                                    [dutyMode]: !prev[dutyMode],
                                  }));
                                } else {
                                  handleSelectGuruSub(dutyMode);
                                }
                              }}
                              aria-expanded={dayListOpen}
                              className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                                subActive
                                  ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                  : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                              }`}
                            >
                              <span className="flex items-center gap-2.5 min-w-0">
                                <SubIcon className="w-3.5 h-3.5 shrink-0" />
                                <span className="truncate">{sub.label}</span>
                              </span>
                              {dayListOpen ? (
                                <ChevronDown className="w-3.5 h-3.5 shrink-0 opacity-70" />
                              ) : (
                                <ChevronRight className="w-3.5 h-3.5 shrink-0 opacity-70" />
                              )}
                            </button>

                            {dayListOpen && (
                              <div className="ml-4 pl-2 border-l border-slate-200 space-y-0.5">
                                {JADWAL_SUBMENUS.map((daySub) => {
                                  const DayIcon = daySub.icon;
                                  const dayActive =
                                    subActive && activeGuruDay === daySub.id;
                                  const dayCount =
                                    daySub.id === 'ALL'
                                      ? scopedDutyRecords.length
                                      : scopedDutyRecords.filter(
                                          (r) =>
                                            getDayNameFromDate(r.date) === daySub.id
                                        ).length;

                                  return (
                                    <button
                                      key={`${dutyMode}-${daySub.id}`}
                                      type="button"
                                      onClick={() =>
                                        handleSelectGuruDay(dutyMode, daySub.id)
                                      }
                                      className={`w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md text-[11px] transition-colors whitespace-nowrap cursor-pointer ${
                                        dayActive
                                          ? 'bg-emerald-100/80 text-emerald-900 font-semibold'
                                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                                      }`}
                                    >
                                      <span className="flex items-center gap-2 min-w-0">
                                        <DayIcon className="w-3 h-3 shrink-0" />
                                        <span className="truncate">
                                          {daySub.label}
                                        </span>
                                      </span>
                                      <span
                                        className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md border shrink-0 ${
                                          dayActive
                                            ? 'bg-white text-emerald-800 border-emerald-200'
                                            : 'bg-slate-50 text-slate-500 border-slate-200'
                                        }`}
                                      >
                                        {dayCount}
                                      </span>
                                    </button>
                                  );
                                })}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (menu.id === 'rombel') {
              const visibleStudentAttendance =
                activeRole === 'admin'
                  ? attendance.filter((a) => a.report_status === 'Dilaporkan')
                  : attendance;

              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'rombel') {
                        setRombelExpanded((prev) => !prev);
                      } else {
                        handleNavigate('rombel');
                      }
                    }}
                    aria-expanded={rombelExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{menu.label}</span>
                    </span>
                    {rombelExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>

                  {rombelExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {JADWAL_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeRombelDay === sub.id;
                        const dayCount =
                          sub.id === 'ALL'
                            ? visibleStudentAttendance.length
                            : visibleStudentAttendance.filter(
                                (a) => getDayNameFromDate(a.date) === sub.id
                              ).length;

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectRombelDay(sub.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                              subActive
                                ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <SubIcon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </span>
                            <span
                              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md border shrink-0 ${
                                subActive
                                  ? 'bg-white text-emerald-800 border-emerald-200'
                                  : 'bg-slate-50 text-slate-500 border-slate-200'
                              }`}
                            >
                              {dayCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (menu.id === 'mapel') {
              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'mapel') {
                        setMapelExpanded((prev) => !prev);
                      } else {
                        handleNavigate('mapel');
                      }
                    }}
                    aria-expanded={mapelExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{menu.label}</span>
                    </span>
                    {mapelExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>

                  {mapelExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {MAPEL_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeMapelTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectMapelSub(sub.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                              subActive
                                ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (menu.id === 'jadwal') {
              const scheduleFollowUpCount = schedules.filter(
                (s) =>
                  s.follow_up_status === 'Perlu Tindak Lanjut' ||
                  s.follow_up_status === 'Dalam Proses'
              ).length;

              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'jadwal') {
                        setJadwalExpanded((prev) => !prev);
                      } else {
                        handleNavigate('jadwal');
                      }
                    }}
                    aria-expanded={jadwalExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{menu.label}</span>
                    </span>
                    <span className="flex items-center gap-1.5 shrink-0">
                      {scheduleFollowUpCount > 0 && (
                        <span
                          className={`px-1.5 py-0.5 rounded-md text-[10px] font-semibold tabular-nums border ${
                            active
                              ? 'bg-emerald-700 text-white border-emerald-500'
                              : 'bg-violet-50 text-violet-700 border-violet-200'
                          }`}
                        >
                          TL {scheduleFollowUpCount}
                        </span>
                      )}
                      {jadwalExpanded ? (
                        <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                      ) : (
                        <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                      )}
                    </span>
                  </button>

                  {jadwalExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {JADWAL_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeJadwalTab === sub.id;
                        const dayCount =
                          sub.id === 'ALL'
                            ? schedules.length
                            : schedules.filter((s) => s.day === sub.id).length;

                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectJadwalSub(sub.id)}
                            className={`w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                              subActive
                                ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                            }`}
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <SubIcon className="w-3.5 h-3.5 shrink-0" />
                              <span className="truncate">{sub.label}</span>
                            </span>
                            <span
                              className={`text-[10px] font-mono tabular-nums px-1.5 py-0.5 rounded-md border shrink-0 ${
                                subActive
                                  ? 'bg-white text-emerald-800 border-emerald-200'
                                  : 'bg-slate-50 text-slate-500 border-slate-200'
                              }`}
                            >
                              {dayCount}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            if (menu.id === 'pengaturan') {
              return (
                <div key={menu.id} className="space-y-1">
                  <button
                    type="button"
                    onClick={() => {
                      if (activeMenu === 'pengaturan') {
                        setSettingsExpanded((prev) => !prev);
                      } else {
                        handleNavigate('pengaturan');
                      }
                    }}
                    aria-expanded={settingsExpanded}
                    className={`w-full flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                      active
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon className="w-4 h-4 shrink-0" />
                      <span className="truncate">{menu.label}</span>
                    </span>
                    {settingsExpanded ? (
                      <ChevronDown className="w-4 h-4 shrink-0 opacity-80" />
                    ) : (
                      <ChevronRight className="w-4 h-4 shrink-0 opacity-80" />
                    )}
                  </button>

                  {settingsExpanded && (
                    <div className="ml-5 pl-2.5 border-l border-slate-200 space-y-1">
                      {SETTINGS_SUBMENUS.map((sub) => {
                        const SubIcon = sub.icon;
                        const subActive = active && activeSettingsTab === sub.id;
                        return (
                          <button
                            key={sub.id}
                            type="button"
                            onClick={() => handleSelectSettingsSub(sub.id)}
                            className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer ${
                              subActive
                                ? 'bg-emerald-50 text-emerald-800 font-semibold'
                                : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 font-medium'
                            }`}
                          >
                            <SubIcon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{sub.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={menu.id}
                type="button"
                onClick={() => handleNavigate(menu.id)}
                className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-700 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span className="truncate">{menu.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Status Supabase */}
        <div className="p-4 border-t border-slate-200">
          <div className="px-3 py-2 rounded-lg bg-slate-50 border border-slate-200 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Database
                className={`w-3.5 h-3.5 shrink-0 ${
                  isConnected ? 'text-emerald-600' : 'text-amber-600'
                }`}
              />
              <span className="text-[11px] font-medium text-slate-700 truncate">
                {isConnected ? 'Supabase: Live' : 'Supabase: Standby'}
              </span>
            </div>
            {activeRole === 'admin' && (
              <button
                type="button"
                onClick={() => handleSelectSettingsSub('database')}
                className="text-[11px] font-semibold text-emerald-700 hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                Atur
              </button>
            )}
          </div>
        </div>
      </aside>

      {/* Workspace Utama */}
      <main className="flex-1 min-w-0 flex flex-col">
        <div className="bg-white border-b border-slate-200 px-6 py-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            {schoolIdentity.foundation_logo &&
              isSafeImageUrl(schoolIdentity.foundation_logo) && (
                <img
                  src={schoolIdentity.foundation_logo}
                  alt="Logo Yayasan"
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shrink-0"
                />
              )}
            <div className="min-w-0">
              <h2 className="font-display text-xl font-bold text-slate-900">
                {headerInfo.title}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">{headerInfo.subtitle}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 self-start sm:self-auto shrink-0">
            <div className="flex items-center gap-2 text-xs text-slate-600 bg-slate-50 px-3 py-1.5 rounded-lg border border-slate-200 whitespace-nowrap shrink-0">
              <Calendar className="w-3.5 h-3.5 text-emerald-700" />
              <span>
                Tahun Ajaran {schoolIdentity.academic_year}
                {schoolIdentity.semester ? ` · ${schoolIdentity.semester}` : ''}
              </span>
            </div>

            <button
              type="button"
              onClick={logout}
              className="px-3 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Keluar Aplikasi</span>
            </button>

            {schoolIdentity.school_logo &&
              isSafeImageUrl(schoolIdentity.school_logo) && (
                <img
                  src={schoolIdentity.school_logo}
                  alt="Logo Sekolah"
                  className="w-10 h-10 rounded-lg border border-slate-200 bg-white object-contain p-0.5 shrink-0"
                />
              )}
          </div>
        </div>

        <div className="p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
          {activeMenu === 'dashboard' && <DashboardPage />}
          {activeMenu === 'guru' && <TeachersPage />}
          {activeMenu === 'penilaian' && <AssessmentsPage />}
          {activeMenu === 'rombel' && <RombelPage />}
          {activeMenu === 'mapel' && <SubjectsPage />}
          {activeMenu === 'jadwal' && <SchedulePage />}
          {activeMenu === 'pengaturan' && <SettingsPage />}
        </div>
      </main>
    </div>
  );
};
