import { useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Columns,
  Grid,
  Lock,
  Plus,
  Unlock,
  X,
} from 'lucide-react';
import { Album, AlbumPhoto, Language, SiteConfig, VaultPhoto } from '../types';
import { LOCAL_IMAGES } from '../data/defaults';
import { getLabel } from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';
import { unlockAlbumVault } from '../lib/store';

interface AlbumsPageProps {
  config: SiteConfig;
  albums: Album[];
  photos: AlbumPhoto[];
  lang: Language;
  isAdmin: boolean;
  initialAlbum: Album | null;
  onClearInitialAlbum: () => void;
  onToast: (msg: string) => void;
  onQuickEdit: (target: QuickEditTarget) => void;
}

const SAVED_PHOTOS_KEY = 'babjxoxo_saved_photos_v1';

export function AlbumsPage({
  config,
  albums,
  photos,
  lang,
  isAdmin,
  initialAlbum,
  onClearInitialAlbum,
  onToast,
  onQuickEdit,
}: AlbumsPageProps) {
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [activeAlbum, setActiveAlbum] = useState<Album | null>(initialAlbum);
  const [layoutMode, setLayoutMode] = useState<'grid' | 'masonry'>('masonry');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const [savedPhotoIds, setSavedPhotoIds] = useState<string[]>(() => {
    try {
      return JSON.parse(localStorage.getItem(SAVED_PHOTOS_KEY) || '[]');
    } catch {
      return [];
    }
  });

  // Password-protected vault state
  const [vaultPasscode, setVaultPasscode] = useState('');
  const [vaultPhotos, setVaultPhotos] = useState<Record<string, VaultPhoto[]>>({});
  const [unlocking, setUnlocking] = useState(false);
  const [unlockError, setUnlockError] = useState('');

  useEffect(() => {
    if (initialAlbum) {
      setActiveAlbum(initialAlbum);
      onClearInitialAlbum();
    }
  }, [initialAlbum]);

  useEffect(() => {
    if (!activeAlbum) return;
    const updated = albums.find((a) => a.id === activeAlbum.id);
    if (updated && updated !== activeAlbum) {
      setActiveAlbum(updated);
    }
  }, [albums, activeAlbum]);

  useEffect(() => {
    localStorage.setItem(SAVED_PHOTOS_KEY, JSON.stringify(savedPhotoIds));
  }, [savedPhotoIds]);

  const visibleAlbums = useMemo(
    () => albums.filter((a) => isAdmin || a.isPublic),
    [albums, isAdmin]
  );

  const categories = useMemo(() => {
    const s = new Set<string>();
    visibleAlbums.forEach((a) => s.add(a.category));
    return Array.from(s);
  }, [visibleAlbums]);

  const filteredAlbums = useMemo(
    () =>
      selectedCategory === 'all'
        ? visibleAlbums
        : visibleAlbums.filter((a) => a.category === selectedCategory),
    [visibleAlbums, selectedCategory]
  );

  const displayedPhotos = useMemo(() => {
    if (!activeAlbum) {
      return photos.filter((p) => isAdmin || p.isPublic);
    }
    if (activeAlbum.isPasswordProtected) {
      return (vaultPhotos[activeAlbum.id] || []).map((vp, idx) => ({
        id: vp.id,
        albumId: activeAlbum.id,
        url: vp.url,
        caption: vp.caption,
        dateStr: vp.dateStr,
        order: idx,
        isFeatured: false,
        isPublic: false,
      }));
    }
    return photos.filter((p) => p.albumId === activeAlbum.id && (isAdmin || p.isPublic));
  }, [activeAlbum, photos, vaultPhotos, isAdmin]);

  // Keyboard navigation in lightbox
  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      if (e.key === 'ArrowRight') {
        setLightboxIndex((i) => (i === null ? null : (i + 1) % displayedPhotos.length));
      }
      if (e.key === 'ArrowLeft') {
        setLightboxIndex((i) =>
          i === null ? null : (i - 1 + displayedPhotos.length) % displayedPhotos.length
        );
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [lightboxIndex, displayedPhotos.length]);

  const handleUnlockVault = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeAlbum || !activeAlbum.passwordSalt || !vaultPasscode.trim()) return;
    setUnlocking(true);
    setUnlockError('');
    try {
      const unlocked = await unlockAlbumVault(
        activeAlbum.id,
        activeAlbum.passwordSalt,
        vaultPasscode.trim()
      );
      setVaultPhotos((prev) => ({ ...prev, [activeAlbum.id]: unlocked }));
      setVaultPasscode('');
      onToast(lang === 'vi' ? 'Đã mở khóa album riêng tư.' : 'Private album unlocked.');
    } catch (err) {
      setUnlockError(
        err instanceof Error ? err.message : lang === 'vi' ? 'Mật khẩu không đúng.' : 'Wrong password.'
      );
    } finally {
      setUnlocking(false);
    }
  };

  const toggleSavePhoto = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const exists = savedPhotoIds.includes(id);
    setSavedPhotoIds((prev) => (exists ? prev.filter((x) => x !== id) : [...prev, id]));
    onToast(
      exists
        ? lang === 'vi' ? 'Đã bỏ lưu ảnh.' : 'Removed photo.'
        : lang === 'vi' ? 'Đã lưu ảnh yêu thích.' : 'Saved photo.'
    );
  };

  const isLocked =
    activeAlbum?.isPasswordProtected && !vaultPhotos[activeAlbum.id];

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span>{getLabel(config, 'albums.eyebrow', lang, 'Thư viện hình ảnh', 'Gallery')}</span>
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
              {activeAlbum ? activeAlbum.title : getLabel(config, 'albums.title', lang, 'Album ảnh', 'Photo Albums')}
            </h1>
            {isAdmin && activeAlbum && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Sửa album' : 'Edit album'}
                onClick={() => onQuickEdit({ kind: 'album', item: activeAlbum })}
              />
            )}
          </div>
          {activeAlbum?.description && (
            <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
              {activeAlbum.description}
            </p>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {isAdmin && !activeAlbum && (
            <button
              type="button"
              onClick={() => onQuickEdit({ kind: 'album', item: null })}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Tạo album' : 'New album'}</span>
            </button>
          )}
          {isAdmin && !activeAlbum?.isPasswordProtected && (
            <button
              type="button"
              onClick={() =>
                onQuickEdit({
                  kind: 'photo',
                  item: null,
                  defaultAlbumId: activeAlbum?.id,
                })
              }
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>{lang === 'vi' ? 'Thêm ảnh' : 'Add photo'}</span>
            </button>
          )}
          {activeAlbum && (
            <button
              onClick={() => {
                setActiveAlbum(null);
                setUnlockError('');
                setVaultPasscode('');
              }}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
            >
              {lang === 'vi' ? '← Tất cả album' : '← All albums'}
            </button>
          )}
          <div className="flex items-center p-1 rounded-xl bg-[#F5F5F5] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B]">
            <button
              onClick={() => setLayoutMode('masonry')}
              aria-label="Masonry layout"
              className={`p-1.5 rounded-lg transition-colors ${
                layoutMode === 'masonry'
                  ? 'bg-[#FFFFFF] dark:bg-[#2B2B2B] text-[#111111] dark:text-[#F5F5F5]'
                  : 'text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              <Columns className="w-4 h-4" />
            </button>
            <button
              onClick={() => setLayoutMode('grid')}
              aria-label="Grid layout"
              className={`p-1.5 rounded-lg transition-colors ${
                layoutMode === 'grid'
                  ? 'bg-[#FFFFFF] dark:bg-[#2B2B2B] text-[#111111] dark:text-[#F5F5F5]'
                  : 'text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              <Grid className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Album Selector Cards */}
      {!activeAlbum && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setSelectedCategory('all')}
              className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
                selectedCategory === 'all'
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0]'
              }`}
            >
              {lang === 'vi' ? 'Tất cả' : 'All'}
            </button>
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors ${
                  selectedCategory === cat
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
                label={lang === 'vi' ? 'Đổi tên tag chủ đề album' : 'Rename album categories'}
                onClick={() =>
                  onQuickEdit({
                    kind: 'tagRename',
                    scope: 'albumCategory',
                    currentValue: selectedCategory !== 'all' ? selectedCategory : categories[0] || '',
                    allValues: categories,
                  })
                }
              />
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredAlbums.map((album) => {
              const count = photos.filter((p) => p.albumId === album.id).length;
              return (
                <div
                  key={album.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setActiveAlbum(album)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setActiveAlbum(album);
                    }
                  }}
                  className="group cursor-pointer text-left rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
                >
                  <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                    <ResilientImage
                      src={album.coverUrl}
                      fallbackSrc={LOCAL_IMAGES.albumSky}
                      alt={album.title}
                      className={`w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 ${
                        album.isPasswordProtected ? 'blur-md scale-105' : ''
                      }`}
                    />
                    {album.isPasswordProtected && (
                      <div className="absolute inset-0 bg-black/40 flex items-center justify-center text-white">
                        <Lock className="w-6 h-6" />
                      </div>
                    )}
                    {isAdmin && (
                      <PencilButton
                        variant="overlay"
                        label={lang === 'vi' ? 'Sửa bìa / album' : 'Edit album'}
                        onClick={() => onQuickEdit({ kind: 'album', item: album })}
                        className="absolute top-3 right-3 z-10"
                      />
                    )}
                  </div>
                  <div className="p-5 space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                      <span className="truncate">
                        {album.category} · {album.dateStr || ''}
                        {album.isPasswordProtected
                          ? lang === 'vi' ? ' · Khóa mật khẩu' : ' · Locked'
                          : ` · ${count} ${lang === 'vi' ? 'ảnh' : 'photos'}`}
                      </span>
                      {isAdmin && (
                        <PencilButton
                          variant="inline"
                          label={lang === 'vi' ? 'Sửa tag / tiêu đề' : 'Edit album'}
                          onClick={() => onQuickEdit({ kind: 'album', item: album })}
                          className="w-6 h-6"
                        />
                      )}
                    </div>
                    <h2 className="font-editorial text-2xl">{album.title}</h2>
                    {album.description && (
                      <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2">
                        {album.description}
                      </p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Password Gate for Protected Albums */}
      {activeAlbum && isLocked ? (
        <div className="max-w-md mx-auto py-16 px-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] text-center space-y-5">
          <div className="w-12 h-12 mx-auto rounded-full bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] flex items-center justify-center">
            <Lock className="w-5 h-5" />
          </div>
          <div className="space-y-1">
            <h2 className="font-editorial text-3xl">
              {lang === 'vi' ? 'Album được bảo vệ' : 'Protected Album'}
            </h2>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
              {lang === 'vi'
                ? 'Nhập mật khẩu để mở khóa kho ảnh riêng tư này.'
                : 'Enter the password to unlock this private gallery.'}
            </p>
          </div>
          <form onSubmit={handleUnlockVault} className="space-y-3">
            <input
              type="password"
              value={vaultPasscode}
              onChange={(e) => setVaultPasscode(e.target.value)}
              placeholder={lang === 'vi' ? 'Nhập mật khẩu…' : 'Enter password…'}
              required
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none text-center"
            />
            {unlockError && (
              <p className="text-xs text-[#111111] dark:text-[#F5F5F5] font-medium">
                {unlockError}
              </p>
            )}
            <button
              type="submit"
              disabled={unlocking}
              className="w-full inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50"
            >
              <Unlock className="w-4 h-4" />
              <span>{unlocking ? (lang === 'vi' ? 'Đang kiểm tra…' : 'Checking…') : lang === 'vi' ? 'Mở khóa' : 'Unlock'}</span>
            </button>
          </form>
        </div>
      ) : (
        <div className="space-y-5">
          {!activeAlbum && (
            <h2 className="font-editorial text-2xl sm:text-3xl pt-4 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
              {getLabel(config, 'albums.allFramesTitle', lang, 'Tất cả hình ảnh', 'All Frames')}
            </h2>
          )}

          {displayedPhotos.length === 0 ? (
            <div className="py-16 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
              {lang === 'vi' ? 'Album này chưa có hình ảnh nào.' : 'No photos in this album yet.'}
            </div>
          ) : layoutMode === 'masonry' ? (
            <div className="columns-1 sm:columns-2 lg:columns-3 gap-5 space-y-5">
              {displayedPhotos.map((ph, idx) => (
                <div
                  key={ph.id}
                  onClick={() => setLightboxIndex(idx)}
                  className="break-inside-avoid group relative cursor-pointer rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] editorial-shadow"
                >
                  <ResilientImage
                    src={ph.url}
                    fallbackSrc={LOCAL_IMAGES.avatar}
                    alt={ph.caption || 'Photo'}
                    className="w-full h-auto object-cover group-hover:scale-[1.03] transition-transform duration-500"
                  />
                  {isAdmin && !activeAlbum?.isPasswordProtected && (
                    <PencilButton
                      variant="overlay"
                      label={lang === 'vi' ? 'Đổi ảnh / chú thích' : 'Edit photo'}
                      onClick={() => onQuickEdit({ kind: 'photo', item: ph })}
                      className="absolute top-3 right-3 z-10"
                    />
                  )}
                  <div className="p-3.5 flex items-center justify-between gap-2 bg-[#FFFFFF] dark:bg-[#151515]">
                    <div className="min-w-0">
                      <p className="text-xs truncate text-[#111111] dark:text-[#F5F5F5]">
                        {ph.caption || (lang === 'vi' ? 'Khung hình' : 'Frame')}
                      </p>
                      {ph.dateStr && (
                        <p className="text-[10px] font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                          {ph.dateStr}
                        </p>
                      )}
                    </div>
                    <button
                      onClick={(e) => toggleSavePhoto(ph.id, e)}
                      aria-label="Save photo"
                      className="p-1.5 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                    >
                      <Bookmark
                        className={`w-3.5 h-3.5 ${
                          savedPhotoIds.includes(ph.id) ? 'fill-current text-[#111111] dark:text-[#F5F5F5]' : ''
                        }`}
                      />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
              {displayedPhotos.map((ph, idx) => (
                <div
                  key={ph.id}
                  role="button"
                  tabIndex={0}
                  onClick={() => setLightboxIndex(idx)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setLightboxIndex(idx);
                    }
                  }}
                  className="group cursor-pointer relative aspect-square rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515]"
                >
                  <ResilientImage
                    src={ph.url}
                    fallbackSrc={LOCAL_IMAGES.avatar}
                    alt={ph.caption || 'Photo'}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  {isAdmin && !activeAlbum?.isPasswordProtected && (
                    <PencilButton
                      variant="overlay"
                      label={lang === 'vi' ? 'Đổi ảnh / chú thích' : 'Edit photo'}
                      onClick={() => onQuickEdit({ kind: 'photo', item: ph })}
                      className="absolute top-2.5 right-2.5 z-10"
                    />
                  )}
                  <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity flex items-end p-3 text-left">
                    <p className="text-xs text-white line-clamp-2">{ph.caption}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Fullscreen Lightbox */}
      {lightboxIndex !== null && displayedPhotos[lightboxIndex] && (
        <div
          className="fixed inset-0 z-[110] bg-black/92 backdrop-blur-md flex items-center justify-center p-4"
          onClick={() => setLightboxIndex(null)}
        >
          <div className="absolute top-5 right-5 flex items-center gap-2 z-10">
            {isAdmin && !activeAlbum?.isPasswordProtected && (
              <PencilButton
                variant="overlay"
                label={lang === 'vi' ? 'Sửa ảnh / chú thích' : 'Edit photo'}
                onClick={() =>
                  onQuickEdit({ kind: 'photo', item: displayedPhotos[lightboxIndex] })
                }
                className="w-10 h-10"
              />
            )}
            <button
              onClick={() => setLightboxIndex(null)}
              aria-label="Close lightbox"
              className="p-2.5 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {displayedPhotos.length > 1 && (
            <>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex - 1 + displayedPhotos.length) % displayedPhotos.length);
                }}
                aria-label="Previous photo"
                className="absolute left-4 sm:left-6 p-3 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setLightboxIndex((lightboxIndex + 1) % displayedPhotos.length);
                }}
                aria-label="Next photo"
                className="absolute right-4 sm:right-6 p-3 rounded-full bg-white/15 text-white hover:bg-white/25 transition-colors"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </>
          )}

          <div
            className="max-w-5xl max-h-[88vh] flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <ResilientImage
              src={displayedPhotos[lightboxIndex].url}
              fallbackSrc={LOCAL_IMAGES.albumSky}
              alt={displayedPhotos[lightboxIndex].caption || 'Photo'}
              className="max-h-[76vh] w-auto max-w-full rounded-xl object-contain"
            />
            <div className="text-center text-white space-y-1">
              <p className="font-editorial text-xl">
                {displayedPhotos[lightboxIndex].caption}
              </p>
              <p className="text-xs font-mono tabular-nums opacity-70">
                {lightboxIndex + 1} / {displayedPhotos.length}
                {displayedPhotos[lightboxIndex].dateStr
                  ? ` · ${displayedPhotos[lightboxIndex].dateStr}`
                  : ''}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
