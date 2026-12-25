import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Eye,
  EyeOff,
  FileText,
  FolderPlus,
  Image as ImageIcon,
  Pencil,
  Pin,
  Plus,
  Save,
  StickyNote,
  Trash2,
  X,
} from 'lucide-react';
import {
  CustomEntry,
  CustomEntryType,
  CustomSection,
  CustomSubsection,
  FIELD_LIMITS,
  Language,
} from '../types';
import {
  deleteCustomEntry,
  deleteCustomSection,
  deleteCustomSubsection,
  fetchCustomEntries,
  fetchCustomSubsections,
  saveCustomEntry,
  saveCustomSubsection,
  toggleCustomSectionVisibility,
} from '../lib/store';
import { LOCAL_IMAGES } from '../data/defaults';
import { ResilientImage } from '../components/ResilientImage';
import { AdminMediaUpload } from '../components/admin/AdminMediaUpload';

interface CustomSectionPageProps {
  section: CustomSection;
  lang: Language;
  isAdmin: boolean;
  onEditSection: (section: CustomSection) => void;
  onSectionDeleted: () => Promise<void> | void;
  onReloadSections: () => Promise<void> | void;
  onToast: (msg: string) => void;
}

function getTodayStr(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(
    now.getDate()
  ).padStart(2, '0')}`;
}

export function CustomSectionPage({
  section,
  lang,
  isAdmin,
  onEditSection,
  onSectionDeleted,
  onReloadSections,
  onToast,
}: CustomSectionPageProps) {
  const [subsections, setSubsections] = useState<CustomSubsection[]>([]);
  const [entries, setEntries] = useState<CustomEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeSubId, setActiveSubId] = useState<string>('all');
  const [typeFilter, setTypeFilter] = useState<'all' | CustomEntryType>('all');

  // Confirmation toggles (2-tap delete)
  const [confirmDeleteSection, setConfirmDeleteSection] = useState(false);
  const [confirmDeleteSubId, setConfirmDeleteSubId] = useState<string | null>(null);
  const [confirmDeleteEntryId, setConfirmDeleteEntryId] = useState<string | null>(null);

  // Subsection modal state
  const [subModalOpen, setSubModalOpen] = useState(false);
  const [editingSub, setEditingSub] = useState<CustomSubsection | null>(null);
  const [subTitle, setSubTitle] = useState('');
  const [subDesc, setSubDesc] = useState('');
  const [subCover, setSubCover] = useState('');
  const [subOrder, setSubOrder] = useState(1);
  const [subVisible, setSubVisible] = useState(true);
  const [savingSub, setSavingSub] = useState(false);

  // Entry modal state
  const [entryModalOpen, setEntryModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<CustomEntry | null>(null);
  const [entryType, setEntryType] = useState<CustomEntryType>('photo');
  const [entrySubId, setEntrySubId] = useState<string>('');
  const [entryTitle, setEntryTitle] = useState('');
  const [entryContent, setEntryContent] = useState('');
  const [entryImage, setEntryImage] = useState('');
  const [entryDate, setEntryDate] = useState(getTodayStr);
  const [entryVisible, setEntryVisible] = useState(true);
  const [entryPinned, setEntryPinned] = useState(false);
  const [savingEntry, setSavingEntry] = useState(false);

  // Lightbox / full reader modal
  const [openEntry, setOpenEntry] = useState<CustomEntry | null>(null);

  const loadSectionData = useCallback(async () => {
    setLoading(true);
    try {
      const [subs, items] = await Promise.all([
        fetchCustomSubsections(section.id, isAdmin),
        fetchCustomEntries(section.id, isAdmin),
      ]);
      setSubsections(subs);
      setEntries(items);
    } finally {
      setLoading(false);
    }
  }, [section.id, isAdmin]);

  useEffect(() => {
    setActiveSubId('all');
    setTypeFilter('all');
    setConfirmDeleteSection(false);
    loadSectionData();
  }, [loadSectionData]);

  useEffect(() => {
    if (!openEntry && !subModalOpen && !entryModalOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (openEntry) setOpenEntry(null);
        else if (entryModalOpen) setEntryModalOpen(false);
        else if (subModalOpen) setSubModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openEntry, subModalOpen, entryModalOpen]);

  const visibleSubIds = useMemo(
    () => new Set(subsections.map((s) => s.id)),
    [subsections]
  );

  const filteredEntries = useMemo(() => {
    return entries.filter((e) => {
      // Visitors must not see entries inside hidden sub-sections
      if (!isAdmin && e.subsectionId && !visibleSubIds.has(e.subsectionId)) return false;
      if (activeSubId === 'root' && e.subsectionId) return false;
      if (activeSubId !== 'all' && activeSubId !== 'root' && e.subsectionId !== activeSubId) {
        return false;
      }
      if (typeFilter !== 'all' && e.entryType !== typeFilter) return false;
      return true;
    });
  }, [entries, activeSubId, typeFilter, isAdmin, visibleSubIds]);

  const openCreateSub = () => {
    setEditingSub(null);
    setSubTitle('');
    setSubDesc('');
    setSubCover('');
    setSubOrder(subsections.length + 1);
    setSubVisible(true);
    setSubModalOpen(true);
  };

  const openEditSub = (sub: CustomSubsection) => {
    setEditingSub(sub);
    setSubTitle(sub.title);
    setSubDesc(sub.description || '');
    setSubCover(sub.coverUrl || '');
    setSubOrder(Number(sub.order ?? 1));
    setSubVisible(sub.isVisible !== false);
    setSubModalOpen(true);
  };

  const handleSaveSub = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!subTitle.trim()) return;
    setSavingSub(true);
    try {
      const id = await saveCustomSubsection(
        {
          sectionId: section.id,
          title: subTitle,
          description: subDesc,
          coverUrl: subCover,
          order: subOrder,
          isVisible: subVisible,
        },
        editingSub?.id
      );
      setSubModalOpen(false);
      await loadSectionData();
      if (!editingSub) setActiveSubId(id);
      onToast(
        editingSub
          ? lang === 'vi'
            ? 'Đã cập nhật mục con.'
            : 'Folder updated.'
          : lang === 'vi'
          ? 'Đã tạo mục con mới!'
          : 'Folder created!'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu mục con.');
    } finally {
      setSavingSub(false);
    }
  };

  const handleToggleSubVisible = async (sub: CustomSubsection) => {
    try {
      await saveCustomSubsection(
        {
          sectionId: section.id,
          title: sub.title,
          description: sub.description,
          coverUrl: sub.coverUrl,
          order: sub.order,
          isVisible: !sub.isVisible,
        },
        sub.id
      );
      await loadSectionData();
      onToast(
        !sub.isVisible
          ? lang === 'vi'
            ? `Đã hiện "${sub.title}"`
            : `Shown "${sub.title}"`
          : lang === 'vi'
          ? `Đã ẩn "${sub.title}"`
          : `Hidden "${sub.title}"`
      );
    } catch {
      onToast(lang === 'vi' ? 'Không thể đổi trạng thái hiển thị.' : 'Failed to toggle visibility.');
    }
  };

  const handleDeleteSub = async (sub: CustomSubsection) => {
    if (confirmDeleteSubId !== sub.id) {
      setConfirmDeleteSubId(sub.id);
      setTimeout(() => {
        setConfirmDeleteSubId((cur) => (cur === sub.id ? null : cur));
      }, 3500);
      return;
    }
    try {
      await deleteCustomSubsection(sub.id);
      if (activeSubId === sub.id) setActiveSubId('all');
      setConfirmDeleteSubId(null);
      await loadSectionData();
      onToast(lang === 'vi' ? `Đã xóa "${sub.title}".` : `Deleted "${sub.title}".`);
    } catch {
      onToast(lang === 'vi' ? 'Không thể xóa mục con.' : 'Failed to delete folder.');
    }
  };

  const openCreateEntry = (presetType: CustomEntryType = 'photo') => {
    setEditingEntry(null);
    setEntryType(presetType);
    setEntrySubId(activeSubId !== 'all' && activeSubId !== 'root' ? activeSubId : '');
    setEntryTitle('');
    setEntryContent('');
    setEntryImage('');
    setEntryDate(getTodayStr());
    setEntryVisible(true);
    setEntryPinned(false);
    setEntryModalOpen(true);
  };

  const openEditEntry = (entry: CustomEntry) => {
    setEditingEntry(entry);
    setEntryType(entry.entryType);
    setEntrySubId(entry.subsectionId || '');
    setEntryTitle(entry.title || '');
    setEntryContent(entry.content || '');
    setEntryImage(entry.imageUrl || '');
    setEntryDate(entry.dateStr || getTodayStr());
    setEntryVisible(entry.isVisible !== false);
    setEntryPinned(Boolean(entry.isPinned));
    setEntryModalOpen(true);
  };

  const handleSaveEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!entryTitle.trim() && !entryContent.trim() && !entryImage.trim()) {
      onToast(
        lang === 'vi'
          ? 'Vui lòng nhập tiêu đề, nội dung hoặc chọn ảnh.'
          : 'Add a title, content, or image.'
      );
      return;
    }
    setSavingEntry(true);
    try {
      await saveCustomEntry(
        {
          sectionId: section.id,
          subsectionId: entrySubId,
          entryType,
          title: entryTitle,
          content: entryContent,
          imageUrl: entryImage,
          dateStr: entryDate,
          isVisible: entryVisible,
          isPinned: entryPinned,
          order: editingEntry?.order ?? entries.length + 1,
        },
        editingEntry?.id
      );
      setEntryModalOpen(false);
      await loadSectionData();
      onToast(
        editingEntry
          ? lang === 'vi'
            ? 'Đã cập nhật nội dung.'
            : 'Entry updated.'
          : lang === 'vi'
          ? 'Đã đăng nội dung mới!'
          : 'Published!'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu nội dung.');
    } finally {
      setSavingEntry(false);
    }
  };

  const handleToggleEntryVisible = async (entry: CustomEntry) => {
    try {
      await saveCustomEntry(
        {
          ...entry,
          isVisible: !entry.isVisible,
        },
        entry.id
      );
      await loadSectionData();
    } catch {
      onToast(lang === 'vi' ? 'Không thể đổi hiển thị.' : 'Failed to toggle visibility.');
    }
  };

  const handleToggleEntryPinned = async (entry: CustomEntry) => {
    try {
      await saveCustomEntry(
        {
          ...entry,
          isPinned: !entry.isPinned,
        },
        entry.id
      );
      await loadSectionData();
    } catch {
      onToast(lang === 'vi' ? 'Không thể ghim.' : 'Failed to pin.');
    }
  };

  const handleDeleteEntry = async (entryId: string) => {
    if (confirmDeleteEntryId !== entryId) {
      setConfirmDeleteEntryId(entryId);
      setTimeout(() => {
        setConfirmDeleteEntryId((cur) => (cur === entryId ? null : cur));
      }, 3500);
      return;
    }
    try {
      await deleteCustomEntry(entryId);
      setConfirmDeleteEntryId(null);
      if (openEntry?.id === entryId) setOpenEntry(null);
      await loadSectionData();
      onToast(lang === 'vi' ? 'Đã xóa.' : 'Deleted.');
    } catch {
      onToast(lang === 'vi' ? 'Không thể xóa.' : 'Failed to delete.');
    }
  };

  const handleToggleSectionVisible = async () => {
    try {
      await toggleCustomSectionVisibility(section, !section.isVisible);
      await onReloadSections();
      onToast(
        !section.isVisible
          ? lang === 'vi'
            ? 'Đã hiển thị mục này với khách.'
            : 'Section is now visible.'
          : lang === 'vi'
          ? 'Đã ẩn mục này với khách.'
          : 'Section is now hidden.'
      );
    } catch {
      onToast(lang === 'vi' ? 'Không thể cập nhật trạng thái.' : 'Failed to update.');
    }
  };

  const handleDeleteWholeSection = async () => {
    if (!confirmDeleteSection) {
      setConfirmDeleteSection(true);
      setTimeout(() => setConfirmDeleteSection(false), 4000);
      return;
    }
    try {
      await deleteCustomSection(section.id);
      onToast(lang === 'vi' ? `Đã xóa mục "${section.title}".` : `Deleted "${section.title}".`);
      await onSectionDeleted();
    } catch {
      onToast(lang === 'vi' ? 'Không thể xóa mục.' : 'Failed to delete section.');
    }
  };

  const activeSub = subsections.find((s) => s.id === activeSubId) || null;
  const subTitleMap = useMemo(() => {
    const map: Record<string, string> = {};
    subsections.forEach((s) => {
      map[s.id] = s.title;
    });
    return map;
  }, [subsections]);

  const rootCount = useMemo(() => entries.filter((e) => !e.subsectionId).length, [entries]);

  return (
    <div className="space-y-10 pb-20">
      {/* Section Header */}
      <section className="space-y-6">
        {section.coverUrl && (
          <div className="relative h-48 sm:h-64 rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B]">
            <ResilientImage
              src={section.coverUrl}
              fallbackSrc={LOCAL_IMAGES.homeStillLife}
              alt={section.title}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/15 to-transparent" />
          </div>
        )}

        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-6">
          <div className="space-y-2 max-w-[68ch]">
            <div className="flex items-center gap-2">
              <p className="text-xs font-mono uppercase tracking-[0.12em] text-[#777777] dark:text-[#A0A0A0]">
                {section.eyebrow || (lang === 'vi' ? 'Mục riêng' : 'Custom section')}
              </p>
              {!section.isVisible && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 text-[10px] font-medium rounded-md border border-[#CCCCCC] dark:border-[#3A3A3A] text-[#666666] dark:text-[#AAAAAA]">
                  <EyeOff className="w-3 h-3" />
                  <span>{lang === 'vi' ? 'Đang ẩn' : 'Hidden'}</span>
                </span>
              )}
            </div>
            <h1 className="font-editorial text-4xl sm:text-5xl tracking-tight text-[#111111] dark:text-[#F5F5F5]">
              {section.title}
            </h1>
            {section.description && (
              <p className="text-sm sm:text-base text-[#555555] dark:text-[#BBBBBB] leading-relaxed whitespace-pre-line">
                {section.description}
              </p>
            )}
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onEditSection(section)}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
              >
                <Pencil className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Sửa mục' : 'Edit'}</span>
              </button>
              <button
                type="button"
                onClick={handleToggleSectionVisible}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
              >
                {section.isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                <span>
                  {section.isVisible
                    ? lang === 'vi'
                      ? 'Ẩn mục'
                      : 'Hide'
                    : lang === 'vi'
                    ? 'Hiện mục'
                    : 'Show'}
                </span>
              </button>
              <button
                type="button"
                onClick={handleDeleteWholeSection}
                className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors ${
                  confirmDeleteSection
                    ? 'bg-red-600 text-white border-red-600'
                    : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-red-600'
                }`}
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>
                  {confirmDeleteSection
                    ? lang === 'vi'
                      ? 'Bấm lại để xóa'
                      : 'Confirm delete'
                    : lang === 'vi'
                    ? 'Xóa mục'
                    : 'Delete'}
                </span>
              </button>
            </div>
          )}
        </div>
      </section>

      {/* Sub-sections (Album 1, Album 2, Album 3...) */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setActiveSubId('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                activeSubId === 'all'
                  ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                  : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {lang === 'vi' ? 'Tất cả' : 'All'} ({entries.filter((e) => isAdmin || !e.subsectionId || visibleSubIds.has(e.subsectionId)).length})
            </button>
            {subsections.map((sub) => (
              <div key={sub.id} className="inline-flex items-center">
                <button
                  type="button"
                  onClick={() => setActiveSubId(sub.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                    activeSubId === sub.id
                      ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                      : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                  } ${!sub.isVisible ? 'opacity-65' : ''}`}
                >
                  {!sub.isVisible && <EyeOff className="w-3 h-3" />}
                  <span>{sub.title}</span>
                  <span className="font-mono text-[10px] opacity-75">
                    ({entries.filter((e) => e.subsectionId === sub.id).length})
                  </span>
                </button>
              </div>
            ))}
            {rootCount > 0 && subsections.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveSubId('root')}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                  activeSubId === 'root'
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                    : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {lang === 'vi' ? 'Chung' : 'General'} ({rootCount})
              </button>
            )}
          </div>

          {isAdmin && (
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openCreateSub}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-xl border border-dashed border-[#999999] dark:border-[#555555] hover:bg-[#F5F5F5] dark:hover:bg-[#1F1F1F]"
              >
                <FolderPlus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Thêm mục con' : 'New folder'}</span>
              </button>
              <button
                type="button"
                onClick={() => openCreateEntry('photo')}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{lang === 'vi' ? 'Đăng ảnh / Note / Bài' : 'Add entry'}</span>
              </button>
            </div>
          )}
        </div>

        {/* Active Sub-section Detail Bar */}
        {activeSub && (
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FAFAFA] dark:bg-[#141414]">
            <div className="flex items-center gap-3 min-w-0">
              {activeSub.coverUrl && (
                <ResilientImage
                  src={activeSub.coverUrl}
                  fallbackSrc={LOCAL_IMAGES.albumSky}
                  alt={activeSub.title}
                  className="w-12 h-12 rounded-xl object-cover shrink-0 border border-[#E5E5E5] dark:border-[#2B2B2B]"
                />
              )}
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-editorial text-xl text-[#111111] dark:text-[#F5F5F5] truncate">
                    {activeSub.title}
                  </h2>
                  {!activeSub.isVisible && (
                    <span className="text-[10px] font-mono text-[#777777]">
                      ({lang === 'vi' ? 'đang ẩn' : 'hidden'})
                    </span>
                  )}
                </div>
                {activeSub.description && (
                  <p className="text-xs text-[#666666] dark:text-[#A0A0A0] line-clamp-2">
                    {activeSub.description}
                  </p>
                )}
              </div>
            </div>
            {isAdmin && (
              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={() => openEditSub(activeSub)}
                  className="p-2 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                  title={lang === 'vi' ? 'Sửa tên / nội dung mục con' : 'Edit folder'}
                >
                  <Pencil className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => handleToggleSubVisible(activeSub)}
                  className="p-2 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                  title={activeSub.isVisible ? (lang === 'vi' ? 'Ẩn mục con' : 'Hide') : (lang === 'vi' ? 'Hiện mục con' : 'Show')}
                >
                  {activeSub.isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                </button>
                <button
                  type="button"
                  onClick={() => handleDeleteSub(activeSub)}
                  className={`inline-flex items-center gap-1 px-2 py-2 rounded-lg border text-xs ${
                    confirmDeleteSubId === activeSub.id
                      ? 'bg-red-600 text-white border-red-600'
                      : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] hover:text-red-600'
                  }`}
                  title={lang === 'vi' ? 'Xóa mục con' : 'Delete folder'}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  {confirmDeleteSubId === activeSub.id && (
                    <span>{lang === 'vi' ? 'Xóa?' : 'Sure?'}</span>
                  )}
                </button>
              </div>
            )}
          </div>
        )}

        {/* Quick Sub-section Cards when browsing "All" */}
        {activeSubId === 'all' && subsections.length > 0 && (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 pt-1">
            {subsections.map((sub) => {
              const count = entries.filter((e) => e.subsectionId === sub.id).length;
              return (
                <div
                  key={sub.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveSubId(sub.id)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveSubId(sub.id);
                    }
                  }}
                  className={`group cursor-pointer rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col ${
                    !sub.isVisible ? 'opacity-65' : ''
                  }`}
                >
                  <div className="relative aspect-[16/10] bg-[#F5F5F5] dark:bg-[#0A0A0A] overflow-hidden">
                    <ResilientImage
                      src={sub.coverUrl}
                      fallbackSrc={LOCAL_IMAGES.albumSky}
                      alt={sub.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                    {!sub.isVisible && (
                      <span className="absolute top-2 left-2 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] rounded bg-black/70 text-white">
                        <EyeOff className="w-3 h-3" />
                        <span>{lang === 'vi' ? 'Ẩn' : 'Hidden'}</span>
                      </span>
                    )}
                    {isAdmin && (
                      <div className="absolute top-2 right-2 flex items-center gap-1">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditSub(sub);
                          }}
                          className="w-6 h-6 rounded-full bg-black/65 text-white flex items-center justify-center hover:bg-black/85"
                          title={lang === 'vi' ? 'Sửa' : 'Edit'}
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </div>
                    )}
                  </div>
                  <div className="p-3 space-y-0.5">
                    <p className="font-editorial text-lg leading-snug text-[#111111] dark:text-[#F5F5F5] truncate">
                      {sub.title}
                    </p>
                    <p className="text-[11px] font-mono text-[#777777] dark:text-[#A0A0A0]">
                      {count} {lang === 'vi' ? 'mục' : 'items'}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Content Type Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          {(
            [
              { id: 'all', label: lang === 'vi' ? 'Tất cả' : 'All' },
              { id: 'photo', label: lang === 'vi' ? 'Ảnh' : 'Photos', icon: ImageIcon },
              { id: 'note', label: lang === 'vi' ? 'Note' : 'Notes', icon: StickyNote },
              { id: 'post', label: lang === 'vi' ? 'Bài viết' : 'Posts', icon: FileText },
            ] as const
          ).map((f) => {
            const Icon = 'icon' in f ? f.icon : null;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setTypeFilter(f.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border transition-colors ${
                  typeFilter === f.id
                    ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                    : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                }`}
              >
                {Icon && <Icon className="w-3.5 h-3.5" />}
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>

        {isAdmin && (
          <div className="flex items-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => openCreateEntry('photo')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
            >
              <ImageIcon className="w-3 h-3" />
              <span>{lang === 'vi' ? '+ Ảnh' : '+ Photo'}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateEntry('note')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
            >
              <StickyNote className="w-3 h-3" />
              <span>{lang === 'vi' ? '+ Note' : '+ Note'}</span>
            </button>
            <button
              type="button"
              onClick={() => openCreateEntry('post')}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
            >
              <FileText className="w-3 h-3" />
              <span>{lang === 'vi' ? '+ Bài' : '+ Post'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Entries Grid */}
      {loading ? (
        <div className="py-16 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
          {lang === 'vi' ? 'Đang tải…' : 'Loading…'}
        </div>
      ) : filteredEntries.length === 0 ? (
        <div className="py-16 rounded-2xl border border-dashed border-[#D8D8D8] dark:border-[#2B2B2B] text-center space-y-3 px-4">
          <p className="text-sm text-[#777777] dark:text-[#A0A0A0]">
            {lang === 'vi'
              ? 'Chưa có ảnh, note hay bài viết nào ở mục này.'
              : 'No photos, notes, or posts here yet.'}
          </p>
          {isAdmin && (
            <button
              type="button"
              onClick={() => openCreateEntry('photo')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Đăng nội dung đầu tiên' : 'Add first entry'}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredEntries.map((entry) => {
            const folderName = entry.subsectionId ? subTitleMap[entry.subsectionId] : '';
            const isNote = entry.entryType === 'note';
            return (
              <div
                key={entry.id}
                role="button"
                tabIndex={0}
                onClick={() => setOpenEntry(entry)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setOpenEntry(entry);
                  }
                }}
                className={`group cursor-pointer rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] overflow-hidden editorial-shadow flex flex-col ${
                  isNote
                    ? 'bg-[#FAFAFA] dark:bg-[#141414]'
                    : 'bg-[#FFFFFF] dark:bg-[#151515]'
                } ${!entry.isVisible ? 'opacity-65' : ''}`}
              >
                {entry.imageUrl && (
                  <div className="relative aspect-[4/3] bg-[#F5F5F5] dark:bg-[#0A0A0A] overflow-hidden">
                    <ResilientImage
                      src={entry.imageUrl}
                      fallbackSrc={LOCAL_IMAGES.homeStillLife}
                      alt={entry.title || section.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                )}
                <div className="p-4 flex-1 flex flex-col gap-2">
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#777777] dark:text-[#A0A0A0]">
                    <span className="inline-flex items-center gap-1.5 truncate">
                      {entry.isPinned && <Pin className="w-3 h-3 text-[#111111] dark:text-[#F5F5F5]" />}
                      {entry.entryType === 'photo' && (lang === 'vi' ? 'Ảnh' : 'Photo')}
                      {entry.entryType === 'note' && 'Note'}
                      {entry.entryType === 'post' && (lang === 'vi' ? 'Bài viết' : 'Post')}
                      {folderName ? ` · ${folderName}` : ''}
                    </span>
                    <span className="shrink-0">{entry.dateStr}</span>
                  </div>

                  {entry.title && (
                    <h3 className="font-editorial text-xl leading-snug text-[#111111] dark:text-[#F5F5F5] group-hover:opacity-75 transition-opacity">
                      {entry.title}
                    </h3>
                  )}

                  {entry.content && (
                    <p
                      className={`text-sm text-[#444444] dark:text-[#CCCCCC] leading-relaxed whitespace-pre-line flex-1 ${
                        isNote ? 'line-clamp-6 italic' : 'line-clamp-3'
                      }`}
                    >
                      {entry.content}
                    </p>
                  )}

                  {isAdmin && (
                    <div
                      className="pt-2 mt-auto border-t border-[#E5E5E5]/70 dark:border-[#2B2B2B]/70 flex items-center justify-between gap-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <span className="text-[10px] font-mono text-[#777777]">
                        {entry.isVisible
                          ? lang === 'vi'
                            ? 'Hiển thị'
                            : 'Visible'
                          : lang === 'vi'
                          ? 'Đang ẩn'
                          : 'Hidden'}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => handleToggleEntryPinned(entry)}
                          className={`p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B] ${
                            entry.isPinned ? 'text-[#111111] dark:text-[#F5F5F5]' : 'text-[#777777]'
                          }`}
                          title={entry.isPinned ? (lang === 'vi' ? 'Bỏ ghim' : 'Unpin') : (lang === 'vi' ? 'Ghim' : 'Pin')}
                        >
                          <Pin className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleToggleEntryVisible(entry)}
                          className="p-1.5 rounded-lg text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                          title={entry.isVisible ? (lang === 'vi' ? 'Ẩn' : 'Hide') : (lang === 'vi' ? 'Hiện' : 'Show')}
                        >
                          {entry.isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={() => openEditEntry(entry)}
                          className="p-1.5 rounded-lg text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                          title={lang === 'vi' ? 'Sửa' : 'Edit'}
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteEntry(entry.id)}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-1.5 rounded-lg text-[10px] ${
                            confirmDeleteEntryId === entry.id
                              ? 'bg-red-600 text-white'
                              : 'text-[#777777] hover:text-red-600 hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]'
                          }`}
                          title={lang === 'vi' ? 'Xóa' : 'Delete'}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {confirmDeleteEntryId === entry.id && (
                            <span>{lang === 'vi' ? 'Xóa?' : 'Sure?'}</span>
                          )}
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Sub-section Create / Edit Modal */}
      {subModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setSubModalOpen(false)}
        >
          <div
            className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] p-6 space-y-4 editorial-shadow max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl">
                {editingSub
                  ? lang === 'vi'
                    ? 'Sửa mục con'
                    : 'Edit folder'
                  : lang === 'vi'
                  ? 'Thêm mục con (Album 1, 2, 3...)'
                  : 'New folder'}
              </h3>
              <button
                type="button"
                onClick={() => setSubModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handleSaveSub} className="space-y-3.5">
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Tên mục con *' : 'Name *'}
                </label>
                <input
                  value={subTitle}
                  onChange={(e) => setSubTitle(e.target.value)}
                  maxLength={FIELD_LIMITS.customSubTitle}
                  required
                  placeholder={lang === 'vi' ? 'VD: Album 1, Đà Lạt, Note ngắn...' : 'e.g. Album 1'}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                />
              </div>
              <div className="space-y-1">
                <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Mô tả ngắn' : 'Description'}
                </label>
                <textarea
                  rows={2}
                  value={subDesc}
                  onChange={(e) => setSubDesc(e.target.value)}
                  maxLength={FIELD_LIMITS.customSubDesc}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                />
              </div>
              <AdminMediaUpload
                label={lang === 'vi' ? 'Ảnh bìa (tùy chọn)' : 'Cover image (optional)'}
                value={subCover}
                onChange={setSubCover}
                folder="custom-subsections"
                onToast={onToast}
              />
              <div className="flex items-center justify-between gap-3">
                <label className="flex items-center gap-2 text-xs text-[#444444] dark:text-[#CCCCCC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={subVisible}
                    onChange={(e) => setSubVisible(e.target.checked)}
                    className="w-4 h-4 accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>{lang === 'vi' ? 'Hiển thị với khách' : 'Visible'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#777777]">
                  <span>{lang === 'vi' ? 'Thứ tự:' : 'Order:'}</span>
                  <input
                    type="number"
                    min={0}
                    max={10000}
                    value={subOrder}
                    onChange={(e) => setSubOrder(Number(e.target.value) || 0)}
                    className="w-16 px-2 py-1 text-xs rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A]"
                  />
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSubModalOpen(false)}
                  className="px-3.5 py-2 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
                >
                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingSub}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingSub ? (lang === 'vi' ? 'Đang lưu...' : 'Saving...') : (lang === 'vi' ? 'Lưu' : 'Save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Entry Create / Edit Modal */}
      {entryModalOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEntryModalOpen(false)}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] p-6 space-y-4 editorial-shadow max-h-[90vh] overflow-y-auto"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl">
                {editingEntry
                  ? lang === 'vi'
                    ? 'Chỉnh sửa nội dung'
                    : 'Edit entry'
                  : lang === 'vi'
                  ? 'Đăng ảnh / Note / Bài viết'
                  : 'New entry'}
              </h3>
              <button
                type="button"
                onClick={() => setEntryModalOpen(false)}
                className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEntry} className="space-y-3.5">
              {/* Entry type selector */}
              <div className="grid grid-cols-3 gap-2">
                {(
                  [
                    { id: 'photo', label: lang === 'vi' ? 'Ảnh' : 'Photo', icon: ImageIcon },
                    { id: 'note', label: 'Note', icon: StickyNote },
                    { id: 'post', label: lang === 'vi' ? 'Bài viết' : 'Post', icon: FileText },
                  ] as const
                ).map((t) => {
                  const Icon = t.icon;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEntryType(t.id)}
                      className={`inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium rounded-xl border transition-colors ${
                        entryType === t.id
                          ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                          : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0]'
                      }`}
                    >
                      <Icon className="w-3.5 h-3.5" />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                    {lang === 'vi' ? 'Thuộc mục con' : 'Folder'}
                  </label>
                  <select
                    value={entrySubId}
                    onChange={(e) => setEntrySubId(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A]"
                  >
                    <option value="">{lang === 'vi' ? 'Chung (không chia mục con)' : 'General'}</option>
                    {subsections.map((sub) => (
                      <option key={sub.id} value={sub.id}>
                        {sub.title}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                    {lang === 'vi' ? 'Ngày' : 'Date'}
                  </label>
                  <input
                    type="date"
                    value={entryDate}
                    onChange={(e) => setEntryDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A]"
                  />
                </div>
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Tiêu đề (tùy chọn với ảnh/note)' : 'Title'}
                </label>
                <input
                  value={entryTitle}
                  onChange={(e) => setEntryTitle(e.target.value)}
                  maxLength={FIELD_LIMITS.customEntryTitle}
                  placeholder={lang === 'vi' ? 'VD: Buổi chiều ở quán quen' : 'Entry title...'}
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Nội dung / Chú thích' : 'Content / Caption'}
                </label>
                <textarea
                  rows={entryType === 'post' ? 6 : 3}
                  value={entryContent}
                  onChange={(e) => setEntryContent(e.target.value)}
                  maxLength={FIELD_LIMITS.customEntryBody}
                  placeholder={
                    entryType === 'photo'
                      ? lang === 'vi'
                        ? 'Viết chú thích ngắn cho ảnh...'
                        : 'Write a caption...'
                      : entryType === 'note'
                      ? lang === 'vi'
                        ? 'Ghi chú nhanh của bạn...'
                        : 'Write a quick note...'
                      : lang === 'vi'
                      ? 'Nội dung bài viết...'
                      : 'Write your post...'
                  }
                  className="w-full px-3 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                />
              </div>

              <AdminMediaUpload
                label={lang === 'vi' ? 'Hình ảnh (tùy chọn với Note/Bài)' : 'Image'}
                value={entryImage}
                onChange={setEntryImage}
                folder="custom-entries"
                onToast={onToast}
              />

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="flex items-center gap-2 text-xs text-[#444444] dark:text-[#CCCCCC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={entryVisible}
                    onChange={(e) => setEntryVisible(e.target.checked)}
                    className="w-4 h-4 accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>{lang === 'vi' ? 'Hiển thị với khách' : 'Visible to visitors'}</span>
                </label>
                <label className="flex items-center gap-2 text-xs text-[#444444] dark:text-[#CCCCCC] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={entryPinned}
                    onChange={(e) => setEntryPinned(e.target.checked)}
                    className="w-4 h-4 accent-[#111111] dark:accent-[#F5F5F5]"
                  />
                  <span>{lang === 'vi' ? 'Ghim lên đầu' : 'Pin to top'}</span>
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEntryModalOpen(false)}
                  className="px-3.5 py-2 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
                >
                  {lang === 'vi' ? 'Hủy' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={savingEntry}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
                >
                  <Save className="w-3.5 h-3.5" />
                  <span>{savingEntry ? (lang === 'vi' ? 'Đang lưu...' : 'Saving...') : (lang === 'vi' ? 'Đăng / Lưu' : 'Save')}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Full Entry Reader / Lightbox Modal */}
      {openEntry && (
        <div
          className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setOpenEntry(null)}
        >
          <div
            className="w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] editorial-shadow"
            onClick={(e) => e.stopPropagation()}
          >
            {openEntry.imageUrl && (
              <div className="bg-[#0A0A0A] flex items-center justify-center">
                <ResilientImage
                  src={openEntry.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.homeStillLife}
                  alt={openEntry.title || section.title}
                  className="max-h-[65vh] w-auto max-w-full object-contain"
                />
              </div>
            )}
            <div className="p-6 space-y-4">
              <div className="flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-[11px] font-mono text-[#777777] dark:text-[#A0A0A0]">
                    {openEntry.entryType === 'photo'
                      ? lang === 'vi'
                        ? 'Ảnh'
                        : 'Photo'
                      : openEntry.entryType === 'note'
                      ? 'Note'
                      : lang === 'vi'
                      ? 'Bài viết'
                      : 'Post'}
                    {openEntry.subsectionId && subTitleMap[openEntry.subsectionId]
                      ? ` · ${subTitleMap[openEntry.subsectionId]}`
                      : ''}
                    {openEntry.dateStr ? ` · ${openEntry.dateStr}` : ''}
                  </p>
                  {openEntry.title && (
                    <h2 className="font-editorial text-3xl leading-snug text-[#111111] dark:text-[#F5F5F5]">
                      {openEntry.title}
                    </h2>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setOpenEntry(null)}
                  className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B] shrink-0"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              {openEntry.content && (
                <p className="text-sm sm:text-base leading-relaxed text-[#333333] dark:text-[#DDDDDD] whitespace-pre-line">
                  {openEntry.content}
                </p>
              )}
              {isAdmin && (
                <div className="pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const target = openEntry;
                      setOpenEntry(null);
                      openEditEntry(target);
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Chỉnh sửa' : 'Edit'}</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
