export type UserRole =
  | 'admin'
  | 'wakakur'
  | 'wakasis'
  | 'wakasarpras'
  | 'bk'
  | 'bendahara'
  | 'guru'
  | 'walikelas';

export type AssessmentCategory =
  | 'wakakur'
  | 'wakasis'
  | 'wakasarpras'
  | 'bk'
  | 'bendahara'
  | 'guru'
  | 'walikelas';

export type MenuId =
  | 'dashboard'
  | 'guru'
  | 'penilaian'
  | 'rombel'
  | 'mapel'
  | 'jadwal'
  | 'pengaturan';

export type GuruSubTab = 'piket_gerbang' | 'piket_kebersihan' | 'kelas' | 'master';

export type MapelSubTab = 'ALL' | SubjectCategory;

export type JadwalSubTab =
  | 'ALL'
  | 'Senin'
  | 'Selasa'
  | 'Rabu'
  | 'Kamis'
  | 'Jumat'
  | 'Sabtu';

export const INDONESIAN_DAYS = [
  'Minggu',
  'Senin',
  'Selasa',
  'Rabu',
  'Kamis',
  'Jumat',
  'Sabtu',
] as const;

export function getDayNameFromDate(dateStr: string): string {
  if (!dateStr) return '-';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return '-';
  return INDONESIAN_DAYS[parsed.getDay()] || '-';
}

export type SettingsSubTab = 'identitas' | 'akun' | 'database';

export interface AppUser {
  id: number;
  full_name: string;
  username: string;
  password_hash: string;
  role: UserRole;
  roles?: UserRole[];
  roles_json?: string;
  rombel_binaan: string;
  created_at?: string;
}

export function getUserRoles(user: Pick<AppUser, 'role' | 'roles' | 'roles_json'> | null | undefined): UserRole[] {
  if (!user) return [];
  if (Array.isArray(user.roles) && user.roles.length > 0) {
    return Array.from(new Set([user.role, ...user.roles]));
  }
  if (user.roles_json) {
    try {
      const parsed = JSON.parse(user.roles_json);
      if (Array.isArray(parsed)) {
        const valid = parsed.filter((r): r is UserRole => typeof r === 'string');
        if (valid.length > 0) {
          return Array.from(new Set([user.role, ...valid]));
        }
      }
    } catch {
      // Abaikan JSON tidak valid dan gunakan role utama
    }
  }
  return [user.role];
}

export interface Teacher {
  id: number;
  nip: string;
  name: string;
  role_title: string;
  subject: string;
  status: 'Aktif' | 'Non-Aktif';
  created_at?: string;
}

export interface Assessment {
  id: number;
  category: AssessmentCategory;
  teacher_name: string;
  indicator: string;
  score: number;
  status: string;
  notes: string;
  photo_url: string;
  created_at: string;
}

export interface AttendanceRecord {
  id: number;
  date: string;
  rombel: string;
  total_students: number;
  hadir: number;
  izin: number;
  sakit: number;
  alpa: number;
  recorded_by: string;
  report_status?: TeacherAttendanceReportStatus;
  submitted_at?: string;
  created_at?: string;
}

export type SubjectCategory =
  | 'Normatif'
  | 'Adaptif'
  | 'Kejuruan'
  | 'Muatan Lokal';

export const SUBJECT_CATEGORIES: SubjectCategory[] = [
  'Normatif',
  'Adaptif',
  'Kejuruan',
  'Muatan Lokal',
];

export function normalizeSubjectCategory(category?: string): SubjectCategory {
  if (category === 'Normatif') return 'Normatif';
  if (category === 'Adaptif' || category === 'Umum') return 'Adaptif';
  if (category === 'Muatan Lokal') return 'Muatan Lokal';
  return 'Kejuruan';
}

export interface SubjectRecord {
  id: number;
  rombel: string;
  subject_code: string;
  subject_name: string;
  category: SubjectCategory;
  weekly_hours: number;
  teacher_name: string;
  created_at?: string;
}

export type MonitoringFollowUpStatus =
  | 'Belum Ada'
  | 'Perlu Tindak Lanjut'
  | 'Dalam Proses'
  | 'Selesai';

export interface ScheduleRecord {
  id: number;
  day: string;
  time_slot: string;
  rombel: string;
  subject: string;
  teacher_name: string;
  substitute_teacher?: string;
  teaching_report_status?: TeacherAttendanceReportStatus;
  reported_by?: string;
  reported_at?: string;
  reported_date?: string;
  monitoring_status?: 'Belum Dipantau' | 'Terpantau';
  monitoring_notes?: string;
  monitoring_score?: number | null;
  follow_up_status?: MonitoringFollowUpStatus;
  follow_up_notes?: string;
  monitored_by?: string;
  monitored_at?: string;
  created_at?: string;
}

export type TeacherAttendanceType = 'Guru Piket' | 'Guru Kelas';

export type TeacherAttendanceStatus =
  | 'Hadir'
  | 'Terlambat'
  | 'Izin'
  | 'Sakit'
  | 'Tugas Luar'
  | 'Tidak Hadir';

export type TeacherAttendanceReportStatus = 'Draft' | 'Dilaporkan';

export interface TeacherAttendanceRecord {
  id: number;
  date: string;
  duty_type: TeacherAttendanceType;
  teacher_name: string;
  rombel: string;
  schedule_slot: string;
  status: TeacherAttendanceStatus;
  check_in_time: string;
  notes: string;
  recorded_by: string;
  report_status?: TeacherAttendanceReportStatus;
  submitted_at?: string;
  created_at?: string;
}

export interface ToastMessage {
  id: number;
  message: string;
  type: 'success' | 'error' | 'info';
}

export interface SchoolIdentity {
  id?: number;
  school_name: string;
  short_name: string;
  npsn: string;
  accreditation: string;
  principal_name: string;
  principal_nip: string;
  academic_year: string;
  semester: string;
  address: string;
  phone: string;
  email: string;
  website: string;
  school_logo?: string;
  foundation_logo?: string;
  foundation_name?: string;
  foundation_subtitle?: string;
  sk_number?: string;
}

export const ROLE_LABELS: Record<UserRole, string> = {
  admin: 'Admin / Kepala Sekolah',
  wakakur: 'Waka Kurikulum',
  wakasis: 'Waka Kesiswaan',
  wakasarpras: 'Waka Sarpras',
  bk: 'Guru BK',
  bendahara: 'Bendahara',
  guru: 'Guru',
  walikelas: 'Wali Kelas',
};

export const ASSESSMENT_CATEGORY_LABELS: Record<AssessmentCategory, string> = {
  wakakur: 'Waka Kurikulum',
  wakasis: 'Waka Kesiswaan',
  wakasarpras: 'Waka Sarpras',
  bk: 'BK (Bimbingan Konseling)',
  bendahara: 'Bendahara',
  guru: 'Guru',
  walikelas: 'Wali Kelas',
};
