import { useCallback, useEffect, useState } from 'react';
import { onAuthStateChanged, User } from 'firebase/auth';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowUp,
  Globe,
  Menu,
  Moon,
  Search,
  Shield,
  Shuffle,
  Sun,
  X,
} from 'lucide-react';
import { auth, BOOTSTRAP_ADMIN_EMAIL, testConnection } from './lib/firebase';
import { fetchAllData, fetchCustomSections, fetchMemorySubmissions, recordPageVisit } from './lib/store';
import { getLabel } from './lib/labels';
import {
  AboutItem,
  Album,
  AlbumPhoto,
  AnnouncementItem,
  CustomSection,
  InterestItem,
  JournalPost,
  Language,
  MemoryItem,
  MemorySubmission,
  MusicTrack,
  PageRoute,
  SiteConfig,
  ThemeMode,
} from './types';
import {
  DEFAULT_ABOUT_ITEMS,
  DEFAULT_ALBUM_PHOTOS,
  DEFAULT_ALBUMS,
  DEFAULT_ANNOUNCEMENTS,
  DEFAULT_INTERESTS,
  DEFAULT_JOURNAL_POSTS,
  DEFAULT_MEMORIES,
  DEFAULT_SITE_CONFIG,
  DEFAULT_TRACKS,
  isSafeExternalUrl,
} from './data/defaults';
import { ErrorBoundary } from './components/ErrorBoundary';
import { CustomCursor } from './components/CustomCursor';
import { AnnouncementBar } from './components/AnnouncementBar';
import { MusicPlayer } from './components/MusicPlayer';
import { SearchModal } from './components/SearchModal';
import { Toast } from './components/Toast';
import { InlineEditModal, QuickEditTarget } from './components/admin/InlineEditModal';
import { CustomSectionFormModal } from './components/admin/CustomSectionFormModal';
import { PencilButton } from './components/admin/PencilButton';
import { HomePage } from './pages/HomePage';
import { AboutPage } from './pages/AboutPage';
import { JournalPage } from './pages/JournalPage';
import { AlbumsPage } from './pages/AlbumsPage';
import { InterestsPage } from './pages/InterestsPage';
import { MemoriesPage } from './pages/MemoriesPage';
import { ForumPage } from './pages/ForumPage';
import { CustomSectionPage } from './pages/CustomSectionPage';
import { ContactPage, DiscordIcon, InstagramIcon, PinterestIcon } from './pages/ContactPage';
import { AdminPage } from './pages/AdminPage';

const THEME_KEY = 'babjxoxo_theme_v1';
const LANG_KEY = 'babjxoxo_lang_v1';

function AppInner() {
  const [route, setRoute] = useState<PageRoute>(() => {
    if (window.location.hash === '#admin') return 'admin';
    return 'home';
  });

  const [theme, setTheme] = useState<ThemeMode>(() => {
    const saved = localStorage.getItem(THEME_KEY);
    if (saved === 'dark' || saved === 'light') return saved;
    return 'light';
  });

  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem(LANG_KEY);
    if (saved === 'en' || saved === 'vi') return saved;
    return 'vi';
  });

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);

  const [config, setConfig] = useState<SiteConfig>(DEFAULT_SITE_CONFIG);
  const [aboutItems, setAboutItems] = useState<AboutItem[]>(DEFAULT_ABOUT_ITEMS);
  const [journalPosts, setJournalPosts] = useState<JournalPost[]>(DEFAULT_JOURNAL_POSTS);
  const [albums, setAlbums] = useState<Album[]>(DEFAULT_ALBUMS);
  const [albumPhotos, setAlbumPhotos] = useState<AlbumPhoto[]>(DEFAULT_ALBUM_PHOTOS);
  const [interests, setInterests] = useState<InterestItem[]>(DEFAULT_INTERESTS);
  const [memories, setMemories] = useState<MemoryItem[]>(DEFAULT_MEMORIES);
  const [memorySubmissions, setMemorySubmissions] = useState<MemorySubmission[]>([]);
  const [customSections, setCustomSections] = useState<CustomSection[]>([]);
  const [activeCustomSectionId, setActiveCustomSectionId] = useState<string | null>(null);
  const [sectionModalOpen, setSectionModalOpen] = useState(false);
  const [editingCustomSection, setEditingCustomSection] = useState<CustomSection | null>(null);
  const [tracks, setTracks] = useState<MusicTrack[]>(DEFAULT_TRACKS);
  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>(DEFAULT_ANNOUNCEMENTS);

  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [showBackToTop, setShowBackToTop] = useState(false);
  const [initialPost, setInitialPost] = useState<JournalPost | null>(null);
  const [initialAlbum, setInitialAlbum] = useState<Album | null>(null);
  const [quickEditTarget, setQuickEditTarget] = useState<QuickEditTarget | null>(null);

  const isAdmin = Boolean(
    user && user.email === BOOTSTRAP_ADMIN_EMAIL && user.emailVerified
  );

  // Apply light/dark theme class on root <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    localStorage.setItem(THEME_KEY, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem(LANG_KEY, lang);
  }, [lang]);

  // Startup connection check & Auth gate
  useEffect(() => {
    testConnection();
    const unsub = onAuthStateChanged(auth, (u) => {
      setUser(u);
      setAuthReady(true);
    });
    return unsub;
  }, []);

  const loadData = useCallback(async () => {
    const [data, subs, sections] = await Promise.all([
      fetchAllData(isAdmin),
      fetchMemorySubmissions(isAdmin).catch(() => [] as MemorySubmission[]),
      fetchCustomSections(isAdmin).catch(() => [] as CustomSection[]),
    ]);
    setConfig(data.siteConfig);
    setAboutItems(data.aboutItems);
    setJournalPosts(data.journalPosts);
    setAlbums(data.albums);
    setAlbumPhotos(data.albumPhotos);
    setInterests(data.interests);
    setMemories(data.memories);
    setMemorySubmissions(subs);
    setCustomSections(sections);
    setTracks(data.tracks);
    setAnnouncements(data.announcements);
  }, [isAdmin]);

  useEffect(() => {
    if (!authReady) return;
    loadData();
  }, [authReady, loadData]);

  // Record analytics visit once per route mount (gentle on quota)
  useEffect(() => {
    if (!authReady) return;
    const key = `babjxoxo_visited_${route}`;
    if (!sessionStorage.getItem(key)) {
      sessionStorage.setItem(key, '1');
      recordPageVisit(route === 'home');
    }
  }, [authReady, route]);

  // Back to top visibility
  useEffect(() => {
    const onScroll = () => setShowBackToTop(window.scrollY > 400);
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const navigate = (next: PageRoute) => {
    setRoute(next);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRandomPick = () => {
    const pool: Array<() => void> = [];
    journalPosts.filter((p) => p.isPublic).forEach((p) => {
      pool.push(() => {
        setInitialPost(p);
        navigate('journal');
        setToast(lang === 'vi' ? `Ngẫu nhiên: ${p.title}` : `Random: ${p.title}`);
      });
    });
    albums.filter((a) => a.isPublic && !a.isPasswordProtected).forEach((a) => {
      pool.push(() => {
        setInitialAlbum(a);
        navigate('albums');
        setToast(lang === 'vi' ? `Ngẫu nhiên: Album ${a.title}` : `Random: ${a.title}`);
      });
    });
    if (memories.some((m) => m.isPublic)) {
      pool.push(() => {
        navigate('memories');
        setToast(lang === 'vi' ? 'Ngẫu nhiên: Dòng thời gian kỷ niệm' : 'Random: Memories Timeline');
      });
    }
    if (pool.length === 0) return;
    pool[Math.floor(Math.random() * pool.length)]();
  };

  const openCustomSection = (sectionId: string) => {
    setActiveCustomSectionId(sectionId);
    setRoute('custom');
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const openAddCustomSection = () => {
    setEditingCustomSection(null);
    setSectionModalOpen(true);
  };

  const openEditCustomSection = (section: CustomSection) => {
    setEditingCustomSection(section);
    setSectionModalOpen(true);
  };

  const activeCustomSection =
    customSections.find((s) => s.id === activeCustomSectionId) || null;

  const visibleNavCustomSections = customSections.filter((s) => s.isVisible);

  // Primary nav links matching the clean 3-zone Top Bar Contract
  const primaryNav: Array<{ id: PageRoute; label: string }> = [
    { id: 'about', label: getLabel(config, 'nav.about', lang, 'Giới thiệu', 'About') },
    { id: 'journal', label: getLabel(config, 'nav.journal', lang, 'Nhật ký', 'Journal') },
    { id: 'albums', label: getLabel(config, 'nav.albums', lang, 'Album', 'Album') },
    { id: 'interests', label: getLabel(config, 'nav.interests', lang, 'Sở thích', 'Interests') },
    { id: 'memories', label: getLabel(config, 'nav.memories', lang, 'Kỷ niệm', 'Memories') },
    { id: 'forum', label: getLabel(config, 'nav.forum', lang, 'Diễn đàn', 'Forum') },
  ];
  const contactNavLabel = getLabel(config, 'nav.contact', lang, 'Liên hệ', 'Contact');

  return (
    <div className="min-h-screen flex flex-col bg-[#FFFFFF] dark:bg-[#0A0A0A] text-[#111111] dark:text-[#F5F5F5] relative">
      {/* Subtle Analog Film Grain Overlay */}
      <div className="film-grain" aria-hidden="true" />
      <CustomCursor />

      {/* Sticky Top Announcement Ribbon + Clean 3-Zone Header */}
      <div className="sticky top-0 z-40">
        <AnnouncementBar
          config={config}
          items={announcements}
          lang={lang}
          isAdmin={isAdmin}
          onQuickEdit={setQuickEditTarget}
        />
        <header className="h-16 px-4 sm:px-8 border-b border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/88 dark:bg-[#0A0A0A]/88 backdrop-blur-xl flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            onClick={() => navigate('home')}
            className="font-editorial text-2xl sm:text-[26px] font-semibold tracking-tight whitespace-nowrap shrink-0 hover:opacity-75 transition-opacity"
          >
            {config.siteName}
          </button>

          {/* Zone 2: concise single-line nav links (scrolls gently if extra custom sections are added) */}
          <nav className="hidden md:flex items-center gap-5 min-w-0 overflow-x-auto no-scrollbar text-[13px] font-medium text-[#777777] dark:text-[#A0A0A0]">
            {primaryNav.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111111] dark:hover:text-[#F5F5F5] ${
                  route === item.id
                    ? 'text-[#111111] dark:text-[#F5F5F5] underline underline-offset-8 decoration-1'
                    : ''
                }`}
              >
                {item.label}
              </button>
            ))}
            {visibleNavCustomSections.map((sec) => (
              <button
                key={sec.id}
                onClick={() => openCustomSection(sec.id)}
                className={`whitespace-nowrap shrink-0 transition-colors hover:text-[#111111] dark:hover:text-[#F5F5F5] ${
                  route === 'custom' && activeCustomSectionId === sec.id
                    ? 'text-[#111111] dark:text-[#F5F5F5] underline underline-offset-8 decoration-1'
                    : ''
                }`}
              >
                {sec.title}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 primary action (desktop) + menu button (mobile) */}
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={() => navigate('contact')}
              className="hidden sm:inline-flex px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-88 transition-opacity whitespace-nowrap shrink-0"
            >
              {contactNavLabel}
            </button>
            <button
              onClick={() => setMobileMenuOpen((o) => !o)}
              aria-label="Toggle menu"
              className="md:hidden p-2 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]"
            >
              {mobileMenuOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
            </button>
          </div>
        </header>
      </div>

      {/* Mobile Navigation Drawer */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <motion.div
            initial={{ opacity: 0, y: -12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            transition={{ duration: 0.18 }}
            className="md:hidden fixed inset-x-0 top-24 z-30 border-b border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/96 dark:bg-[#0A0A0A]/96 backdrop-blur-xl px-6 py-5 space-y-2 editorial-shadow"
          >
            <button onClick={() => navigate('home')} className="block w-full text-left py-2.5 text-sm font-medium border-b border-[#E5E5E5]/60 dark:border-[#2B2B2B]/60">
              {lang === 'vi' ? 'Trang chủ' : 'Home'}
            </button>
            {primaryNav.map((item) => (
              <button
                key={item.id}
                onClick={() => navigate(item.id)}
                className="block w-full text-left py-2.5 text-sm font-medium border-b border-[#E5E5E5]/60 dark:border-[#2B2B2B]/60"
              >
                {item.label}
              </button>
            ))}
            {visibleNavCustomSections.map((sec) => (
              <button
                key={sec.id}
                onClick={() => openCustomSection(sec.id)}
                className="block w-full text-left py-2.5 text-sm font-medium border-b border-[#E5E5E5]/60 dark:border-[#2B2B2B]/60"
              >
                {sec.title}
              </button>
            ))}
            <button onClick={() => navigate('contact')} className="block w-full text-left py-2.5 text-sm font-medium border-b border-[#E5E5E5]/60 dark:border-[#2B2B2B]/60">
              {contactNavLabel}
            </button>
            <button onClick={() => navigate('admin')} className="block w-full text-left py-2.5 text-sm font-medium text-[#777777] dark:text-[#A0A0A0]">
              Admin
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Content Container */}
      <main className="flex-1 w-full max-w-[1200px] mx-auto px-4 sm:px-8 pt-6">
        {/* Quiet In-Canvas Utility Bar (Theme, Language, Search, Random, Admin) */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-6 text-xs text-[#777777] dark:text-[#A0A0A0]">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate('home')}
              className={`hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors ${
                route === 'home' ? 'text-[#111111] dark:text-[#F5F5F5] font-medium' : ''
              }`}
            >
              {lang === 'vi' ? 'Trang chủ' : 'Home'}
            </button>
            <span aria-hidden="true">/</span>
            <span className="font-mono text-[11px] truncate max-w-[160px]">
              {route === 'custom' && activeCustomSection ? activeCustomSection.title : route}
            </span>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tên các tab menu' : 'Rename menu tags'}
                onClick={() => setQuickEditTarget({ kind: 'labels', group: 'nav' })}
                className="w-6 h-6"
              />
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              onClick={() => setSearchOpen(true)}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors"
              title={lang === 'vi' ? 'Tìm kiếm & lọc' : 'Search & filter'}
            >
              <Search className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{lang === 'vi' ? 'Tìm kiếm' : 'Search'}</span>
            </button>
            <button
              onClick={handleRandomPick}
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors"
              title={lang === 'vi' ? 'Khám phá ngẫu nhiên' : 'Random'}
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Random</span>
            </button>
            <button
              onClick={() => setLang((l) => (l === 'vi' ? 'en' : 'vi'))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors font-mono uppercase"
              title={lang === 'vi' ? 'Chuyển ngôn ngữ' : 'Switch language'}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{lang}</span>
            </button>
            <button
              onClick={() => setTheme((t) => (t === 'light' ? 'dark' : 'light'))}
              className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors"
              aria-label={theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
            >
              {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
            </button>
            <button
              onClick={() => navigate('admin')}
              className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg transition-colors ${
                route === 'admin'
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'hover:bg-[#EAEAEA] dark:hover:bg-[#303030] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
              }`}
              title="Admin"
            >
              <Shield className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Admin</span>
            </button>
          </div>
        </div>

        {/* Animated Route Content */}
        <AnimatePresence mode="wait">
          <motion.div
            key={route === 'custom' ? `custom-${activeCustomSectionId || ''}` : route}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
          >
            {route === 'home' && (
              <HomePage
                config={config}
                lang={lang}
                isAdmin={isAdmin}
                posts={journalPosts.filter((p) => isAdmin || p.isPublic)}
                albums={albums.filter((a) => isAdmin || a.isPublic)}
                photos={albumPhotos.filter((p) => isAdmin || p.isPublic)}
                memories={memories.filter((m) => isAdmin || m.isPublic)}
                customSections={customSections}
                onNavigate={navigate}
                onOpenPost={(p) => {
                  setInitialPost(p);
                  navigate('journal');
                }}
                onOpenAlbum={(a) => {
                  setInitialAlbum(a);
                  navigate('albums');
                }}
                onOpenCustomSection={openCustomSection}
                onAddCustomSection={openAddCustomSection}
                onRandomPick={handleRandomPick}
                onQuickEdit={setQuickEditTarget}
              />
            )}

            {route === 'about' && (
              <AboutPage
                config={config}
                items={aboutItems}
                lang={lang}
                isAdmin={isAdmin}
                onQuickEdit={setQuickEditTarget}
              />
            )}

            {route === 'journal' && (
              <JournalPage
                config={config}
                posts={journalPosts}
                lang={lang}
                isAdmin={isAdmin}
                initialOpenPost={initialPost}
                onClearInitialPost={() => setInitialPost(null)}
                onToast={setToast}
                onPostsChange={setJournalPosts}
                onQuickEdit={setQuickEditTarget}
              />
            )}

            {route === 'albums' && (
              <AlbumsPage
                config={config}
                albums={albums}
                photos={albumPhotos}
                lang={lang}
                isAdmin={isAdmin}
                initialAlbum={initialAlbum}
                onClearInitialAlbum={() => setInitialAlbum(null)}
                onToast={setToast}
                onQuickEdit={setQuickEditTarget}
              />
            )}

            {route === 'interests' && (
              <InterestsPage
                config={config}
                interests={interests}
                lang={lang}
                isAdmin={isAdmin}
                onQuickEdit={setQuickEditTarget}
              />
            )}

            {route === 'memories' && (
              <MemoriesPage
                config={config}
                memories={memories}
                submissions={memorySubmissions}
                lang={lang}
                isAdmin={isAdmin}
                onQuickEdit={setQuickEditTarget}
                onSubmissionsChange={setMemorySubmissions}
                onToast={setToast}
              />
            )}

            {route === 'forum' && (
              <ForumPage
                config={config}
                lang={lang}
                isAdmin={isAdmin}
                onQuickEdit={setQuickEditTarget}
                onToast={setToast}
              />
            )}

            {route === 'custom' && activeCustomSection && (
              <CustomSectionPage
                section={activeCustomSection}
                lang={lang}
                isAdmin={isAdmin}
                onEditSection={openEditCustomSection}
                onReloadSections={loadData}
                onSectionDeleted={async () => {
                  setActiveCustomSectionId(null);
                  await loadData();
                  navigate('home');
                }}
                onToast={setToast}
              />
            )}

            {route === 'contact' && (
              <ContactPage
                config={config}
                lang={lang}
                isAdmin={isAdmin}
                onQuickEdit={setQuickEditTarget}
                onToast={setToast}
              />
            )}

            {route === 'admin' && (
              <AdminPage
                user={user}
                isAdmin={isAdmin}
                config={config}
                aboutItems={aboutItems}
                journalPosts={journalPosts}
                albums={albums}
                albumPhotos={albumPhotos}
                interests={interests}
                memories={memories}
                customSections={customSections}
                tracks={tracks}
                announcements={announcements}
                onReload={loadData}
                onOpenCustomSection={openCustomSection}
                onAddCustomSection={openAddCustomSection}
                onEditCustomSection={openEditCustomSection}
                onToast={setToast}
              />
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      {/* Editorial Footer */}
      <footer className="mt-16 border-t border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5]/60 dark:bg-[#111111]/60 pb-24 sm:pb-14">
        <div className="max-w-[1200px] mx-auto px-4 sm:px-8 py-14 flex flex-col sm:flex-row items-start sm:items-end justify-between gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-4xl tracking-tight">{config.siteName}.</h2>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Sửa chân trang & mạng xã hội' : 'Edit footer & social links'}
                  onClick={() => setQuickEditTarget({ kind: 'site', focus: 'footer' })}
                />
              )}
            </div>
            <p className="text-sm text-[#777777] dark:text-[#A0A0A0]">
              {config.footerClosing}
            </p>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0] pt-2">
              © {new Date().getFullYear()} {config.copyrightName} · @{config.username}
            </p>
          </div>

          <div className="flex items-center gap-3">
            {config.instagramVisible && isSafeExternalUrl(config.instagramUrl) && (
              <a
                href={config.instagramUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Instagram"
                className="p-3 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#111111] hover:text-[#FFFFFF] dark:hover:bg-[#F5F5F5] dark:hover:text-[#111111] transition-colors"
              >
                <InstagramIcon className="w-4 h-4" />
              </a>
            )}
            {config.discordVisible && isSafeExternalUrl(config.discordUrl) && (
              <a
                href={config.discordUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Discord"
                className="p-3 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#111111] hover:text-[#FFFFFF] dark:hover:bg-[#F5F5F5] dark:hover:text-[#111111] transition-colors"
              >
                <DiscordIcon className="w-4 h-4" />
              </a>
            )}
            {config.pinterestVisible && isSafeExternalUrl(config.pinterestUrl) && (
              <a
                href={config.pinterestUrl}
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Pinterest"
                className="p-3 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#111111] hover:text-[#FFFFFF] dark:hover:bg-[#F5F5F5] dark:hover:text-[#111111] transition-colors"
              >
                <PinterestIcon className="w-4 h-4" />
              </a>
            )}
          </div>
        </div>
      </footer>

      {/* Back to top button */}
      {showBackToTop && (
        <button
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Back to top"
          className="fixed bottom-20 right-4 z-40 p-2.5 rounded-full border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/90 dark:bg-[#151515]/90 backdrop-blur-md editorial-shadow hover:scale-105 transition-transform"
        >
          <ArrowUp className="w-4 h-4" />
        </button>
      )}

      {/* Persistent Music Player (never unmounts across route changes) */}
      <MusicPlayer
        tracks={tracks}
        lang={lang}
        isAdmin={isAdmin}
        onReloadTracks={loadData}
        onToast={setToast}
      />

      {/* Global Search & Filter Modal */}
      <SearchModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        lang={lang}
        posts={journalPosts.filter((p) => isAdmin || p.isPublic)}
        photos={albumPhotos.filter((p) => isAdmin || p.isPublic)}
        memories={memories.filter((m) => isAdmin || m.isPublic)}
        onSelectPost={(p) => {
          setInitialPost(p);
          navigate('journal');
        }}
        onNavigate={navigate}
        onRandomPick={handleRandomPick}
      />

      <InlineEditModal
        target={isAdmin ? quickEditTarget : null}
        siteConfig={config}
        albums={albums}
        aboutItems={aboutItems}
        journalPosts={journalPosts}
        interests={interests}
        onClose={() => setQuickEditTarget(null)}
        onSaved={loadData}
        onToast={setToast}
      />

      <CustomSectionFormModal
        open={isAdmin && sectionModalOpen}
        editing={editingCustomSection}
        defaultOrder={customSections.length + 1}
        lang={lang}
        onClose={() => setSectionModalOpen(false)}
        onSaved={async (savedId) => {
          await loadData();
          if (!editingCustomSection) {
            openCustomSection(savedId);
          }
        }}
        onToast={setToast}
      />

      <Toast message={toast} onClose={() => setToast(null)} />
    </div>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <AppInner />
    </ErrorBoundary>
  );
}
