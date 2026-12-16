import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import type { Teacher } from '../types/simon';
import { TeacherDutyAttendanceSection } from './TeacherDutyAttendanceSection';

const ROLE_TITLES = [
  'Guru',
  'Wali Kelas',
  'Waka Kurikulum',
  'Waka Kesiswaan',
  'Waka Sarpras',
  'Guru BK',
  'Bendahara',
  'Kepala Sekolah / Admin',
];

export const TeachersPage: React.FC = () => {
  const { teachers, activeGuruTab, schoolIdentity, saveTeacher, deleteTeacher } =
    useSimon();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [nip, setNip] = useState('');
  const [name, setName] = useState('');
  const [roleTitle, setRoleTitle] = useState('Guru');
  const [subject, setSubject] = useState('');
  const [status, setStatus] = useState<'Aktif' | 'Non-Aktif'>('Aktif');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const filteredTeachers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return teachers;
    return teachers.filter(
      (t) =>
        t.name.toLowerCase().includes(q) ||
        t.nip.toLowerCase().includes(q) ||
        t.role_title.toLowerCase().includes(q) ||
        t.subject.toLowerCase().includes(q)
    );
  }, [teachers, searchQuery]);

  const resetForm = () => {
    setEditingId(null);
    setNip('');
    setName('');
    setRoleTitle('Guru');
    setSubject('');
    setStatus('Aktif');
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const ok = await saveTeacher(
      {
        nip: nip.trim(),
        name: name.trim(),
        role_title: roleTitle,
        subject: subject.trim(),
        status,
      },
      editingId
    );
    setIsSaving(false);
    if (ok) resetForm();
  };

  const handleEdit = (teacher: Teacher) => {
    setEditingId(teacher.id);
    setNip(teacher.nip);
    setName(teacher.name);
    setRoleTitle(teacher.role_title);
    setSubject(teacher.subject);
    setStatus(teacher.status);
  };

  return (
    <div className="space-y-6">
      {activeGuruTab === 'piket_gerbang' ? (
        <TeacherDutyAttendanceSection mode="piket_gerbang" />
      ) : activeGuruTab === 'piket_kebersihan' ? (
        <TeacherDutyAttendanceSection mode="piket_kebersihan" />
      ) : activeGuruTab === 'kelas' ? (
        <TeacherDutyAttendanceSection mode="kelas" />
      ) : (
        <>
          {/* Form Tambah / Edit Data Guru */}
          <section className="bg-white p-6 rounded-xl border border-slate-200">
            <div className="flex items-center justify-between gap-4 mb-4">
              <div>
                <h3 className="font-display font-bold text-base text-slate-900">
                  {editingId ? 'Edit Data Guru' : 'Tambah Data Guru Baru'}
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Masukkan data guru atau tenaga kependidikan {schoolIdentity.school_name}
                </p>
              </div>
          {editingId && (
            <button
              type="button"
              onClick={resetForm}
              className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 whitespace-nowrap cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
              <span>Batal Edit</span>
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              NIP / NIY
            </label>
            <input
              type="text"
              required
              value={nip}
              onChange={(e) => setNip(e.target.value)}
              placeholder="Contoh: 199001012020..."
              className="w-full px-3.5 py-2 text-xs font-mono border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Nama Lengkap & Gelar
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Nama Guru"
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Jabatan / Tugas Tambahan
            </label>
            <select
              value={roleTitle}
              onChange={(e) => setRoleTitle(e.target.value)}
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              {ROLE_TITLES.map((r) => (
                <option key={r} value={r}>
                  {r}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1.5">
              Mata Pelajaran Utama
            </label>
            <input
              type="text"
              required
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Contoh: Produktif TKJ / DKV"
              className="w-full px-3.5 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as 'Aktif' | 'Non-Aktif')
              }
              aria-label="Status Keaktifan Guru"
              className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              <option value="Aktif">Aktif</option>
              <option value="Non-Aktif">Non-Aktif</option>
            </select>
            <button
              type="submit"
              disabled={isSaving}
              className="flex-1 py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {editingId ? (
                <Save className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>{editingId ? 'Simpan' : 'Tambah'}</span>
            </button>
          </div>
        </form>
      </section>

      {/* Tabel Daftar Guru */}
      <section className="bg-white rounded-xl border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h3 className="font-display font-bold text-base text-slate-900">
            Daftar Guru & Tenaga Pendidik ({filteredTeachers.length})
          </h3>
          <div className="relative w-full sm:w-72">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari nama, NIP, mapel, atau jabatan..."
              className="w-full pl-9 pr-3.5 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="px-4 py-3 w-12">No</th>
                <th className="px-4 py-3">Nama & NIP/NIY</th>
                <th className="px-4 py-3">Jabatan</th>
                <th className="px-4 py-3">Mata Pelajaran</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTeachers.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-10 text-center text-xs text-slate-500"
                  >
                    Tidak ada data guru yang sesuai dengan pencarian.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((teacher, idx) => (
                  <tr
                    key={teacher.id}
                    className="hover:bg-slate-50 transition-colors"
                  >
                    <td className="px-4 py-3 text-xs font-mono text-slate-500 tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="px-4 py-3">
                      <p className="text-xs font-semibold text-slate-900">
                        {teacher.name}
                      </p>
                      <p className="text-[11px] font-mono text-slate-500 tabular-nums">
                        NIP/NIY: {teacher.nip || '-'}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium text-emerald-800 whitespace-nowrap">
                      {teacher.role_title}
                    </td>
                    <td className="px-4 py-3 text-xs text-slate-700">
                      {teacher.subject}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-block px-2.5 py-0.5 rounded-md text-[11px] font-semibold ${
                          teacher.status === 'Aktif'
                            ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border border-slate-200'
                        }`}
                      >
                        {teacher.status}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleEdit(teacher)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 transition-colors cursor-pointer"
                          title="Edit Data Guru"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteTeacher(teacher.id)}
                          className="p-1.5 rounded-lg text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Hapus Data Guru"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
        </>
      )}
    </div>
  );
};
