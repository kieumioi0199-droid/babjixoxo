import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Eye,
  EyeOff,
  ImagePlus,
  Lock,
  Mail,
  MessageSquare,
  Pencil,
  Pin,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import {
  FIELD_LIMITS,
  ForumCardTheme,
  ForumComment,
  ForumPost,
  ForumPostType,
  Language,
  SiteConfig,
} from '../types';
import { getLabel } from '../lib/labels';
import { LOCAL_IMAGES } from '../data/defaults';
import {
  addForumComment,
  addForumPost,
  compressImageToDataUrl,
  deleteForumComment,
  deleteForumPost,
  fetchForumComments,
  fetchForumPosts,
  updateForumComment,
  updateForumPost,
} from '../lib/store';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';

interface ForumPageProps {
  config: SiteConfig;
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
  onToast: (msg: string) => void;
}

function formatTimestamp(ts: unknown, lang: Language): string {
  const sec = (ts as { seconds?: number })?.seconds;
  if (!sec) return lang === 'vi' ? 'Vừa xong' : 'Just now';
  return new Date(sec * 1000).toLocaleString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function sortForumPosts(list: ForumPost[]): ForumPost[] {
  return [...list].sort((a, b) => {
    if (Number(b.isPinned) !== Number(a.isPinned)) return Number(b.isPinned) - Number(a.isPinned);
    const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
    const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
    return sb - sa;
  });
}

export function ForumPage({ config, lang, isAdmin, onQuickEdit, onToast }: ForumPageProps) {
  const [posts, setPosts] = useState<ForumPost[]>([]);
  const [comments, setComments] = useState<ForumComment[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterType, setFilterType] = useState<'all' | ForumPostType>('all');
  const [openComments, setOpenComments] = useState<Record<string, boolean>>({});
  const [lightboxUrl, setLightboxUrl] = useState<string | null>(null);

  // Composer state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [mode, setMode] = useState<ForumPostType>('post');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [imageUrl, setImageUrl] = useState('');
  const [imageData, setImageData] = useState('');
  const [cardTheme, setCardTheme] = useState<ForumCardTheme>('classic');
  const [isPrivateToAdmin, setIsPrivateToAdmin] = useState(false);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // Per-post comment draft state
  const [commentDrafts, setCommentDrafts] = useState<
    Record<string, { name: string; isAnon: boolean; content: string; busy: boolean }>
  >({});

  // Delete confirmation keys (two-tap confirm, no window.confirm)
  const [confirmDeletePostId, setConfirmDeletePostId] = useState<string | null>(null);
  const [confirmDeleteCommentId, setConfirmDeleteCommentId] = useState<string | null>(null);

  // Admin edit modals
  const [editingPost, setEditingPost] = useState<ForumPost | null>(null);
  const [editingPostDraft, setEditingPostDraft] = useState<{
    postType: ForumPostType;
    title: string;
    content: string;
    displayName: string;
    isAnonymous: boolean;
    imageUrl: string;
    cardTheme: ForumCardTheme;
    isPrivateToAdmin: boolean;
    isVisible: boolean;
    isPinned: boolean;
  } | null>(null);
  const [savingPostEdit, setSavingPostEdit] = useState(false);

  const [editingComment, setEditingComment] = useState<ForumComment | null>(null);
  const [editingCommentDraft, setEditingCommentDraft] = useState<{
    displayName: string;
    isAnonymous: boolean;
    content: string;
    isVisible: boolean;
  } | null>(null);
  const [savingCommentEdit, setSavingCommentEdit] = useState(false);

  const allowForum = config.allowForumPosts !== false;

  const loadForum = useCallback(async () => {
    setLoading(true);
    try {
      const [p, c] = await Promise.all([
        fetchForumPosts(isAdmin),
        fetchForumComments(isAdmin),
      ]);
      setPosts(sortForumPosts(p));
      setComments(c);
    } finally {
      setLoading(false);
    }
  }, [isAdmin]);

  useEffect(() => {
    loadForum();
  }, [loadForum]);

  // Switch default privacy cleanly when changing composer mode
  const handleSelectMode = (next: ForumPostType) => {
    setMode(next);
    if (next === 'letter') {
      setIsPrivateToAdmin(true);
    } else if (next === 'post') {
      setIsPrivateToAdmin(false);
    }
  };

  const handleFileChange = async (file: File) => {
    setCompressing(true);
    try {
      const compressed = await compressImageToDataUrl(file);
      setImageData(compressed);
      setImageUrl('');
      onToast(lang === 'vi' ? 'Đã nén và đính kèm ảnh!' : 'Image attached!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể xử lý ảnh.');
    } finally {
      setCompressing(false);
    }
  };

  const handleCreatePost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!content.trim() && !imageUrl.trim() && !imageData) {
      onToast(
        lang === 'vi'
          ? 'Hãy viết nội dung hoặc đính kèm ít nhất một bức ảnh.'
          : 'Please write something or attach a photo.'
      );
      return;
    }

    setSubmitting(true);
    try {
      const created = await addForumPost({
        postType: mode,
        title,
        content,
        displayName: isAnonymous ? '' : displayName,
        isAnonymous,
        imageUrl,
        imageData,
        cardTheme,
        isPrivateToAdmin,
      });

      if (isAdmin || !created.isPrivateToAdmin) {
        setPosts((prev) => sortForumPosts([created, ...prev]));
      }
      setTitle('');
      setContent('');
      setImageUrl('');
      setImageData('');
      if (!isAnonymous) setDisplayName('');
      onToast(
        created.isPrivateToAdmin
          ? lang === 'vi'
            ? 'Đã gửi riêng tới Admin ♡'
            : 'Sent privately to Admin ♡'
          : mode === 'card'
          ? lang === 'vi'
            ? 'Đã đăng tấm thiệp lên Diễn đàn!'
            : 'Card posted to the forum!'
          : lang === 'vi'
          ? 'Đã đăng bài lên Diễn đàn!'
          : 'Posted to the forum!'
      );
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể đăng bài lúc này.');
    } finally {
      setSubmitting(false);
    }
  };

  const commentsByPost = useMemo(() => {
    const map = new Map<string, ForumComment[]>();
    comments.forEach((c) => {
      if (!isAdmin && !c.isVisible) return;
      const arr = map.get(c.postId) || [];
      arr.push(c);
      map.set(c.postId, arr);
    });
    return map;
  }, [comments, isAdmin]);

  const filteredPosts = useMemo(() => {
    return posts.filter((p) => {
      if (!isAdmin && (!p.isVisible || p.isPrivateToAdmin)) return false;
      if (filterType !== 'all' && p.postType !== filterType) return false;
      return true;
    });
  }, [posts, isAdmin, filterType]);

  const getDraft = (postId: string) =>
    commentDrafts[postId] || { name: '', isAnon: false, content: '', busy: false };

  const setDraft = (
    postId: string,
    patch: Partial<{ name: string; isAnon: boolean; content: string; busy: boolean }>
  ) => {
    setCommentDrafts((prev) => ({
      ...prev,
      [postId]: { ...getDraft(postId), ...patch },
    }));
  };

  const handleAddComment = async (e: React.FormEvent, postId: string) => {
    e.preventDefault();
    const d = getDraft(postId);
    if (!d.content.trim()) return;
    setDraft(postId, { busy: true });
    try {
      const created = await addForumComment({
        postId,
        displayName: d.isAnon ? '' : d.name,
        isAnonymous: d.isAnon,
        content: d.content,
      });
      setComments((prev) => [...prev, created]);
      setDraft(postId, { content: '', name: d.isAnon ? '' : d.name, busy: false });
      onToast(lang === 'vi' ? 'Đã gửi bình luận!' : 'Comment posted!');
    } catch (err) {
      setDraft(postId, { busy: false });
      onToast(err instanceof Error ? err.message : 'Không thể gửi bình luận.');
    }
  };

  // Admin moderation: Post actions
  const handleTogglePostVisible = async (post: ForumPost) => {
    const next = !post.isVisible;
    try {
      await updateForumPost(post.id, { isVisible: next });
      setPosts((prev) => prev.map((p) => (p.id === post.id ? { ...p, isVisible: next } : p)));
      onToast(next ? 'Đã hiện bài đăng.' : 'Đã ẩn bài đăng.');
    } catch {
      onToast('Không thể cập nhật trạng thái bài đăng.');
    }
  };

  const handleTogglePostPin = async (post: ForumPost) => {
    const next = !post.isPinned;
    try {
      await updateForumPost(post.id, { isPinned: next });
      setPosts((prev) =>
        sortForumPosts(prev.map((p) => (p.id === post.id ? { ...p, isPinned: next } : p)))
      );
      onToast(next ? 'Đã ghim bài đăng.' : 'Đã bỏ ghim bài đăng.');
    } catch {
      onToast('Không thể ghim bài đăng.');
    }
  };

  const handleDeletePost = async (postId: string) => {
    if (confirmDeletePostId !== postId) {
      setConfirmDeletePostId(postId);
      setTimeout(() => {
        setConfirmDeletePostId((cur) => (cur === postId ? null : cur));
      }, 3500);
      return;
    }
    try {
      await deleteForumPost(postId);
      setPosts((prev) => prev.filter((p) => p.id !== postId));
      setComments((prev) => prev.filter((c) => c.postId !== postId));
      setConfirmDeletePostId(null);
      onToast('Đã xóa bài đăng.');
    } catch {
      onToast('Không thể xóa bài đăng.');
    }
  };

  const openEditPost = (post: ForumPost) => {
    setEditingPost(post);
    setEditingPostDraft({
      postType: post.postType,
      title: post.title || '',
      content: post.content || '',
      displayName: post.displayName || '',
      isAnonymous: post.isAnonymous,
      imageUrl: post.imageUrl || '',
      cardTheme: post.cardTheme || 'classic',
      isPrivateToAdmin: post.isPrivateToAdmin,
      isVisible: post.isVisible,
      isPinned: post.isPinned,
    });
  };

  const handleSavePostEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPost || !editingPostDraft) return;
    if (!editingPostDraft.content.trim() && !editingPostDraft.imageUrl.trim() && !editingPost.imageData) {
      onToast('Bài đăng cần có nội dung hoặc ảnh.');
      return;
    }
    setSavingPostEdit(true);
    try {
      await updateForumPost(editingPost.id, editingPostDraft);
      const cleanName = editingPostDraft.isAnonymous
        ? 'Ẩn danh'
        : editingPostDraft.displayName.trim() || 'Ẩn danh';
      setPosts((prev) =>
        sortForumPosts(
          prev.map((p) =>
            p.id === editingPost.id
              ? {
                  ...p,
                  ...editingPostDraft,
                  displayName: cleanName,
                  updatedAt: { seconds: Math.floor(Date.now() / 1000) },
                }
              : p
          )
        )
      );
      setEditingPost(null);
      setEditingPostDraft(null);
      onToast('Đã cập nhật bài đăng!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu chỉnh sửa.');
    } finally {
      setSavingPostEdit(false);
    }
  };

  // Admin moderation: Comment actions
  const handleToggleCommentVisible = async (cmt: ForumComment) => {
    const next = !cmt.isVisible;
    try {
      await updateForumComment(cmt.id, { isVisible: next });
      setComments((prev) => prev.map((c) => (c.id === cmt.id ? { ...c, isVisible: next } : c)));
      onToast(next ? 'Đã hiện bình luận.' : 'Đã ẩn bình luận.');
    } catch {
      onToast('Không thể cập nhật bình luận.');
    }
  };

  const handleDeleteComment = async (commentId: string) => {
    if (confirmDeleteCommentId !== commentId) {
      setConfirmDeleteCommentId(commentId);
      setTimeout(() => {
        setConfirmDeleteCommentId((cur) => (cur === commentId ? null : cur));
      }, 3500);
      return;
    }
    try {
      await deleteForumComment(commentId);
      setComments((prev) => prev.filter((c) => c.id !== commentId));
      setConfirmDeleteCommentId(null);
      onToast('Đã xóa bình luận.');
    } catch {
      onToast('Không thể xóa bình luận.');
    }
  };

  const openEditComment = (cmt: ForumComment) => {
    setEditingComment(cmt);
    setEditingCommentDraft({
      displayName: cmt.displayName,
      isAnonymous: cmt.isAnonymous,
      content: cmt.content,
      isVisible: cmt.isVisible,
    });
  };

  const handleSaveCommentEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingComment || !editingCommentDraft) return;
    if (!editingCommentDraft.content.trim()) {
      onToast('Nội dung bình luận không được để trống.');
      return;
    }
    setSavingCommentEdit(true);
    try {
      await updateForumComment(editingComment.id, editingCommentDraft);
      const cleanName = editingCommentDraft.isAnonymous
        ? 'Ẩn danh'
        : editingCommentDraft.displayName.trim() || 'Ẩn danh';
      setComments((prev) =>
        prev.map((c) =>
          c.id === editingComment.id
            ? { ...c, ...editingCommentDraft, displayName: cleanName }
            : c
        )
      );
      setEditingComment(null);
      setEditingCommentDraft(null);
      onToast('Đã cập nhật bình luận!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu bình luận.');
    } finally {
      setSavingCommentEdit(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#111111] dark:text-[#F5F5F5] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5] transition-colors';

  const modeLabels: Record<ForumPostType, string> = {
    post: getLabel(config, 'forum.tabPost', lang, 'Đăng bài', 'Post'),
    card: getLabel(config, 'forum.tabCard', lang, 'Viết thiệp', 'Write Card'),
    letter: getLabel(config, 'forum.tabLetter', lang, 'Thư gửi Admin', 'Letter to Admin'),
  };

  const getCardContainerClass = (post: ForumPost) => {
    if (post.postType === 'card') {
      if (post.cardTheme === 'ink') {
        return 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] border-2 border-[#111111] dark:border-[#F5F5F5]';
      }
      if (post.cardTheme === 'paper') {
        return 'bg-[#F8F6F2] text-[#1A1A1A] dark:bg-[#1A1916] dark:text-[#F2EFE9] border border-[#D8D3C9] dark:border-[#3A3730]';
      }
      return 'bg-[#FFFFFF] dark:bg-[#121212] border-2 border-double border-[#B8B8B8] dark:border-[#4A4A4A]';
    }
    if (post.postType === 'letter') {
      return 'bg-[#FAFAFA] dark:bg-[#141414] border border-[#DCDCDC] dark:border-[#323232] border-l-4 border-l-[#111111] dark:border-l-[#F5F5F5]';
    }
    return 'bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B]';
  };

  const isInkCard = (post: ForumPost) => post.postType === 'card' && post.cardTheme === 'ink';

  return (
    <div className="space-y-12 pb-16">
      {/* Header */}
      <header className="space-y-3 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-6">
        <p className="text-xs font-mono uppercase tracking-[0.14em] text-[#777777] dark:text-[#A0A0A0]">
          {getLabel(config, 'forum.eyebrow', lang, 'Không gian chung', 'Community corner')}
        </p>
        <div className="flex items-center gap-2.5">
          <h1 className="font-editorial text-4xl sm:text-5xl tracking-tight">
            {getLabel(config, 'forum.title', lang, 'Diễn đàn', 'Forum')}
          </h1>
          {isAdmin && (
            <PencilButton
              variant="inline"
              label={lang === 'vi' ? 'Chỉnh sửa tiêu đề & mô tả Diễn đàn' : 'Edit forum labels'}
              onClick={() => onQuickEdit({ kind: 'labels', group: 'forum' })}
            />
          )}
        </div>
        <p className="text-sm sm:text-base text-[#777777] dark:text-[#A0A0A0] max-w-[66ch] leading-relaxed">
          {getLabel(
            config,
            'forum.desc',
            lang,
            'Nơi mọi người đăng bài, gửi ảnh, viết thiệp chúc, gửi thư riêng cho admin và trò chuyện cùng nhau.',
            'Share posts, photos, greeting cards, private letters to admin, and chat together.'
          )}
        </p>
      </header>

      {/* Composer */}
      <section className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5]/70 dark:bg-[#151515] p-5 sm:p-7 space-y-5 editorial-shadow">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex flex-wrap items-center gap-1.5 p-1 rounded-xl bg-[#EAEAEA] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
            {(
              [
                { id: 'post' as ForumPostType, icon: MessageSquare, label: modeLabels.post },
                { id: 'card' as ForumPostType, icon: Sparkles, label: modeLabels.card },
                { id: 'letter' as ForumPostType, icon: Mail, label: modeLabels.letter },
              ]
            ).map(({ id, icon: Icon, label }) => (
              <button
                key={id}
                type="button"
                onClick={() => handleSelectMode(id)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                  mode === id
                    ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                    : 'text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                }`}
              >
                <Icon className="w-3.5 h-3.5" />
                <span>{label}</span>
              </button>
            ))}
          </div>

          {mode === 'letter' && (
            <span className="inline-flex items-center gap-1 text-[11px] font-mono text-[#666666] dark:text-[#A0A0A0]">
              <Lock className="w-3 h-3" />
              {isPrivateToAdmin
                ? lang === 'vi'
                  ? 'Chỉ Admin đọc được'
                  : 'Private to Admin'
                : lang === 'vi'
                ? 'Hiển thị công khai'
                : 'Publicly visible'}
            </span>
          )}
        </div>

        {!allowForum && !isAdmin ? (
          <div className="py-8 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
            {lang === 'vi'
              ? 'Diễn đàn hiện đang tạm đóng đăng bài mới.'
              : 'New forum posts are currently paused.'}
          </div>
        ) : (
          <form onSubmit={handleCreatePost} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-2">
                <input
                  className={inputCls}
                  maxLength={FIELD_LIMITS.forumName}
                  disabled={isAnonymous}
                  placeholder={
                    isAnonymous
                      ? lang === 'vi'
                        ? 'Đang ở chế độ Ẩn danh'
                        : 'Posting anonymously'
                      : lang === 'vi'
                      ? 'Tên của bạn (để trống = Ẩn danh)'
                      : 'Your name (blank = Anonymous)'
                  }
                  value={isAnonymous ? '' : displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                />
                <label className="inline-flex items-center gap-2 text-xs text-[#666666] dark:text-[#A0A0A0] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isAnonymous}
                    onChange={(e) => setIsAnonymous(e.target.checked)}
                  />
                  <span>{lang === 'vi' ? 'Đăng ẩn danh' : 'Post anonymously'}</span>
                </label>
              </div>

              <input
                className={inputCls}
                maxLength={FIELD_LIMITS.forumTitle}
                placeholder={
                  mode === 'card'
                    ? lang === 'vi'
                      ? 'Tiêu đề tấm thiệp (VD: Chúc ngày mới bình yên)'
                      : 'Card title'
                    : mode === 'letter'
                    ? lang === 'vi'
                      ? 'Tiêu đề bức thư (VD: Gửi chang một chút nắng)'
                      : 'Letter subject'
                    : lang === 'vi'
                    ? 'Tiêu đề bài viết (tùy chọn)'
                    : 'Post title (optional)'
                }
                value={title}
                onChange={(e) => setTitle(e.target.value)}
              />
            </div>

            {mode === 'card' && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Kiểu thiệp:' : 'Card style:'}
                </span>
                {(
                  [
                    { id: 'classic' as ForumCardTheme, label: lang === 'vi' ? 'Viền đôi cổ điển' : 'Classic' },
                    { id: 'paper' as ForumCardTheme, label: lang === 'vi' ? 'Giấy ngà ấm' : 'Warm paper' },
                    { id: 'ink' as ForumCardTheme, label: lang === 'vi' ? 'Mực đen tối giản' : 'Minimal ink' },
                  ]
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setCardTheme(t.id)}
                    className={`px-3 py-1.5 rounded-lg border transition-colors ${
                      cardTheme === t.id
                        ? 'border-[#111111] bg-[#111111] text-white dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#111111]'
                        : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:border-[#888888]'
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>
            )}

            <textarea
              rows={mode === 'letter' ? 5 : 3}
              maxLength={FIELD_LIMITS.forumBody}
              className={inputCls}
              placeholder={
                mode === 'card'
                  ? lang === 'vi'
                    ? 'Viết lời chúc hoặc tâm tư trên tấm thiệp…'
                    : 'Write your card message…'
                  : mode === 'letter'
                  ? lang === 'vi'
                    ? 'Viết những dòng thư bạn muốn gửi đến Admin…'
                    : 'Write your letter to the Admin…'
                  : lang === 'vi'
                  ? 'Hôm nay bạn muốn chia sẻ điều gì?'
                  : 'What would you like to share today?'
              }
              value={content}
              onChange={(e) => setContent(e.target.value)}
            />

            {/* Image attachment row */}
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center gap-2.5">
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
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] hover:bg-[#EAEAEA] dark:hover:bg-[#222222] transition-colors"
                >
                  <ImagePlus className="w-3.5 h-3.5" />
                  <span>
                    {compressing
                      ? lang === 'vi'
                        ? 'Đang nén ảnh…'
                        : 'Processing…'
                      : lang === 'vi'
                      ? 'Chọn ảnh từ máy'
                      : 'Upload photo'}
                  </span>
                </button>
                <span className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'hoặc dán link ảnh:' : 'or image URL:'}
                </span>
                <input
                  className={`${inputCls} flex-1 min-w-[200px]`}
                  maxLength={FIELD_LIMITS.url}
                  placeholder="https://... (hoặc link Google Drive)"
                  value={imageUrl}
                  onChange={(e) => {
                    setImageUrl(e.target.value);
                    if (e.target.value) setImageData('');
                  }}
                />
              </div>

              {(imageData || imageUrl.trim()) && (
                <div className="relative inline-block">
                  <ResilientImage
                    src={imageData || imageUrl.trim()}
                    fallbackSrc={LOCAL_IMAGES.homeStillLife}
                    alt="Preview"
                    className="h-28 w-auto max-w-[240px] object-cover rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
                  />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => {
                      setImageData('');
                      setImageUrl('');
                    }}
                    className="absolute -top-2 -right-2 w-6 h-6 rounded-full bg-[#111111] text-white dark:bg-[#F5F5F5] dark:text-[#111111] flex items-center justify-center"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
              <div>
                {(mode === 'card' || mode === 'letter') && (
                  <label className="inline-flex items-center gap-2 text-xs text-[#666666] dark:text-[#A0A0A0] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isPrivateToAdmin}
                      onChange={(e) => setIsPrivateToAdmin(e.target.checked)}
                    />
                    <Lock className="w-3 h-3" />
                    <span>
                      {lang === 'vi'
                        ? 'Gửi riêng (chỉ Admin xem được)'
                        : 'Private (Admin only)'}
                    </span>
                  </label>
                )}
              </div>
              <button
                type="submit"
                disabled={submitting || compressing}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <Send className="w-3.5 h-3.5" />
                <span>
                  {submitting
                    ? lang === 'vi'
                      ? 'Đang gửi…'
                      : 'Sending…'
                    : mode === 'letter' && isPrivateToAdmin
                    ? lang === 'vi'
                      ? 'Gửi thư đến Admin'
                      : 'Send private letter'
                    : mode === 'card'
                    ? lang === 'vi'
                      ? 'Gửi thiệp'
                      : 'Send card'
                    : lang === 'vi'
                    ? 'Đăng bài'
                    : 'Publish post'}
                </span>
              </button>
            </div>
          </form>
        )}
      </section>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-4">
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: 'all', label: lang === 'vi' ? 'Tất cả' : 'All' },
              { id: 'post', label: modeLabels.post },
              { id: 'card', label: modeLabels.card },
              { id: 'letter', label: modeLabels.letter },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilterType(tab.id)}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-xl border transition-colors ${
                filterType === tab.id
                  ? 'border-[#111111] bg-[#111111] text-[#FFFFFF] dark:border-[#F5F5F5] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        <span className="text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
          {filteredPosts.length} {lang === 'vi' ? 'bài' : 'entries'}
        </span>
      </div>

      {/* Feed */}
      {loading ? (
        <div className="py-12 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
          {lang === 'vi' ? 'Đang tải diễn đàn…' : 'Loading forum…'}
        </div>
      ) : filteredPosts.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#DCDCDC] dark:border-[#323232] py-14 px-6 text-center space-y-2">
          <p className="font-editorial text-2xl text-[#111111] dark:text-[#F5F5F5]">
            {filterType === 'letter' && !isAdmin
              ? lang === 'vi'
                ? 'Chưa có bức thư công khai nào'
                : 'No public letters yet'
              : lang === 'vi'
              ? 'Chưa có bài đăng nào ở mục này'
              : 'Nothing shared here yet'}
          </p>
          <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
            {filterType === 'letter' && !isAdmin
              ? lang === 'vi'
                ? 'Những bức thư gửi riêng cho Admin sẽ được bảo mật và chỉ Admin đọc được.'
                : 'Private letters sent to Admin are hidden from other visitors.'
              : lang === 'vi'
              ? 'Hãy là người đầu tiên đăng bài, gửi ảnh hoặc viết một tấm thiệp nhé!'
              : 'Be the first to share a note, photo, or card!'}
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {filteredPosts.map((post) => {
            const postComments = commentsByPost.get(post.id) || [];
            const isCommentsOpen = openComments[post.id] ?? postComments.length > 0;
            const draft = getDraft(post.id);
            const ink = isInkCard(post);
            const mutedText = ink ? 'opacity-70' : 'text-[#777777] dark:text-[#A0A0A0]';
            const imgSrc = post.imageData || post.imageUrl || '';

            return (
              <article
                key={post.id}
                className={`rounded-2xl p-5 sm:p-7 space-y-4 editorial-shadow transition-opacity ${getCardContainerClass(
                  post
                )} ${!post.isVisible ? 'opacity-65' : ''}`}
              >
                {/* Meta & Admin actions */}
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono">
                      <span
                        className={`inline-flex items-center gap-1 uppercase tracking-[0.1em] ${mutedText}`}
                      >
                        {post.postType === 'card' && <Sparkles className="w-3 h-3" />}
                        {post.postType === 'letter' && <Mail className="w-3 h-3" />}
                        {post.postType === 'post' && <MessageSquare className="w-3 h-3" />}
                        {modeLabels[post.postType]}
                      </span>
                      {post.isPinned && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-current opacity-85">
                          <Pin className="w-2.5 h-2.5" /> Ghim
                        </span>
                      )}
                      {post.isPrivateToAdmin && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded border border-current opacity-85">
                          <Lock className="w-2.5 h-2.5" /> Riêng cho Admin
                        </span>
                      )}
                      {!post.isVisible && (
                        <span className="inline-flex items-center gap-1 text-[10px] uppercase tracking-wider px-1.5 py-0.5 rounded bg-[#EAEAEA] dark:bg-[#2B2B2B] text-[#555555] dark:text-[#CCCCCC]">
                          <EyeOff className="w-2.5 h-2.5" /> Đã ẩn
                        </span>
                      )}
                    </div>
                    <p className={`text-xs ${mutedText}`}>
                      <strong className={ink ? 'font-semibold' : 'text-[#111111] dark:text-[#F5F5F5] font-medium'}>
                        {post.displayName}
                      </strong>
                      {post.isAnonymous && ' · Ẩn danh'} · {formatTimestamp(post.createdAt, lang)}
                    </p>
                  </div>

                  {isAdmin && (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditPost(post)}
                        title="Chỉnh sửa bài đăng"
                        className={`p-1.5 rounded-lg border transition-colors ${
                          ink
                            ? 'border-white/30 hover:bg-white/15 dark:border-black/30 dark:hover:bg-black/10'
                            : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePostPin(post)}
                        title={post.isPinned ? 'Bỏ ghim' : 'Ghim bài'}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          ink
                            ? 'border-white/30 hover:bg-white/15 dark:border-black/30 dark:hover:bg-black/10'
                            : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Pin className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleTogglePostVisible(post)}
                        title={post.isVisible ? 'Ẩn bài đăng' : 'Hiện bài đăng'}
                        className={`p-1.5 rounded-lg border transition-colors ${
                          ink
                            ? 'border-white/30 hover:bg-white/15 dark:border-black/30 dark:hover:bg-black/10'
                            : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
                        }`}
                      >
                        {post.isVisible ? (
                          <EyeOff className="w-3.5 h-3.5" />
                        ) : (
                          <Eye className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeletePost(post.id)}
                        title="Xóa bài đăng"
                        className={`inline-flex items-center gap-1 px-2 py-1.5 text-[11px] rounded-lg border transition-colors ${
                          confirmDeletePostId === post.id
                            ? 'bg-red-600 text-white border-red-600'
                            : ink
                            ? 'border-white/30 hover:bg-white/15 dark:border-black/30 dark:hover:bg-black/10'
                            : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
                        }`}
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        {confirmDeletePostId === post.id && <span>Xác nhận</span>}
                      </button>
                    </div>
                  )}
                </div>

                {/* Title */}
                {post.title && (
                  <h3
                    className={`font-editorial leading-snug ${
                      post.postType === 'card' ? 'text-2xl sm:text-3xl text-center' : 'text-2xl'
                    }`}
                  >
                    {post.title}
                  </h3>
                )}

                {/* Body */}
                {post.content && (
                  <p
                    className={`text-sm sm:text-[15px] leading-relaxed whitespace-pre-line ${
                      post.postType === 'card' ? 'text-center italic max-w-[60ch] mx-auto' : ''
                    }`}
                  >
                    {post.content}
                  </p>
                )}

                {/* Attached Image */}
                {imgSrc && (
                  <div className={post.postType === 'card' ? 'flex justify-center' : ''}>
                    <button
                      type="button"
                      onClick={() => setLightboxUrl(imgSrc)}
                      className="block rounded-xl overflow-hidden border border-[#E5E5E5]/60 dark:border-[#2B2B2B]/60 hover:opacity-95 transition-opacity"
                    >
                      <ResilientImage
                        src={imgSrc}
                        fallbackSrc={LOCAL_IMAGES.homeStillLife}
                        alt={post.title || post.displayName}
                        className="max-h-[420px] w-auto object-cover"
                      />
                    </button>
                  </div>
                )}

                {/* Footer / Comments toggle */}
                <div
                  className={`pt-3 border-t flex items-center justify-between ${
                    ink ? 'border-white/20 dark:border-black/15' : 'border-[#E5E5E5] dark:border-[#2B2B2B]'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() =>
                      setOpenComments((prev) => ({ ...prev, [post.id]: !isCommentsOpen }))
                    }
                    className={`inline-flex items-center gap-1.5 text-xs font-medium hover:opacity-75 transition-opacity ${mutedText}`}
                  >
                    <MessageSquare className="w-3.5 h-3.5" />
                    <span>
                      {postComments.length}{' '}
                      {lang === 'vi' ? 'bình luận' : 'comments'}
                    </span>
                  </button>
                </div>

                {/* Comments Thread */}
                {isCommentsOpen && (
                  <div
                    className={`space-y-3 pt-2 ${
                      ink ? 'text-[#FFFFFF] dark:text-[#111111]' : ''
                    }`}
                  >
                    {postComments.length > 0 && (
                      <div className="space-y-2.5">
                        {postComments.map((cmt) => (
                          <div
                            key={cmt.id}
                            className={`rounded-xl px-4 py-3 text-xs space-y-1 border ${
                              ink
                                ? 'bg-white/10 border-white/15 dark:bg-black/5 dark:border-black/10'
                                : 'bg-[#F5F5F5] dark:bg-[#0A0A0A] border-[#E5E5E5] dark:border-[#2B2B2B]'
                            } ${!cmt.isVisible ? 'opacity-60' : ''}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-medium">{cmt.displayName}</span>
                                <span className={mutedText}>
                                  · {formatTimestamp(cmt.createdAt, lang)}
                                </span>
                                {!cmt.isVisible && (
                                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-[#EAEAEA] dark:bg-[#2B2B2B] text-[#555555] dark:text-[#CCCCCC]">
                                    Đã ẩn
                                  </span>
                                )}
                              </div>
                              {isAdmin && (
                                <div className="flex items-center gap-1 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => openEditComment(cmt)}
                                    title="Sửa bình luận"
                                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleToggleCommentVisible(cmt)}
                                    title={cmt.isVisible ? 'Ẩn bình luận' : 'Hiện bình luận'}
                                    className="p-1 rounded hover:bg-black/10 dark:hover:bg-white/10"
                                  >
                                    {cmt.isVisible ? (
                                      <EyeOff className="w-3 h-3" />
                                    ) : (
                                      <Eye className="w-3 h-3" />
                                    )}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteComment(cmt.id)}
                                    title="Xóa bình luận"
                                    className={`inline-flex items-center gap-0.5 px-1.5 py-1 rounded ${
                                      confirmDeleteCommentId === cmt.id
                                        ? 'bg-red-600 text-white'
                                        : 'hover:bg-black/10 dark:hover:bg-white/10'
                                    }`}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    {confirmDeleteCommentId === cmt.id && <span>Xóa?</span>}
                                  </button>
                                </div>
                              )}
                            </div>
                            <p className="text-sm leading-relaxed whitespace-pre-line">
                              {cmt.content}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}

                    {/* New comment form */}
                    {(allowForum || isAdmin) && (
                      <form
                        onSubmit={(e) => handleAddComment(e, post.id)}
                        className="space-y-2 pt-1"
                      >
                        <div className="flex flex-wrap items-center gap-2">
                          <input
                            className={`px-3 py-2 text-xs rounded-xl border flex-1 min-w-[140px] max-w-[240px] focus:outline-none ${
                              ink
                                ? 'bg-white/10 border-white/25 text-white placeholder:text-white/55 dark:bg-black/5 dark:border-black/20 dark:text-[#111111] dark:placeholder:text-black/45'
                                : 'bg-[#FFFFFF] dark:bg-[#0A0A0A] border-[#E5E5E5] dark:border-[#2B2B2B]'
                            }`}
                            maxLength={FIELD_LIMITS.forumName}
                            disabled={draft.isAnon}
                            placeholder={
                              draft.isAnon
                                ? lang === 'vi'
                                  ? 'Ẩn danh'
                                  : 'Anonymous'
                                : lang === 'vi'
                                ? 'Tên của bạn (trống = Ẩn danh)'
                                : 'Your name'
                            }
                            value={draft.isAnon ? '' : draft.name}
                            onChange={(e) => setDraft(post.id, { name: e.target.value })}
                          />
                          <label className={`inline-flex items-center gap-1.5 text-xs cursor-pointer ${mutedText}`}>
                            <input
                              type="checkbox"
                              checked={draft.isAnon}
                              onChange={(e) => setDraft(post.id, { isAnon: e.target.checked })}
                            />
                            <span>{lang === 'vi' ? 'Ẩn danh' : 'Anonymous'}</span>
                          </label>
                        </div>
                        <div className="flex items-center gap-2">
                          <input
                            className={`px-3.5 py-2 text-xs rounded-xl border flex-1 focus:outline-none ${
                              ink
                                ? 'bg-white/10 border-white/25 text-white placeholder:text-white/55 dark:bg-black/5 dark:border-black/20 dark:text-[#111111] dark:placeholder:text-black/45'
                                : 'bg-[#FFFFFF] dark:bg-[#0A0A0A] border-[#E5E5E5] dark:border-[#2B2B2B]'
                            }`}
                            maxLength={FIELD_LIMITS.forumCommentBody}
                            placeholder={
                              lang === 'vi' ? 'Viết bình luận…' : 'Write a comment…'
                            }
                            value={draft.content}
                            onChange={(e) => setDraft(post.id, { content: e.target.value })}
                          />
                          <button
                            type="submit"
                            disabled={draft.busy || !draft.content.trim()}
                            className={`inline-flex items-center gap-1 px-4 py-2 text-xs font-medium rounded-xl disabled:opacity-50 ${
                              ink
                                ? 'bg-white text-[#111111] dark:bg-[#111111] dark:text-white'
                                : 'bg-[#111111] text-white dark:bg-[#F5F5F5] dark:text-[#111111]'
                            }`}
                          >
                            <Send className="w-3 h-3" />
                            <span>{lang === 'vi' ? 'Gửi' : 'Send'}</span>
                          </button>
                        </div>
                      </form>
                    )}
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Lightbox */}
      {lightboxUrl && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setLightboxUrl(null)}
        >
          <button
            type="button"
            aria-label="Close"
            onClick={() => setLightboxUrl(null)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25"
          >
            <X className="w-5 h-5" />
          </button>
          <img
            src={lightboxUrl}
            alt="Full view"
            className="max-h-[88vh] max-w-[92vw] object-contain rounded-xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      )}

      {/* Admin Edit Post Modal */}
      {editingPost && editingPostDraft && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingPost(null)}
        >
          <form
            onSubmit={handleSavePostEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#111111] p-6 space-y-4 editorial-shadow"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl">Chỉnh sửa bài đăng</h3>
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#222222]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Chế độ</label>
                <select
                  className={inputCls}
                  value={editingPostDraft.postType}
                  onChange={(e) =>
                    setEditingPostDraft({
                      ...editingPostDraft,
                      postType: e.target.value as ForumPostType,
                    })
                  }
                >
                  <option value="post">Đăng bài</option>
                  <option value="card">Viết thiệp</option>
                  <option value="letter">Thư gửi Admin</option>
                </select>
              </div>
              <div>
                <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Tên hiển thị</label>
                <input
                  className={inputCls}
                  disabled={editingPostDraft.isAnonymous}
                  maxLength={FIELD_LIMITS.forumName}
                  value={editingPostDraft.isAnonymous ? 'Ẩn danh' : editingPostDraft.displayName}
                  onChange={(e) =>
                    setEditingPostDraft({ ...editingPostDraft, displayName: e.target.value })
                  }
                />
              </div>
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Tiêu đề</label>
              <input
                className={inputCls}
                maxLength={FIELD_LIMITS.forumTitle}
                value={editingPostDraft.title}
                onChange={(e) => setEditingPostDraft({ ...editingPostDraft, title: e.target.value })}
              />
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Nội dung</label>
              <textarea
                rows={4}
                className={inputCls}
                maxLength={FIELD_LIMITS.forumBody}
                value={editingPostDraft.content}
                onChange={(e) =>
                  setEditingPostDraft({ ...editingPostDraft, content: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Link ảnh (tùy chọn)</label>
              <input
                className={inputCls}
                maxLength={FIELD_LIMITS.url}
                placeholder="https://..."
                value={editingPostDraft.imageUrl}
                onChange={(e) =>
                  setEditingPostDraft({ ...editingPostDraft, imageUrl: e.target.value })
                }
              />
            </div>

            <div className="flex flex-wrap gap-4 text-xs">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPostDraft.isAnonymous}
                  onChange={(e) =>
                    setEditingPostDraft({ ...editingPostDraft, isAnonymous: e.target.checked })
                  }
                />
                <span>Ẩn danh</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPostDraft.isVisible}
                  onChange={(e) =>
                    setEditingPostDraft({ ...editingPostDraft, isVisible: e.target.checked })
                  }
                />
                <span>Hiển thị</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPostDraft.isPinned}
                  onChange={(e) =>
                    setEditingPostDraft({ ...editingPostDraft, isPinned: e.target.checked })
                  }
                />
                <span>Ghim lên đầu</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingPostDraft.isPrivateToAdmin}
                  onChange={(e) =>
                    setEditingPostDraft({
                      ...editingPostDraft,
                      isPrivateToAdmin: e.target.checked,
                    })
                  }
                />
                <span>Riêng cho Admin</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
              <button
                type="button"
                onClick={() => setEditingPost(null)}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingPostEdit}
                className="px-5 py-2 text-xs font-medium rounded-xl bg-[#111111] text-white dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
              >
                {savingPostEdit ? 'Đang lưu…' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Admin Edit Comment Modal */}
      {editingComment && editingCommentDraft && (
        <div
          className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setEditingComment(null)}
        >
          <form
            onSubmit={handleSaveCommentEdit}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#111111] p-6 space-y-4 editorial-shadow"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-editorial text-2xl">Chỉnh sửa bình luận</h3>
              <button
                type="button"
                onClick={() => setEditingComment(null)}
                className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#222222]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Tên hiển thị</label>
              <input
                className={inputCls}
                disabled={editingCommentDraft.isAnonymous}
                maxLength={FIELD_LIMITS.forumName}
                value={editingCommentDraft.isAnonymous ? 'Ẩn danh' : editingCommentDraft.displayName}
                onChange={(e) =>
                  setEditingCommentDraft({ ...editingCommentDraft, displayName: e.target.value })
                }
              />
            </div>

            <div>
              <label className="block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1">Nội dung</label>
              <textarea
                rows={3}
                className={inputCls}
                maxLength={FIELD_LIMITS.forumCommentBody}
                value={editingCommentDraft.content}
                onChange={(e) =>
                  setEditingCommentDraft({ ...editingCommentDraft, content: e.target.value })
                }
              />
            </div>

            <div className="flex items-center gap-4 text-xs">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingCommentDraft.isAnonymous}
                  onChange={(e) =>
                    setEditingCommentDraft({
                      ...editingCommentDraft,
                      isAnonymous: e.target.checked,
                    })
                  }
                />
                <span>Ẩn danh</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={editingCommentDraft.isVisible}
                  onChange={(e) =>
                    setEditingCommentDraft({
                      ...editingCommentDraft,
                      isVisible: e.target.checked,
                    })
                  }
                />
                <span>Hiển thị</span>
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
              <button
                type="button"
                onClick={() => setEditingComment(null)}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={savingCommentEdit}
                className="px-5 py-2 text-xs font-medium rounded-xl bg-[#111111] text-white dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
              >
                {savingCommentEdit ? 'Đang lưu…' : 'Lưu thay đổi'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
