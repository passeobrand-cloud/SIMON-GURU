import React, { useEffect, useMemo, useState } from 'react';
import { BookMarked, Pencil, Plus, Save, Search, Trash2, X } from 'lucide-react';
import { useSimon } from '../context/SimonContext';
import {
  normalizeSubjectCategory,
  SUBJECT_CATEGORIES,
  type SubjectCategory,
  type SubjectRecord,
} from '../types/simon';

const CATEGORY_META: Record<
  SubjectCategory,
  {
    title: string;
    optionLabel: string;
    shortDesc: string;
    headerBg: string;
    headerText: string;
    badgeClass: string;
    dotClass: string;
    activeTabClass: string;
  }
> = {
  Normatif: {
    title: 'Mata Pelajaran Normatif',
    optionLabel: 'Normatif (Agama, Pancasila, B. Indonesia, PJOK)',
    shortDesc: 'Pembentukan sikap, karakter & kebangsaan',
    headerBg: 'bg-amber-50/70',
    headerText: 'text-amber-900',
    badgeClass: 'bg-amber-50 text-amber-800 border-amber-200',
    dotClass: 'bg-amber-500',
    activeTabClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  Adaptif: {
    title: 'Mata Pelajaran Adaptif',
    optionLabel: 'Adaptif (Matematika, B. Inggris, IPAS, Informatika)',
    shortDesc: 'Penunjang keilmuan & dasar keahlian',
    headerBg: 'bg-sky-50/70',
    headerText: 'text-sky-900',
    badgeClass: 'bg-sky-50 text-sky-800 border-sky-200',
    dotClass: 'bg-sky-500',
    activeTabClass: 'bg-sky-50 text-sky-900 border-sky-300',
  },
  Kejuruan: {
    title: 'Mata Pelajaran Kejuruan',
    optionLabel: 'Kejuruan (Kompetensi Keahlian DKV / Kuliner / TKJ)',
    shortDesc: 'Kompetensi keahlian & praktik SMK',
    headerBg: 'bg-emerald-50/70',
    headerText: 'text-emerald-900',
    badgeClass: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    dotClass: 'bg-emerald-600',
    activeTabClass: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  },
  'Muatan Lokal': {
    title: 'Muatan Lokal',
    optionLabel: 'Muatan Lokal (Ciri Khas Daerah / Sekolah)',
    shortDesc: 'Kekhasan daerah & sekolah',
    headerBg: 'bg-violet-50/70',
    headerText: 'text-violet-900',
    badgeClass: 'bg-violet-50 text-violet-800 border-violet-200',
    dotClass: 'bg-violet-500',
    activeTabClass: 'bg-violet-50 text-violet-900 border-violet-300',
  },
};

export const SubjectsPage: React.FC = () => {
  const {
    teachers,
    rombels,
    subjects,
    saveSubject,
    saveSubjectsBulk,
    deleteSubject,
    addRombel,
    renameRombel,
    deleteRombel,
    activeMapelTab: filterCategory,
    setActiveMapelTab: setFilterCategory,
  } = useSimon();

  const [editingId, setEditingId] = useState<number | null>(null);
  const [rombel, setRombel] = useState(rombels[0] || '');
  const [subjectCode, setSubjectCode] = useState('');
  const [subjectName, setSubjectName] = useState('');
  const [category, setCategory] = useState<SubjectCategory>(
    filterCategory !== 'ALL' ? filterCategory : 'Normatif'
  );
  const [weeklyHours, setWeeklyHours] = useState(3);
  const [teacherName, setTeacherName] = useState(teachers[0]?.name || '');

  const [filterRombel, setFilterRombel] = useState('ALL');
  const [searchQuery, setSearchQuery] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  // Menu Aksi Kelas (Tambah / Edit / Hapus)
  const [classActionMode, setClassActionMode] = useState<'add' | 'edit' | 'delete' | null>(null);
  const [targetClassName, setTargetClassName] = useState(rombels[0] || '');
  const [classInputName, setClassInputName] = useState('');
  const [isMutatingClass, setIsMutatingClass] = useState(false);

  useEffect(() => {
    if (!editingId && filterCategory !== 'ALL') {
      setCategory(filterCategory);
    }
  }, [filterCategory, editingId]);

  useEffect(() => {
    if (filterRombel !== 'ALL' && !rombels.includes(filterRombel)) {
      setFilterRombel('ALL');
    }
    if (rombel !== 'ALL' && !rombels.includes(rombel)) {
      setRombel(rombels[0] || '');
    }
    if (!rombels.includes(targetClassName)) {
      setTargetClassName(rombels[0] || '');
    }
  }, [rombels, filterRombel, rombel, targetClassName]);

  const rombelSubjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subjects
      .map((s) => ({ ...s, category: normalizeSubjectCategory(s.category) }))
      .filter((s) => {
        if (filterRombel !== 'ALL' && s.rombel !== filterRombel) return false;
        if (
          q &&
          !s.subject_name.toLowerCase().includes(q) &&
          !s.subject_code.toLowerCase().includes(q) &&
          !s.teacher_name.toLowerCase().includes(q) &&
          !s.rombel.toLowerCase().includes(q) &&
          !s.category.toLowerCase().includes(q)
        ) {
          return false;
        }
        return true;
      });
  }, [subjects, filterRombel, searchQuery]);

  const categoryStats = useMemo(() => {
    const counts: Record<SubjectCategory, number> = {
      Normatif: 0,
      Adaptif: 0,
      Kejuruan: 0,
      'Muatan Lokal': 0,
    };
    const hours: Record<SubjectCategory, number> = {
      Normatif: 0,
      Adaptif: 0,
      Kejuruan: 0,
      'Muatan Lokal': 0,
    };
    for (const item of rombelSubjects) {
      counts[item.category] += 1;
      hours[item.category] += Number(item.weekly_hours || 0);
    }
    return { counts, hours };
  }, [rombelSubjects]);

  const groupedSubjects = useMemo(() => {
    const categoriesToRender =
      filterCategory === 'ALL' ? SUBJECT_CATEGORIES : [filterCategory];

    return categoriesToRender
      .map((cat) => {
        const items = rombelSubjects
          .filter((s) => s.category === cat)
          .sort((a, b) => {
            const rombelDiff = a.rombel.localeCompare(b.rombel);
            if (rombelDiff !== 0) return rombelDiff;
            return a.subject_name.localeCompare(b.subject_name);
          });
        const totalHours = items.reduce(
          (sum, item) => sum + Number(item.weekly_hours || 0),
          0
        );
        return { category: cat, items, totalHours };
      })
      .filter((group) => filterCategory !== 'ALL' || group.items.length > 0);
  }, [rombelSubjects, filterCategory]);

  const summary = useMemo(() => {
    const visibleItems = groupedSubjects.flatMap((g) => g.items);
    const totalHours = visibleItems.reduce(
      (sum, item) => sum + Number(item.weekly_hours || 0),
      0
    );
    const activeRombelCount = new Set(subjects.map((s) => s.rombel)).size;
    return {
      totalMapel: visibleItems.length,
      totalHours,
      activeRombelCount,
    };
  }, [groupedSubjects, subjects]);

  const resetForm = () => {
    const keepRombel = !editingId && rombel === 'ALL' ? 'ALL' : null;
    setEditingId(null);
    setRombel(
      keepRombel || (filterRombel !== 'ALL' ? filterRombel : rombels[0] || '')
    );
    setSubjectCode('');
    setSubjectName('');
    setCategory(filterCategory !== 'ALL' ? filterCategory : 'Normatif');
    setWeeklyHours(3);
    setTeacherName(teachers[0]?.name || '');
  };

  const handleEdit = (item: SubjectRecord) => {
    setEditingId(item.id);
    setRombel(item.rombel);
    setSubjectCode(item.subject_code);
    setSubjectName(item.subject_name);
    setCategory(normalizeSubjectCategory(item.category));
    setWeeklyHours(item.weekly_hours);
    setTeacherName(item.teacher_name);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSaving(true);
    const cleanedCode = subjectCode.trim().toUpperCase();
    const cleanedName = subjectName.trim();
    const cleanedHours = Math.max(1, Number(weeklyHours || 2));
    const cleanedTeacher = teacherName || teachers[0]?.name || '-';

    let ok = false;
    if (!editingId && rombel === 'ALL') {
      const normalizedTarget = cleanedName.toLowerCase();
      const payloads = rombels.filter(
        (targetRombel) =>
          !subjects.some(
            (s) =>
              s.rombel === targetRombel &&
              s.subject_name.trim().toLowerCase() === normalizedTarget
          )
      ).map((targetRombel) => ({
        rombel: targetRombel,
        subject_code: cleanedCode,
        subject_name: cleanedName,
        category,
        weekly_hours: cleanedHours,
        teacher_name: cleanedTeacher,
      }));
      ok = await saveSubjectsBulk(payloads);
    } else {
      ok = await saveSubject(
        {
          rombel: rombel === 'ALL' ? rombels[0] || '' : rombel,
          subject_code: cleanedCode,
          subject_name: cleanedName,
          category,
          weekly_hours: cleanedHours,
          teacher_name: cleanedTeacher,
        },
        editingId
      );
    }
    setIsSaving(false);
    if (ok) resetForm();
  };

  const openClassAction = (mode: 'add' | 'edit' | 'delete') => {
    const activeTarget =
      filterRombel !== 'ALL'
        ? filterRombel
        : rombel !== 'ALL'
          ? rombel
          : rombels[0] || '';
    setClassActionMode((prev) => (prev === mode ? null : mode));
    setTargetClassName(activeTarget);
    setClassInputName(mode === 'edit' ? activeTarget : '');
  };

  const handleConfirmClassAction = async () => {
    setIsMutatingClass(true);
    if (classActionMode === 'add') {
      const created = classInputName.trim().toUpperCase();
      if (addRombel(created)) {
        setFilterRombel(created);
        if (!editingId) setRombel(created);
        setClassActionMode(null);
        setClassInputName('');
      }
    } else if (classActionMode === 'edit') {
      const renamed = classInputName.trim().toUpperCase();
      const ok = await renameRombel(targetClassName, renamed);
      if (ok) {
        if (filterRombel === targetClassName) setFilterRombel(renamed);
        if (rombel === targetClassName) setRombel(renamed);
        setClassActionMode(null);
      }
    } else if (classActionMode === 'delete') {
      const ok = await deleteRombel(targetClassName);
      if (ok) {
        if (filterRombel === targetClassName) setFilterRombel('ALL');
        setClassActionMode(null);
      }
    }
    setIsMutatingClass(false);
  };

  return (
    <div className="space-y-6">
      <section className="bg-white p-6 rounded-xl border border-slate-200 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center shrink-0">
              <BookMarked className="w-5 h-5" />
            </div>
            <div>
              <h3 className="font-display font-bold text-base text-slate-900">
                {editingId
                  ? 'Edit Mata Pelajaran Kelas'
                  : 'Kelola & Daftar Mata Pelajaran Sesuai Kelas'}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Atur mata pelajaran Normatif, Adaptif, Kejuruan, dan Muatan Lokal per kelas beserta alokasi JP dan guru pengampu
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-xs font-semibold text-slate-800 tabular-nums">
                {summary.totalMapel} Mapel · {summary.totalHours} JP/Mgg
              </p>
              <p className="text-[11px] text-slate-500 tabular-nums">
                {summary.activeRombelCount} / {rombels.length} kelas terdata
              </p>
            </div>
            {editingId && (
              <button
                type="button"
                onClick={resetForm}
                className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 hover:text-slate-900 px-3 py-1.5 rounded-lg bg-slate-100 whitespace-nowrap cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
                <span>Batal Edit</span>
              </button>
            )}
          </div>
        </div>

        {/* Form Tambah / Edit Mapel */}
        <form
          onSubmit={handleSubmit}
          className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end"
        >
          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kelas / Rombel
            </label>
            <select
              value={rombel}
              onChange={(e) => setRombel(e.target.value)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              {!editingId && (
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

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kode Mapel
            </label>
            <input
              type="text"
              value={subjectCode}
              onChange={(e) => setSubjectCode(e.target.value)}
              placeholder="Contoh: TKJ-201"
              className="w-full px-3 py-2 text-xs font-mono uppercase border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Nama Mata Pelajaran
            </label>
            <input
              type="text"
              required
              value={subjectName}
              onChange={(e) => setSubjectName(e.target.value)}
              placeholder="Contoh: Matematika Terapan"
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Kelompok Mapel
            </label>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as SubjectCategory)}
              className="w-full px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
            >
              {SUBJECT_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_META[cat].optionLabel}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-1">
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              JP/Mgg
            </label>
            <input
              type="number"
              min={1}
              max={24}
              required
              value={weeklyHours}
              onChange={(e) => setWeeklyHours(Number(e.target.value))}
              className="w-full px-3 py-2 text-xs font-mono tabular-nums border border-slate-200 rounded-lg focus:outline-none focus:border-emerald-600"
            />
          </div>

          <div className="sm:col-span-2 lg:col-span-2 flex items-end gap-2">
            <div className="flex-1 min-w-0">
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Guru Pengampu
              </label>
              <select
                value={teacherName}
                onChange={(e) => setTeacherName(e.target.value)}
                className="w-full px-2.5 py-2 text-xs border border-slate-200 rounded-lg bg-white focus:outline-none focus:border-emerald-600"
              >
                {teachers.map((t) => (
                  <option key={t.id} value={t.name}>
                    {t.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="sm:col-span-2 lg:col-span-12 flex justify-end pt-1">
            <button
              type="submit"
              disabled={isSaving}
              className="py-2 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white text-xs font-semibold rounded-lg transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
            >
              {editingId ? (
                <Save className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
              <span>
                {editingId
                  ? 'Simpan Perubahan'
                  : rombel === 'ALL'
                    ? `Tambah ke Semua Kelas (${rombels.length})`
                    : 'Tambah Mata Pelajaran'}
              </span>
            </button>
          </div>
        </form>

        {/* Daftar Mata Pelajaran (Filter Kelas, Menu Aksi Kelas, Ringkasan Kelompok, & Tabel Terkelompok) */}
        <div className="pt-4 border-t border-slate-100 space-y-3">
          <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setFilterRombel('ALL')}
                className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                  filterRombel === 'ALL'
                    ? 'bg-white text-emerald-800 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                Semua Kelas
              </button>
              {rombels.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => {
                    setFilterRombel(r);
                    if (!editingId) setRombel(r);
                  }}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    filterRombel === r
                      ? 'bg-white text-emerald-800 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {r}
                </button>
              ))}

              <div className="flex items-center gap-1 pl-1.5 ml-1 border-l border-slate-300">
                <span className="text-[11px] font-semibold text-slate-500 px-1 whitespace-nowrap">
                  Aksi:
                </span>
                <button
                  type="button"
                  onClick={() => openClassAction('add')}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    classActionMode === 'add'
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-700 hover:bg-white'
                  }`}
                  title="Tambah Kelas / Rombel Baru"
                >
                  <Plus className="w-3 h-3" />
                  <span>Kelas</span>
                </button>
                <button
                  type="button"
                  onClick={() => openClassAction('edit')}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    classActionMode === 'edit'
                      ? 'bg-amber-600 text-white'
                      : 'text-slate-700 hover:bg-white hover:text-emerald-800'
                  }`}
                  title="Edit Nama Kelas"
                >
                  <Pencil className="w-3 h-3" />
                  <span>Edit</span>
                </button>
                <button
                  type="button"
                  onClick={() => openClassAction('delete')}
                  className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-md transition-colors whitespace-nowrap cursor-pointer ${
                    classActionMode === 'delete'
                      ? 'bg-rose-600 text-white'
                      : 'text-rose-700 hover:bg-white'
                  }`}
                  title="Hapus Kelas"
                >
                  <Trash2 className="w-3 h-3" />
                  <span>Hapus</span>
                </button>
              </div>
            </div>

            <div className="relative w-full lg:w-64">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari mapel, kode, kelompok, guru..."
                className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-emerald-600"
              />
            </div>
          </div>

          {classActionMode && (
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center gap-2.5">
              <span className="text-xs font-bold text-slate-800 whitespace-nowrap">
                {classActionMode === 'add'
                  ? 'Tambah Kelas Baru:'
                  : classActionMode === 'edit'
                    ? 'Edit Nama Kelas:'
                    : 'Hapus Kelas:'}
              </span>

              {(classActionMode === 'edit' || classActionMode === 'delete') && (
                <select
                  value={targetClassName}
                  onChange={(e) => {
                    setTargetClassName(e.target.value);
                    if (classActionMode === 'edit') {
                      setClassInputName(e.target.value);
                    }
                  }}
                  aria-label="Pilih kelas untuk aksi"
                  className="px-2.5 py-1.5 text-xs font-semibold border border-slate-200 rounded-md bg-white focus:outline-none focus:border-emerald-600"
                >
                  {rombels.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              )}

              {(classActionMode === 'add' || classActionMode === 'edit') && (
                <input
                  type="text"
                  value={classInputName}
                  onChange={(e) => setClassInputName(e.target.value)}
                  placeholder={
                    classActionMode === 'add'
                      ? 'Contoh: X-MP atau XI-OTKP'
                      : 'Nama kelas baru'
                  }
                  className="px-3 py-1.5 text-xs uppercase border border-slate-200 rounded-md bg-white focus:outline-none focus:border-emerald-600"
                />
              )}

              {classActionMode === 'delete' && (
                <span className="text-xs text-rose-700 font-medium">
                  Menghapus kelas {targetClassName} beserta daftar mapel di kelas tersebut.
                </span>
              )}

              <div className="flex items-center gap-1.5 ml-auto">
                <button
                  type="button"
                  disabled={isMutatingClass}
                  onClick={handleConfirmClassAction}
                  className={`px-3 py-1.5 rounded-md text-xs font-semibold text-white whitespace-nowrap cursor-pointer ${
                    classActionMode === 'delete'
                      ? 'bg-rose-600 hover:bg-rose-700'
                      : 'bg-emerald-600 hover:bg-emerald-700'
                  }`}
                >
                  {classActionMode === 'add'
                    ? 'Simpan Kelas'
                    : classActionMode === 'edit'
                      ? 'Simpan Perubahan'
                      : `Hapus ${targetClassName}`}
                </button>
                <button
                  type="button"
                  onClick={() => setClassActionMode(null)}
                  className="px-2.5 py-1.5 rounded-md text-xs font-semibold text-slate-600 bg-white border border-slate-200 hover:bg-slate-100 whitespace-nowrap cursor-pointer"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          {/* Kartu Ringkasan & Filter Kelompok di Dalam List Mata Pelajaran */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-2.5">
            <button
              type="button"
              onClick={() => setFilterCategory('ALL')}
              className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                filterCategory === 'ALL'
                  ? 'bg-slate-900 text-white border-slate-900'
                  : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
            >
              <p className="text-[11px] font-semibold opacity-80">Semua Kelompok</p>
              <p className="font-display text-lg font-bold tabular-nums mt-0.5">
                {rombelSubjects.length} Mapel
              </p>
              <p className="text-[11px] tabular-nums opacity-80">
                {rombelSubjects.reduce((sum, s) => sum + Number(s.weekly_hours || 0), 0)}{' '}
                JP / minggu
              </p>
            </button>

            {SUBJECT_CATEGORIES.map((cat) => {
              const meta = CATEGORY_META[cat];
              const isActive = filterCategory === cat;
              return (
                <button
                  key={cat}
                  type="button"
                  onClick={() => {
                    setFilterCategory(cat);
                    if (!editingId) setCategory(cat);
                  }}
                  className={`text-left p-3 rounded-lg border transition-colors cursor-pointer ${
                    isActive
                      ? meta.activeTabClass
                      : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center gap-1.5">
                    <span className={`w-2 h-2 rounded-xs ${meta.dotClass} shrink-0`} />
                    <span className="text-[11px] font-semibold truncate">{cat}</span>
                  </div>
                  <p className="font-display text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                    {categoryStats.counts[cat]} Mapel
                  </p>
                  <p className="text-[11px] text-slate-500 tabular-nums">
                    {categoryStats.hours[cat]} JP / minggu
                  </p>
                </button>
              );
            })}
          </div>

          {/* Tabel Daftar Mata Pelajaran Dikelompokkan per Normatif, Adaptif, Kejuruan */}
          <div className="overflow-x-auto border border-slate-200 rounded-lg">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="px-4 py-2.5">Nama Mata Pelajaran</th>
                  <th className="px-4 py-2.5 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {groupedSubjects.length === 0 || summary.totalMapel === 0 ? (
                  <tr>
                    <td
                      colSpan={2}
                      className="px-4 py-8 text-center text-xs text-slate-500"
                    >
                      Belum ada mata pelajaran pada kelompok atau kelas yang dipilih.
                    </td>
                  </tr>
                ) : (
                  groupedSubjects.map((group) => {
                    const meta = CATEGORY_META[group.category];
                    return (
                      <React.Fragment key={group.category}>
                        <tr className={`${meta.headerBg} border-y border-slate-200`}>
                          <td colSpan={2} className="px-4 py-2">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <div className="flex items-center gap-2">
                                <span
                                  className={`w-2.5 h-2.5 rounded-xs ${meta.dotClass} shrink-0`}
                                />
                                <span
                                  className={`text-xs font-bold ${meta.headerText}`}
                                >
                                  {meta.title}
                                </span>
                                <span className="text-[11px] text-slate-500 hidden sm:inline">
                                  · {meta.shortDesc}
                                </span>
                              </div>
                              <div className="flex items-center gap-3">
                                <span className="text-[11px] font-semibold text-slate-700 tabular-nums">
                                  {group.items.length} Mapel · {group.totalHours} JP/Minggu
                                </span>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingId(null);
                                    setCategory(group.category);
                                    if (filterRombel !== 'ALL') setRombel(filterRombel);
                                  }}
                                  className="text-[11px] font-semibold text-emerald-700 hover:underline whitespace-nowrap cursor-pointer"
                                >
                                  + Isi {group.category}
                                </button>
                              </div>
                            </div>
                          </td>
                        </tr>
                        {group.items.map((item) => (
                          <tr
                            key={item.id}
                            className="hover:bg-slate-50 transition-colors"
                          >
                            <td className="px-4 py-2.5 text-xs font-semibold text-slate-900">
                              {item.subject_name}
                            </td>
                            <td className="px-4 py-2.5 text-right whitespace-nowrap">
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleEdit(item)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 transition-colors cursor-pointer"
                                  title="Edit Mata Pelajaran"
                                >
                                  <Pencil className="w-3 h-3" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => deleteSubject(item.id)}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 transition-colors cursor-pointer"
                                  title="Hapus Mata Pelajaran"
                                >
                                  <Trash2 className="w-3 h-3" />
                                  <span>Hapus</span>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </React.Fragment>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
};
