import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  Grid,
  Heart,
  List,
  Lock,
  Pin,
  Plus,
  Search,
  Share2,
  Trash2,
  X,
} from 'lucide-react';
import { CommentItem, JournalPost, Language, SiteConfig } from '../types';
import { LOCAL_IMAGES } from '../data/defaults';
import { getLabel } from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';
import {
  addComment,
  deleteComment,
  fetchComments,
  incrementPostView,
  togglePostLike,
} from '../lib/store';

interface JournalPageProps {
  config: SiteConfig;
  posts: JournalPost[];
  lang: Language;
  isAdmin: boolean;
  initialOpenPost: JournalPost | null;
  onClearInitialPost: () => void;
  onToast: (msg: string) => void;
  onPostsChange: (updater: (prev: JournalPost[]) => JournalPost[]) => void;
  onQuickEdit: (target: QuickEditTarget) => void;
}

const LIKES_KEY = 'babjxoxo_liked_posts_v1';
const SAVES_KEY = 'babjxoxo_saved_posts_v1';

export function JournalPage({
  config,
  posts,
  lang,
  isAdmin,
  initialOpenPost,
  onClearInitialPost,
  onToast,
  onPostsChange,
  onQuickEdit,
}: JournalPageProps) {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('all');
  const [tagFilter, setTagFilter] = useState('');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'popular'>('newest');
  const [viewMode, setViewMode] = useState<'grid' | 'list'>('grid');
  const [onlySaved, setOnlySaved] = useState(false);

  const [likedIds, setLikedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(LIKES_KEY) || '[]');
    } catch {
      return [];
    }
  });
  const [savedIds, setSavedIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVES_KEY) || '[]');
    } catch {
      return [];
    }
  });

  const [activePost, setActivePost] = useState<JournalPost | null>(initialOpenPost);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loadingComments, setLoadingComments] = useState(false);
  const [commentName, setCommentName] = useState('');
  const [commentBody, setCommentBody] = useState('');
  const [submittingComment, setSubmittingComment] = useState(false);

  useEffect(() => {
    if (initialOpenPost) {
      openPost(initialOpenPost);
      onClearInitialPost();
    }
  }, [initialOpenPost]);

  useEffect(() => {
    if (!activePost) return;
    const updated = posts.find((p) => p.id === activePost.id);
    if (updated && updated !== activePost) {
      setActivePost(updated);
    }
  }, [posts, activePost]);

  useEffect(() => {
    localStorage.setItem(LIKES_KEY, JSON.stringify(likedIds));
  }, [likedIds]);

  useEffect(() => {
    localStorage.setItem(SAVES_KEY, JSON.stringify(savedIds));
  }, [savedIds]);

  const categories = useMemo(() => {
    const s = new Set<string>();
    posts.forEach((p) => s.add(p.category));
    return Array.from(s);
  }, [posts]);

  const tags = useMemo(() => {
    const s = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => s.add(t)));
    return Array.from(s);
  }, [posts]);

  const filteredPosts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = posts.filter((p) => {
      if (!isAdmin && !p.isPublic) return false;
      if (category !== 'all' && p.category !== category) return false;
      if (tagFilter && !p.tags.includes(tagFilter)) return false;
      if (onlySaved && !savedIds.includes(p.id)) return false;
      if (q) {
        const hay = `${p.title} ${p.excerpt || ''} ${p.content} ${p.category} ${p.tags.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (Number(b.isPinned) !== Number(a.isPinned)) return Number(b.isPinned) - Number(a.isPinned);
      if (sortOrder === 'popular') return b.likesCount - a.likesCount;
      if (sortOrder === 'oldest') return a.dateStr.localeCompare(b.dateStr);
      return b.dateStr.localeCompare(a.dateStr);
    });
    return list;
  }, [posts, isAdmin, category, tagFilter, onlySaved, savedIds, search, sortOrder]);

  const openPost = async (post: JournalPost) => {
    setActivePost(post);
    setLoadingComments(true);
    incrementPostView(post.id);
    onPostsChange((prev) =>
      prev.map((p) => (p.id === post.id ? { ...p, viewsCount: p.viewsCount + 1 } : p))
    );
    const list = await fetchComments(post.id);
    setComments(list);
    setLoadingComments(false);
  };

  const handleLike = async (post: JournalPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const already = likedIds.includes(post.id);
    const delta: 1 | -1 = already ? -1 : 1;
    setLikedIds((prev) => (already ? prev.filter((id) => id !== post.id) : [...prev, post.id]));
    onPostsChange((prev) =>
      prev.map((p) =>
        p.id === post.id ? { ...p, likesCount: Math.max(0, p.likesCount + delta) } : p
      )
    );
    if (activePost?.id === post.id) {
      setActivePost({ ...activePost, likesCount: Math.max(0, activePost.likesCount + delta) });
    }
    await togglePostLike(post.id, delta);
  };

  const handleSave = (post: JournalPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const already = savedIds.includes(post.id);
    setSavedIds((prev) => (already ? prev.filter((id) => id !== post.id) : [...prev, post.id]));
    onToast(
      already
        ? lang === 'vi' ? 'Đã bỏ lưu bài viết.' : 'Removed from saved.'
        : lang === 'vi' ? 'Đã lưu bài viết yêu thích.' : 'Saved to favorites.'
    );
  };

  const handleShare = async (post: JournalPost, e?: React.MouseEvent) => {
    e?.stopPropagation();
    const url = `${window.location.origin}${window.location.pathname}#journal-${post.id}`;
    try {
      await navigator.clipboard.writeText(url);
      onToast(lang === 'vi' ? 'Đã sao chép đường dẫn bài viết!' : 'Post link copied!');
    } catch {
      onToast(url);
    }
  };

  const handleCommentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activePost || !commentName.trim() || !commentBody.trim()) return;
    setSubmittingComment(true);
    try {
      const created = await addComment(activePost.id, commentName, commentBody);
      setComments((prev) => [created, ...prev]);
      setCommentName('');
      setCommentBody('');
      onToast(lang === 'vi' ? 'Đã gửi bình luận.' : 'Comment posted.');
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Không thể gửi bình luận lúc này (hãy khởi tạo dữ liệu trong Admin nếu mới cài đặt).'
          : 'Could not post comment right now.'
      );
    } finally {
      setSubmittingComment(false);
    }
  };

  const handleDeleteComment = async (id: string) => {
    try {
      await deleteComment(id);
      setComments((prev) => prev.filter((c) => c.id !== id));
      onToast(lang === 'vi' ? 'Đã xóa bình luận.' : 'Comment deleted.');
    } catch {
      onToast(lang === 'vi' ? 'Xóa bình luận thất bại.' : 'Failed to delete comment.');
    }
  };

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span>{getLabel(config, 'journal.eyebrow', lang, 'Nhật ký cá nhân', 'Personal Journal')}</span>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tag tiêu đề trang' : 'Edit page tag'}
                onClick={() => onQuickEdit({ kind: 'labels', group: 'sectionHeaders' })}
                className="w-6 h-6"
              />
            )}
          </div>
          <div className="flex items-center gap-3">
            <h1 className="font-editorial text-4xl sm:text-5xl">
              {config.journalSectionName || (lang === 'vi' ? 'Nhật ký' : 'Journal')}
            </h1>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Sửa tên & mô tả khu nhật ký' : 'Edit section title'}
                onClick={() => onQuickEdit({ kind: 'site', focus: 'journal' })}
              />
            )}
          </div>
          <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[62ch]">
            {config.journalSectionDesc}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onQuickEdit({ kind: 'post', item: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Đăng bài viết' : 'New post'}</span>
          </button>
        )}
      </div>

      {/* Controls Bar */}
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-4 h-4 text-[#777777] dark:text-[#A0A0A0] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder={lang === 'vi' ? 'Tìm tiêu đề hoặc nội dung…' : 'Search title or content…'}
              className="w-full pl-10 pr-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
            />
          </div>

          <select
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value as 'newest' | 'oldest' | 'popular')}
            className="px-3.5 py-2.5 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515]"
          >
            <option value="newest">{lang === 'vi' ? 'Mới nhất' : 'Newest'}</option>
            <option value="oldest">{lang === 'vi' ? 'Cũ nhất' : 'Oldest'}</option>
            <option value="popular">{lang === 'vi' ? 'Yêu thích nhất' : 'Most liked'}</option>
          </select>

          <button
            onClick={() => setOnlySaved((s) => !s)}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 text-xs font-medium rounded-xl border transition-colors ${
              onlySaved
                ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                : 'border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
            }`}
          >
            <Bookmark className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Đã lưu' : 'Saved'}</span>
          </button>

          <div className="flex items-center p-1 rounded-xl bg-[#F5F5F5] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B]">
            <button
              onClick={() => setViewMode('grid')}
              aria-label="Grid view"
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'grid'
                  ? 'bg-[#FFFFFF] dark:bg-[#2B2B2B] text-[#111111] dark:text-[#F5F5F5]'
                  : 'text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
            <button
              onClick={() => setViewMode('list')}
              aria-label="List view"
              className={`p-1.5 rounded-lg transition-colors ${
                viewMode === 'list'
                  ? 'bg-[#FFFFFF] dark:bg-[#2B2B2B] text-[#111111] dark:text-[#F5F5F5]'
                  : 'text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              <List className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Category & Tag Filters */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setCategory('all')}
              className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                category === 'all'
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              {lang === 'vi' ? 'Tất cả' : 'All'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setCategory(cat)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                  category === cat
                    ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                    : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0]'
                }`}
              >
                {cat}
              </button>
            ))}
            {isAdmin && categories.length > 0 && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tên tag danh mục' : 'Rename categories'}
                onClick={() =>
                  onQuickEdit({
                    kind: 'tagRename',
                    scope: 'journalCategory',
                    currentValue: category !== 'all' ? category : categories[0] || '',
                    allValues: categories,
                  })
                }
              />
            )}
          </div>

          {tags.length > 0 && (
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#777777] dark:text-[#A0A0A0]">
              {tags.slice(0, 8).map((tag) => (
                <button
                  key={tag}
                  onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                  className={`hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors ${
                    tagFilter === tag ? 'underline font-semibold text-[#111111] dark:text-[#F5F5F5]' : ''
                  }`}
                >
                  #{tag}
                </button>
              ))}
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Đổi tên / gỡ #tag' : 'Rename #tags'}
                  onClick={() =>
                    onQuickEdit({
                      kind: 'tagRename',
                      scope: 'journalTag',
                      currentValue: tagFilter || tags[0] || '',
                      allValues: tags,
                    })
                  }
                  className="w-6 h-6"
                />
              )}
            </div>
          )}
        </div>
      </div>

      {/* Posts Display */}
      {filteredPosts.length === 0 ? (
        <div className="py-20 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
          {lang === 'vi' ? 'Chưa có bài viết nào phù hợp.' : 'No matching journal entries.'}
        </div>
      ) : viewMode === 'grid' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post) => {
            const isLiked = likedIds.includes(post.id);
            const isSaved = savedIds.includes(post.id);
            return (
              <article
                key={post.id}
                onClick={() => openPost(post)}
                className="group cursor-pointer rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
              >
                <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                  <ResilientImage
                    src={post.imageUrl}
                    fallbackSrc={LOCAL_IMAGES.journalCafe}
                    alt={post.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {isAdmin && (
                    <PencilButton
                      variant="overlay"
                      label={lang === 'vi' ? 'Sửa ảnh / bài viết' : 'Edit post'}
                      onClick={() => onQuickEdit({ kind: 'post', item: post })}
                      className="absolute top-3 right-3 z-10"
                    />
                  )}
                </div>
                <div className="p-5 flex-1 flex flex-col gap-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                    <span className="truncate">
                      {post.category} · {post.dateStr}
                    </span>
                    <span className="inline-flex items-center gap-1.5 shrink-0">
                      {post.isPinned && <Pin className="w-3 h-3" />}
                      {!post.isPublic && <Lock className="w-3 h-3" />}
                      {isAdmin && (
                        <PencilButton
                          variant="inline"
                          label={lang === 'vi' ? 'Sửa tag / tiêu đề' : 'Edit post'}
                          onClick={() => onQuickEdit({ kind: 'post', item: post })}
                          className="w-6 h-6"
                        />
                      )}
                    </span>
                  </div>
                  <h2 className="font-editorial text-2xl leading-snug group-hover:opacity-75 transition-opacity">
                    {post.title}
                  </h2>
                  <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2 leading-relaxed flex-1">
                    {post.excerpt || post.content}
                  </p>
                  {post.tags.length > 0 && (
                    <p className="text-[11px] text-[#777777] dark:text-[#A0A0A0]">
                      {post.tags.map((t) => `#${t}`).join(' · ')}
                    </p>
                  )}
                  <div className="pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <button
                        onClick={(e) => handleLike(post, e)}
                        className="inline-flex items-center gap-1 text-xs font-mono tabular-nums text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                      >
                        <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-current text-[#111111] dark:text-[#F5F5F5]' : ''}`} />
                        {post.likesCount}
                      </button>
                      <span className="text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                        {post.viewsCount} views
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => handleSave(post, e)}
                        aria-label="Save post"
                        className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                      >
                        <Bookmark className={`w-3.5 h-3.5 ${isSaved ? 'fill-current text-[#111111] dark:text-[#F5F5F5]' : ''}`} />
                      </button>
                      <button
                        onClick={(e) => handleShare(post, e)}
                        aria-label="Share post"
                        className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                      >
                        <Share2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <div className="divide-y divide-[#E5E5E5] dark:divide-[#2B2B2B] border-y border-[#E5E5E5] dark:border-[#2B2B2B]">
          {filteredPosts.map((post) => (
            <div
              key={post.id}
              role="button"
              tabIndex={0}
              onClick={() => openPost(post)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openPost(post);
                }
              }}
              className="w-full cursor-pointer py-5 flex items-center justify-between gap-6 text-left hover:bg-[#F5F5F5] dark:hover:bg-[#151515] px-3 transition-colors"
            >
              <div className="min-w-0 space-y-1">
                <div className="text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  {post.dateStr} · {post.category}
                  {post.isPinned ? (lang === 'vi' ? ' · Ghim' : ' · Pinned') : ''}
                  {!post.isPublic ? (lang === 'vi' ? ' · Riêng tư' : ' · Private') : ''}
                </div>
                <h2 className="font-editorial text-2xl truncate">{post.title}</h2>
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-1">
                  {post.excerpt || post.content}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="hidden sm:flex items-center gap-4 text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                  <span>{post.likesCount} likes</span>
                  <span>{post.viewsCount} views</span>
                </div>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa bài viết' : 'Edit post'}
                    onClick={() => onQuickEdit({ kind: 'post', item: post })}
                  />
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Article Reader Modal */}
      {activePost && (
        <div
          className="fixed inset-0 z-[100] bg-black/55 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setActivePost(null)}
        >
          <div
            className="w-full max-w-3xl max-h-[90vh] overflow-y-auto rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] editorial-shadow"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="sticky top-0 z-10 flex items-center justify-between px-6 py-4 bg-[#FFFFFF]/92 dark:bg-[#151515]/92 backdrop-blur-md border-b border-[#E5E5E5] dark:border-[#2B2B2B]">
              <span className="text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                {activePost.category} · {activePost.dateStr}
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={(e) => handleLike(activePost, e)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                >
                  <Heart
                    className={`w-3.5 h-3.5 ${
                      likedIds.includes(activePost.id) ? 'fill-current' : ''
                    }`}
                  />
                  <span className="font-mono tabular-nums">{activePost.likesCount}</span>
                </button>
                <button
                  onClick={(e) => handleSave(activePost, e)}
                  className="p-2 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                  aria-label="Save"
                >
                  <Bookmark
                    className={`w-3.5 h-3.5 ${
                      savedIds.includes(activePost.id) ? 'fill-current' : ''
                    }`}
                  />
                </button>
                <button
                  onClick={(e) => handleShare(activePost, e)}
                  className="p-2 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                  aria-label="Share"
                >
                  <Share2 className="w-3.5 h-3.5" />
                </button>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa bài viết' : 'Edit post'}
                    onClick={() => onQuickEdit({ kind: 'post', item: activePost })}
                  />
                )}
                <button
                  onClick={() => setActivePost(null)}
                  className="p-2 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            {activePost.imageUrl && (
              <div className="relative aspect-[16/9] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                <ResilientImage
                  src={activePost.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.journalCafe}
                  alt={activePost.title}
                  className="w-full h-full object-cover"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Đổi ảnh bài viết' : 'Edit image'}
                    onClick={() => onQuickEdit({ kind: 'post', item: activePost })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
            )}

            <div className="p-6 sm:p-10 space-y-6">
              <div className="flex items-start justify-between gap-3">
                <h2 className="font-editorial text-3xl sm:text-5xl leading-tight">
                  {activePost.title}
                </h2>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa tiêu đề / nội dung' : 'Edit post'}
                    onClick={() => onQuickEdit({ kind: 'post', item: activePost })}
                    className="mt-2"
                  />
                )}
              </div>
              {activePost.tags.length > 0 && (
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                  {activePost.tags.map((t) => `#${t}`).join(' · ')}
                </p>
              )}
              <div className="text-base leading-[1.8] whitespace-pre-wrap text-[#111111]/90 dark:text-[#F5F5F5]/90">
                {activePost.content}
              </div>

              {/* Comments Section */}
              {config.allowComments && activePost.isPublic && (
                <div className="pt-8 border-t border-[#E5E5E5] dark:border-[#2B2B2B] space-y-6">
                  <h3 className="font-editorial text-2xl">
                    {lang === 'vi' ? 'Bình luận' : 'Comments'} ({comments.length})
                  </h3>

                  <form onSubmit={handleCommentSubmit} className="space-y-3">
                    <input
                      value={commentName}
                      onChange={(e) => setCommentName(e.target.value)}
                      placeholder={lang === 'vi' ? 'Tên hiển thị của bạn' : 'Your display name'}
                      maxLength={60}
                      required
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
                    />
                    <textarea
                      value={commentBody}
                      onChange={(e) => setCommentBody(e.target.value)}
                      placeholder={lang === 'vi' ? 'Để lại một lời nhắn dịu dàng…' : 'Leave a thoughtful note…'}
                      rows={3}
                      maxLength={600}
                      required
                      className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5] resize-none"
                    />
                    <button
                      type="submit"
                      disabled={submittingComment}
                      className="px-5 py-2.5 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-85 disabled:opacity-50"
                    >
                      {submittingComment
                        ? lang === 'vi' ? 'Đang gửi…' : 'Posting…'
                        : lang === 'vi' ? 'Gửi bình luận' : 'Post comment'}
                    </button>
                  </form>

                  <div className="space-y-3">
                    {loadingComments ? (
                      <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                        {lang === 'vi' ? 'Đang tải bình luận…' : 'Loading comments…'}
                      </p>
                    ) : comments.length === 0 ? (
                      <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                        {lang === 'vi' ? 'Chưa có bình luận nào. Hãy là người đầu tiên!' : 'No comments yet.'}
                      </p>
                    ) : (
                      comments.map((c) => (
                        <div
                          key={c.id}
                          className="p-4 rounded-xl bg-[#F5F5F5] dark:bg-[#0F0F0F] border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-start justify-between gap-3"
                        >
                          <div className="space-y-1">
                            <p className="text-xs font-semibold text-[#111111] dark:text-[#F5F5F5]">
                              {c.displayName}
                            </p>
                            <p className="text-sm text-[#111111]/85 dark:text-[#F5F5F5]/85 whitespace-pre-wrap">
                              {c.content}
                            </p>
                          </div>
                          {isAdmin && (
                            <button
                              onClick={() => handleDeleteComment(c.id)}
                              className="p-1.5 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                              title={lang === 'vi' ? 'Xóa bình luận' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
