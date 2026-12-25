import { useEffect, useState } from 'react';
import { ArrowRight, EyeOff, Feather, Heart, Plus, Shuffle, Sparkles, X } from 'lucide-react';
import {
  Album,
  AlbumPhoto,
  CustomSection,
  JournalPost,
  Language,
  MemoryItem,
  PageRoute,
  SiteConfig,
} from '../types';
import { LOCAL_IMAGES } from '../data/defaults';
import { getLabel, parseCustomLabels } from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';

interface HomePageProps {
  config: SiteConfig;
  lang: Language;
  isAdmin: boolean;
  posts: JournalPost[];
  albums: Album[];
  photos: AlbumPhoto[];
  memories: MemoryItem[];
  customSections: CustomSection[];
  onNavigate: (route: PageRoute) => void;
  onOpenPost: (post: JournalPost) => void;
  onOpenAlbum: (album: Album) => void;
  onOpenCustomSection: (sectionId: string) => void;
  onAddCustomSection: () => void;
  onRandomPick: () => void;
  onQuickEdit: (target: QuickEditTarget) => void;
}

function getTimeGreeting(date: Date, lang: Language, config: SiteConfig): string {
  const custom = parseCustomLabels(config.customLabelsJson);
  if (custom['home.greetingCustom']) {
    return custom['home.greetingCustom'];
  }
  const h = date.getHours();
  if (h < 12) return getLabel(config, 'home.greetingMorning', lang, 'Chào buổi sáng', 'Good morning');
  if (h < 18) return getLabel(config, 'home.greetingAfternoon', lang, 'Chào buổi chiều', 'Good afternoon');
  return getLabel(config, 'home.greetingEvening', lang, 'Chào buổi tối', 'Good evening');
}

export function HomePage({
  config,
  lang,
  isAdmin,
  posts,
  albums,
  photos,
  memories,
  customSections,
  onNavigate,
  onOpenPost,
  onOpenAlbum,
  onOpenCustomSection,
  onAddCustomSection,
  onRandomPick,
  onQuickEdit,
}: HomePageProps) {
  const [now, setNow] = useState(() => new Date());
  const [nameExpanded, setNameExpanded] = useState(false);
  const [avatarLightboxOpen, setAvatarLightboxOpen] = useState(false);

  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!avatarLightboxOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAvatarLightboxOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [avatarLightboxOpen]);

  const timeStr = now.toLocaleTimeString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });

  const dateStr = now.toLocaleDateString(lang === 'vi' ? 'vi-VN' : 'en-US', {
    weekday: 'long',
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  const latestPost = posts[0];
  const mostLikedPost = [...posts].sort((a, b) => b.likesCount - a.likesCount)[0];
  const latestAlbum = albums.find((a) => a.isFeatured) || albums[0];
  const latestMemory = memories[0];
  const featuredPhotos = photos.filter((p) => p.isFeatured).slice(0, 4);

  return (
    <div className="space-y-16 md:space-y-24 pb-16">
      {/* Cover + Profile Editorial Hero */}
      <section className="space-y-8">
        <div className="relative w-full h-[220px] sm:h-[300px] md:h-[360px] rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] editorial-shadow">
          <ResilientImage
            src={config.coverUrl}
            fallbackSrc={LOCAL_IMAGES.heroCover}
            alt={config.siteName}
            loading="eager"
            className="w-full h-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/20 to-transparent" />
          {isAdmin && (
            <PencilButton
              variant="overlay"
              label={lang === 'vi' ? 'Đổi ảnh bìa' : 'Edit cover'}
              onClick={() => onQuickEdit({ kind: 'site', focus: 'cover' })}
              className="absolute top-4 right-4 z-10"
            />
          )}
          <div className="absolute bottom-5 left-6 right-6 flex flex-wrap items-end justify-between gap-4 text-white">
            <div className="space-y-1">
              <div className="flex items-center gap-2">
                <p className="text-xs tracking-wide opacity-85">
                  {getTimeGreeting(now, lang, config)}
                  {config.greeting?.trim() ? ` · ${config.greeting.trim()}` : ''}
                </p>
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Sửa lời chào & câu chào phụ' : 'Edit greeting'}
                    onClick={() => onQuickEdit({ kind: 'labels', group: 'homeGreeting' })}
                    className="w-6 h-6 shrink-0"
                  />
                )}
              </div>
              <div className="flex items-center gap-2.5">
                <h1 className="font-editorial text-4xl sm:text-5xl md:text-6xl leading-[1.04] tracking-tight">
                  {config.homeTitle}
                </h1>
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Sửa tiêu đề & lời chào' : 'Edit hero title'}
                    onClick={() => onQuickEdit({ kind: 'site', focus: 'hero' })}
                    className="w-7 h-7"
                  />
                )}
              </div>
            </div>
            <div className="text-right hidden sm:block">
              <p className="font-mono tabular-nums text-2xl font-medium leading-none">
                {timeStr}
              </p>
              <p className="text-[11px] opacity-80 mt-1 capitalize">{dateStr}</p>
            </div>
          </div>
        </div>

        {/* Split Identity + Editorial Still Life */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-7 flex flex-col justify-between gap-8">
            <div className="flex items-start gap-5">
              <div
                role="button"
                tabIndex={0}
                onClick={() => setAvatarLightboxOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setAvatarLightboxOpen(true);
                  }
                }}
                aria-label={lang === 'vi' ? 'Xem ảnh đại diện kích thước đầy đủ' : 'View full avatar'}
                className="group relative w-20 h-20 sm:w-24 sm:h-24 rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] shrink-0 editorial-shadow cursor-pointer"
              >
                <ResilientImage
                  src={config.avatarUrl}
                  fallbackSrc={LOCAL_IMAGES.avatar}
                  alt={config.displayName}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Đổi ảnh đại diện' : 'Edit avatar'}
                    onClick={() => onQuickEdit({ kind: 'site', focus: 'avatar' })}
                    className="absolute top-1.5 right-1.5 w-6 h-6 z-10"
                  />
                )}
              </div>
              <div className="min-w-0 space-y-1.5 pt-1">
                <div className="flex items-start gap-2">
                  <h2
                    role="button"
                    tabIndex={0}
                    onClick={() => setNameExpanded((prev) => !prev)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setNameExpanded((prev) => !prev);
                      }
                    }}
                    title={config.displayName}
                    className={`font-editorial text-3xl sm:text-4xl leading-tight text-[#111111] dark:text-[#F5F5F5] cursor-pointer hover:opacity-75 transition-opacity ${
                      nameExpanded ? 'whitespace-normal break-words' : 'truncate'
                    }`}
                  >
                    {config.displayName}
                  </h2>
                  {isAdmin && (
                    <PencilButton
                      variant="inline"
                      label={lang === 'vi' ? 'Sửa tên & giới thiệu' : 'Edit display info'}
                      onClick={() => onQuickEdit({ kind: 'site', focus: 'hero' })}
                      className="mt-1 shrink-0"
                    />
                  )}
                </div>
                <p className="text-xs font-mono text-[#777777] dark:text-[#A0A0A0]">
                  @{config.username}
                </p>
                <p className="text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0] sm:hidden">
                  {timeStr} · {dateStr}
                </p>
              </div>
            </div>

            {config.shortIntro && (
              <p className="text-base sm:text-[17px] leading-[1.7] text-[#111111]/85 dark:text-[#F5F5F5]/85 max-w-[62ch]">
                {config.shortIntro}
              </p>
            )}

            {config.quote && (
              <blockquote className="relative py-5 px-6 rounded-2xl bg-[#F5F5F5] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-start justify-between gap-3">
                <p className="font-editorial italic text-xl sm:text-2xl leading-snug text-[#111111] dark:text-[#F5F5F5]">
                  {config.quote}
                </p>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa quote / nội dung trang chủ' : 'Edit quote'}
                    onClick={() => onQuickEdit({ kind: 'site', focus: 'hero' })}
                    className="mt-1"
                  />
                )}
              </blockquote>
            )}

            {/* Primary Navigation Actions */}
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                onClick={() => onNavigate('journal')}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-88 transition-opacity whitespace-nowrap"
              >
                <span>{getLabel(config, 'home.readBtn', lang, 'Đọc nhật ký', 'Read Journal')}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => onNavigate('albums')}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors whitespace-nowrap"
              >
                {getLabel(config, 'nav.albums', lang, 'Xem album', 'Browse Gallery')}
              </button>
              <button
                onClick={() => onNavigate('memories')}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors whitespace-nowrap"
              >
                {getLabel(config, 'nav.memories', lang, 'Kỷ niệm', 'Memories')}
              </button>
              <button
                onClick={() => onNavigate('interests')}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors whitespace-nowrap"
              >
                {getLabel(config, 'nav.interests', lang, 'Sở thích', 'Interests')}
              </button>
              <button
                onClick={() => onNavigate('forum')}
                className="px-5 py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors whitespace-nowrap"
              >
                {getLabel(config, 'nav.forum', lang, 'Diễn đàn', 'Forum')}
              </button>
              {customSections
                .filter((s) => isAdmin || s.isVisible)
                .map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => onOpenCustomSection(sec.id)}
                    title={!sec.isVisible ? (lang === 'vi' ? 'Đang ẩn với khách' : 'Hidden from visitors') : sec.title}
                    className={`inline-flex items-center gap-1.5 px-5 py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors whitespace-nowrap ${
                      !sec.isVisible ? 'opacity-60 border-dashed' : ''
                    }`}
                  >
                    {!sec.isVisible && <EyeOff className="w-3.5 h-3.5" />}
                    <span>{sec.title}</span>
                  </button>
                ))}
              {isAdmin && (
                <>
                  <button
                    type="button"
                    onClick={onAddCustomSection}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 text-sm font-medium rounded-xl border border-dashed border-[#999999] dark:border-[#555555] text-[#555555] dark:text-[#CCCCCC] hover:text-[#111111] dark:hover:text-[#F5F5F5] hover:bg-[#F5F5F5] dark:hover:bg-[#1F1F1F] transition-colors whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>{lang === 'vi' ? 'Thêm mục' : 'Add section'}</span>
                  </button>
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Đổi tên các nút điều hướng' : 'Edit action button labels'}
                    onClick={() => onQuickEdit({ kind: 'labels', group: 'homeActions' })}
                  />
                </>
              )}
            </div>

            {/* Personal Note from chang to babj */}
            <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FAFAFA] dark:bg-[#141414] px-5 py-4 space-y-2 editorial-shadow">
              <div className="flex items-center justify-between gap-2">
                <p className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-[0.12em] text-[#777777] dark:text-[#A0A0A0]">
                  <Feather className="w-3 h-3" />
                  <span>{getLabel(config, 'home.noteEyebrow', lang, 'Lời nhắn nhủ', 'A little note')}</span>
                </p>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa lời nhắn nhủ' : 'Edit note'}
                    onClick={() => onQuickEdit({ kind: 'labels', group: 'homeNote' })}
                  />
                )}
              </div>
              <h3 className="font-editorial text-xl sm:text-2xl leading-snug text-[#111111] dark:text-[#F5F5F5]">
                {getLabel(config, 'home.noteTitle', lang, 'Của chang gửi đến babj', 'From chang to babj')}
              </h3>
              <p className="text-sm leading-relaxed text-[#444444] dark:text-[#CCCCCC] whitespace-pre-line">
                {getLabel(
                  config,
                  'home.noteBody',
                  lang,
                  'Cảm ơn babj đã ghé qua góc nhỏ này. Mong những ngày của bạn luôn nhẹ nhàng, bình yên và thật nhiều niềm vui nhỏ xinh ♡',
                  'Thank you for dropping by this quiet corner. Wishing you soft, peaceful days filled with little joys ♡'
                )}
              </p>
              <p className="text-xs font-mono italic text-[#777777] dark:text-[#A0A0A0] text-right pt-0.5">
                {getLabel(config, 'home.noteSignature', lang, '— chang', '— chang')}
              </p>
            </div>
          </div>

          <div className="lg:col-span-5">
            <div className="relative h-[340px] lg:h-full rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] editorial-shadow">
              <ResilientImage
                src={config.homeImageUrl}
                fallbackSrc={LOCAL_IMAGES.homeStillLife}
                alt={config.displayName}
                className="w-full h-full object-cover hover:scale-[1.03] transition-transform duration-700 ease-out"
              />
              {isAdmin && (
                <PencilButton
                  variant="overlay"
                  label={lang === 'vi' ? 'Đổi ảnh trang chủ' : 'Edit home photo'}
                  onClick={() => onQuickEdit({ kind: 'site', focus: 'homeImage' })}
                  className="absolute top-3 right-3 z-10"
                />
              )}
            </div>
          </div>
        </div>

        {/* Clean 4-column summary strip (full-width row below split) */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4 pt-6 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
          {[
            { label: lang === 'vi' ? 'Bài viết' : 'Journal Entries', value: posts.length, route: 'journal' as PageRoute },
            { label: lang === 'vi' ? 'Album ảnh' : 'Photo Albums', value: albums.length, route: 'albums' as PageRoute },
            { label: lang === 'vi' ? 'Hình ảnh' : 'Captured Frames', value: photos.length, route: 'albums' as PageRoute },
            { label: lang === 'vi' ? 'Cột mốc kỷ niệm' : 'Memories', value: memories.length, route: 'memories' as PageRoute },
          ].map((stat) => (
            <button
              key={stat.label}
              onClick={() => onNavigate(stat.route)}
              className="text-left py-2 group"
            >
              <p className="font-mono tabular-nums text-2xl sm:text-3xl font-medium text-[#111111] dark:text-[#F5F5F5]">
                {String(stat.value).padStart(2, '0')}
              </p>
              <p className="text-xs text-[#777777] dark:text-[#A0A0A0] group-hover:text-[#111111] dark:group-hover:text-[#F5F5F5] transition-colors mt-0.5">
                {stat.label}
              </p>
            </button>
          ))}
        </div>
      </section>

      {/* Featured & Latest Section */}
      <section className="space-y-8">
        <div className="flex items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-4">
          <div>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
              {getLabel(config, 'home.latestEyebrow', lang, 'Gần đây & nổi bật', 'Recent & Selected')}
            </p>
            <div className="flex items-center gap-2 mt-1">
              <h2 className="font-editorial text-3xl sm:text-4xl">
                {getLabel(config, 'home.latestTitle', lang, 'Những mảnh ghép mới nhất', 'Latest highlights')}
              </h2>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Đổi tag & tiêu đề Trang chủ' : 'Edit home labels'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'home' })}
                />
              )}
            </div>
          </div>
          <button
            onClick={() => onNavigate('journal')}
            className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] underline underline-offset-4 whitespace-nowrap"
          >
            {getLabel(config, 'home.viewAll', lang, 'Xem tất cả', 'View all')}
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Latest Post */}
          {latestPost && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenPost(latestPost)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenPost(latestPost);
                }
              }}
              className="group cursor-pointer text-left rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                <ResilientImage
                  src={latestPost.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.journalCafe}
                  alt={latestPost.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Sửa bài viết' : 'Edit post'}
                    onClick={() => onQuickEdit({ kind: 'post', item: latestPost })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  <span className="truncate">
                    {lang === 'vi' ? 'Bài mới nhất' : 'Latest post'} · {latestPost.dateStr}
                  </span>
                  {isAdmin && (
                    <PencilButton
                      variant="inline"
                      label={lang === 'vi' ? 'Sửa tag / tiêu đề' : 'Edit post'}
                      onClick={() => onQuickEdit({ kind: 'post', item: latestPost })}
                    />
                  )}
                </div>
                <h3 className="font-editorial text-2xl leading-snug text-[#111111] dark:text-[#F5F5F5] group-hover:opacity-75 transition-opacity">
                  {latestPost.title}
                </h3>
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2 leading-relaxed flex-1">
                  {latestPost.excerpt || latestPost.content}
                </p>
                <div className="pt-2 flex items-center gap-3 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  <span className="inline-flex items-center gap-1">
                    <Heart className="w-3 h-3" /> {latestPost.likesCount}
                  </span>
                  <span>{latestPost.viewsCount} views</span>
                </div>
              </div>
            </div>
          )}

          {/* Latest / Featured Album */}
          {latestAlbum && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onOpenAlbum(latestAlbum)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onOpenAlbum(latestAlbum);
                }
              }}
              className="group cursor-pointer text-left rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                <ResilientImage
                  src={latestAlbum.coverUrl}
                  fallbackSrc={LOCAL_IMAGES.albumSky}
                  alt={latestAlbum.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Sửa album' : 'Edit album'}
                    onClick={() => onQuickEdit({ kind: 'album', item: latestAlbum })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  <span className="truncate">
                    {lang === 'vi' ? 'Album nổi bật' : 'Featured album'} · {latestAlbum.category}
                  </span>
                  {isAdmin && (
                    <PencilButton
                      variant="inline"
                      label={lang === 'vi' ? 'Sửa tag / tiêu đề' : 'Edit album'}
                      onClick={() => onQuickEdit({ kind: 'album', item: latestAlbum })}
                    />
                  )}
                </div>
                <h3 className="font-editorial text-2xl leading-snug text-[#111111] dark:text-[#F5F5F5] group-hover:opacity-75 transition-opacity">
                  {latestAlbum.title}
                </h3>
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2 leading-relaxed flex-1">
                  {latestAlbum.description}
                </p>
                <div className="pt-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  {latestAlbum.dateStr || ''}
                </div>
              </div>
            </div>
          )}

          {/* Latest Memory */}
          {latestMemory && (
            <div
              role="button"
              tabIndex={0}
              onClick={() => onNavigate('memories')}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  onNavigate('memories');
                }
              }}
              className="group cursor-pointer text-left rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
            >
              <div className="relative aspect-[4/3] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                <ResilientImage
                  src={latestMemory.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.homeStillLife}
                  alt={latestMemory.title}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Sửa kỷ niệm' : 'Edit memory'}
                    onClick={() => onQuickEdit({ kind: 'memory', item: latestMemory })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
              <div className="p-5 space-y-2 flex-1 flex flex-col">
                <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  <span className="truncate">
                    {lang === 'vi' ? 'Kỷ niệm mới nhất' : 'Latest memory'} · {latestMemory.dateStr}
                  </span>
                  {isAdmin && (
                    <PencilButton
                      variant="inline"
                      label={lang === 'vi' ? 'Sửa tiêu đề / nội dung' : 'Edit memory'}
                      onClick={() => onQuickEdit({ kind: 'memory', item: latestMemory })}
                    />
                  )}
                </div>
                <h3 className="font-editorial text-2xl leading-snug text-[#111111] dark:text-[#F5F5F5] group-hover:opacity-75 transition-opacity">
                  {latestMemory.title}
                </h3>
                <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2 leading-relaxed flex-1">
                  {latestMemory.description}
                </p>
                <div className="pt-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
                  {latestMemory.location || ''}
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Featured Frames Grid */}
      {featuredPhotos.length > 0 && (
        <section className="space-y-6">
          <div className="flex items-end justify-between border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-4">
            <div>
              <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                {getLabel(config, 'home.galleryEyebrow', lang, 'Bộ sưu tập chọn lọc', 'Curated frames')}
              </p>
              <div className="flex items-center gap-2 mt-1">
                <h2 className="font-editorial text-3xl sm:text-4xl">
                  {getLabel(config, 'home.galleryTitle', lang, 'Hình ảnh nổi bật', 'Featured Gallery')}
                </h2>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Đổi tag & tiêu đề Trang chủ' : 'Edit home labels'}
                    onClick={() => onQuickEdit({ kind: 'labels', group: 'home' })}
                  />
                )}
              </div>
            </div>
            <div className="flex items-center gap-3">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() =>
                    onQuickEdit({ kind: 'photo', item: null, defaultFeatured: true })
                  }
                  className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>{lang === 'vi' ? 'Thêm ảnh' : 'Add photo'}</span>
                </button>
              )}
              <button
                onClick={() => onNavigate('albums')}
                className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] underline underline-offset-4"
              >
                {getLabel(config, 'home.openAlbum', lang, 'Mở album', 'Open gallery')}
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            {featuredPhotos.map((ph) => (
              <div
                key={ph.id}
                role="button"
                tabIndex={0}
                onClick={() => onNavigate('albums')}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    onNavigate('albums');
                  }
                }}
                className="group cursor-pointer relative aspect-[3/4] rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B]"
              >
                <ResilientImage
                  src={ph.url}
                  fallbackSrc={LOCAL_IMAGES.avatar}
                  alt={ph.caption || 'Frame'}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Đổi ảnh / chú thích' : 'Edit photo'}
                    onClick={() => onQuickEdit({ kind: 'photo', item: ph })}
                    className="absolute top-2.5 right-2.5 z-10"
                  />
                )}
                {ph.caption && (
                  <div className="absolute inset-x-0 bottom-0 p-3 bg-gradient-to-t from-black/75 via-black/30 to-transparent text-left opacity-0 group-hover:opacity-100 transition-opacity">
                    <p className="text-[11px] text-white line-clamp-2">{ph.caption}</p>
                  </div>
                )}
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Most Liked + Random Discovery */}
      <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {mostLikedPost && (
          <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] p-8 flex flex-col justify-between gap-6">
            <div className="space-y-2">
              <p className="text-xs text-[#777777] dark:text-[#A0A0A0] inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                {getLabel(config, 'home.lovedTag', lang, 'Được yêu thích nhiều nhất', 'Most loved entry')}
              </p>
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-editorial text-3xl leading-snug text-[#111111] dark:text-[#F5F5F5]">
                  {mostLikedPost.title}
                </h3>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa bài viết' : 'Edit post'}
                    onClick={() => onQuickEdit({ kind: 'post', item: mostLikedPost })}
                    className="mt-1"
                  />
                )}
              </div>
              <p className="text-sm text-[#777777] dark:text-[#A0A0A0] line-clamp-2 leading-relaxed">
                {mostLikedPost.excerpt || mostLikedPost.content}
              </p>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                {mostLikedPost.likesCount} likes · {mostLikedPost.viewsCount} views
              </span>
              <button
                onClick={() => onOpenPost(mostLikedPost)}
                className="text-xs font-medium underline underline-offset-4 hover:opacity-70 transition-opacity"
              >
                {lang === 'vi' ? 'Đọc bài viết →' : 'Read entry →'}
              </button>
            </div>
          </div>
        )}

        <div className="rounded-2xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] p-8 flex flex-col justify-between gap-6 editorial-shadow">
          <div className="space-y-2">
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs opacity-70">
                {getLabel(config, 'home.randomTag', lang, 'Khám phá ngẫu nhiên', 'Serendipity')}
              </p>
              {isAdmin && (
                <PencilButton
                  variant="overlay"
                  label={lang === 'vi' ? 'Sửa chữ khung ngẫu nhiên' : 'Edit home labels'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'home' })}
                  className="w-7 h-7"
                />
              )}
            </div>
            <h3 className="font-editorial text-3xl leading-snug">
              {getLabel(
                config,
                'home.randomTitle',
                lang,
                'Chạm để mở một mảnh ký ức bất kỳ',
                'Open a random moment from this world'
              )}
            </h3>
            <p className="text-sm opacity-75 leading-relaxed">
              {getLabel(
                config,
                'home.randomDesc',
                lang,
                'Một bài viết nhật ký, một khung hình cũ hay một cột mốc kỷ niệm đang chờ bạn.',
                'A journal thought, a quiet frame, or a cherished milestone chosen at random.'
              )}
            </p>
          </div>
          <div>
            <button
              onClick={onRandomPick}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#FFFFFF] text-[#111111] dark:bg-[#111111] dark:text-[#FFFFFF] hover:opacity-90 transition-opacity"
            >
              <Shuffle className="w-4 h-4" />
              <span>{getLabel(config, 'home.randomBtn', lang, 'Khám phá ngay', 'Surprise me')}</span>
            </button>
          </div>
        </div>
      </section>

      {avatarLightboxOpen && (
        <div
          className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => setAvatarLightboxOpen(false)}
        >
          <button
            type="button"
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            onClick={() => setAvatarLightboxOpen(false)}
            className="absolute top-4 right-4 w-9 h-9 rounded-full bg-white/15 text-white flex items-center justify-center hover:bg-white/25 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
          <div
            className="max-w-2xl w-full flex flex-col items-center gap-4"
            onClick={(e) => e.stopPropagation()}
          >
            <ResilientImage
              src={config.avatarUrl}
              fallbackSrc={LOCAL_IMAGES.avatar}
              alt={config.displayName}
              className="max-h-[75vh] w-auto max-w-full object-contain rounded-2xl border border-white/15"
            />
            <div className="text-center text-white space-y-1 px-2">
              <p className="font-editorial text-2xl sm:text-3xl leading-snug break-words">
                {config.displayName}
              </p>
              <p className="text-xs font-mono opacity-75">@{config.username}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
