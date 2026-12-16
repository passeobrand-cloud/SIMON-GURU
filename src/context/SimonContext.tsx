import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  INITIAL_ASSESSMENTS,
  INITIAL_ATTENDANCE,
  INITIAL_SCHEDULES,
  INITIAL_SCHOOL_IDENTITY,
  INITIAL_SUBJECTS,
  INITIAL_TEACHERS,
  INITIAL_TEACHER_ATTENDANCE,
  ROMBEL_LIST,
} from '../data/initialData';
import { hashPassword, verifyPassword } from '../lib/crypto';
import {
  createDirectSupabaseClient,
  syncAllTablesFromSupabase,
  uploadEvidencePhoto,
} from '../lib/supabaseService';
import {
  getUserRoles,
  ROLE_LABELS,
  type AppUser,
  type Assessment,
  type AssessmentCategory,
  type AttendanceRecord,
  type GuruSubTab,
  type JadwalSubTab,
  type MapelSubTab,
  type MenuId,
  type MonitoringFollowUpStatus,
  type ScheduleRecord,
  type SchoolIdentity,
  type SettingsSubTab,
  type SubjectRecord,
  type Teacher,
  type TeacherAttendanceRecord,
  type TeacherAttendanceType,
  type ToastMessage,
  type UserRole,
} from '../types/simon';

interface SimonContextValue {
  supabaseUrl: string;
  supabaseKey: string;
  isConnected: boolean;
  isSyncing: boolean;
  currentUser: AppUser | null;
  activeRole: UserRole;
  switchActiveRole: (role: UserRole) => void;
  hasAdminAccount: boolean;
  activeMenu: MenuId;
  setActiveMenu: (menu: MenuId) => void;
  activeAssessmentTab: AssessmentCategory;
  setActiveAssessmentTab: (tab: AssessmentCategory) => void;
  activeGuruTab: GuruSubTab;
  setActiveGuruTab: (tab: GuruSubTab) => void;
  activeGuruDay: JadwalSubTab;
  setActiveGuruDay: (day: JadwalSubTab) => void;
  activeRombelDay: JadwalSubTab;
  setActiveRombelDay: (day: JadwalSubTab) => void;
  activeMapelTab: MapelSubTab;
  setActiveMapelTab: (tab: MapelSubTab) => void;
  activeJadwalTab: JadwalSubTab;
  setActiveJadwalTab: (tab: JadwalSubTab) => void;
  activeSettingsTab: SettingsSubTab;
  setActiveSettingsTab: (tab: SettingsSubTab) => void;

  users: AppUser[];
  rombels: string[];
  teachers: Teacher[];
  assessments: Assessment[];
  attendance: AttendanceRecord[];
  schedules: ScheduleRecord[];
  subjects: SubjectRecord[];
  teacherAttendance: TeacherAttendanceRecord[];
  schoolIdentity: SchoolIdentity;
  toasts: ToastMessage[];

  addToast: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: number) => void;
  connectSupabase: (url: string, key: string) => Promise<boolean>;
  syncNow: () => Promise<void>;

  createInitialAdmin: (input: {
    fullName: string;
    username: string;
    password: string;
  }) => Promise<{ ok: boolean; error?: string }>;
  login: (
    username: string,
    password: string
  ) => Promise<{ ok: boolean; error?: string }>;
  logout: () => void;

  saveTeacher: (
    payload: Omit<Teacher, 'id' | 'created_at'>,
    editingId?: number | null
  ) => Promise<boolean>;
  deleteTeacher: (id: number) => Promise<boolean>;

  saveAssessment: (
    payload: Omit<Assessment, 'id' | 'photo_url'> & {
      photoFile?: File | null;
      existingPhotoUrl?: string;
    },
    editingId?: number | null
  ) => Promise<boolean>;
  deleteAssessment: (id: number) => Promise<boolean>;

  saveAttendance: (
    payload: Omit<AttendanceRecord, 'id' | 'created_at'>,
    editingId?: number | null
  ) => Promise<boolean>;
  submitAttendanceReport: (
    reporterName: string,
    rombelFilter?: string
  ) => Promise<boolean>;
  deleteAttendance: (id: number) => Promise<boolean>;

  saveSchedule: (
    payload: Omit<ScheduleRecord, 'id' | 'created_at'>,
    editingId?: number | null
  ) => Promise<boolean>;
  saveSchedulesBulk: (
    payloads: Array<Omit<ScheduleRecord, 'id' | 'created_at'>>
  ) => Promise<boolean>;
  saveScheduleMonitoring: (
    scheduleIds: number[],
    payload: {
      monitoring_status: 'Belum Dipantau' | 'Terpantau';
      monitoring_notes: string;
      monitoring_score: number | null;
      follow_up_status: MonitoringFollowUpStatus;
      follow_up_notes: string;
      monitored_by: string;
    }
  ) => Promise<boolean>;
  submitScheduleTeachingReport: (
    scheduleIds: number[],
    reporterName: string
  ) => Promise<boolean>;
  deleteSchedule: (id: number) => Promise<boolean>;

  saveSubject: (
    payload: Omit<SubjectRecord, 'id' | 'created_at'>,
    editingId?: number | null
  ) => Promise<boolean>;
  saveSubjectsBulk: (
    payloads: Array<Omit<SubjectRecord, 'id' | 'created_at'>>
  ) => Promise<boolean>;
  deleteSubject: (id: number) => Promise<boolean>;

  addRombel: (name: string) => boolean;
  renameRombel: (oldName: string, newName: string) => Promise<boolean>;
  deleteRombel: (name: string) => Promise<boolean>;

  saveTeacherAttendance: (
    payload: Omit<TeacherAttendanceRecord, 'id' | 'created_at'>,
    editingId?: number | null
  ) => Promise<boolean>;
  submitTeacherAttendanceReport: (
    reporterName: string,
    dutyTypeFilter?: TeacherAttendanceType,
    piketAreaFilter?: 'Piket Gerbang' | 'Piket Kebersihan'
  ) => Promise<boolean>;
  deleteTeacherAttendance: (id: number) => Promise<boolean>;

  saveAccount: (
    payload: {
      full_name: string;
      username: string;
      password?: string;
      role: UserRole;
      roles?: UserRole[];
      rombel_binaan: string;
    },
    editingId?: number | null
  ) => Promise<{ ok: boolean; error?: string }>;
  deleteAccount: (id: number) => Promise<boolean>;
  saveSchoolIdentity: (
    payload: Omit<SchoolIdentity, 'id'>
  ) => Promise<boolean>;
  uploadSchoolLogo: (
    target: 'school_logo' | 'foundation_logo',
    file: File
  ) => Promise<boolean>;
}

const SimonContext = createContext<SimonContextValue | null>(null);

export const SimonProvider: React.FC<{ children: React.ReactNode }> = ({
  children,
}) => {
  const [supabaseUrl, setSupabaseUrl] = useState('');
  const [supabaseKey, setSupabaseKey] = useState('');
  const [supabaseClient, setSupabaseClient] = useState<SupabaseClient | null>(
    null
  );
  const [isConnected, setIsConnected] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const [currentUser, setCurrentUser] = useState<AppUser | null>(null);
  const [activeRole, setActiveRole] = useState<UserRole>('guru');
  const [activeMenu, setActiveMenu] = useState<MenuId>('dashboard');
  const [activeAssessmentTab, setActiveAssessmentTab] =
    useState<AssessmentCategory>('wakakur');
  const [activeGuruTab, setActiveGuruTab] = useState<GuruSubTab>('piket_gerbang');
  const [activeGuruDay, setActiveGuruDay] = useState<JadwalSubTab>('ALL');
  const [activeRombelDay, setActiveRombelDay] = useState<JadwalSubTab>('ALL');
  const [activeMapelTab, setActiveMapelTab] = useState<MapelSubTab>('ALL');
  const [activeJadwalTab, setActiveJadwalTab] = useState<JadwalSubTab>('ALL');
  const [activeSettingsTab, setActiveSettingsTab] =
    useState<SettingsSubTab>('identitas');

  // State murni di memori runtime React — tanpa localStorage maupun sessionStorage
  const [users, setUsers] = useState<AppUser[]>([]);
  const [rombels, setRombels] = useState<string[]>(ROMBEL_LIST);
  const [teachers, setTeachers] = useState<Teacher[]>(INITIAL_TEACHERS);
  const [assessments, setAssessments] =
    useState<Assessment[]>(INITIAL_ASSESSMENTS);
  const [attendance, setAttendance] =
    useState<AttendanceRecord[]>(INITIAL_ATTENDANCE);
  const [schedules, setSchedules] =
    useState<ScheduleRecord[]>(INITIAL_SCHEDULES);
  const [subjects, setSubjects] = useState<SubjectRecord[]>(INITIAL_SUBJECTS);
  const [teacherAttendance, setTeacherAttendance] = useState<
    TeacherAttendanceRecord[]
  >(INITIAL_TEACHER_ATTENDANCE);
  const [schoolIdentity, setSchoolIdentity] = useState<SchoolIdentity>(
    INITIAL_SCHOOL_IDENTITY
  );
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const dismissToast = useCallback((id: number) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const addToast = useCallback(
    (message: string, type: ToastMessage['type'] = 'success') => {
      const id = Date.now() + Math.floor(Math.random() * 1000);
      setToasts((prev) => [...prev, { id, message, type }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const syncWithClient = useCallback(
    async (client: SupabaseClient) => {
      setIsSyncing(true);
      const res = await syncAllTablesFromSupabase(client);
      setIsSyncing(false);

      if (res.data.users && res.data.users.length > 0) setUsers(res.data.users);
      if (res.data.teachers && res.data.teachers.length > 0)
        setTeachers(res.data.teachers);
      if (res.data.assessments && res.data.assessments.length > 0)
        setAssessments(res.data.assessments);
      if (res.data.attendance && res.data.attendance.length > 0)
        setAttendance(res.data.attendance);
      if (res.data.schedules && res.data.schedules.length > 0)
        setSchedules(res.data.schedules);
      if (res.data.subjects && res.data.subjects.length > 0) {
        setSubjects(res.data.subjects);
        setRombels((prev) => {
          const merged = new Set(prev);
          res.data.subjects?.forEach((s) => {
            if (s.rombel && s.rombel.trim()) merged.add(s.rombel.trim());
          });
          return Array.from(merged);
        });
      }
      if (res.data.teacherAttendance && res.data.teacherAttendance.length > 0)
        setTeacherAttendance(res.data.teacherAttendance);
      if (res.data.schoolIdentity) {
        setSchoolIdentity(res.data.schoolIdentity);
        document.title = `Simon Guru — ${res.data.schoolIdentity.school_name}`;
      }

      if (!res.ok && res.error) {
        addToast(
          `Terhubung ke Supabase, namun cek skema tabel: ${res.error}`,
          'info'
        );
      }
    },
    [addToast]
  );

  const connectSupabase = useCallback(
    async (url: string, key: string): Promise<boolean> => {
      const trimmedUrl = url.trim();
      const trimmedKey = key.trim();
      if (!trimmedUrl || !trimmedKey) {
        addToast('URL dan Anon Key Supabase wajib diisi.', 'error');
        return false;
      }
      try {
        const parsed = new URL(trimmedUrl);
        if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
          addToast('Format URL Supabase harus https://...', 'error');
          return false;
        }
      } catch {
        addToast('URL Supabase tidak valid.', 'error');
        return false;
      }

      try {
        const client = createDirectSupabaseClient(trimmedUrl, trimmedKey);
        setSupabaseUrl(trimmedUrl);
        setSupabaseKey(trimmedKey);
        setSupabaseClient(client);
        setIsConnected(true);
        await syncWithClient(client);
        addToast('Terhubung langsung ke Supabase (tanpa penyimpanan lokal).', 'success');
        return true;
      } catch (err) {
        setIsConnected(false);
        setSupabaseClient(null);
        addToast(
          `Gagal menginisialisasi klien Supabase: ${
            err instanceof Error ? err.message : 'Kesalahan tidak diketahui'
          }`,
          'error'
        );
        return false;
      }
    },
    [addToast, syncWithClient]
  );

  const syncNow = useCallback(async () => {
    if (!supabaseClient) return;
    await syncWithClient(supabaseClient);
    addToast('Sinkronisasi data dari Supabase selesai.', 'success');
  }, [supabaseClient, syncWithClient, addToast]);

  const hasAdminAccount = useMemo(
    () => users.some((u) => u.role === 'admin'),
    [users]
  );

  const createInitialAdmin = useCallback(
    async (input: {
      fullName: string;
      username: string;
      password: string;
    }): Promise<{ ok: boolean; error?: string }> => {
      const fullName = input.fullName.trim();
      const username = input.username.trim().toLowerCase();
      const password = input.password;

      if (!fullName || !username || password.length < 4) {
        return {
          ok: false,
          error: 'Nama lengkap, username, dan kata sandi (minimal 4 karakter) wajib diisi.',
        };
      }
      if (hasAdminAccount) {
        return {
          ok: false,
          error: 'Akun Admin awal sudah terdaftar. Silakan masuk melalui formulir login.',
        };
      }

      const passwordHash = await hashPassword(password);
      const payload = {
        full_name: fullName,
        username,
        password_hash: passwordHash,
        role: 'admin' as UserRole,
        rombel_binaan: '-',
      };

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('app_users')
          .insert([payload])
          .select()
          .single();

        if (error) {
          return { ok: false, error: `Supabase error: ${error.message}` };
        }
        const created = data as AppUser;
        setUsers((prev) => [...prev, created]);
        setCurrentUser(created);
        setActiveRole(created.role);
        setActiveMenu('dashboard');
        addToast(`Akun Admin "${created.username}" aktif dan tersimpan di Supabase.`, 'success');
        return { ok: true };
      }

      const localUser: AppUser = {
        ...payload,
        roles: ['admin'],
        roles_json: JSON.stringify(['admin']),
        id: Date.now(),
        created_at: new Date().toISOString(),
      };
      setUsers((prev) => [...prev, localUser]);
      setCurrentUser(localUser);
      setActiveRole('admin');
      setActiveMenu('dashboard');
      addToast(`Akun Admin "${localUser.username}" berhasil diaktifkan.`, 'success');
      return { ok: true };
    },
    [hasAdminAccount, isConnected, supabaseClient, addToast]
  );

  const login = useCallback(
    async (
      usernameInput: string,
      passwordInput: string
    ): Promise<{ ok: boolean; error?: string }> => {
      const normalized = usernameInput.trim().toLowerCase();
      if (!normalized || !passwordInput) {
        return { ok: false, error: 'Masukkan username dan kata sandi.' };
      }

      let candidate: AppUser | undefined;

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('app_users')
          .select('*')
          .eq('username', normalized)
          .maybeSingle();

        if (error) {
          return { ok: false, error: `Gagal memeriksa Supabase: ${error.message}` };
        }
        if (data) {
          candidate = data as AppUser;
        }
      }

      if (!candidate) {
        candidate = users.find((u) => u.username.toLowerCase() === normalized);
      }

      if (!candidate) {
        return {
          ok: false,
          error: 'Akun tidak ditemukan. Pastikan username benar atau buat akun Admin terlebih dahulu.',
        };
      }

      const valid = await verifyPassword(passwordInput, candidate.password_hash);
      if (!valid) {
        return { ok: false, error: 'Username atau kata sandi tidak sesuai.' };
      }

      setCurrentUser(candidate);
      setActiveRole(candidate.role);
      if (candidate.role === 'admin') {
        setActiveMenu('dashboard');
      } else {
        setActiveMenu('penilaian');
        setActiveAssessmentTab(candidate.role);
      }
      addToast(`Selamat datang, ${candidate.full_name}`, 'success');
      return { ok: true };
    },
    [isConnected, supabaseClient, users, addToast]
  );

  const switchActiveRole = useCallback(
    (nextRole: UserRole) => {
      if (!currentUser) return;
      const allowed = getUserRoles(currentUser);
      if (!allowed.includes(nextRole)) return;

      setActiveRole(nextRole);
      if (nextRole === 'admin') {
        setActiveMenu('dashboard');
      } else if (nextRole === 'guru' || nextRole === 'walikelas') {
        if (
          activeMenu !== 'rombel' &&
          activeMenu !== 'mapel' &&
          activeMenu !== 'jadwal'
        ) {
          setActiveMenu('penilaian');
        }
        setActiveAssessmentTab(nextRole);
      } else if (nextRole === 'wakakur') {
        if (activeMenu !== 'guru') {
          setActiveMenu('penilaian');
        }
        setActiveAssessmentTab('wakakur');
      } else {
        setActiveMenu('penilaian');
        setActiveAssessmentTab(nextRole);
      }
      addToast(`Beralih ke peran ${ROLE_LABELS[nextRole]}`, 'info');
    },
    [currentUser, activeMenu, addToast]
  );

  const logout = useCallback(() => {
    setCurrentUser(null);
    setActiveRole('guru');
    addToast('Anda telah keluar dari sistem.', 'info');
  }, [addToast]);

  const saveTeacher = useCallback(
    async (
      payload: Omit<Teacher, 'id' | 'created_at'>,
      editingId?: number | null
    ): Promise<boolean> => {
      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('teachers')
            .update(payload)
            .eq('id', editingId);
          if (error) {
            addToast(`Supabase Update Error: ${error.message}`, 'error');
            return false;
          }
        }
        setTeachers((prev) =>
          prev.map((t) => (t.id === editingId ? { ...t, ...payload } : t))
        );
        addToast('Data guru berhasil diperbarui.', 'success');
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('teachers')
          .insert([payload])
          .select()
          .single();
        if (error) {
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }
        setTeachers((prev) => [...prev, data as Teacher]);
      } else {
        setTeachers((prev) => [...prev, { ...payload, id: Date.now() }]);
      }
      addToast('Data guru baru berhasil ditambahkan.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const deleteTeacher = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient.from('teachers').delete().eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setTeachers((prev) => prev.filter((t) => t.id !== id));
      addToast('Data guru dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveAssessment = useCallback(
    async (
      input: Omit<Assessment, 'id' | 'photo_url'> & {
        photoFile?: File | null;
        existingPhotoUrl?: string;
      },
      editingId?: number | null
    ): Promise<boolean> => {
      let resolvedPhotoUrl = input.existingPhotoUrl || '';

      if (input.photoFile) {
        const uploadRes = await uploadEvidencePhoto(
          isConnected ? supabaseClient : null,
          input.photoFile
        );
        resolvedPhotoUrl = uploadRes.url;
        if (isConnected && !uploadRes.uploadedToCloud && uploadRes.error) {
          addToast(
            `Foto disimpan untuk pratinjau sesi (bucket bukti-tupoksi: ${uploadRes.error})`,
            'info'
          );
        }
      }

      const payload: Omit<Assessment, 'id'> = {
        category: input.category,
        teacher_name: input.teacher_name,
        indicator: input.indicator,
        score: input.score,
        status: input.status,
        notes: input.notes,
        photo_url: resolvedPhotoUrl,
        created_at: input.created_at,
      };

      const isAwaitingGrade = input.status === 'Menunggu Penilaian';

      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('assessments')
            .update(payload)
            .eq('id', editingId);
          if (error) {
            addToast(`Supabase Update Error: ${error.message}`, 'error');
            return false;
          }
        }
        setAssessments((prev) =>
          prev.map((a) => (a.id === editingId ? { ...a, ...payload } : a))
        );
        addToast(
          isAwaitingGrade
            ? 'Bukti pelaksanaan tugas diperbarui.'
            : 'Nilai & evaluasi Admin berhasil disimpan.',
          'success'
        );
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('assessments')
          .insert([payload])
          .select()
          .single();
        if (error) {
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }
        setAssessments((prev) => [data as Assessment, ...prev]);
      } else {
        setAssessments((prev) => [{ ...payload, id: Date.now() }, ...prev]);
      }
      addToast(
        isAwaitingGrade
          ? 'Pelaksanaan tugas & bukti foto berhasil dikirim untuk dinilai Admin.'
          : 'Laporan penilaian Admin berhasil disimpan.',
        'success'
      );
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const deleteAssessment = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('assessments')
          .delete()
          .eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setAssessments((prev) => prev.filter((a) => a.id !== id));
      addToast('Laporan penilaian dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveAttendance = useCallback(
    async (
      payload: Omit<AttendanceRecord, 'id' | 'created_at'>,
      editingId?: number | null
    ): Promise<boolean> => {
      const normalizedPayload: Omit<AttendanceRecord, 'id' | 'created_at'> = {
        ...payload,
        report_status: payload.report_status || 'Draft',
        submitted_at: payload.submitted_at || '',
      };

      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('attendance')
            .update(normalizedPayload)
            .eq('id', editingId);
          if (error) {
            const msg = error.message.toLowerCase();
            if (msg.includes('report_status') || msg.includes('submitted_at')) {
              const {
                report_status: _rs,
                submitted_at: _sa,
                ...legacyPayload
              } = normalizedPayload;
              const { error: retryErr } = await supabaseClient
                .from('attendance')
                .update(legacyPayload)
                .eq('id', editingId);
              if (retryErr) {
                addToast(`Supabase Update Error: ${retryErr.message}`, 'error');
                return false;
              }
            } else {
              addToast(`Supabase Update Error: ${error.message}`, 'error');
              return false;
            }
          }
        }
        setAttendance((prev) =>
          prev.map((att) =>
            att.id === editingId ? { ...att, ...normalizedPayload } : att
          )
        );
        addToast('Rekap absensi siswa diperbarui.', 'success');
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('attendance')
          .insert([normalizedPayload])
          .select()
          .single();
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('report_status') || msg.includes('submitted_at')) {
            const {
              report_status: _rs,
              submitted_at: _sa,
              ...legacyPayload
            } = normalizedPayload;
            const { data: retryData, error: retryErr } = await supabaseClient
              .from('attendance')
              .insert([legacyPayload])
              .select()
              .single();
            if (retryErr) {
              addToast(`Supabase Insert Error: ${retryErr.message}`, 'error');
              return false;
            }
            setAttendance((prev) => [
              {
                ...(retryData as AttendanceRecord),
                report_status: normalizedPayload.report_status,
                submitted_at: normalizedPayload.submitted_at,
              },
              ...prev,
            ]);
          } else {
            addToast(`Supabase Insert Error: ${error.message}`, 'error');
            return false;
          }
        } else {
          setAttendance((prev) => [data as AttendanceRecord, ...prev]);
        }
      } else {
        setAttendance((prev) => [
          { ...normalizedPayload, id: Date.now() },
          ...prev,
        ]);
      }
      addToast('Absensi siswa berhasil disimpan sebagai draft.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const submitAttendanceReport = useCallback(
    async (reporterName: string, rombelFilter?: string): Promise<boolean> => {
      const targetRombel =
        rombelFilter && rombelFilter !== 'ALL' ? rombelFilter : null;
      const draftIds = attendance
        .filter(
          (row) =>
            row.report_status !== 'Dilaporkan' &&
            (!targetRombel || row.rombel === targetRombel)
        )
        .map((row) => row.id);

      if (draftIds.length === 0) {
        addToast(
          targetRombel
            ? `Laporan absensi kelas ${targetRombel} sudah dikirim ke Admin.`
            : 'Seluruh laporan absensi siswa sudah dikirim ke Admin.',
          'info'
        );
        return true;
      }

      const submittedDate = new Date().toISOString().split('T')[0];

      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('attendance')
          .update({
            report_status: 'Dilaporkan',
            submitted_at: submittedDate,
            recorded_by: reporterName,
          })
          .in('id', draftIds);

        if (error) {
          const msg = error.message.toLowerCase();
          if (!msg.includes('report_status') && !msg.includes('submitted_at')) {
            addToast(`Supabase Submit Error: ${error.message}`, 'error');
            return false;
          }
        }
      }

      setAttendance((prev) =>
        prev.map((row) =>
          draftIds.includes(row.id)
            ? {
                ...row,
                report_status: 'Dilaporkan',
                submitted_at: submittedDate,
                recorded_by: reporterName || row.recorded_by,
              }
            : row
        )
      );
      addToast(
        `${draftIds.length} laporan absensi siswa${
          targetRombel ? ` kelas ${targetRombel}` : ''
        } berhasil dikirim ke Admin.`,
        'success'
      );
      return true;
    },
    [attendance, isConnected, supabaseClient, addToast]
  );

  const deleteAttendance = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('attendance')
          .delete()
          .eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setAttendance((prev) => prev.filter((a) => a.id !== id));
      addToast('Catatan absensi dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveSchedule = useCallback(
    async (
      payload: Omit<ScheduleRecord, 'id' | 'created_at'>,
      editingId?: number | null
    ): Promise<boolean> => {
      const normalizedPayload: Omit<ScheduleRecord, 'id' | 'created_at'> = {
        ...payload,
        teaching_report_status: payload.teaching_report_status || 'Draft',
        reported_by: payload.reported_by || '',
        reported_at: payload.reported_at || '',
        reported_date: payload.reported_date || '',
        monitoring_status: payload.monitoring_status || 'Belum Dipantau',
        monitoring_notes: payload.monitoring_notes || '',
        monitoring_score:
          payload.monitoring_score !== undefined ? payload.monitoring_score : null,
        follow_up_status: payload.follow_up_status || 'Belum Ada',
        follow_up_notes: payload.follow_up_notes || '',
        monitored_by: payload.monitored_by || '',
        monitored_at: payload.monitored_at || '',
      };

      const {
        substitute_teacher,
        teaching_report_status: _trs,
        reported_by: _rb,
        reported_at: _ra,
        reported_date: _rd,
        monitoring_status: _ms,
        monitoring_notes: _mn,
        monitoring_score: _msc,
        follow_up_status: _fus,
        follow_up_notes: _fun,
        monitored_by: _mb,
        monitored_at: _ma,
        ...minimalPayload
      } = normalizedPayload;

      const withSubOnly = { ...minimalPayload, substitute_teacher };

      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('schedules')
            .update(normalizedPayload)
            .eq('id', editingId);
          if (error) {
            const msg = error.message.toLowerCase();
            if (
              msg.includes('substitute_teacher') ||
              msg.includes('teaching_report_status') ||
              msg.includes('reported_') ||
              msg.includes('monitoring_') ||
              msg.includes('follow_up_') ||
              msg.includes('monitored_')
            ) {
              const fallbackPayload = msg.includes('substitute_teacher')
                ? minimalPayload
                : withSubOnly;
              const retry = await supabaseClient
                .from('schedules')
                .update(fallbackPayload)
                .eq('id', editingId);
              if (retry.error) {
                const retryMsg = retry.error.message.toLowerCase();
                if (retryMsg.includes('substitute_teacher')) {
                  const secondRetry = await supabaseClient
                    .from('schedules')
                    .update(minimalPayload)
                    .eq('id', editingId);
                  if (secondRetry.error) {
                    addToast(
                      `Supabase Update Error: ${secondRetry.error.message}`,
                      'error'
                    );
                    return false;
                  }
                } else {
                  addToast(
                    `Supabase Update Error: ${retry.error.message}`,
                    'error'
                  );
                  return false;
                }
              }
            } else {
              addToast(`Supabase Update Error: ${error.message}`, 'error');
              return false;
            }
          }
        }
        setSchedules((prev) =>
          prev.map((sch) =>
            sch.id === editingId
              ? { ...sch, ...normalizedPayload, substitute_teacher }
              : sch
          )
        );
        addToast('Jadwal mata pelajaran diperbarui.', 'success');
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('schedules')
          .insert([normalizedPayload])
          .select()
          .single();
        if (error) {
          const msg = error.message.toLowerCase();
          if (
            msg.includes('substitute_teacher') ||
            msg.includes('teaching_report_status') ||
            msg.includes('reported_') ||
            msg.includes('monitoring_') ||
            msg.includes('follow_up_') ||
            msg.includes('monitored_')
          ) {
            const fallbackPayload = msg.includes('substitute_teacher')
              ? minimalPayload
              : withSubOnly;
            let retry = await supabaseClient
              .from('schedules')
              .insert([fallbackPayload])
              .select()
              .single();
            if (
              retry.error &&
              retry.error.message.toLowerCase().includes('substitute_teacher')
            ) {
              retry = await supabaseClient
                .from('schedules')
                .insert([minimalPayload])
                .select()
                .single();
            }
            if (retry.error) {
              addToast(`Supabase Insert Error: ${retry.error.message}`, 'error');
              return false;
            }
            setSchedules((prev) => [
              ...prev,
              {
                ...(retry.data as ScheduleRecord),
                substitute_teacher,
                teaching_report_status: normalizedPayload.teaching_report_status,
                reported_by: normalizedPayload.reported_by,
                reported_at: normalizedPayload.reported_at,
                reported_date: normalizedPayload.reported_date,
                monitoring_status: normalizedPayload.monitoring_status,
                monitoring_notes: normalizedPayload.monitoring_notes,
                monitoring_score: normalizedPayload.monitoring_score,
                follow_up_status: normalizedPayload.follow_up_status,
                follow_up_notes: normalizedPayload.follow_up_notes,
                monitored_by: normalizedPayload.monitored_by,
                monitored_at: normalizedPayload.monitored_at,
              },
            ]);
            addToast('Jadwal mata pelajaran ditambahkan.', 'success');
            return true;
          }
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }
        setSchedules((prev) => [...prev, data as ScheduleRecord]);
      } else {
        setSchedules((prev) => [
          ...prev,
          { ...normalizedPayload, id: Date.now() },
        ]);
      }
      addToast('Jadwal mata pelajaran ditambahkan.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveSchedulesBulk = useCallback(
    async (
      payloads: Array<Omit<ScheduleRecord, 'id' | 'created_at'>>
    ): Promise<boolean> => {
      if (payloads.length === 0) {
        addToast('Tidak ada kelas yang dipilih untuk ditambahkan jadwal.', 'info');
        return false;
      }

      const normalizedPayloads: Array<Omit<ScheduleRecord, 'id' | 'created_at'>> =
        payloads.map((p) => ({
          ...p,
          teaching_report_status: p.teaching_report_status || 'Draft',
          reported_by: p.reported_by || '',
          reported_at: p.reported_at || '',
          reported_date: p.reported_date || '',
        }));

      const baseId = Date.now();
      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('schedules')
          .insert(normalizedPayloads)
          .select();

        if (error) {
          const msg = error.message.toLowerCase();
          if (
            msg.includes('substitute_teacher') ||
            msg.includes('teaching_report_status') ||
            msg.includes('reported_') ||
            msg.includes('monitoring_') ||
            msg.includes('follow_up_') ||
            msg.includes('monitored_')
          ) {
            const withSubOnlyPayloads = normalizedPayloads.map(
              ({
                teaching_report_status: _trs,
                reported_by: _rb,
                reported_at: _ra,
                reported_date: _rd,
                monitoring_status: _ms,
                monitoring_notes: _mn,
                monitoring_score: _msc,
                follow_up_status: _fus,
                follow_up_notes: _fun,
                monitored_by: _mb,
                monitored_at: _ma,
                ...rest
              }) => rest
            );
            const minimalPayloads = withSubOnlyPayloads.map(
              ({ substitute_teacher: _st, ...rest }) => rest
            );

            let retry = await supabaseClient
              .from('schedules')
              .insert(
                msg.includes('substitute_teacher')
                  ? minimalPayloads
                  : withSubOnlyPayloads
              )
              .select();

            if (
              retry.error &&
              retry.error.message.toLowerCase().includes('substitute_teacher')
            ) {
              retry = await supabaseClient
                .from('schedules')
                .insert(minimalPayloads)
                .select();
            }

            if (retry.error) {
              addToast(`Supabase Insert Error: ${retry.error.message}`, 'error');
              return false;
            }

            const insertedRows = ((retry.data as ScheduleRecord[]) || []).map(
              (row, idx) => ({
                ...row,
                substitute_teacher: normalizedPayloads[idx]?.substitute_teacher,
                teaching_report_status:
                  normalizedPayloads[idx]?.teaching_report_status || 'Draft',
                reported_by: normalizedPayloads[idx]?.reported_by || '',
                reported_at: normalizedPayloads[idx]?.reported_at || '',
                reported_date: normalizedPayloads[idx]?.reported_date || '',
              })
            );
            setSchedules((prev) => [...prev, ...insertedRows]);
            addToast(
              `Jadwal mata pelajaran ditambahkan ke ${insertedRows.length} kelas.`,
              'success'
            );
            return true;
          }
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }

        setSchedules((prev) => [...prev, ...((data as ScheduleRecord[]) || [])]);
      } else {
        setSchedules((prev) => [
          ...prev,
          ...normalizedPayloads.map((item, idx) => ({
            ...item,
            id: baseId + idx,
          })),
        ]);
      }

      addToast(
        `Jadwal mata pelajaran ditambahkan ke ${normalizedPayloads.length} kelas.`,
        'success'
      );
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveScheduleMonitoring = useCallback(
    async (
      scheduleIds: number[],
      input: {
        monitoring_status: 'Belum Dipantau' | 'Terpantau';
        monitoring_notes: string;
        monitoring_score: number | null;
        follow_up_status: MonitoringFollowUpStatus;
        follow_up_notes: string;
        monitored_by: string;
      }
    ): Promise<boolean> => {
      if (scheduleIds.length === 0) return false;
      const now = new Date();
      const monitoredAt = `${now.toISOString().split('T')[0]} ${String(
        now.getHours()
      ).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;

      const updateFields = {
        monitoring_status: input.monitoring_status,
        monitoring_notes: input.monitoring_notes.trim(),
        monitoring_score:
          input.monitoring_score !== null && !Number.isNaN(input.monitoring_score)
            ? Math.max(0, Math.min(100, Math.round(input.monitoring_score)))
            : null,
        follow_up_status: input.follow_up_status,
        follow_up_notes: input.follow_up_notes.trim(),
        monitored_by: input.monitored_by,
        monitored_at: monitoredAt,
      };

      let savedToSessionOnly = false;
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('schedules')
          .update(updateFields)
          .in('id', scheduleIds);

        if (error) {
          const msg = error.message.toLowerCase();
          if (
            msg.includes('monitoring_') ||
            msg.includes('follow_up_') ||
            msg.includes('monitored_')
          ) {
            savedToSessionOnly = true;
          } else {
            addToast(`Supabase Update Error: ${error.message}`, 'error');
            return false;
          }
        }
      }

      setSchedules((prev) =>
        prev.map((sch) =>
          scheduleIds.includes(sch.id) ? { ...sch, ...updateFields } : sch
        )
      );

      addToast(
        savedToSessionOnly
          ? 'Pantau, nilai, dan tindak lanjut diterapkan di sesi (jalankan skema SQL terbaru untuk sinkron cloud).'
          : `Pemantauan, nilai, dan tindak lanjut untuk ${scheduleIds.length} jadwal kelas berhasil disimpan.`,
        savedToSessionOnly ? 'info' : 'success'
      );
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const submitScheduleTeachingReport = useCallback(
    async (scheduleIds: number[], reporterName: string): Promise<boolean> => {
      const targetIds = schedules
        .filter(
          (sch) =>
            scheduleIds.includes(sch.id) &&
            sch.teaching_report_status !== 'Dilaporkan'
        )
        .map((sch) => sch.id);

      if (targetIds.length === 0) {
        addToast(
          'Laporan kehadiran mengajar untuk jadwal ini sudah dikirim ke Admin.',
          'info'
        );
        return true;
      }

      const now = new Date();
      const reportedDate = now.toISOString().split('T')[0];
      const reportedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')}`;

      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('schedules')
          .update({
            teaching_report_status: 'Dilaporkan',
            reported_by: reporterName,
            reported_at: reportedAt,
            reported_date: reportedDate,
          })
          .in('id', targetIds);

        if (error) {
          const msg = error.message.toLowerCase();
          if (
            !msg.includes('teaching_report_status') &&
            !msg.includes('reported_')
          ) {
            addToast(`Supabase Submit Error: ${error.message}`, 'error');
            return false;
          }
        }
      }

      setSchedules((prev) =>
        prev.map((sch) =>
          targetIds.includes(sch.id)
            ? {
                ...sch,
                teaching_report_status: 'Dilaporkan',
                reported_by: reporterName,
                reported_at: reportedAt,
                reported_date: reportedDate,
              }
            : sch
        )
      );
      addToast(
        `${targetIds.length} laporan kehadiran mengajar sesuai jadwal kelas berhasil dikirim ke Admin (${reportedAt}).`,
        'success'
      );
      return true;
    },
    [schedules, isConnected, supabaseClient, addToast]
  );

  const deleteSchedule = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('schedules')
          .delete()
          .eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setSchedules((prev) => prev.filter((s) => s.id !== id));
      addToast('Jadwal mata pelajaran dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveSubject = useCallback(
    async (
      payload: Omit<SubjectRecord, 'id' | 'created_at'>,
      editingId?: number | null
    ): Promise<boolean> => {
      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('subjects')
            .update(payload)
            .eq('id', editingId);
          if (error) {
            if (error.message.toLowerCase().includes('subjects')) {
              setSubjects((prev) =>
                prev.map((s) => (s.id === editingId ? { ...s, ...payload } : s))
              );
              addToast(
                'Mata pelajaran diperbarui di sesi (jalankan skema SQL terbaru untuk sinkron cloud).',
                'info'
              );
              return true;
            }
            addToast(`Supabase Update Error: ${error.message}`, 'error');
            return false;
          }
        }
        setSubjects((prev) =>
          prev.map((s) => (s.id === editingId ? { ...s, ...payload } : s))
        );
        addToast('Mata pelajaran kelas diperbarui.', 'success');
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('subjects')
          .insert([payload])
          .select()
          .single();
        if (error) {
          if (error.message.toLowerCase().includes('subjects')) {
            setSubjects((prev) => [...prev, { ...payload, id: Date.now() }]);
            addToast(
              'Mata pelajaran ditambahkan di sesi (jalankan skema SQL terbaru untuk sinkron cloud).',
              'info'
            );
            return true;
          }
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }
        setSubjects((prev) => [...prev, data as SubjectRecord]);
      } else {
        setSubjects((prev) => [...prev, { ...payload, id: Date.now() }]);
      }
      addToast('Mata pelajaran kelas berhasil ditambahkan.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveSubjectsBulk = useCallback(
    async (
      payloads: Array<Omit<SubjectRecord, 'id' | 'created_at'>>
    ): Promise<boolean> => {
      if (payloads.length === 0) {
        addToast('Mata pelajaran tersebut sudah ada di seluruh kelas.', 'info');
        return true;
      }

      const baseId = Date.now();
      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('subjects')
          .insert(payloads)
          .select();
        if (error) {
          if (error.message.toLowerCase().includes('subjects')) {
            setSubjects((prev) => [
              ...prev,
              ...payloads.map((item, idx) => ({ ...item, id: baseId + idx })),
            ]);
            addToast(
              `Mata pelajaran ditambahkan ke ${payloads.length} kelas di sesi (jalankan skema SQL terbaru untuk sinkron cloud).`,
              'info'
            );
            return true;
          }
          addToast(`Supabase Insert Error: ${error.message}`, 'error');
          return false;
        }
        setSubjects((prev) => [...prev, ...((data as SubjectRecord[]) || [])]);
      } else {
        setSubjects((prev) => [
          ...prev,
          ...payloads.map((item, idx) => ({ ...item, id: baseId + idx })),
        ]);
      }
      addToast(
        `Mata pelajaran berhasil ditambahkan ke ${payloads.length} kelas.`,
        'success'
      );
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const deleteSubject = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('subjects')
          .delete()
          .eq('id', id);
        if (error && !error.message.toLowerCase().includes('subjects')) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setSubjects((prev) => prev.filter((s) => s.id !== id));
      addToast('Mata pelajaran kelas dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const addRombel = useCallback(
    (rawName: string): boolean => {
      const cleaned = rawName.trim().toUpperCase();
      if (!cleaned) {
        addToast('Nama kelas / rombel tidak boleh kosong.', 'error');
        return false;
      }
      if (rombels.some((r) => r.toUpperCase() === cleaned)) {
        addToast(`Kelas ${cleaned} sudah ada.`, 'error');
        return false;
      }
      setRombels((prev) => [...prev, cleaned]);
      addToast(`Kelas ${cleaned} berhasil ditambahkan.`, 'success');
      return true;
    },
    [rombels, addToast]
  );

  const renameRombel = useCallback(
    async (oldName: string, rawNewName: string): Promise<boolean> => {
      const cleaned = rawNewName.trim().toUpperCase();
      if (!cleaned) {
        addToast('Nama kelas baru tidak boleh kosong.', 'error');
        return false;
      }
      if (cleaned === oldName) return true;
      if (rombels.some((r) => r.toUpperCase() === cleaned && r !== oldName)) {
        addToast(`Kelas ${cleaned} sudah digunakan.`, 'error');
        return false;
      }

      if (isConnected && supabaseClient) {
        await Promise.all([
          supabaseClient
            .from('subjects')
            .update({ rombel: cleaned })
            .eq('rombel', oldName),
          supabaseClient
            .from('schedules')
            .update({ rombel: cleaned })
            .eq('rombel', oldName),
          supabaseClient
            .from('attendance')
            .update({ rombel: cleaned })
            .eq('rombel', oldName),
          supabaseClient
            .from('teacher_attendance')
            .update({ rombel: cleaned })
            .eq('rombel', oldName),
        ]);
      }

      setRombels((prev) => prev.map((r) => (r === oldName ? cleaned : r)));
      setSubjects((prev) =>
        prev.map((s) => (s.rombel === oldName ? { ...s, rombel: cleaned } : s))
      );
      setSchedules((prev) =>
        prev.map((s) => (s.rombel === oldName ? { ...s, rombel: cleaned } : s))
      );
      setAttendance((prev) =>
        prev.map((a) => (a.rombel === oldName ? { ...a, rombel: cleaned } : a))
      );
      setTeacherAttendance((prev) =>
        prev.map((t) => (t.rombel === oldName ? { ...t, rombel: cleaned } : t))
      );
      addToast(`Kelas ${oldName} diubah menjadi ${cleaned}.`, 'success');
      return true;
    },
    [rombels, isConnected, supabaseClient, addToast]
  );

  const deleteRombel = useCallback(
    async (targetName: string): Promise<boolean> => {
      if (rombels.length <= 1) {
        addToast('Minimal harus ada 1 kelas / rombel aktif.', 'error');
        return false;
      }
      if (isConnected && supabaseClient) {
        await supabaseClient.from('subjects').delete().eq('rombel', targetName);
      }
      setRombels((prev) => prev.filter((r) => r !== targetName));
      setSubjects((prev) => prev.filter((s) => s.rombel !== targetName));
      addToast(
        `Kelas ${targetName} dan daftar mapelnya dihapus.`,
        'info'
      );
      return true;
    },
    [rombels.length, isConnected, supabaseClient, addToast]
  );

  const saveTeacherAttendance = useCallback(
    async (
      payload: Omit<TeacherAttendanceRecord, 'id' | 'created_at'>,
      editingId?: number | null
    ): Promise<boolean> => {
      const normalizedPayload: Omit<TeacherAttendanceRecord, 'id' | 'created_at'> = {
        ...payload,
        report_status: payload.report_status || 'Draft',
        submitted_at: payload.submitted_at || '',
      };

      if (editingId) {
        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('teacher_attendance')
            .update(normalizedPayload)
            .eq('id', editingId);
          if (error) {
            const msg = error.message.toLowerCase();
            if (msg.includes('report_status') || msg.includes('submitted_at')) {
              const {
                report_status: _rs,
                submitted_at: _sa,
                ...legacyPayload
              } = normalizedPayload;
              const { error: retryErr } = await supabaseClient
                .from('teacher_attendance')
                .update(legacyPayload)
                .eq('id', editingId);
              if (retryErr) {
                addToast(`Supabase Update Error: ${retryErr.message}`, 'error');
                return false;
              }
            } else {
              addToast(`Supabase Update Error: ${error.message}`, 'error');
              return false;
            }
          }
        }
        setTeacherAttendance((prev) =>
          prev.map((row) =>
            row.id === editingId ? { ...row, ...normalizedPayload } : row
          )
        );
        addToast('Absensi guru piket & kelas diperbarui.', 'success');
        return true;
      }

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('teacher_attendance')
          .insert([normalizedPayload])
          .select()
          .single();
        if (error) {
          const msg = error.message.toLowerCase();
          if (msg.includes('report_status') || msg.includes('submitted_at')) {
            const {
              report_status: _rs,
              submitted_at: _sa,
              ...legacyPayload
            } = normalizedPayload;
            const { data: retryData, error: retryErr } = await supabaseClient
              .from('teacher_attendance')
              .insert([legacyPayload])
              .select()
              .single();
            if (retryErr) {
              addToast(`Supabase Insert Error: ${retryErr.message}`, 'error');
              return false;
            }
            setTeacherAttendance((prev) => [
              {
                ...(retryData as TeacherAttendanceRecord),
                report_status: normalizedPayload.report_status,
                submitted_at: normalizedPayload.submitted_at,
              },
              ...prev,
            ]);
          } else {
            addToast(`Supabase Insert Error: ${error.message}`, 'error');
            return false;
          }
        } else {
          setTeacherAttendance((prev) => [
            data as TeacherAttendanceRecord,
            ...prev,
          ]);
        }
      } else {
        setTeacherAttendance((prev) => [
          { ...normalizedPayload, id: Date.now() },
          ...prev,
        ]);
      }
      addToast('Absensi guru piket & kelas berhasil disimpan sebagai draft.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const submitTeacherAttendanceReport = useCallback(
    async (
      reporterName: string,
      dutyTypeFilter?: TeacherAttendanceType,
      piketAreaFilter?: 'Piket Gerbang' | 'Piket Kebersihan'
    ): Promise<boolean> => {
      const matchesArea = (row: TeacherAttendanceRecord): boolean => {
        if (!piketAreaFilter) return true;
        const area = (row.rombel || '').toLowerCase();
        if (piketAreaFilter === 'Piket Gerbang') {
          return area.includes('gerbang') || area.includes('piket sekolah');
        }
        if (piketAreaFilter === 'Piket Kebersihan') {
          return area.includes('kebersihan');
        }
        return row.rombel === piketAreaFilter;
      };

      const draftIds = teacherAttendance
        .filter(
          (row) =>
            row.report_status !== 'Dilaporkan' &&
            (!dutyTypeFilter || row.duty_type === dutyTypeFilter) &&
            matchesArea(row)
        )
        .map((row) => row.id);

      const labelText = piketAreaFilter
        ? piketAreaFilter.toLowerCase()
        : dutyTypeFilter
          ? dutyTypeFilter.toLowerCase()
          : 'guru piket & kelas';

      if (draftIds.length === 0) {
        addToast(
          `Seluruh catatan absensi ${labelText} sudah dilaporkan ke Admin.`,
          'info'
        );
        return true;
      }

      const submittedDate = new Date().toISOString().split('T')[0];

      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('teacher_attendance')
          .update({
            report_status: 'Dilaporkan',
            submitted_at: submittedDate,
            recorded_by: reporterName,
          })
          .in('id', draftIds);

        if (error) {
          const msg = error.message.toLowerCase();
          if (!msg.includes('report_status') && !msg.includes('submitted_at')) {
            addToast(`Supabase Submit Error: ${error.message}`, 'error');
            return false;
          }
        }
      }

      setTeacherAttendance((prev) =>
        prev.map((row) =>
          draftIds.includes(row.id)
            ? {
                ...row,
                report_status: 'Dilaporkan',
                submitted_at: submittedDate,
                recorded_by: reporterName || row.recorded_by,
              }
            : row
        )
      );
      addToast(
        `${draftIds.length} laporan absensi ${labelText} berhasil dikirim ke Admin.`,
        'success'
      );
      return true;
    },
    [teacherAttendance, isConnected, supabaseClient, addToast]
  );

  const deleteTeacherAttendance = useCallback(
    async (id: number): Promise<boolean> => {
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient
          .from('teacher_attendance')
          .delete()
          .eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setTeacherAttendance((prev) => prev.filter((row) => row.id !== id));
      addToast('Catatan absensi guru dihapus.', 'info');
      return true;
    },
    [isConnected, supabaseClient, addToast]
  );

  const saveAccount = useCallback(
    async (
      input: {
        full_name: string;
        username: string;
        password?: string;
        role: UserRole;
        roles?: UserRole[];
        rombel_binaan: string;
      },
      editingId?: number | null
    ): Promise<{ ok: boolean; error?: string }> => {
      const normalizedUsername = input.username.trim().toLowerCase();
      const duplicate = users.find(
        (u) => u.username.toLowerCase() === normalizedUsername && u.id !== editingId
      );
      if (duplicate) {
        return { ok: false, error: 'Username sudah digunakan oleh akun lain.' };
      }

      const combinedRoles = Array.from(
        new Set<UserRole>([input.role, ...(input.roles || [])])
      );
      const rolesJson = JSON.stringify(combinedRoles);

      if (editingId) {
        const existing = users.find((u) => u.id === editingId);
        if (!existing) return { ok: false, error: 'Akun tidak ditemukan.' };

        const passwordHash =
          input.password && input.password.trim().length > 0
            ? await hashPassword(input.password)
            : existing.password_hash;

        const basePayload = {
          full_name: input.full_name.trim(),
          username: normalizedUsername,
          password_hash: passwordHash,
          role: input.role,
          rombel_binaan: input.rombel_binaan.trim() || '-',
        };
        const cloudPayload = {
          ...basePayload,
          roles_json: rolesJson,
        };

        if (isConnected && supabaseClient) {
          const { error } = await supabaseClient
            .from('app_users')
            .update(cloudPayload)
            .eq('id', editingId);
          if (error) {
            if (error.message.toLowerCase().includes('roles_json')) {
              const retry = await supabaseClient
                .from('app_users')
                .update(basePayload)
                .eq('id', editingId);
              if (retry.error) {
                return { ok: false, error: `Supabase error: ${retry.error.message}` };
              }
            } else {
              return { ok: false, error: `Supabase error: ${error.message}` };
            }
          }
        }
        const updatedFields: Partial<AppUser> = {
          ...basePayload,
          roles: combinedRoles,
          roles_json: rolesJson,
        };
        setUsers((prev) =>
          prev.map((u) => (u.id === editingId ? { ...u, ...updatedFields } : u))
        );
        if (currentUser?.id === editingId) {
          setCurrentUser((prev) => (prev ? { ...prev, ...updatedFields } : prev));
          if (!combinedRoles.includes(activeRole)) {
            setActiveRole(input.role);
          }
        }
        addToast('Akun pengguna berhasil diperbarui.', 'success');
        return { ok: true };
      }

      if (!input.password || input.password.length < 4) {
        return { ok: false, error: 'Kata sandi minimal 4 karakter.' };
      }

      const passwordHash = await hashPassword(input.password);
      const basePayload = {
        full_name: input.full_name.trim(),
        username: normalizedUsername,
        password_hash: passwordHash,
        role: input.role,
        rombel_binaan: input.rombel_binaan.trim() || '-',
      };
      const cloudPayload = {
        ...basePayload,
        roles_json: rolesJson,
      };

      if (isConnected && supabaseClient) {
        const { data, error } = await supabaseClient
          .from('app_users')
          .insert([cloudPayload])
          .select()
          .single();
        if (error) {
          if (error.message.toLowerCase().includes('roles_json')) {
            const retry = await supabaseClient
              .from('app_users')
              .insert([basePayload])
              .select()
              .single();
            if (retry.error) {
              return { ok: false, error: `Supabase error: ${retry.error.message}` };
            }
            setUsers((prev) => [
              ...prev,
              { ...(retry.data as AppUser), roles: combinedRoles, roles_json: rolesJson },
            ]);
          } else {
            return { ok: false, error: `Supabase error: ${error.message}` };
          }
        } else {
          setUsers((prev) => [
            ...prev,
            { ...(data as AppUser), roles: combinedRoles, roles_json: rolesJson },
          ]);
        }
      } else {
        setUsers((prev) => [
          ...prev,
          { ...basePayload, roles: combinedRoles, roles_json: rolesJson, id: Date.now() },
        ]);
      }
      addToast(`Akun ${input.username} berhasil dibuat.`, 'success');
      return { ok: true };
    },
    [users, currentUser, activeRole, isConnected, supabaseClient, addToast]
  );

  const deleteAccount = useCallback(
    async (id: number): Promise<boolean> => {
      if (currentUser && currentUser.id === id) {
        addToast('Tidak dapat menghapus akun yang sedang aktif digunakan.', 'error');
        return false;
      }
      if (isConnected && supabaseClient) {
        const { error } = await supabaseClient.from('app_users').delete().eq('id', id);
        if (error) {
          addToast(`Supabase Delete Error: ${error.message}`, 'error');
          return false;
        }
      }
      setUsers((prev) => prev.filter((u) => u.id !== id));
      addToast('Akun pengguna dihapus.', 'info');
      return true;
    },
    [currentUser, isConnected, supabaseClient, addToast]
  );

  const saveSchoolIdentity = useCallback(
    async (payload: Omit<SchoolIdentity, 'id'>): Promise<boolean> => {
      const cleaned: Omit<SchoolIdentity, 'id'> = {
        school_name: payload.school_name.trim(),
        short_name: payload.short_name.trim() || payload.school_name.trim(),
        npsn: payload.npsn.trim(),
        accreditation: payload.accreditation.trim(),
        principal_name: payload.principal_name.trim(),
        principal_nip: payload.principal_nip.trim(),
        academic_year: payload.academic_year.trim() || '2026/2027',
        semester: payload.semester.trim() || 'Ganjil',
        address: payload.address.trim(),
        phone: payload.phone.trim(),
        email: payload.email.trim(),
        website: payload.website.trim(),
        school_logo:
          payload.school_logo !== undefined
            ? payload.school_logo.trim()
            : schoolIdentity.school_logo || '',
        foundation_logo:
          payload.foundation_logo !== undefined
            ? payload.foundation_logo.trim()
            : schoolIdentity.foundation_logo || '',
        foundation_name:
          payload.foundation_name !== undefined
            ? payload.foundation_name.trim()
            : schoolIdentity.foundation_name || '',
        foundation_subtitle:
          payload.foundation_subtitle !== undefined
            ? payload.foundation_subtitle.trim()
            : schoolIdentity.foundation_subtitle || '',
        sk_number:
          payload.sk_number !== undefined
            ? payload.sk_number.trim()
            : schoolIdentity.sk_number || '',
      };

      if (!cleaned.school_name) {
        addToast('Nama sekolah wajib diisi.', 'error');
        return false;
      }

      if (isConnected && supabaseClient) {
        const { data: existingRows, error: fetchErr } = await supabaseClient
          .from('school_identity')
          .select('id')
          .order('id', { ascending: true })
          .limit(1);

        if (fetchErr) {
          setSchoolIdentity((prev) => ({ ...prev, ...cleaned }));
          document.title = `Simon Guru — ${cleaned.school_name}`;
          addToast(
            'Identitas sekolah diperbarui di sesi aktif (jalankan skema SQL terbaru untuk sinkron cloud).',
            'info'
          );
          return true;
        }

        if (existingRows && existingRows.length > 0) {
          const targetId = existingRows[0].id as number;
          const { data, error } = await supabaseClient
            .from('school_identity')
            .update({ ...cleaned, updated_at: new Date().toISOString() })
            .eq('id', targetId)
            .select()
            .single();
          if (error) {
            if (
              error.message.includes('school_logo') ||
              error.message.includes('foundation_logo') ||
              error.message.includes('foundation_name') ||
              error.message.includes('foundation_subtitle') ||
              error.message.includes('sk_number')
            ) {
              setSchoolIdentity((prev) => ({ ...prev, ...cleaned }));
              document.title = `Simon Guru — ${cleaned.school_name}`;
              addToast(
                'Identitas & kop yayasan diterapkan di sesi aktif. Jalankan skema SQL terbaru di Pengaturan Supabase agar tersimpan permanen.',
                'info'
              );
              return true;
            }
            addToast(`Supabase Update Error: ${error.message}`, 'error');
            return false;
          }
          setSchoolIdentity(data as SchoolIdentity);
        } else {
          const { data, error } = await supabaseClient
            .from('school_identity')
            .insert([cleaned])
            .select()
            .single();
          if (error) {
            if (
              error.message.includes('school_logo') ||
              error.message.includes('foundation_logo') ||
              error.message.includes('foundation_name') ||
              error.message.includes('foundation_subtitle') ||
              error.message.includes('sk_number')
            ) {
              setSchoolIdentity((prev) => ({ ...prev, ...cleaned }));
              document.title = `Simon Guru — ${cleaned.school_name}`;
              addToast(
                'Identitas & kop yayasan diterapkan di sesi aktif. Jalankan skema SQL terbaru di Pengaturan Supabase agar tersimpan permanen.',
                'info'
              );
              return true;
            }
            addToast(`Supabase Insert Error: ${error.message}`, 'error');
            return false;
          }
          setSchoolIdentity(data as SchoolIdentity);
        }
      } else {
        setSchoolIdentity((prev) => ({ ...prev, ...cleaned }));
      }

      document.title = `Simon Guru — ${cleaned.school_name}`;
      addToast('Identitas sekolah berhasil disimpan.', 'success');
      return true;
    },
    [isConnected, supabaseClient, addToast, schoolIdentity]
  );

  const uploadSchoolLogo = useCallback(
    async (
      target: 'school_logo' | 'foundation_logo',
      file: File
    ): Promise<boolean> => {
      if (!file.type.startsWith('image/')) {
        addToast('File logo harus berupa gambar (PNG, JPG, SVG, atau WEBP).', 'error');
        return false;
      }
      if (file.size > 5 * 1024 * 1024) {
        addToast('Ukuran logo maksimal 5 MB.', 'error');
        return false;
      }

      let logoUrl = '';
      if (isConnected && supabaseClient) {
        const uploaded = await uploadEvidencePhoto(supabaseClient, file);
        if (uploaded.uploadedToCloud) {
          logoUrl = uploaded.url.split('#')[0];
        }
      }

      if (!logoUrl) {
        logoUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
          reader.onerror = () => reject(new Error('Gagal membaca berkas gambar logo.'));
          reader.readAsDataURL(file);
        }).catch(() => '');
      }

      if (!logoUrl) {
        addToast('Gagal memproses file gambar logo.', 'error');
        return false;
      }

      return saveSchoolIdentity({
        ...schoolIdentity,
        [target]: logoUrl,
      });
    },
    [isConnected, supabaseClient, addToast, saveSchoolIdentity, schoolIdentity]
  );

  const value: SimonContextValue = {
    supabaseUrl,
    supabaseKey,
    isConnected,
    isSyncing,
    currentUser,
    activeRole,
    switchActiveRole,
    hasAdminAccount,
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
    users,
    rombels,
    teachers,
    assessments,
    attendance,
    schedules,
    subjects,
    teacherAttendance,
    schoolIdentity,
    toasts,
    addToast,
    dismissToast,
    connectSupabase,
    syncNow,
    createInitialAdmin,
    login,
    logout,
    saveTeacher,
    deleteTeacher,
    saveAssessment,
    deleteAssessment,
    saveAttendance,
    submitAttendanceReport,
    deleteAttendance,
    saveSchedule,
    saveSchedulesBulk,
    saveScheduleMonitoring,
    submitScheduleTeachingReport,
    deleteSchedule,
    saveSubject,
    saveSubjectsBulk,
    deleteSubject,
    addRombel,
    renameRombel,
    deleteRombel,
    saveTeacherAttendance,
    submitTeacherAttendanceReport,
    deleteTeacherAttendance,
    saveAccount,
    deleteAccount,
    saveSchoolIdentity,
    uploadSchoolLogo,
  };

  return <SimonContext.Provider value={value}>{children}</SimonContext.Provider>;
};

export function useSimon(): SimonContextValue {
  const ctx = useContext(SimonContext);
  if (!ctx) {
    throw new Error('useSimon harus digunakan di dalam SimonProvider.');
  }
  return ctx;
}
