import React, { useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Database,
  Eye,
  EyeOff,
  GraduationCap,
  Lock,
  ShieldCheck,
  User,
  UserPlus,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import { isSafeImageUrl, parseAttachmentMeta } from '../lib/crypto';

export const LoginView: React.FC = () => {
  const {
    supabaseUrl,
    supabaseKey,
    isConnected,
    hasAdminAccount,
    schoolIdentity,
    connectSupabase,
    createInitialAdmin,
    login,
  } = useSimon();

  const [authMode, setAuthMode] = useState<'login' | 'admin-setup'>(
    hasAdminAccount ? 'login' : 'admin-setup'
  );
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Form Aktivasi Akun Login Admin Pertama
  const [adminFullName, setAdminFullName] = useState('');
  const [adminUsername, setAdminUsername] = useState('admin');
  const [adminPassword, setAdminPassword] = useState('');
  const [adminConfirmPassword, setAdminConfirmPassword] = useState('');

  // Modal Konfigurasi Cepat Supabase
  const [isDbModalOpen, setIsDbModalOpen] = useState(false);
  const [dbUrlInput, setDbUrlInput] = useState(supabaseUrl);
  const [dbKeyInput, setDbKeyInput] = useState(supabaseKey);
  const [isConnectingDb, setIsConnectingDb] = useState(false);
  const [failedSchoolLogoUrl, setFailedSchoolLogoUrl] = useState('');

  const schoolLogoUrl = parseAttachmentMeta(
    schoolIdentity.school_logo || ''
  ).cleanUrl;

  const hasValidSchoolLogo =
    Boolean(schoolLogoUrl) &&
    isSafeImageUrl(schoolLogoUrl) &&
    failedSchoolLogoUrl !== schoolLogoUrl;

  const effectiveMode = hasAdminAccount ? 'login' : authMode;

  const handleLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setIsSubmitting(true);
    const res = await login(username, password);
    setIsSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleCreateAdminSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    if (adminPassword !== adminConfirmPassword) {
      setErrorMsg('Konfirmasi kata sandi tidak cocok.');
      return;
    }
    setIsSubmitting(true);
    const res = await createInitialAdmin({
      fullName: adminFullName,
      username: adminUsername,
      password: adminPassword,
    });
    setIsSubmitting(false);
    if (!res.ok && res.error) {
      setErrorMsg(res.error);
    }
  };

  const handleDbSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsConnectingDb(true);
    const ok = await connectSupabase(dbUrlInput, dbKeyInput);
    setIsConnectingDb(false);
    if (ok) {
      setIsDbModalOpen(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 sm:p-6 bg-slate-50">
      <div className="w-full max-w-md bg-white rounded-xl border border-slate-200 p-7 sm:p-9">
        {/* Identitas Sekolah */}
        <div className="text-center mb-7">
          <div className="flex items-center justify-center mb-4">
            {hasValidSchoolLogo ? (
              <img
                src={schoolLogoUrl}
                alt="Logo Sekolah"
                onError={() => setFailedSchoolLogoUrl(schoolLogoUrl)}
                className="w-12 h-12 rounded-xl border border-slate-200 bg-white object-contain p-1"
              />
            ) : (
              <div className="inline-flex items-center justify-center w-12 h-12 rounded-xl bg-emerald-600 text-white">
                <GraduationCap className="w-6 h-6" />
              </div>
            )}
          </div>
          <h1 className="font-display text-2xl font-bold text-slate-900 tracking-tight">
            SIMON GURU
          </h1>
          <p className="text-sm font-semibold text-emerald-700 mt-1">
            {schoolIdentity.school_name.toUpperCase()}
          </p>
          <p className="text-xs text-slate-500 mt-1">
            Sistem Informasi Monitoring Kinerja Guru & Akademik
            {schoolIdentity.npsn ? ` · NPSN ${schoolIdentity.npsn}` : ''}
          </p>
        </div>

        {/* Switcher Masuk / Buat Akun Admin (hanya tampil sebelum Admin awal dibuat) */}
        {!hasAdminAccount && (
          <div className="mb-6">
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-lg border border-slate-200">
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setAuthMode('admin-setup');
                }}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  effectiveMode === 'admin-setup'
                    ? 'bg-white text-emerald-700 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Buat Akun Admin
              </button>
              <button
                type="button"
                onClick={() => {
                  setErrorMsg('');
                  setAuthMode('login');
                }}
                className={`py-2 px-3 rounded-md text-xs font-semibold transition-colors whitespace-nowrap ${
                  effectiveMode === 'login'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Masuk Akun
              </button>
            </div>
          </div>
        )}

        {effectiveMode === 'admin-setup' ? (
          <form onSubmit={handleCreateAdminSubmit} className="space-y-4">
            <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-900 text-xs flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" />
              <span className="leading-relaxed">
                Buat <strong>Akun Login Admin</strong> utama untuk mengelola dashboard, data guru, penilaian Dapodik, dan akun Waka/BK/Guru.
              </span>
            </div>

            <div>
              <label
                htmlFor="admin-fullname"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Nama Lengkap & Gelar Admin
              </label>
              <input
                id="admin-fullname"
                type="text"
                required
                value={adminFullName}
                onChange={(e) => setAdminFullName(e.target.value)}
                placeholder="Contoh: H. Lalu Muhammad Zain, M.Pd"
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
              />
            </div>

            <div>
              <label
                htmlFor="admin-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Username Admin
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="admin-username"
                  type="text"
                  required
                  value={adminUsername}
                  onChange={(e) => setAdminUsername(e.target.value)}
                  placeholder="admin"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label
                  htmlFor="admin-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Kata Sandi
                </label>
                <input
                  id="admin-password"
                  type="password"
                  required
                  minLength={4}
                  value={adminPassword}
                  onChange={(e) => setAdminPassword(e.target.value)}
                  placeholder="Min. 4 karakter"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
              <div>
                <label
                  htmlFor="admin-confirm-password"
                  className="block text-xs font-semibold text-slate-700 mb-1.5"
                >
                  Ulangi Sandi
                </label>
                <input
                  id="admin-confirm-password"
                  type="password"
                  required
                  minLength={4}
                  value={adminConfirmPassword}
                  onChange={(e) => setAdminConfirmPassword(e.target.value)}
                  placeholder="Konfirmasi sandi"
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <UserPlus className="w-4 h-4" />
              <span>{isSubmitting ? 'Menyimpan...' : 'Aktifkan Akun Admin & Masuk'}</span>
            </button>
          </form>
        ) : (
          <form onSubmit={handleLoginSubmit} className="space-y-4">
            <div>
              <label
                htmlFor="login-username"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Username
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <User className="w-4 h-4" />
                </div>
                <input
                  id="login-username"
                  type="text"
                  required
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Masukkan username akun"
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="login-password"
                className="block text-xs font-semibold text-slate-700 mb-1.5"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <div className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                  <Lock className="w-4 h-4" />
                </div>
                <input
                  id="login-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/20 focus:border-emerald-600 transition-colors"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-slate-400 hover:text-slate-700"
                  aria-label="Tampilkan atau sembunyikan kata sandi"
                >
                  {showPassword ? (
                    <EyeOff className="w-4 h-4" />
                  ) : (
                    <Eye className="w-4 h-4" />
                  )}
                </button>
              </div>
            </div>

            {errorMsg && (
              <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorMsg}</span>
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-semibold text-sm rounded-lg transition-colors flex items-center justify-center gap-2 cursor-pointer"
            >
              <span>{isSubmitting ? 'Memverifikasi...' : 'Masuk ke Sistem'}</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        )}

        {/* Status Koneksi & Tombol Konfigurasi DB Supabase */}
        <div className="mt-7 pt-5 border-t border-slate-200 flex items-center justify-between gap-3 text-xs text-slate-600">
          <div className="flex items-center gap-2 min-w-0">
            <Database
              className={`w-3.5 h-3.5 shrink-0 ${
                isConnected ? 'text-emerald-600' : 'text-amber-600'
              }`}
            />
            <span className="truncate">
              {isConnected
                ? 'Supabase · Terhubung Langsung'
                : 'Supabase · Belum Dikonek'}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDbUrlInput(supabaseUrl);
              setDbKeyInput(supabaseKey);
              setIsDbModalOpen(true);
            }}
            className="text-emerald-700 hover:text-emerald-800 font-semibold underline underline-offset-2 whitespace-nowrap shrink-0 cursor-pointer"
          >
            Konfigurasi DB
          </button>
        </div>
      </div>

      {/* Modal Konfigurasi Langsung Supabase */}
      {isDbModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs"
          onClick={() => setIsDbModalOpen(false)}
          role="dialog"
          aria-modal="true"
        >
          <div
            className="bg-white rounded-xl max-w-lg w-full p-6 border border-slate-200 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center">
                  <Database className="w-4 h-4" />
                </div>
                <h2 className="font-display font-bold text-base text-slate-900">
                  Koneksi Langsung Supabase
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsDbModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 rounded-lg"
                aria-label="Tutup modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleDbSubmit} className="mt-4 space-y-4">
              <p className="text-xs text-slate-600 leading-relaxed">
                Masukkan kredensial proyek Supabase Anda untuk menyinkronkan seluruh data langsung ke database cloud tanpa penyimpanan lokal.
              </p>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supabase Project URL
                </label>
                <input
                  type="url"
                  required
                  value={dbUrlInput}
                  onChange={(e) => setDbUrlInput(e.target.value)}
                  placeholder="https://xyzcompany.supabase.co"
                  className="w-full px-3.5 py-2 text-sm border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Supabase Anon Public Key
                </label>
                <input
                  type="text"
                  required
                  value={dbKeyInput}
                  onChange={(e) => setDbKeyInput(e.target.value)}
                  placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                  className="w-full px-3.5 py-2 text-sm font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsDbModalOpen(false)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={isConnectingDb}
                  className="px-4 py-2 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 rounded-lg whitespace-nowrap"
                >
                  {isConnectingDb ? 'Menghubungkan...' : 'Hubungkan Sekarang'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
