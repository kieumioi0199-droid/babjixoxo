import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CornerDownRight,
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  MapPin,
  MessageSquare,
  Pencil,
  Pin,
  Plus,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { FIELD_LIMITS, Language, MemoryItem, MemoryReply, MemorySubmission, SiteConfig } from '../types';
import { LOCAL_IMAGES } from '../data/defaults';
import { getLabel } from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';
import {
  addMemoryReply,
  addMemorySubmission,
  compressImageToDataUrl,
  deleteMemoryReply,
  deleteMemorySubmission,
  fetchMemoryReplies,
  toggleMemorySubmissionVisibility,
  updateMemoryReply,
} from '../lib/store';

interface MemoriesPageProps {
  config: SiteConfig;
  memories: MemoryItem[];
  submissions: MemorySubmission[];
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
  onSubmissionsChange: (updater: (prev: MemorySubmission[]) => MemorySubmission[]) => void;
  onToast: (msg: string) => void;
}

export function MemoriesPage({
  config,
  memories,
  submissions,
  lang,
  isAdmin,
  onQuickEdit,
  onSubmissionsChange,
  onToast,
}: MemoriesPageProps) {
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest'>('newest');

  // Visitor submission form state
  const formRef = useRef<HTMLDivElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedMemoryId, setSelectedMemoryId] = useState<string>('');
  const [displayName, setDisplayName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [content, setContent] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [imageData, setImageData] = useState('');
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Replies under each visitor memory submission
  const [replies, setReplies] = useState<MemoryReply[]>([]);
  const [openReplies, setOpenReplies] = useState<Record<string, boolean>>({});
  const [replyDrafts, setReplyDrafts] = useState<
    Record<string, { name: string; isAnon: boolean; content: string; busy: boolean }>
  >({});
  const [confirmDeleteReplyId, setConfirmDeleteReplyId] = useState<string | null>(null);
  const [editingReply, setEditingReply] = useState<MemoryReply | null>(null);
  const [editingReplyDraft, setEditingReplyDraft] = useState<{
    displayName: string;
    isAnonymous: boolean;
    content: string;
    isVisible: boolean;
  } | null>(null);
  const [savingReplyEdit, setSavingReplyEdit] = useState(false);

  const allowSubmissions = config.allowMemorySubmissions !== false;

  useEffect(() => {
    let active = true;
    fetchMemoryReplies(isAdmin).then((list) => {
      if (active) setReplies(list);
    });
    return () => {
      active = false;
    };
  }, [isAdmin]);

  const items = useMemo(() => {
    const visible = memories.filter((m) => isAdmin || m.isPublic);
    return [...visible].sort((a, b) => {
      if (Number(b.isPinned) !== Number(a.isPinned)) return Number(b.isPinned) - Number(a.isPinned);
      return sortOrder === 'newest'
        ? b.dateStr.localeCompare(a.dateStr)
        : a.dateStr.localeCompare(b.dateStr);
    });
  }, [memories, isAdmin, sortOrder]);

  const visibleSubmissions = useMemo(
    () => submissions.filter((s) => isAdmin || s.isVisible),
    [submissions, isAdmin]
  );

  const submissionCountByMemory = useMemo(() => {
    const counts = new Map<string, number>();
    visibleSubmissions.forEach((s) => {
      if (s.memoryId) {
        counts.set(s.memoryId, (counts.get(s.memoryId) || 0) + 1);
      }
    });
    return counts;
  }, [visibleSubmissions]);

  const memoryTitleById = useMemo(() => {
    const map = new Map<string, string>();
    memories.forEach((m) => map.set(m.id, m.title));
    return map;
  }, [memories]);

  const repliesBySubmission = useMemo(() => {
    const map = new Map<string, MemoryReply[]>();
    replies.forEach((r) => {
      if (!isAdmin && !r.isVisible) return;
      const arr = map.get(r.submissionId) || [];
      arr.push(r);
      map.set(r.submissionId, arr);
    });
    return map;
  }, [replies, isAdmin]);

  const getReplyDraft = (subId: string) =>
    replyDrafts[subId] || { name: '', isAnon: false, content: '', busy: false };

  const setReplyDraft = (
    subId: string,
    patch: Partial<{ name: string; isAnon: boolean; content: string; busy: boolean }>
  ) => {
    setReplyDrafts((prev) => ({
      ...prev,
      [subId]: { ...getReplyDraft(subId), ...patch },
    }));
  };

  const scrollToForm = (memoryId = '') => {
    setSelectedMemoryId(memoryId);
    formRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };

  const handleFileChange = async (file: File) => {
    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageData(compressed);
      setImageUrl('');
      onToast(
        lang === 'vi'
          ? 'Đã nén và đính kèm ảnh!'
          : 'Image compressed and attached!'
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Không thể xử lý ảnh.'
          : 'Could not process image.'
      );
    } finally {
      setCompressing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !imageUrl.trim() && !imageData) {
      onToast(
        lang === 'vi'
          ? 'Hãy viết lời nhắn hoặc đính kèm ít nhất một bức ảnh.'
          : 'Please write a note or attach at least one photo.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await addMemorySubmission({
        memoryId: selectedMemoryId,
        displayName: isAnonymous ? '' : displayName,
        isAnonymous,
        content,
        imageUrl,
        imageData,
      });
      onSubmissionsChange((prev) => [created, ...prev]);
      setContent('');
      setImageUrl('');
      setImageData('');
      if (!isAnonymous) setDisplayName('');
      onToast(
        lang === 'vi'
          ? 'Đã gửi kỷ niệm của bạn! Cảm ơn nhé ♡'
          : 'Your memory has been shared! Thank you ♡'
      );
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Không thể gửi lúc này. Vui lòng thử lại.'
          : 'Could not submit right now.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleVisible = async (sub: MemorySubmission) => {
    try {
      const next = !sub.isVisible;
      await toggleMemorySubmissionVisibility(sub.id, next);
      onSubmissionsChange((prev) =>
        prev.map((x) => (x.id === sub.id ? { ...x, isVisible: next } : x))
      );
      onToast(next ? 'Đã hiện kỷ niệm.' : 'Đã ẩn kỷ niệm.');
    } catch {
      onToast('Không thể cập nhật trạng thái.');
    }
  };

  const handleDeleteSub = async (id: string) => {
    try {
      await deleteMemorySubmission(id);
      onSubmissionsChange((prev) => prev.filter((x) => x.id !== id));
      setReplies((prev) => prev.filter((r) => r.submissionId !== id));
      onToast('Đã xóa.');
    } catch {
      onToast('Xóa thất bại.');
    }
  };

  const handleAddReply = async (e: React.FormEvent, subId: string) => {
    e.preventDefault();
    const d = getReplyDraft(subId);
    if (!d.content.trim()) return;
    setReplyDraft(subId, { busy: true });
    try {
      const created = await addMemoryReply({
        submissionId: subId,
        displayName: d.isAnon ? '' : d.name,
        isAnonymous: d.isAnon,
        content: d.content,
      });
      setReplies((prev) => [...prev, created]);
      setReplyDraft(subId, { content: '', name: d.isAnon ? '' : d.name, busy: false });
      setOpenReplies((prev) => ({ ...prev, [subId]: true }));
      onToast(lang === 'vi' ? 'Đã gửi trả lời!' : 'Reply sent!');
    } catch (err) {
      setReplyDraft(subId, { busy: false });
      onToast(err instanceof Error ? err.message : 'Không thể gửi trả lời.');
    }
  };

  const handleToggleReplyVisible = async (reply: MemoryReply) => {
    const next = !reply.isVisible;
    try {
      await updateMemoryReply(reply.id, { isVisible: next });
      setReplies((prev) => prev.map((r) => (r.id === reply.id ? { ...r, isVisible: next } : r)));
      onToast(next ? 'Đã hiện trả lời.' : 'Đã ẩn trả lời.');
    } catch {
      onToast('Không thể cập nhật trạng thái.');
    }
  };

  const handleDeleteReply = async (replyId: string) => {
    if (confirmDeleteReplyId !== replyId) {
      setConfirmDeleteReplyId(replyId);
      setTimeout(() => {
        setConfirmDeleteReplyId((cur) => (cur === replyId ? null : cur));
      }, 3500);
      return;
    }
    try {
      await deleteMemoryReply(replyId);
      setReplies((prev) => prev.filter((r) => r.id !== replyId));
      setConfirmDeleteReplyId(null);
      onToast('Đã xóa trả lời.');
    } catch {
      onToast('Không thể xóa trả lời.');
    }
  };

  const openEditReply = (reply: MemoryReply) => {
    setEditingReply(reply);
    setEditingReplyDraft({
      displayName: reply.displayName,
      isAnonymous: reply.isAnonymous,
      content: reply.content,
      isVisible: reply.isVisible,
    });
  };

  const handleSaveReplyEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingReply || !editingReplyDraft) return;
    if (!editingReplyDraft.content.trim()) {
      onToast('Nội dung trả lời không được để trống.');
      return;
    }
    setSavingReplyEdit(true);
    try {
      await updateMemoryReply(editingReply.id, editingReplyDraft);
      const cleanName = editingReplyDraft.isAnonymous
        ? 'Ẩn danh'
        : editingReplyDraft.displayName.trim() || 'Ẩn danh';
      setReplies((prev) =>
        prev.map((r) =>
          r.id === editingReply.id ? { ...r, ...editingReplyDraft, displayName: cleanName } : r
        )
      );
      setEditingReply(null);
      setEditingReplyDraft(null);
      onToast('Đã cập nhật trả lời!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa.');
    } finally {
      setSavingReplyEdit(false);
    }
  };

  const formatTimestamp = (ts: unknown): string => {
    const sec = (ts as { seconds?: number })?.seconds;
    if (!sec) return lang === 'vi' ? 'Vừa xong' : 'Just now';
    return new Date(sec * 1000).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const formatSubDate = (sub: MemorySubmission): string => {
    const sec = (sub.createdAt as { seconds?: number })?.seconds;
    if (!sec) return '';
    return new Date(sec * 1000).toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
      day: '2-digit',
      month: '2-digit',
      year: 'numeric',
    });
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]';

  return (
    <div className="space-y-12 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span>{getLabel(config, 'memories.eyebrow', lang, 'Dòng thời gian', 'Timeline')}</span>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tag tiêu đề trang' : 'Edit page tag'}
                onClick={() => onQuickEdit({ kind: 'labels', group: 'sectionHeaders' })}
                className="w-6 h-6"
              />
            )}
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl">
            {getLabel(config, 'memories.title', lang, 'Kỷ niệm', 'Memories')}
          </h1>
          <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
            {getLabel(
              config,
              'memories.desc',
              lang,
              'Những cột mốc đáng nhớ được xếp lại theo thời gian — và nơi bạn cũng có thể gửi ảnh hay lời nhắn để cùng lưu giữ.',
              'Quiet milestones arranged chronologically — plus a corner to share your own photo or note.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {allowSubmissions && (
            <button
              type="button"
              onClick={() => scrollToForm('')}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
            >
              <ImagePlus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Gửi ảnh / lời nhắn' : 'Share a memory'}</span>
            </button>
          )}
          {isAdmin && (
            <button
              type="button"
              onClick={() => onQuickEdit({ kind: 'memory', item: null })}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thêm kỷ niệm' : 'Add memory'}</span>
            </button>
          )}
          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest')}
            className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515]"
          >
            <option value="newest">{lang === 'vi' ? 'Mới nhất trước' : 'Newest first'}</option>
            <option value="oldest">{lang === 'vi' ? 'Cũ nhất trước' : 'Oldest first'}</option>
          </select>
        </div>
      </div>

      {/* Editorial Vertical Timeline */}
      <div className="relative pl-6 sm:pl-10 space-y-12">
        <div
          aria-hidden="true"
          className="absolute left-2 sm:left-3.5 top-2 bottom-2 w-px bg-[#E5E5E5] dark:bg-[#2B2B2B]"
        />

        {items.map((mem) => {
          const linkedSubs = visibleSubmissions.filter((s) => s.memoryId === mem.id);
          const count = submissionCountByMemory.get(mem.id) || 0;
          return (
            <article key={mem.id} className="relative">
              <span
                aria-hidden="true"
                className={`absolute -left-[22px] sm:-left-[34px] top-3 w-3 h-3 rounded-full border-2 border-[#FFFFFF] dark:border-[#0A0A0A] ${
                  mem.isPinned ? 'bg-[#111111] dark:bg-[#F5F5F5]' : 'bg-[#808080]'
                }`}
              />

              <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow">
                <div className="grid grid-cols-1 md:grid-cols-12">
                  {mem.imageUrl && (
                    <div className="relative md:col-span-5 aspect-[4/3] md:aspect-auto overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                      <ResilientImage
                        src={mem.imageUrl}
                        fallbackSrc={LOCAL_IMAGES.journalCafe}
                        alt={mem.title}
                        className="w-full h-full object-cover"
                      />
                      {isAdmin && (
                        <PencilButton
                          variant="overlay"
                          label={lang === 'vi' ? 'Đổi ảnh kỷ niệm' : 'Edit memory'}
                          onClick={() => onQuickEdit({ kind: 'memory', item: mem })}
                          className="absolute top-3 right-3 z-10"
                        />
                      )}
                    </div>
                  )}
                  <div
                    className={`${
                      mem.imageUrl ? 'md:col-span-7' : 'md:col-span-12'
                    } p-6 sm:p-8 flex flex-col justify-center gap-3`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-3 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                        <span>{mem.dateStr}</span>
                        {mem.location && (
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" /> {mem.location}
                          </span>
                        )}
                        {mem.isPinned && (
                          <span className="inline-flex items-center gap-1 text-[#111111] dark:text-[#F5F5F5]">
                            <Pin className="w-3 h-3" /> {lang === 'vi' ? 'Đã ghim' : 'Pinned'}
                          </span>
                        )}
                        {!mem.isPublic && (
                          <span className="inline-flex items-center gap-1">
                            <Lock className="w-3 h-3" /> {lang === 'vi' ? 'Riêng tư' : 'Private'}
                          </span>
                        )}
                      </div>
                      {isAdmin && (
                        <PencilButton
                          variant="inline"
                          label={lang === 'vi' ? 'Sửa kỷ niệm' : 'Edit memory'}
                          onClick={() => onQuickEdit({ kind: 'memory', item: mem })}
                        />
                      )}
                    </div>
                    <h2 className="font-editorial text-3xl leading-snug">{mem.title}</h2>
                    {mem.description && (
                      <p className="text-sm leading-relaxed text-[#777777] dark:text-[#A0A0A0] whitespace-pre-wrap">
                        {mem.description}
                      </p>
                    )}
                    {allowSubmissions && mem.isPublic && (
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => scrollToForm(mem.id)}
                          className="inline-flex items-center gap-1.5 text-xs text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] underline underline-offset-4 transition-colors"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                          <span>
                            {lang === 'vi'
                              ? `Gửi ảnh / lời nhắn${count > 0 ? ` (${count})` : ''}`
                              : `Add note / photo${count > 0 ? ` (${count})` : ''}`}
                          </span>
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Inline preview of linked visitor notes/photos */}
                {linkedSubs.length > 0 && (
                  <div className="border-t border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5]/60 dark:bg-[#0F0F0F] p-4 sm:p-5 space-y-2.5">
                    {linkedSubs.slice(0, 3).map((s) => (
                      <div
                        key={s.id}
                        className="flex items-start gap-3 text-xs"
                      >
                        {(s.imageData || s.imageUrl) && (
                          <button
                            type="button"
                            onClick={() => setPreviewUrl(s.imageData || s.imageUrl || null)}
                            className="w-11 h-11 rounded-lg overflow-hidden shrink-0 border border-[#E5E5E5] dark:border-[#2B2B2B]"
                          >
                            <ResilientImage
                              src={s.imageData || s.imageUrl}
                              fallbackSrc={LOCAL_IMAGES.homeStillLife}
                              alt={s.displayName}
                              className="w-full h-full object-cover"
                            />
                          </button>
                        )}
                        <div className="min-w-0 flex-1">
                          <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                            {s.displayName}
                          </span>
                          {s.content && (
                            <span className="text-[#777777] dark:text-[#A0A0A0]"> — {s.content}</span>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </article>
          );
        })}

        {items.length === 0 && (
          <div className="py-12 text-sm text-[#777777] dark:text-[#A0A0A0]">
            {lang === 'vi' ? 'Chưa có kỷ niệm nào được hiển thị.' : 'No memories to display yet.'}
          </div>
        )}
      </div>

      {/* Visitor Photo & Comment Submission Section */}
      {allowSubmissions && (
        <section
          ref={formRef}
          className="pt-8 border-t border-[#E5E5E5] dark:border-[#2B2B2B] space-y-8"
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
              <span>
                {getLabel(config, 'memories.wallEyebrow', lang, 'Góc kỷ niệm cộng đồng', 'Shared Memory Wall')}
              </span>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Sửa toàn bộ chữ mục gửi kỷ niệm' : 'Edit memory wall texts'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'memoriesWall' })}
                  className="w-6 h-6"
                />
              )}
            </div>
            <div className="flex items-center gap-2.5">
              <h2 className="font-editorial text-3xl sm:text-4xl">
                {getLabel(config, 'memories.wallTitle', lang, 'Gửi ảnh & lời nhắn', 'Leave a photo or note')}
              </h2>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Sửa tiêu đề, mô tả & nút gửi' : 'Edit wall labels'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'memoriesWall' })}
                />
              )}
            </div>
            <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
              {getLabel(
                config,
                'memories.wallDesc',
                lang,
                'Bạn có thể để lại tên của mình hoặc chọn gửi ẩn danh, kèm lời nhắn và/hoặc một tấm ảnh kỷ niệm.',
                'Sign with your name or post anonymously, with a note and/or a photo.'
              )}
            </p>
          </div>

          <form
            onSubmit={handleSubmit}
            className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] p-6 sm:p-8 space-y-4 editorial-shadow"
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <input
                  value={isAnonymous ? '' : displayName}
                  disabled={isAnonymous}
                  onChange={(e) => setDisplayName(e.target.value)}
                  maxLength={60}
                  placeholder={
                    isAnonymous
                      ? lang === 'vi' ? 'Sẽ hiển thị là: Ẩn danh' : 'Will post as: Anonymous'
                      : getLabel(
                          config,
                          'memories.namePlaceholder',
                          lang,
                          'Tên của bạn (để trống = Ẩn danh)',
                          'Your name (blank = Anonymous)'
                        )
                  }
                  className={`${inputCls} disabled:opacity-55`}
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] cursor-pointer pt-0.5">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  <span>{getLabel(config, 'memories.anonLabel', lang, 'Gửi ẩn danh', 'Post anonymously')}</span>
                </label>
              </div>

              <div>
                <select
                  value={selectedMemoryId}
                  onChange={(e) => setSelectedMemoryId(e.target.value)}
                  className={inputCls}
                >
                  <option value="">
                    {getLabel(config, 'memories.generalOption', lang, 'Gửi vào góc kỷ niệm chung', 'General memory wall')}
                  </option>
                  {items
                    .filter((m) => m.isPublic)
                    .map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.title} ({m.dateStr})
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <textarea
              value={content}
              onChange={(e) => setContent(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder={getLabel(
                config,
                'memories.bodyPlaceholder',
                lang,
                'Viết vài dòng lời nhắn hoặc kể lại một kỷ niệm nhỏ…',
                'Write a short note or share a quiet memory…'
              )}
              className={`${inputCls} resize-none`}
            />

            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) handleFileChange(f);
                    e.target.value = '';
                  }}
                />
                <button
                  type="button"
                  disabled={compressing}
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] disabled:opacity-50"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {compressing
                      ? lang === 'vi' ? 'Đang nén ảnh…' : 'Preparing…'
                      : getLabel(config, 'memories.uploadBtn', lang, 'Chọn ảnh từ máy', 'Upload photo')}
                  </span>
                </button>
                <span className="text-[11px] text-[#777777] dark:text-[#A0A0A0]">
                  {getLabel(config, 'memories.orLinkText', lang, 'hoặc dán link ảnh:', 'or paste image URL:')}
                </span>
                <input
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    if (e.target.value.trim()) setImageData('');
                  }}
                  placeholder={getLabel(config, 'memories.urlPlaceholder', lang, 'https://... (hoặc link Google Drive)', 'https://...')}
                  className="flex-1 min-w-[200px] px-3 py-2 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none"
                />
              </div>

              {(imageData || imageUrl.trim()) && (
                <div className="relative inline-block rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A]">
                  <ResilientImage
                    src={imageData || imageUrl}
                    fallbackSrc={LOCAL_IMAGES.homeStillLife}
                    alt="Preview"
                    className="h-28 w-auto max-w-[240px] object-cover"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setImageData('');
                      setImageUrl('');
                    }}
                    aria-label="Remove image"
                    className="absolute top-1.5 right-1.5 p-1 rounded-full bg-black/75 text-white hover:bg-black"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex items-center justify-end pt-1">
              <button
                type="submit"
                disabled={submitting || compressing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? lang === 'vi' ? 'Đang gửi…' : 'Sending…'
                    : getLabel(config, 'memories.submitBtn', lang, 'Gửi kỷ niệm', 'Send memory')}
                </span>
              </button>
            </div>
          </form>

          {/* Community Submissions Feed */}
          <div className="space-y-4">
            <div className="flex items-center gap-2">
              <h3 className="font-editorial text-2xl">
                {getLabel(config, 'memories.feedTitle', lang, 'Những mảnh gửi gần đây', 'Shared moments')} ({visibleSubmissions.length})
              </h3>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Sửa tiêu đề danh sách' : 'Edit feed heading'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'memoriesWall' })}
                  className="w-6 h-6"
                />
              )}
            </div>
            {visibleSubmissions.length === 0 ? (
              <p className="text-sm text-[#777777] dark:text-[#A0A0A0] py-6">
                {getLabel(
                  config,
                  'memories.emptyFeed',
                  lang,
                  'Chưa có lời nhắn hay hình ảnh nào từ khách ghé thăm. Hãy là người đầu tiên chia sẻ nhé!',
                  'No shared notes or photos yet. Be the first to leave one!'
                )}
              </p>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {visibleSubmissions.map((sub) => {
                  const imgSrc = sub.imageData || sub.imageUrl;
                  const linkedTitle = sub.memoryId ? memoryTitleById.get(sub.memoryId) : '';
                  const subReplies = repliesBySubmission.get(sub.id) || [];
                  const isRepliesOpen = openReplies[sub.id] ?? subReplies.length > 0;
                  const rDraft = getReplyDraft(sub.id);
                  return (
                    <article
                      key={sub.id}
                      className={`rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col ${
                        !sub.isVisible ? 'opacity-55' : ''
                      }`}
                    >
                      {imgSrc && (
                        <button
                          type="button"
                          onClick={() => setPreviewUrl(imgSrc)}
                          className="aspect-[16/10] w-full overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]"
                        >
                          <ResilientImage
                            src={imgSrc}
                            fallbackSrc={LOCAL_IMAGES.homeStillLife}
                            alt={sub.displayName}
                            className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-500"
                          />
                        </button>
                      )}
                      <div className="p-5 flex-1 flex flex-col gap-3">
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5] truncate">
                              {sub.displayName}
                            </p>
                            <p className="text-[11px] font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                              {formatSubDate(sub)}
                              {linkedTitle ? ` · ${linkedTitle}` : ''}
                              {!sub.isVisible && isAdmin ? ' · Đang ẩn' : ''}
                            </p>
                          </div>
                          {isAdmin && (
                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => handleToggleVisible(sub)}
                                title={sub.isVisible ? 'Ẩn' : 'Hiện'}
                                className="p-1.5 rounded-lg text-[#777777] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                              >
                                {sub.isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteSub(sub.id)}
                                title="Xóa"
                                className="p-1.5 rounded-lg text-[#777777] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                              </button>
                            </div>
                          )}
                        </div>
                        {sub.content && (
                          <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#111111]/90 dark:text-[#F5F5F5]/90">
                            {sub.content}
                          </p>
                        )}

                        {/* Replies toggle */}
                        <div className="pt-2 border-t border-[#E5E5E5]/80 dark:border-[#2B2B2B]/80 mt-auto">
                          <button
                            type="button"
                            onClick={() =>
                              setOpenReplies((prev) => ({ ...prev, [sub.id]: !isRepliesOpen }))
                            }
                            className="inline-flex items-center gap-1.5 text-xs text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors"
                          >
                            <CornerDownRight className="w-3.5 h-3.5" />
                            <span>
                              {subReplies.length > 0
                                ? lang === 'vi'
                                  ? `${subReplies.length} trả lời`
                                  : `${subReplies.length} replies`
                                : lang === 'vi'
                                ? 'Trả lời'
                                : 'Reply'}
                            </span>
                          </button>
                        </div>

                        {/* Threaded replies list + form */}
                        {isRepliesOpen && (
                          <div className="space-y-2.5 pl-3 border-l-2 border-[#E5E5E5] dark:border-[#2B2B2B]">
                            {subReplies.map((rep) => (
                              <div
                                key={rep.id}
                                className={`rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A] px-3 py-2 text-xs space-y-1 ${
                                  !rep.isVisible ? 'opacity-55' : ''
                                }`}
                              >
                                <div className="flex items-start justify-between gap-2">
                                  <div className="flex flex-wrap items-center gap-1.5">
                                    <span className="font-semibold text-[#111111] dark:text-[#F5F5F5]">
                                      {rep.displayName}
                                    </span>
                                    <span className="text-[10px] font-mono text-[#777777] dark:text-[#A0A0A0]">
                                      · {formatTimestamp(rep.createdAt)}
                                    </span>
                                    {!rep.isVisible && isAdmin && (
                                      <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EAEAEA] dark:bg-[#2B2B2B] text-[#666666] dark:text-[#CCCCCC]">
                                        Đã ẩn
                                      </span>
                                    )}
                                  </div>
                                  {isAdmin && (
                                    <div className="flex items-center gap-0.5 shrink-0">
                                      <button
                                        type="button"
                                        onClick={() => openEditReply(rep)}
                                        title="Sửa trả lời"
                                        className="p-1 rounded hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                                      >
                                        <Pencil className="w-3 h-3" />
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleToggleReplyVisible(rep)}
                                        title={rep.isVisible ? 'Ẩn trả lời' : 'Hiện trả lời'}
                                        className="p-1 rounded hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                                      >
                                        {rep.isVisible ? (
                                          <EyeOff className="w-3 h-3" />
                                        ) : (
                                          <Eye className="w-3 h-3" />
                                        )}
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleDeleteReply(rep.id)}
                                        title="Xóa trả lời"
                                        className={`inline-flex items-center gap-0.5 px-1 py-1 rounded ${
                                          confirmDeleteReplyId === rep.id
                                            ? 'bg-red-600 text-white'
                                            : 'hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]'
                                        }`}
                                      >
                                        <Trash2 className="w-3 h-3" />
                                        {confirmDeleteReplyId === rep.id && <span>Xóa?</span>}
                                      </button>
                                    </div>
                                  )}
                                </div>
                                <p className="text-xs leading-relaxed whitespace-pre-wrap text-[#111111]/90 dark:text-[#F5F5F5]/90">
                                  {rep.content}
                                </p>
                              </div>
                            ))}

                            {(allowSubmissions || isAdmin) && (sub.isVisible || isAdmin) && (
                              <form
                                onSubmit={(e) => handleAddReply(e, sub.id)}
                                className="space-y-1.5 pt-0.5"
                              >
                                <div className="flex flex-wrap items-center gap-2">
                                  <input
                                    disabled={rDraft.isAnon}
                                    maxLength={FIELD_LIMITS.memorySubName}
                                    value={rDraft.isAnon ? '' : rDraft.name}
                                    onChange={(e) => setReplyDraft(sub.id, { name: e.target.value })}
                                    placeholder={
                                      rDraft.isAnon
                                        ? lang === 'vi'
                                          ? 'Ẩn danh'
                                          : 'Anonymous'
                                        : lang === 'vi'
                                        ? 'Tên (trống = Ẩn danh)'
                                        : 'Name (blank = Anon)'
                                    }
                                    className="px-2.5 py-1.5 text-[11px] rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] flex-1 min-w-[120px] disabled:opacity-55 focus:outline-none"
                                  />
                                  <label className="inline-flex items-center gap-1 text-[11px] text-[#777777] dark:text-[#A0A0A0] cursor-pointer">
                                    <input
                                      type="checkbox"
                                      checked={rDraft.isAnon}
                                      onChange={(e) =>
                                        setReplyDraft(sub.id, { isAnon: e.target.checked })
                                      }
                                    />
                                    <span>{lang === 'vi' ? 'Ẩn danh' : 'Anon'}</span>
                                  </label>
                                </div>
                                <div className="flex items-center gap-1.5">
                                  <input
                                    maxLength={FIELD_LIMITS.memoryReplyBody}
                                    value={rDraft.content}
                                    onChange={(e) =>
                                      setReplyDraft(sub.id, { content: e.target.value })
                                    }
                                    placeholder={
                                      lang === 'vi' ? 'Viết trả lời…' : 'Write a reply…'
                                    }
                                    className="flex-1 min-w-0 px-2.5 py-1.5 text-[11px] rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none"
                                  />
                                  <button
                                    type="submit"
                                    disabled={rDraft.busy || !rDraft.content.trim()}
                                    className="inline-flex items-center gap-1 px-3 py-1.5 text-[11px] font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
                                  >
                                    <Send className="w-3 h-3" />
                                    <span>{lang === 'vi' ? 'Gửi' : 'Send'}</span>
                                  </button>
                                </div>
                              </form>
                            )}
                          </div>
                        )}
                      </div>
                    </article>
                  );
                })}
              </div>
            )}
          </div>
        </section>
      )}

      {/* Lightbox for visitor image preview */}
      {previewUrl && (
        <div
          className="fixed inset-0 z-[115] bg-black/90 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setPreviewUrl(null)}
        >
          <button
            type="button"
            onClick={() => setPreviewUrl(null)}
            aria-label="Close"
            className="absolute top-5 right-5 p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <ResilientImage
            src={previewUrl}
            fallbackSrc={LOCAL_IMAGES.homeStillLife}
            alt="Preview"
            className="max-h-[85vh] max-w-full rounded-xl object-contain"
          />
        </div>
      )}

      {/* Admin Edit Reply Modal */}
      {editingReply && editingReplyDraft && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingReply(null)}
        >
          <form
            onSubmit={handleSaveReplyEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#111111] p-6 space-y-4 editorial-shadow"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl">Chỉnh sửa trả lời</h3>
              <button
                type="button"
                onClick={() => setEditingReply(null)}
                className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#222222]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Tên hiển thị</label>
              <input
                className={inputCls}
                disabled={editingReplyDraft.isAnonymous}
                maxLength={FIELD_LIMITS.memorySubName}
                value={editingReplyDraft.isAnonymous ? 'Ẩn danh' : editingReplyDraft.displayName}
                onChange={(e) =>
                  setEditingReplyDraft({ ...editingReplyDraft, displayName: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Nội dung</label>
              <textarea
                rows={3}
                className={inputCls}
                maxLength={FIELD_LIMITS.memoryReplyBody}
                value={editingReplyDraft.content}
                onChange={(e) =>
                  setEditingReplyDraft({ ...editingReplyDraft, content: e.target.value })
                }
              />
            </div>

            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingReplyDraft.isAnonymous}
                  onChange={(e) =>
                    setEditingReplyDraft({ ...editingReplyDraft, isAnonymous: e.target.checked })
                  }
                />
                <span>Ẩn danh</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingReplyDraft.isVisible}
                  onChange={(e) =>
                    setEditingReplyDraft({ ...editingReplyDraft, isVisible: e.target.checked })
                  }
                />
                <span>Hiển thị</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
              <button
                type="button"
                onClick={() => setEditingReply(null)}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingReplyEdit}
                className="px-5 py-2 text-xs font-medium rounded-xl bg-[#111111] text-white dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
              >
                {savingReplyEdit ? 'Đang lưu…' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
