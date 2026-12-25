import { useEffect, useState } from 'react';
import { Plus, Save, Trash2, X } from 'lucide-react';
import {
  AboutItem,
  Album,
  AlbumPhoto,
  AnnouncementItem,
  InterestCategory,
  InterestItem,
  JournalPost,
  MemoryItem,
  SiteConfig,
} from '../../types';
import {
  deleteAboutItem,
  deleteAlbum,
  deleteAlbumPhoto,
  deleteAnnouncement,
  deleteInterest,
  deleteJournalPost,
  deleteMemory,
  renameAboutCategory,
  renameAlbumCategory,
  renameInterestTag,
  renameJournalCategory,
  renameJournalTag,
  saveAboutItem,
  saveAlbum,
  saveAlbumPhoto,
  saveAnnouncement,
  saveInterest,
  saveJournalPost,
  saveMemory,
  saveSiteConfig,
} from '../../lib/store';
import {
  CustomLabels,
  LABEL_GROUPS,
  parseCustomLabels,
} from '../../lib/labels';
import { AdminMediaUpload } from './AdminMediaUpload';
import { ResilientImage } from '../ResilientImage';
import { LOCAL_IMAGES } from '../../data/defaults';

export type TagRenameScope =
  | 'aboutCategory'
  | 'journalCategory'
  | 'journalTag'
  | 'albumCategory'
  | 'interestTag';

export type LabelGroupKey = keyof typeof LABEL_GROUPS;

export type QuickEditTarget =
  | {
      kind: 'site';
      focus?: 'cover' | 'avatar' | 'homeImage' | 'hero' | 'journal' | 'about' | 'footer' | 'all';
    }
  | { kind: 'post'; item: JournalPost | null }
  | { kind: 'album'; item: Album | null }
  | { kind: 'photo'; item: AlbumPhoto | null; defaultAlbumId?: string; defaultFeatured?: boolean }
  | { kind: 'memory'; item: MemoryItem | null }
  | { kind: 'about'; item: AboutItem | null }
  | { kind: 'interest'; item: InterestItem | null }
  | { kind: 'announcement'; item: AnnouncementItem | null }
  | { kind: 'tagRename'; scope: TagRenameScope; currentValue: string; allValues: string[] }
  | { kind: 'labels'; group: LabelGroupKey };

interface InlineEditModalProps {
  target: QuickEditTarget | null;
  siteConfig: SiteConfig;
  albums: Album[];
  aboutItems: AboutItem[];
  journalPosts: JournalPost[];
  interests: InterestItem[];
  onClose: () => void;
  onSaved: () => Promise<void>;
  onToast: (msg: string) => void;
}

const INTEREST_OPTIONS: Array<{ value: InterestCategory; label: string }> = [
  { value: 'music', label: 'Âm nhạc' },
  { value: 'movies', label: 'Phim ảnh' },
  { value: 'books', label: 'Sách' },
  { value: 'art', label: 'Nghệ thuật' },
  { value: 'games', label: 'Trò chơi' },
  { value: 'places', label: 'Địa điểm yêu thích' },
  { value: 'curiosities', label: 'Những điều quan tâm' },
  { value: 'other', label: 'Sở thích khác' },
];

export function InlineEditModal({
  target,
  siteConfig,
  albums,
  aboutItems,
  journalPosts,
  interests,
  onClose,
  onSaved,
  onToast,
}: InlineEditModalProps) {
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const today = new Date().toISOString().slice(0, 10);
  const publicAlbums = albums.filter((a) => !a.isPasswordProtected);

  const [siteDraft, setSiteDraft] = useState<SiteConfig>(siteConfig);
  const [postDraft, setPostDraft] = useState({
    title: '',
    category: 'Nhật ký',
    tagsStr: '',
    excerpt: '',
    content: '',
    imageUrl: '',
    dateStr: today,
    isPinned: false,
    isPublic: true,
  });
  const [albumDraft, setAlbumDraft] = useState({
    title: '',
    category: 'Editorial',
    description: '',
    coverUrl: '',
    dateStr: today.slice(0, 7),
    isFeatured: false,
    isPublic: true,
    isPasswordProtected: false,
    passcode: '',
    order: 1,
  });
  const [photoDraft, setPhotoDraft] = useState({
    albumId: publicAlbums[0]?.id || albums[0]?.id || 'album-frames',
    url: '',
    caption: '',
    dateStr: today,
    isFeatured: false,
    isPublic: true,
    order: 1,
  });
  const [memDraft, setMemDraft] = useState({
    title: '',
    description: '',
    location: '',
    imageUrl: '',
    dateStr: today,
    isPinned: false,
    isPublic: true,
  });
  const [aboutDraft, setAboutDraft] = useState({
    title: '',
    category: 'Cá nhân',
    content: '',
    imageUrl: '',
    order: 1,
    isVisible: true,
    isSensitive: false,
  });
  const [intDraft, setIntDraft] = useState({
    title: '',
    subtitle: '',
    category: 'music' as InterestCategory,
    description: '',
    imageUrl: '',
    linkUrl: '',
    tagsStr: '',
    order: 1,
  });
  const [selectedOldTag, setSelectedOldTag] = useState('');
  const [newTagValue, setNewTagValue] = useState('');
  const [labelsDraft, setLabelsDraft] = useState<CustomLabels>({});
  const [annDraft, setAnnDraft] = useState({
    title: '',
    content: '',
    dateStr: today,
    expiresAtStr: '',
    isPinned: false,
    isActive: true,
  });

  useEffect(() => {
    setConfirmDelete(false);
    if (!target) return;
    if (target.kind === 'site') {
      setSiteDraft(siteConfig);
    } else if (target.kind === 'post') {
      const p = target.item;
      setPostDraft({
        title: p?.title || '',
        category: p?.category || 'Nhật ký',
        tagsStr: p ? (p.tags || []).join(', ') : '',
        excerpt: p?.excerpt || '',
        content: p?.content || '',
        imageUrl: p?.imageUrl || '',
        dateStr: p?.dateStr || today,
        isPinned: p?.isPinned ?? false,
        isPublic: p?.isPublic ?? true,
      });
    } else if (target.kind === 'album') {
      const a = target.item;
      setAlbumDraft({
        title: a?.title || '',
        category: a?.category || 'Editorial',
        description: a?.description || '',
        coverUrl: a?.coverUrl || '',
        dateStr: a?.dateStr || today.slice(0, 7),
        isFeatured: a?.isFeatured ?? false,
        isPublic: a?.isPublic ?? true,
        isPasswordProtected: a?.isPasswordProtected ?? false,
        passcode: '',
        order: a?.order ?? albums.length + 1,
      });
    } else if (target.kind === 'photo') {
      const ph = target.item;
      setPhotoDraft({
        albumId: ph?.albumId || target.defaultAlbumId || publicAlbums[0]?.id || 'album-frames',
        url: ph?.url || '',
        caption: ph?.caption || '',
        dateStr: ph?.dateStr || today,
        isFeatured: ph?.isFeatured ?? Boolean(target.defaultFeatured),
        isPublic: ph?.isPublic ?? true,
        order: ph?.order ?? 1,
      });
    } else if (target.kind === 'memory') {
      const m = target.item;
      setMemDraft({
        title: m?.title || '',
        description: m?.description || '',
        location: m?.location || '',
        imageUrl: m?.imageUrl || '',
        dateStr: m?.dateStr || today,
        isPinned: m?.isPinned ?? false,
        isPublic: m?.isPublic ?? true,
      });
    } else if (target.kind === 'about') {
      const ab = target.item;
      setAboutDraft({
        title: ab?.title || '',
        category: ab?.category || 'Cá nhân',
        content: ab?.content || '',
        imageUrl: ab?.imageUrl || '',
        order: ab?.order ?? 1,
        isVisible: ab?.isVisible ?? true,
        isSensitive: ab?.isSensitive ?? false,
      });
    } else if (target.kind === 'interest') {
      const it = target.item;
      setIntDraft({
        title: it?.title || '',
        subtitle: it?.subtitle || '',
        category: it?.category || 'music',
        description: it?.description || '',
        imageUrl: it?.imageUrl || '',
        linkUrl: it?.linkUrl || '',
        tagsStr: it ? (it.tags || []).join(', ') : '',
        order: it?.order ?? 1,
      });
    } else if (target.kind === 'announcement') {
      const an = target.item;
      setAnnDraft({
        title: an?.title || '',
        content: an?.content || '',
        dateStr: an?.dateStr || today,
        expiresAtStr: an?.expiresAtStr || '',
        isPinned: an?.isPinned ?? false,
        isActive: an?.isActive ?? true,
      });
    } else if (target.kind === 'tagRename') {
      const initial = target.currentValue || target.allValues[0] || '';
      setSelectedOldTag(initial);
      setNewTagValue(initial);
    } else if (target.kind === 'labels') {
      setSiteDraft(siteConfig);
      setLabelsDraft(parseCustomLabels(siteConfig.customLabelsJson));
    }
  }, [target, siteConfig]);

  if (!target) return null;

  const isCreating =
    target.kind !== 'site' &&
    target.kind !== 'tagRename' &&
    target.kind !== 'labels' &&
    target.item === null;

  const canDeleteTag =
    target.kind === 'tagRename' &&
    Boolean(selectedOldTag) &&
    (target.scope === 'aboutCategory' ||
      target.scope === 'journalTag' ||
      target.scope === 'interestTag');

  const headingMap: Record<QuickEditTarget['kind'], string> = {
    site:
      target.kind === 'site' && target.focus === 'footer'
        ? 'Chỉnh sửa Footer & Mạng xã hội'
        : 'Chỉnh sửa nội dung website',
    post: isCreating ? 'Đăng bài viết mới' : 'Sửa bài viết',
    album: isCreating ? 'Tạo album mới' : 'Sửa album',
    photo: isCreating ? 'Thêm ảnh mới' : 'Sửa hình ảnh',
    memory: isCreating ? 'Thêm kỷ niệm mới' : 'Sửa kỷ niệm',
    about: isCreating ? 'Thêm mục giới thiệu' : 'Sửa mục giới thiệu',
    interest: isCreating ? 'Thêm sở thích mới' : 'Sửa sở thích',
    announcement: isCreating ? 'Tạo thông báo mới' : 'Sửa thông báo',
    tagRename: 'Đổi tên / xóa tag',
    labels: target.kind === 'labels' ? LABEL_GROUPS[target.group].title : 'Đổi tên nhãn & tag',
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (target.kind === 'photo' && !photoDraft.url.trim()) {
      onToast('Vui lòng tải ảnh lên hoặc dán đường dẫn ảnh.');
      return;
    }
    setSaving(true);
    try {
      if (target.kind === 'site') {
        await saveSiteConfig(siteDraft);
      } else if (target.kind === 'post') {
        await saveJournalPost(
          {
            ...postDraft,
            tags: postDraft.tagsStr.split(',').map((t) => t.trim()).filter(Boolean),
          },
          target.item?.id
        );
      } else if (target.kind === 'album') {
        await saveAlbum(
          {
            title: albumDraft.title,
            category: albumDraft.category,
            description: albumDraft.description,
            coverUrl: albumDraft.coverUrl,
            dateStr: albumDraft.dateStr,
            isFeatured: albumDraft.isFeatured,
            isPublic: albumDraft.isPublic,
            isPasswordProtected: albumDraft.isPasswordProtected,
            order: albumDraft.order,
            passwordSalt: target.item?.passwordSalt,
          },
          target.item?.id,
          albumDraft.passcode || undefined
        );
      } else if (target.kind === 'photo') {
        await saveAlbumPhoto(
          {
            albumId: photoDraft.albumId,
            url: photoDraft.url,
            caption: photoDraft.caption,
            dateStr: photoDraft.dateStr,
            isFeatured: photoDraft.isFeatured,
            isPublic: photoDraft.isPublic,
            order: photoDraft.order,
          },
          target.item?.id
        );
      } else if (target.kind === 'memory') {
        await saveMemory(memDraft, target.item?.id);
      } else if (target.kind === 'about') {
        await saveAboutItem(aboutDraft, target.item?.id);
      } else if (target.kind === 'interest') {
        await saveInterest(
          {
            ...intDraft,
            tags: intDraft.tagsStr.split(',').map((t) => t.trim()).filter(Boolean),
          },
          target.item?.id
        );
      } else if (target.kind === 'announcement') {
        await saveAnnouncement(annDraft, target.item?.id);
      } else if (target.kind === 'tagRename') {
        if (!selectedOldTag) {
          onToast('Vui lòng chọn một tag cần đổi.');
          return;
        }
        const trimmed = newTagValue.trim();
        if (!trimmed && (target.scope === 'journalCategory' || target.scope === 'albumCategory')) {
          onToast('Tên danh mục không được để trống.');
          return;
        }
        if (target.scope === 'aboutCategory') {
          await renameAboutCategory(aboutItems, selectedOldTag, trimmed);
        } else if (target.scope === 'journalCategory') {
          await renameJournalCategory(journalPosts, selectedOldTag, trimmed);
        } else if (target.scope === 'journalTag') {
          await renameJournalTag(journalPosts, selectedOldTag, trimmed);
        } else if (target.scope === 'albumCategory') {
          await renameAlbumCategory(albums, selectedOldTag, trimmed);
        } else if (target.scope === 'interestTag') {
          await renameInterestTag(interests, selectedOldTag, trimmed);
        }
      } else if (target.kind === 'labels') {
        const maxByKey = new Map(
          LABEL_GROUPS[target.group].fields.map((f) => [f.key, f.maxLength ?? 300])
        );
        const cleaned: CustomLabels = {};
        for (const [k, v] of Object.entries(labelsDraft)) {
          const limit = maxByKey.get(k) ?? (k === 'home.noteBody' ? 1200 : 300);
          const val = (v || '').trim().slice(0, limit);
          if (val) cleaned[k] = val;
        }
        await saveSiteConfig({
          ...siteConfig,
          ...(target.group === 'homeGreeting'
            ? { greeting: siteDraft.greeting.trim().slice(0, 120) }
            : {}),
          customLabelsJson: Object.keys(cleaned).length > 0 ? JSON.stringify(cleaned) : '',
        });
      }
      await onSaved();
      onToast(isCreating ? 'Đã thêm nội dung mới!' : 'Đã lưu thay đổi!');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể lưu lúc này. Vui lòng thử lại.');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (target.kind === 'site' || target.kind === 'labels') return;
    if (target.kind === 'tagRename') {
      if (!canDeleteTag) return;
      if (!confirmDelete) {
        setConfirmDelete(true);
        return;
      }
      setDeleting(true);
      try {
        if (target.scope === 'aboutCategory') {
          await renameAboutCategory(aboutItems, selectedOldTag, '');
        } else if (target.scope === 'journalTag') {
          await renameJournalTag(journalPosts, selectedOldTag, '');
        } else if (target.scope === 'interestTag') {
          await renameInterestTag(interests, selectedOldTag, '');
        }
        await onSaved();
        onToast('Đã gỡ tag khỏi các mục liên quan.');
        onClose();
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'Không thể xóa tag.');
      } finally {
        setDeleting(false);
      }
      return;
    }
    if (!target.item) return;
    if (!confirmDelete) {
      setConfirmDelete(true);
      return;
    }
    setDeleting(true);
    try {
      const id = target.item.id;
      if (target.kind === 'post') await deleteJournalPost(id);
      else if (target.kind === 'album') await deleteAlbum(id);
      else if (target.kind === 'photo') await deleteAlbumPhoto(id);
      else if (target.kind === 'memory') await deleteMemory(id);
      else if (target.kind === 'about') await deleteAboutItem(id);
      else if (target.kind === 'interest') await deleteInterest(id);
      else if (target.kind === 'announcement') await deleteAnnouncement(id);
      await onSaved();
      onToast('Đã xóa mục này.');
      onClose();
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Không thể xóa lúc này.');
    } finally {
      setDeleting(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]';
  const labelCls = 'block text-xs text-[#777777] dark:text-[#A0A0A0] mb-1';

  return (
    <div
      className="fixed inset-0 z-[120] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg max-h-[88vh] overflow-y-auto rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] editorial-shadow"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sticky top-0 z-10 flex items-center justify-between px-5 py-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/95 dark:bg-[#151515]/95 backdrop-blur-md">
          <h2 className="font-editorial text-2xl">{headingMap[target.kind]}</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="p-2 rounded-full hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-5 space-y-4">
          {target.kind === 'site' && (
            <>
              {(target.focus === 'cover' || !target.focus || target.focus === 'hero' || target.focus === 'all') && (
                <AdminMediaUpload
                  label="Ảnh bìa"
                  value={siteDraft.coverUrl}
                  onChange={(url) => setSiteDraft({ ...siteDraft, coverUrl: url })}
                  folder="profile"
                  onToast={onToast}
                />
              )}
              {(target.focus === 'avatar' || !target.focus || target.focus === 'about' || target.focus === 'all') && (
                <AdminMediaUpload
                  label="Ảnh đại diện"
                  value={siteDraft.avatarUrl}
                  onChange={(url) => setSiteDraft({ ...siteDraft, avatarUrl: url })}
                  folder="profile"
                  onToast={onToast}
                />
              )}
              {(target.focus === 'homeImage' || !target.focus || target.focus === 'all') && (
                <AdminMediaUpload
                  label="Ảnh trang chủ"
                  value={siteDraft.homeImageUrl}
                  onChange={(url) => setSiteDraft({ ...siteDraft, homeImageUrl: url })}
                  folder="profile"
                  onToast={onToast}
                />
              )}
              {target.focus === 'journal' ? (
                <>
                  <div>
                    <label className={labelCls}>Tên khu nhật ký</label>
                    <input
                      className={inputCls}
                      value={siteDraft.journalSectionName}
                      onChange={(e) => setSiteDraft({ ...siteDraft, journalSectionName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Mô tả khu nhật ký</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={siteDraft.journalSectionDesc}
                      onChange={(e) => setSiteDraft({ ...siteDraft, journalSectionDesc: e.target.value })}
                    />
                  </div>
                </>
              ) : target.focus === 'footer' ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Tên website</label>
                      <input
                        className={inputCls}
                        value={siteDraft.siteName}
                        onChange={(e) => setSiteDraft({ ...siteDraft, siteName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Copyright</label>
                      <input
                        className={inputCls}
                        value={siteDraft.copyrightName}
                        onChange={(e) => setSiteDraft({ ...siteDraft, copyrightName: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Câu kết Footer</label>
                    <input
                      className={inputCls}
                      value={siteDraft.footerClosing}
                      onChange={(e) => setSiteDraft({ ...siteDraft, footerClosing: e.target.value })}
                    />
                  </div>
                  <div className="space-y-3 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={siteDraft.instagramVisible} onChange={(e) => setSiteDraft({ ...siteDraft, instagramVisible: e.target.checked })} />
                        Hiện Instagram
                      </label>
                      <input className={inputCls} placeholder="Link Instagram" value={siteDraft.instagramUrl} onChange={(e) => setSiteDraft({ ...siteDraft, instagramUrl: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={siteDraft.pinterestVisible} onChange={(e) => setSiteDraft({ ...siteDraft, pinterestVisible: e.target.checked })} />
                        Hiện Pinterest
                      </label>
                      <input className={inputCls} placeholder="Link Pinterest" value={siteDraft.pinterestUrl} onChange={(e) => setSiteDraft({ ...siteDraft, pinterestUrl: e.target.value })} />
                    </div>
                    <div className="space-y-1.5">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={siteDraft.discordVisible} onChange={(e) => setSiteDraft({ ...siteDraft, discordVisible: e.target.checked })} />
                        Hiện Discord
                      </label>
                      <input className={inputCls} placeholder="Link Discord" value={siteDraft.discordUrl} onChange={(e) => setSiteDraft({ ...siteDraft, discordUrl: e.target.value })} />
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Tên website</label>
                      <input
                        className={inputCls}
                        value={siteDraft.siteName}
                        onChange={(e) => setSiteDraft({ ...siteDraft, siteName: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Tiêu đề trang chủ</label>
                      <input
                        className={inputCls}
                        value={siteDraft.homeTitle}
                        onChange={(e) => setSiteDraft({ ...siteDraft, homeTitle: e.target.value })}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className={labelCls}>Lời chào</label>
                      <input
                        className={inputCls}
                        value={siteDraft.greeting}
                        onChange={(e) => setSiteDraft({ ...siteDraft, greeting: e.target.value })}
                      />
                    </div>
                    <div>
                      <label className={labelCls}>Username</label>
                      <input
                        className={inputCls}
                        value={siteDraft.username}
                        onChange={(e) => setSiteDraft({ ...siteDraft, username: e.target.value })}
                      />
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>Tên hiển thị</label>
                    <input
                      className={inputCls}
                      value={siteDraft.displayName}
                      onChange={(e) => setSiteDraft({ ...siteDraft, displayName: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Giới thiệu ngắn</label>
                    <textarea
                      rows={3}
                      className={inputCls}
                      value={siteDraft.shortIntro}
                      onChange={(e) => setSiteDraft({ ...siteDraft, shortIntro: e.target.value })}
                    />
                  </div>
                  <div>
                    <label className={labelCls}>Quote đại diện</label>
                    <input
                      className={inputCls}
                      value={siteDraft.quote}
                      onChange={(e) => setSiteDraft({ ...siteDraft, quote: e.target.value })}
                    />
                  </div>
                  <div className="flex flex-wrap gap-4 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B] text-xs">
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={siteDraft.allowComments} onChange={(e) => setSiteDraft({ ...siteDraft, allowComments: e.target.checked })} />
                      Bình luận bài viết
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input type="checkbox" checked={siteDraft.allowMessages} onChange={(e) => setSiteDraft({ ...siteDraft, allowMessages: e.target.checked })} />
                      Nhắn tin liên hệ
                    </label>
                    <label className="flex items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={siteDraft.allowMemorySubmissions !== false}
                        onChange={(e) => setSiteDraft({ ...siteDraft, allowMemorySubmissions: e.target.checked })}
                      />
                      Gửi ảnh/lời nhắn Kỷ niệm
                    </label>
                  </div>
                </>
              )}
            </>
          )}

          {target.kind === 'post' && (
            <>
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
                <ResilientImage
                  src={postDraft.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.journalCafe}
                  alt={postDraft.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
              </div>
              <AdminMediaUpload
                label="Ảnh bài viết"
                value={postDraft.imageUrl}
                onChange={(url) => setPostDraft({ ...postDraft, imageUrl: url })}
                folder="journal"
                onToast={onToast}
              />
              <div>
                <label className={labelCls}>Tiêu đề *</label>
                <input
                  required
                  className={inputCls}
                  value={postDraft.title}
                  onChange={(e) => setPostDraft({ ...postDraft, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Danh mục</label>
                  <input
                    required
                    className={inputCls}
                    value={postDraft.category}
                    onChange={(e) => setPostDraft({ ...postDraft, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Ngày đăng</label>
                  <input
                    type="date"
                    required
                    className={inputCls}
                    value={postDraft.dateStr}
                    onChange={(e) => setPostDraft({ ...postDraft, dateStr: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Tags (cách bằng dấu phẩy)</label>
                <input
                  className={inputCls}
                  value={postDraft.tagsStr}
                  onChange={(e) => setPostDraft({ ...postDraft, tagsStr: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Mô tả ngắn</label>
                <input
                  className={inputCls}
                  value={postDraft.excerpt}
                  onChange={(e) => setPostDraft({ ...postDraft, excerpt: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Nội dung *</label>
                <textarea
                  rows={5}
                  required
                  className={inputCls}
                  value={postDraft.content}
                  onChange={(e) => setPostDraft({ ...postDraft, content: e.target.value })}
                />
              </div>
              <div className="flex gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={postDraft.isPinned} onChange={(e) => setPostDraft({ ...postDraft, isPinned: e.target.checked })} />
                  Ghim nổi bật
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={postDraft.isPublic} onChange={(e) => setPostDraft({ ...postDraft, isPublic: e.target.checked })} />
                  Công khai
                </label>
              </div>
            </>
          )}

          {target.kind === 'album' && (
            <>
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
                <ResilientImage
                  src={albumDraft.coverUrl}
                  fallbackSrc={LOCAL_IMAGES.albumSky}
                  alt={albumDraft.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
              </div>
              <AdminMediaUpload
                label="Ảnh bìa album"
                value={albumDraft.coverUrl}
                onChange={(url) => setAlbumDraft({ ...albumDraft, coverUrl: url })}
                folder="albums"
                onToast={onToast}
              />
              <div>
                <label className={labelCls}>Tên album *</label>
                <input
                  required
                  className={inputCls}
                  value={albumDraft.title}
                  onChange={(e) => setAlbumDraft({ ...albumDraft, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Chủ đề / Tag</label>
                  <input
                    required
                    className={inputCls}
                    value={albumDraft.category}
                    onChange={(e) => setAlbumDraft({ ...albumDraft, category: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Thời gian</label>
                  <input
                    className={inputCls}
                    value={albumDraft.dateStr}
                    onChange={(e) => setAlbumDraft({ ...albumDraft, dateStr: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Mô tả</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={albumDraft.description}
                  onChange={(e) => setAlbumDraft({ ...albumDraft, description: e.target.value })}
                />
              </div>
              <div className="flex flex-wrap gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={albumDraft.isFeatured} onChange={(e) => setAlbumDraft({ ...albumDraft, isFeatured: e.target.checked })} />
                  Nổi bật trang chủ
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={albumDraft.isPublic} onChange={(e) => setAlbumDraft({ ...albumDraft, isPublic: e.target.checked })} />
                  Công khai
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={albumDraft.isPasswordProtected} onChange={(e) => setAlbumDraft({ ...albumDraft, isPasswordProtected: e.target.checked })} />
                  Khóa mật khẩu
                </label>
              </div>
              {albumDraft.isPasswordProtected && (
                <div>
                  <label className={labelCls}>Mật khẩu album (để trống nếu giữ nguyên)</label>
                  <input
                    type="password"
                    className={inputCls}
                    value={albumDraft.passcode}
                    onChange={(e) => setAlbumDraft({ ...albumDraft, passcode: e.target.value })}
                  />
                </div>
              )}
            </>
          )}

          {target.kind === 'photo' && (
            <>
              <div className="aspect-[4/3] rounded-xl overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
                <ResilientImage
                  src={photoDraft.url}
                  fallbackSrc={LOCAL_IMAGES.avatar}
                  alt={photoDraft.caption || 'Preview'}
                  className="w-full h-full object-cover"
                />
              </div>
              {isCreating && (
                <div>
                  <label className={labelCls}>Chọn album</label>
                  <select
                    className={inputCls}
                    value={photoDraft.albumId}
                    onChange={(e) => setPhotoDraft({ ...photoDraft, albumId: e.target.value })}
                  >
                    {publicAlbums.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.title}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <AdminMediaUpload
                label="Hình ảnh *"
                value={photoDraft.url}
                onChange={(url) => setPhotoDraft({ ...photoDraft, url })}
                folder="photos"
                onToast={onToast}
              />
              <div>
                <label className={labelCls}>Chú thích / Nội dung</label>
                <input
                  className={inputCls}
                  value={photoDraft.caption}
                  onChange={(e) => setPhotoDraft({ ...photoDraft, caption: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Ngày chụp / đăng</label>
                <input
                  type="date"
                  className={inputCls}
                  value={photoDraft.dateStr}
                  onChange={(e) => setPhotoDraft({ ...photoDraft, dateStr: e.target.value })}
                />
              </div>
              <div className="flex gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={photoDraft.isFeatured} onChange={(e) => setPhotoDraft({ ...photoDraft, isFeatured: e.target.checked })} />
                  Hiện ở nổi bật trang chủ
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={photoDraft.isPublic} onChange={(e) => setPhotoDraft({ ...photoDraft, isPublic: e.target.checked })} />
                  Công khai
                </label>
              </div>
            </>
          )}

          {target.kind === 'memory' && (
            <>
              <div className="aspect-[16/9] rounded-xl overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
                <ResilientImage
                  src={memDraft.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.homeStillLife}
                  alt={memDraft.title || 'Preview'}
                  className="w-full h-full object-cover"
                />
              </div>
              <AdminMediaUpload
                label="Ảnh kỷ niệm"
                value={memDraft.imageUrl}
                onChange={(url) => setMemDraft({ ...memDraft, imageUrl: url })}
                folder="memories"
                onToast={onToast}
              />
              <div>
                <label className={labelCls}>Tiêu đề *</label>
                <input
                  required
                  className={inputCls}
                  value={memDraft.title}
                  onChange={(e) => setMemDraft({ ...memDraft, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Ngày</label>
                  <input
                    type="date"
                    required
                    className={inputCls}
                    value={memDraft.dateStr}
                    onChange={(e) => setMemDraft({ ...memDraft, dateStr: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Địa điểm</label>
                  <input
                    className={inputCls}
                    value={memDraft.location}
                    onChange={(e) => setMemDraft({ ...memDraft, location: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Nội dung</label>
                <textarea
                  rows={4}
                  className={inputCls}
                  value={memDraft.description}
                  onChange={(e) => setMemDraft({ ...memDraft, description: e.target.value })}
                />
              </div>
              <div className="flex gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={memDraft.isPinned} onChange={(e) => setMemDraft({ ...memDraft, isPinned: e.target.checked })} />
                  Ghim
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={memDraft.isPublic} onChange={(e) => setMemDraft({ ...memDraft, isPublic: e.target.checked })} />
                  Công khai
                </label>
              </div>
            </>
          )}

          {target.kind === 'about' && (
            <>
              <AdminMediaUpload
                label="Ảnh minh họa"
                value={aboutDraft.imageUrl}
                onChange={(url) => setAboutDraft({ ...aboutDraft, imageUrl: url })}
                folder="about"
                onToast={onToast}
              />
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Tiêu đề *</label>
                  <input
                    required
                    className={inputCls}
                    value={aboutDraft.title}
                    onChange={(e) => setAboutDraft({ ...aboutDraft, title: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tag / Nhóm</label>
                  <input
                    className={inputCls}
                    value={aboutDraft.category}
                    onChange={(e) => setAboutDraft({ ...aboutDraft, category: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Nội dung *</label>
                <textarea
                  rows={4}
                  required
                  className={inputCls}
                  value={aboutDraft.content}
                  onChange={(e) => setAboutDraft({ ...aboutDraft, content: e.target.value })}
                />
              </div>
              <div className="flex gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={aboutDraft.isVisible} onChange={(e) => setAboutDraft({ ...aboutDraft, isVisible: e.target.checked })} />
                  Hiển thị
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={aboutDraft.isSensitive} onChange={(e) => setAboutDraft({ ...aboutDraft, isSensitive: e.target.checked })} />
                  Ẩn nhạy cảm
                </label>
              </div>
            </>
          )}

          {target.kind === 'interest' && (
            <>
              <AdminMediaUpload
                label="Ảnh minh họa"
                value={intDraft.imageUrl}
                onChange={(url) => setIntDraft({ ...intDraft, imageUrl: url })}
                folder="interests"
                onToast={onToast}
              />
              <div>
                <label className={labelCls}>Danh mục</label>
                <select
                  className={inputCls}
                  value={intDraft.category}
                  onChange={(e) =>
                    setIntDraft({ ...intDraft, category: e.target.value as InterestCategory })
                  }
                >
                  {INTEREST_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className={labelCls}>Tiêu đề *</label>
                <input
                  required
                  className={inputCls}
                  value={intDraft.title}
                  onChange={(e) => setIntDraft({ ...intDraft, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Phụ đề / Nghệ sĩ</label>
                  <input
                    className={inputCls}
                    value={intDraft.subtitle}
                    onChange={(e) => setIntDraft({ ...intDraft, subtitle: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Tags (cách bằng dấu phẩy)</label>
                  <input
                    className={inputCls}
                    value={intDraft.tagsStr}
                    onChange={(e) => setIntDraft({ ...intDraft, tagsStr: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Mô tả</label>
                <textarea
                  rows={3}
                  className={inputCls}
                  value={intDraft.description}
                  onChange={(e) => setIntDraft({ ...intDraft, description: e.target.value })}
                />
              </div>
              <div>
                <label className={labelCls}>Link ngoài (tùy chọn)</label>
                <input
                  className={inputCls}
                  value={intDraft.linkUrl}
                  onChange={(e) => setIntDraft({ ...intDraft, linkUrl: e.target.value })}
                />
              </div>
            </>
          )}

          {target.kind === 'tagRename' && (
            <div className="space-y-4">
              {target.allValues.length === 0 ? (
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                  Chưa có tag nào để đổi tên. Bạn có thể thêm tag khi sửa hoặc đăng mục mới.
                </p>
              ) : (
                <>
                  <div className="space-y-2">
                    <p className={labelCls}>Chọn tag hiện tại</p>
                    <div className="flex flex-wrap gap-2">
                      {target.allValues.map((val) => (
                        <button
                          key={val}
                          type="button"
                          onClick={() => {
                            setSelectedOldTag(val);
                            setNewTagValue(val);
                            setConfirmDelete(false);
                          }}
                          className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors ${
                            selectedOldTag === val
                              ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                              : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                          }`}
                        >
                          {target.scope === 'journalTag' || target.scope === 'interestTag' ? `#${val}` : val}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div>
                    <label className={labelCls}>
                      Tên mới cho “{selectedOldTag}”
                    </label>
                    <input
                      className={inputCls}
                      value={newTagValue}
                      onChange={(e) => setNewTagValue(e.target.value)}
                      maxLength={60}
                      placeholder="Nhập tên tag mới..."
                    />
                    <p className="text-[11px] text-[#777777] dark:text-[#A0A0A0] mt-1.5">
                      Thay đổi sẽ tự động cập nhật đồng loạt trên tất cả các mục đang dùng tag này.
                    </p>
                  </div>
                </>
              )}
            </div>
          )}

          {target.kind === 'announcement' && (
            <div className="space-y-3">
              <div>
                <label className={labelCls}>Tiêu đề thông báo *</label>
                <input
                  required
                  maxLength={140}
                  className={inputCls}
                  value={annDraft.title}
                  onChange={(e) => setAnnDraft({ ...annDraft, title: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className={labelCls}>Ngày đăng</label>
                  <input
                    type="date"
                    required
                    className={inputCls}
                    value={annDraft.dateStr}
                    onChange={(e) => setAnnDraft({ ...annDraft, dateStr: e.target.value })}
                  />
                </div>
                <div>
                  <label className={labelCls}>Ngày hết hạn (tùy chọn)</label>
                  <input
                    type="date"
                    className={inputCls}
                    value={annDraft.expiresAtStr}
                    onChange={(e) => setAnnDraft({ ...annDraft, expiresAtStr: e.target.value })}
                  />
                </div>
              </div>
              <div>
                <label className={labelCls}>Nội dung *</label>
                <textarea
                  rows={4}
                  required
                  maxLength={1000}
                  className={inputCls}
                  value={annDraft.content}
                  onChange={(e) => setAnnDraft({ ...annDraft, content: e.target.value })}
                />
              </div>
              <div className="flex gap-5 text-xs">
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={annDraft.isPinned} onChange={(e) => setAnnDraft({ ...annDraft, isPinned: e.target.checked })} />
                  Ghim nổi bật
                </label>
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={annDraft.isActive} onChange={(e) => setAnnDraft({ ...annDraft, isActive: e.target.checked })} />
                  Hiển thị
                </label>
              </div>
            </div>
          )}

          {target.kind === 'labels' && (
            <div className="space-y-3">
              {target.group === 'homeGreeting' && (
                <div>
                  <label className={labelCls}>
                    Câu chào phụ cạnh giờ (để trống nếu muốn ẩn)
                  </label>
                  <input
                    className={inputCls}
                    maxLength={120}
                    placeholder="Ví dụ: hello babj ♡"
                    value={siteDraft.greeting}
                    onChange={(e) =>
                      setSiteDraft((prev) => ({ ...prev, greeting: e.target.value }))
                    }
                  />
                </div>
              )}
              {LABEL_GROUPS[target.group].fields.map((field) => (
                <div key={field.key}>
                  <label className={labelCls}>{field.fieldLabel}</label>
                  {field.multiline ? (
                    <textarea
                      rows={field.rows ?? 2}
                      className={inputCls}
                      maxLength={field.maxLength ?? 300}
                      placeholder={field.defaultVi}
                      value={labelsDraft[field.key] ?? ''}
                      onChange={(e) =>
                        setLabelsDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                    />
                  ) : (
                    <input
                      className={inputCls}
                      maxLength={field.maxLength ?? 300}
                      placeholder={field.defaultVi}
                      value={labelsDraft[field.key] ?? ''}
                      onChange={(e) =>
                        setLabelsDraft((prev) => ({ ...prev, [field.key]: e.target.value }))
                      }
                    />
                  )}
                </div>
              ))}
              <div className="pt-1 flex justify-end">
                <button
                  type="button"
                  onClick={() =>
                    setLabelsDraft((prev) => {
                      const next = { ...prev };
                      LABEL_GROUPS[target.group].fields.forEach((f) => delete next[f.key]);
                      return next;
                    })
                  }
                  className="text-xs text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] underline underline-offset-4"
                >
                  Đặt lại mặc định
                </button>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between gap-2 pt-3 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
            <div>
              {((target.kind !== 'site' &&
                target.kind !== 'tagRename' &&
                target.kind !== 'labels' &&
                target.item !== null) ||
                canDeleteTag) && (
                <button
                  type="button"
                  disabled={deleting}
                  onClick={handleDelete}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border transition-colors ${
                    confirmDelete
                      ? 'bg-[#111111] text-white border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111]'
                      : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>
                    {deleting
                      ? 'Đang xóa…'
                      : confirmDelete
                      ? 'Bấm lần nữa để xóa'
                      : target.kind === 'tagRename'
                      ? 'Gỡ tag'
                      : 'Xóa'}
                  </span>
                </button>
              )}
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
              >
                Hủy
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 px-5 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50"
              >
                {isCreating ? <Plus className="w-3.5 h-3.5" /> : <Save className="w-3.5 h-3.5" />}
                <span>{saving ? 'Đang lưu…' : isCreating ? 'Thêm mới' : 'Lưu thay đổi'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}
