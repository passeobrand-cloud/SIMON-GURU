import React, { useEffect, useState } from 'react';
import {
  Building2,
  Check,
  Copy,
  Database,
  ImagePlus,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  School,
  Trash2,
  X,
} from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import { isSafeImageUrl } from '../lib/crypto';
import { SUPABASE_SQL_SCHEMA } from '../lib/supabaseService';
import {
  getUserRoles,
  ROLE_LABELS,
  type AppUser,
  type UserRole,
} from '../types/simon';

const ALL_ROLES: UserRole[] = [
  'admin',
  'wakakur',
  'wakasis',
  'wakasarpras',
  'bk',
  'bendahara',
  'guru',
  'walikelas',
];

export const SettingsPage: React.FC = () => {
  const {
    users,
    currentUser,
    schoolIdentity,
    activeSettingsTab,
    supabaseUrl,
    supabaseKey,
    isConnected,
    isSyncing,
    connectSupabase,
    syncNow,
    saveAccount,
    deleteAccount,
    saveSchoolIdentity,
    uploadSchoolLogo,
    addToast,
  } = useSimon();

  // Identitas Sekolah
  const [schoolName, setSchoolName] = useState(schoolIdentity.school_name);
  const [shortName, setShortName] = useState(schoolIdentity.short_name);
  const [npsn, setNpsn] = useState(schoolIdentity.npsn);
  const [accreditation, setAccreditation] = useState(schoolIdentity.accreditation);
  const [principalName, setPrincipalName] = useState(schoolIdentity.principal_name);
  const [principalNip, setPrincipalNip] = useState(schoolIdentity.principal_nip);
  const [academicYear, setAcademicYear] = useState(schoolIdentity.academic_year);
  const [semester, setSemester] = useState(schoolIdentity.semester);
  const [address, setAddress] = useState(schoolIdentity.address);
  const [phone, setPhone] = useState(schoolIdentity.phone);
  const [email, setEmail] = useState(schoolIdentity.email);
  const [website, setWebsite] = useState(schoolIdentity.website);
  const [schoolLogo, setSchoolLogo] = useState(schoolIdentity.school_logo || '');
  const [foundationLogo, setFoundationLogo] = useState(
    schoolIdentity.foundation_logo || ''
  );
  const [foundationName, setFoundationName] = useState(
    schoolIdentity.foundation_name || ''
  );
  const [foundationSubtitle, setFoundationSubtitle] = useState(
    schoolIdentity.foundation_subtitle || ''
  );
  const [skNumber, setSkNumber] = useState(schoolIdentity.sk_number || '');
  const [uploadingLogoTarget, setUploadingLogoTarget] = useState<
    'school_logo' | 'foundation_logo' | null
  >(null);
  const [isSavingSchool, setIsSavingSchool] = useState(false);

  useEffect(() => {
    setSchoolName(schoolIdentity.school_name);
    setShortName(schoolIdentity.short_name);
    setNpsn(schoolIdentity.npsn);
    setAccreditation(schoolIdentity.accreditation);
    setPrincipalName(schoolIdentity.principal_name);
    setPrincipalNip(schoolIdentity.principal_nip);
    setAcademicYear(schoolIdentity.academic_year);
    setSemester(schoolIdentity.semester);
    setAddress(schoolIdentity.address);
    setPhone(schoolIdentity.phone);
    setEmail(schoolIdentity.email);
    setWebsite(schoolIdentity.website);
    setSchoolLogo(schoolIdentity.school_logo || '');
    setFoundationLogo(schoolIdentity.foundation_logo || '');
    setFoundationName(schoolIdentity.foundation_name || '');
    setFoundationSubtitle(schoolIdentity.foundation_subtitle || '');
    setSkNumber(schoolIdentity.sk_number || '');
  }, [schoolIdentity]);

  // Manajemen Akun Pengguna
  const [editingUserId, setEditingUserId] = useState<number | null>(null);
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<UserRole>('wakakur');
  const [extraRoles, setExtraRoles] = useState<UserRole[]>(['guru']);
  const [rombelBinaan, setRombelBinaan] = useState('');
  const [accountError, setAccountError] = useState('');
  const [isSavingAccount, setIsSavingAccount] = useState(false);

  // Koneksi Supabase
  const [sbUrlInput, setSbUrlInput] = useState(supabaseUrl);
  const [sbKeyInput, setSbKeyInput] = useState(supabaseKey);
  const [isConnecting, setIsConnecting] = useState(false);
  const [copiedSql, setCopiedSql] = useState(false);

  const handleSchoolSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSavingSchool(true);
    await saveSchoolIdentity({
      school_name: schoolName,
      short_name: shortName,
      npsn,
      accreditation,
      principal_name: principalName,
      principal_nip: principalNip,
      academic_year: academicYear,
      semester,
      address,
      phone,
      email,
      website,
      school_logo: schoolLogo,
      foundation_logo: foundationLogo,
      foundation_name: foundationName,
      foundation_subtitle: foundationSubtitle,
      sk_number: skNumber,
    });
    setIsSavingSchool(false);
  };

  const handleLogoFileChange = async (
    target: 'school_logo' | 'foundation_logo',
    file: File | null
  ) => {
    if (!file) return;
    setUploadingLogoTarget(target);
    await uploadSchoolLogo(target, file);
    setUploadingLogoTarget(null);
  };

  const handleRemoveLogo = async (target: 'school_logo' | 'foundation_logo') => {
    setUploadingLogoTarget(target);
    await saveSchoolIdentity({
      school_name: schoolName || schoolIdentity.school_name,
      short_name: shortName,
      npsn,
      accreditation,
      principal_name: principalName,
      principal_nip: principalNip,
      academic_year: academicYear,
      semester,
      address,
      phone,
      email,
      website,
      school_logo: target === 'school_logo' ? '' : schoolLogo,
      foundation_logo: target === 'foundation_logo' ? '' : foundationLogo,
      foundation_name: foundationName,
      foundation_subtitle: foundationSubtitle,
      sk_number: skNumber,
    });
    setUploadingLogoTarget(null);
  };

  const resetAccountForm = () => {
    setEditingUserId(null);
    setFullName('');
    setUsername('');
    setPassword('');
    setRole('wakakur');
    setExtraRoles(['guru']);
    setRombelBinaan('');
    setAccountError('');
  };

  const toggleExtraRole = (targetRole: UserRole) => {
    setExtraRoles((prev) =>
      prev.includes(targetRole)
        ? prev.filter((r) => r !== targetRole)
        : [...prev, targetRole]
    );
  };

  const handleAccountSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAccountError('');
    setIsSavingAccount(true);
    const res = await saveAccount(
      {
        full_name: fullName,
        username,
        password: password || undefined,
        role,
        roles: Array.from(new Set([role, ...extraRoles])),
        rombel_binaan: rombelBinaan,
      },
      editingUserId
    );
    setIsSavingAccount(false);
    if (!res.ok && res.error) {
      setAccountError(res.error);
    } else {
      resetAccountForm();
    }
  };

  const handleEditAccount = (u: AppUser) => {
    const existingRoles = getUserRoles(u);
    setEditingUserId(u.id);
    setFullName(u.full_name);
    setUsername(u.username);
    setPassword('');
    setRole(u.role);
    setExtraRoles(existingRoles.filter((r) => r !== u.role));
    setRombelBinaan(u.rombel_binaan === '-' ? '' : u.rombel_binaan);
    setAccountError('');
  };

  const handleSupabaseSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsConnecting(true);
    await connectSupabase(sbUrlInput, sbKeyInput);
    setIsConnecting(false);
  };

  const handleCopySql = async () => {
    try {
      await navigator.clipboard.writeText(SUPABASE_SQL_SCHEMA);
      setCopiedSql(true);
      addToast('Skrip SQL Supabase berhasil disalin.', 'success');
      window.setTimeout(() => setCopiedSql(false), 2000);
    } catch {
      addToast('Gagal menyalin otomatis. Silakan blok & salin teks SQL secara manual.', 'info');
    }
  };

  return (
    <div className="space-y-6">
      {/* Identitas Sekolah (Dapodik) */}
      {activeSettingsTab === 'identitas' && (
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <School className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                Identitas Sekolah (Dapodik)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur profil resmi sekolah, NPSN, kepala sekolah, dan tahun ajaran aktif yang tampil di seluruh sistem
              </p>
            </div>
          </div>

          <div className="text-xs text-slate-600">
            <span className="font-semibold text-slate-800">{schoolIdentity.school_name}</span>
            {schoolIdentity.npsn && (
              <>
                <span className="mx-1.5 text-slate-400" aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">NPSN {schoolIdentity.npsn}</span>
              </>
            )}
          </div>
        </div>

        {/* Upload Logo Yayasan (Sebelah Kiri) & Logo Sekolah (Sebelah Kanan) */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch p-4 rounded-xl bg-slate-50 border border-slate-200">
          {/* Logo Yayasan - Sebelah Kiri */}
          <div className="lg:col-span-4 bg-white p-3.5 rounded-lg border border-slate-200 flex items-center gap-3">
            <div className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {isSafeImageUrl(foundationLogo) ? (
                <img
                  src={foundationLogo}
                  alt="Logo Yayasan"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <Building2 className="w-6 h-6 text-emerald-700" />
              )}
            </div>
            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Logo Yayasan (Kiri)
                </p>
                <p className="text-[11px] text-slate-500">
                  PNG/JPG/SVG · Maks 5 MB
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {uploadingLogoTarget === 'foundation_logo'
                      ? 'Mengunggah...'
                      : foundationLogo
                        ? 'Ganti Logo'
                        : 'Upload Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogoTarget !== null}
                    onChange={(e) => {
                      handleLogoFileChange(
                        'foundation_logo',
                        e.target.files?.[0] || null
                      );
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
                {foundationLogo && (
                  <button
                    type="button"
                    disabled={uploadingLogoTarget !== null}
                    onClick={() => handleRemoveLogo('foundation_logo')}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Pratinjau Kop Yayasan & Sekolah */}
          <div className="lg:col-span-4 bg-white p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
            <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {isSafeImageUrl(foundationLogo) ? (
                <img
                  src={foundationLogo}
                  alt="Preview Logo Yayasan"
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <Building2 className="w-4 h-4 text-slate-400" />
              )}
            </div>
            <div className="min-w-0 text-center flex-1">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-700">
                Pratinjau Kop
              </p>
              {foundationName && (
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-700 truncate">
                  {foundationName}
                </p>
              )}
              {foundationSubtitle && (
                <p className="text-[10px] font-medium text-slate-500 truncate">
                  {foundationSubtitle}
                </p>
              )}
              <p className="text-xs font-bold text-slate-900 truncate">
                {(schoolName || schoolIdentity.school_name).toUpperCase()}
              </p>
              {skNumber && (
                <p className="text-[10px] font-medium text-slate-600 truncate">
                  SK Nomor: {skNumber}
                </p>
              )}
              <p className="text-[11px] text-slate-500 truncate">
                {address || 'Logo Yayasan (Kiri) · Logo Sekolah (Kanan)'}
              </p>
            </div>
            <div className="w-11 h-11 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {isSafeImageUrl(schoolLogo) ? (
                <img
                  src={schoolLogo}
                  alt="Preview Logo Sekolah"
                  className="w-full h-full object-contain p-0.5"
                />
              ) : (
                <School className="w-4 h-4 text-slate-400" />
              )}
            </div>
          </div>

          {/* Logo Sekolah - Sebelah Kanan */}
          <div className="lg:col-span-4 bg-white p-3.5 rounded-lg border border-slate-200 flex items-center justify-between gap-3">
            <div className="min-w-0 flex-1 space-y-1.5">
              <div>
                <p className="text-xs font-bold text-slate-900">
                  Logo Sekolah (Kanan)
                </p>
                <p className="text-[11px] text-slate-500">
                  PNG/JPG/SVG · Maks 5 MB
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-1.5">
                <label className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-semibold whitespace-nowrap cursor-pointer">
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {uploadingLogoTarget === 'school_logo'
                      ? 'Mengunggah...'
                      : schoolLogo
                        ? 'Ganti Logo'
                        : 'Upload Logo'}
                  </span>
                  <input
                    type="file"
                    accept="image/*"
                    disabled={uploadingLogoTarget !== null}
                    onChange={(e) => {
                      handleLogoFileChange(
                        'school_logo',
                        e.target.files?.[0] || null
                      );
                      e.target.value = '';
                    }}
                    className="sr-only"
                  />
                </label>
                {schoolLogo && (
                  <button
                    type="button"
                    disabled={uploadingLogoTarget !== null}
                    onClick={() => handleRemoveLogo('school_logo')}
                    className="inline-flex items-center gap-1 px-2 py-1.5 rounded-md bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-semibold cursor-pointer"
                  >
                    <Trash2 className="w-3 h-3" />
                    <span>Hapus</span>
                  </button>
                )}
              </div>
            </div>
            <div className="w-16 h-16 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-center overflow-hidden shrink-0">
              {isSafeImageUrl(schoolLogo) ? (
                <img
                  src={schoolLogo}
                  alt="Logo Sekolah"
                  className="w-full h-full object-contain p-1"
                />
              ) : (
                <School className="w-6 h-6 text-emerald-700" />
              )}
            </div>
          </div>
        </div>

        <form
          onSubmit={handleSchoolSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Yayasan (Kop Baris 1)
            </label>
            <input
              type="text"
              value={foundationName}
              onChange={(e) => setFoundationName(e.target.value)}
              placeholder="Contoh: YAYASAN PONDOK PESANTREN TARBIYATUL ISLAM NWDI"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Sub-Nama / Keterangan Yayasan (Kop Baris 2)
            </label>
            <input
              type="text"
              value={foundationSubtitle}
              onChange={(e) => setFoundationSubtitle(e.target.value)}
              placeholder="Contoh: BIDANG PENDIDIKAN MENENGAH KEJURUAN"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Resmi Sekolah
            </label>
            <input
              type="text"
              required
              value={schoolName}
              onChange={(e) => setSchoolName(e.target.value)}
              placeholder="Contoh: SMK Tarbiyatul Islam NWDI Wanasaba"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Singkat (Header & Sidebar)
            </label>
            <input
              type="text"
              value={shortName}
              onChange={(e) => setShortName(e.target.value)}
              placeholder="Contoh: SMK TI NWDI Wanasaba"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Akreditasi
            </label>
            <select
              value={accreditation}
              onChange={(e) => setAccreditation(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="A">A (Unggul)</option>
              <option value="B">B (Baik)</option>
              <option value="C">C (Cukup)</option>
              <option value="Belum Terakreditasi">Belum</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              SK Nomor Sekolah
            </label>
            <input
              type="text"
              value={skNumber}
              onChange={(e) => setSkNumber(e.target.value)}
              placeholder="Contoh: 421.5/123/SK-DIKBUD/2026"
              className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Kepala Sekolah
            </label>
            <input
              type="text"
              value={principalName}
              onChange={(e) => setPrincipalName(e.target.value)}
              placeholder="Nama & gelar kepala sekolah"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NIP / NIY Kepala Sekolah
            </label>
            <input
              type="text"
              value={principalNip}
              onChange={(e) => setPrincipalNip(e.target.value)}
              placeholder="19820412..."
              className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Tahun Ajaran Aktif
            </label>
            <input
              type="text"
              required
              value={academicYear}
              onChange={(e) => setAcademicYear(e.target.value)}
              placeholder="2026/2027"
              className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Semester
            </label>
            <select
              value={semester}
              onChange={(e) => setSemester(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="Ganjil">Ganjil</option>
              <option value="Genap">Genap</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Alamat Lengkap Sekolah
            </label>
            <input
              type="text"
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              placeholder="Jalan, Desa/Kelurahan, Kecamatan, Kabupaten, Provinsi"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              NPSN
            </label>
            <input
              type="text"
              value={npsn}
              onChange={(e) => setNpsn(e.target.value)}
              placeholder="5020xxxx"
              className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Telepon
            </label>
            <input
              type="text"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="(0376) ..."
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Email Sekolah
            </label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="info@sekolah.sch.id"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Website
              </label>
              <input
                type="text"
                value={website}
                onChange={(e) => setWebsite(e.target.value)}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>
            <button
              type="submit"
              disabled={isSavingSchool}
              className="py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{isSavingSchool ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </form>
      </section>
      )}

      {/* Manajemen Pembuatan Akun Pengguna (Admin, Waka, BK, Bendahara, Guru) */}
      {activeSettingsTab === 'akun' && (
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="font-display font-bold text-base text-slate-900">
              Manajemen Akun Pengguna (Admin, Waka, BK, Bendahara & Guru)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Buat akun login untuk Admin, Waka Kurikulum, Waka Kesiswaan, Waka Sarpras, BK, Bendahara, Guru, dan Wali Kelas
            </p>
          </div>
          {editingUserId && (
            <button
              type="button"
              onClick={resetAccountForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleAccountSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Lengkap & Gelar
            </label>
            <input
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              placeholder="Nama Pengguna"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Username Login
            </label>
            <input
              type="text"
              required
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Contoh: wakakur"
              className="w-full px-3 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              {editingUserId ? 'Sandi Baru (Opsional)' : 'Kata Sandi'}
            </label>
            <input
              type="password"
              required={!editingUserId}
              minLength={editingUserId ? undefined : 4}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={editingUserId ? 'Kosongkan jika tetap' : 'Min. 4 karakter'}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Role Utama
            </label>
            <select
              value={role}
              onChange={(e) => {
                const nextPrimary = e.target.value as UserRole;
                setRole(nextPrimary);
                setExtraRoles((prev) => prev.filter((r) => r !== nextPrimary));
              }}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="admin">Admin / Kepala Sekolah</option>
              <option value="wakakur">Waka Kurikulum</option>
              <option value="wakasis">Waka Kesiswaan</option>
              <option value="wakasarpras">Waka Sarpras</option>
              <option value="bk">BK (Bimbingan Konseling)</option>
              <option value="bendahara">Bendahara</option>
              <option value="guru">Guru</option>
              <option value="walikelas">Wali Kelas</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={rombelBinaan}
              onChange={(e) => setRombelBinaan(e.target.value)}
              placeholder="Rombel"
              aria-label="Kelas Binaan (Opsional)"
              className="w-24 px-2.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
            <button
              type="submit"
              disabled={isSavingAccount}
              className="flex-1 py-2 px-3 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1 whitespace-nowrap cursor-pointer"
            >
              {editingUserId ? (
                <Save className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{editingUserId ? 'Update' : 'Buat Akun'}</span>
            </button>
          </div>

          <div className="sm:col-span-2 lg:col-span-6 pt-2 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-700 mb-2">
              Peran Tambahan (Multi-Role, misalnya merangkap Guru atau Wali Kelas)
            </p>
            <div className="flex flex-wrap items-center gap-3">
              {ALL_ROLES.filter((r) => r !== role).map((r) => {
                const checked = extraRoles.includes(r);
                return (
                  <label
                    key={r}
                    className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer select-none"
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleExtraRole(r)}
                      className="rounded border-slate-300 text-emerald-600 focus:ring-emerald-600"
                    />
                    <span>{ROLE_LABELS[r]}</span>
                  </label>
                );
              })}
            </div>
          </div>
        </form>

        {accountError && (
          <p className="text-xs text-rose-600 font-medium">{accountError}</p>
        )}

        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-2.5">Nama Lengkap</th>
                <th className="px-4 py-2.5">Username</th>
                <th className="px-4 py-2.5">Role Akses</th>
                <th className="px-4 py-2.5">Kelas Binaan</th>
                <th className="px-4 py-2.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {users.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-xs text-slate-500"
                  >
                    Belum ada akun tersimpan.
                  </td>
                </tr>
              ) : (
                users.map((u) => (
                  <tr key={u.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-900">
                      {u.full_name}
                      {currentUser?.id === u.id && (
                        <span className="ml-2 text-[11px] font-medium text-emerald-700">
                          (Sedang Login)
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-mono text-slate-700">
                      {u.username}
                    </td>
                    <td className="px-4 py-2.5 text-xs font-medium text-emerald-800">
                      {getUserRoles(u)
                        .map((r) => ROLE_LABELS[r])
                        .join(' · ')}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-slate-600">
                      {u.rombel_binaan || '-'}
                    </td>
                    <td className="px-4 py-2.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEditAccount(u)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 cursor-pointer"
                          title="Edit Akun"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        {currentUser?.id !== u.id && (
                          <button
                            type="button"
                            onClick={() => deleteAccount(u.id)}
                            className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Hapus Akun"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
      )}

      {/* Koneksi Database Supabase & Skema SQL */}
      {activeSettingsTab === 'database' && (
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
                <Database className="w-4 h-4" />
              </div>
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  Koneksi Langsung Supabase
                </h3>
                <p className="text-xs text-slate-500">
                  Sinkronisasi database cloud tanpa localStorage
                </p>
              </div>
            </div>

            {isConnected && (
              <button
                type="button"
                onClick={syncNow}
                disabled={isSyncing}
                className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
              >
                <RefreshCw
                  className={`w-3.5 h-3.5 ${isSyncing ? 'animate-spin' : ''}`}
                />
                <span>Sinkronkan</span>
              </button>
            )}
          </div>

          <form onSubmit={handleSupabaseSubmit} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supabase Project URL
              </label>
              <input
                type="url"
                required
                value={sbUrlInput}
                onChange={(e) => setSbUrlInput(e.target.value)}
                placeholder="https://xxxx.supabase.co"
                className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Supabase Anon Public Key
              </label>
              <input
                type="text"
                required
                value={sbKeyInput}
                onChange={(e) => setSbKeyInput(e.target.value)}
                placeholder="eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9..."
                className="w-full px-3.5 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
              />
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <span
                className={`text-xs font-semibold ${
                  isConnected ? 'text-emerald-700' : 'text-amber-700'
                }`}
              >
                Status:{' '}
                {isConnected
                  ? 'Terhubung Aktif ke Supabase'
                  : 'Menunggu Kredensial Supabase'}
              </span>

              <button
                type="submit"
                disabled={isConnecting}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap cursor-pointer"
              >
                {isConnecting ? 'Menghubungkan...' : 'Hubungkan & Sinkronkan'}
              </button>
            </div>
          </form>
        </section>

        <section className="bg-slate-900 text-slate-100 p-6 rounded-xl border border-slate-800 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h3 className="font-display font-bold text-sm text-white">
                Panduan & Skema SQL Tabel Supabase
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Salin skrip ini lalu jalankan di SQL Editor proyek Supabase Anda
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopySql}
              className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {copiedSql ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>{copiedSql ? 'Tersalin' : 'Salin SQL'}</span>
            </button>
          </div>

          <textarea
            readOnly
            rows={11}
            value={SUPABASE_SQL_SCHEMA}
            aria-label="Skrip SQL Supabase"
            className="w-full p-3 bg-slate-950 border border-slate-800 rounded-lg font-mono text-[11px] text-emerald-300 focus:outline-none"
          />
        </section>
      </div>
      )}
    </div>
  );
};
