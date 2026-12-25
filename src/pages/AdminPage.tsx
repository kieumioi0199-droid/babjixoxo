import { useEffect, useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
  updatePassword,
  User,
} from 'firebase/auth';
import {
  BarChart3,
  Bell,
  BookOpen,
  Eye,
  EyeOff,
  FolderKanban,
  Heart,
  Home,
  Image as ImageIcon,
  KeyRound,
  LogOut,
  MessageSquare,
  Music,
  Pencil,
  Plus,
  Save,
  Trash2,
  User as UserIcon,
} from 'lucide-react';
import { auth, BOOTSTRAP_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import {
  AboutItem,
  Album,
  AlbumPhoto,
  AnalyticsDaily,
  AnnouncementItem,
  CommentItem,
  CustomSection,
  InterestCategory,
  InterestItem,
  JournalPost,
  MemoryItem,
  MemorySubmission,
  MusicTrack,
  SiteConfig,
  VaultPhoto,
  VisitorMessage,
} from '../types';
import {
  deleteAboutItem,
  deleteAlbum,
  deleteAlbumPhoto,
  deleteAnnouncement,
  deleteComment,
  deleteCustomSection,
  deleteInterest,
  deleteJournalPost,
  deleteMemory,
  deleteMemorySubmission,
  deleteMessage,
  deleteTrack,
  ensureDefaultTracksSeededIfEmpty,
  exportFullBackup,
  fetchAnalytics,
  fetchComments,
  fetchMemorySubmissions,
  fetchMessages,
  markMessageRead,
  saveAboutItem,
  saveAlbum,
  saveAlbumPhoto,
  saveAnnouncement,
  saveInterest,
  saveJournalPost,
  saveMemory,
  saveSiteConfig,
  saveTrack,
  saveVaultPhotos,
  seedDatabaseWithDefaults,
  toggleCustomSectionVisibility,
  toggleMemorySubmissionVisibility,
} from '../lib/store';
import { detectTrackPlatform, LOCAL_IMAGES } from '../data/defaults';
import { AdminMediaUpload } from '../components/admin/AdminMediaUpload';
import { AdminStatsTab } from '../components/admin/AdminStatsTab';
import { ResilientImage } from '../components/ResilientImage';

type AdminTab =
  | 'stats'
  | 'home'
  | 'about'
  | 'journal'
  | 'albums'
  | 'interests'
  | 'memories'
  | 'custom'
  | 'music'
  | 'announcements'
  | 'interactions'
  | 'security';

interface AdminPageProps {
  user: User | null;
  isAdmin: boolean;
  config: SiteConfig;
  aboutItems: AboutItem[];
  journalPosts: JournalPost[];
  albums: Album[];
  albumPhotos: AlbumPhoto[];
  interests: InterestItem[];
  memories: MemoryItem[];
  customSections: CustomSection[];
  tracks: MusicTrack[];
  announcements: AnnouncementItem[];
  onReload: () => Promise<void>;
  onOpenCustomSection: (sectionId: string) => void;
  onAddCustomSection: () => void;
  onEditCustomSection: (section: CustomSection) => void;
  onToast: (msg: string) => void;
}

export function AdminPage({
  user,
  isAdmin,
  config,
  aboutItems,
  journalPosts,
  albums,
  albumPhotos,
  interests,
  memories,
  customSections,
  tracks,
  announcements,
  onReload,
  onOpenCustomSection,
  onAddCustomSection,
  onEditCustomSection,
  onToast,
}: AdminPageProps) {
  const [tab, setTab] = useState<AdminTab>('stats');
  const [saving, setSaving] = useState(false);
  const [seeding, setSeeding] = useState(false);
  const [confirmDeleteCustomId, setConfirmDeleteCustomId] = useState<string | null>(null);

  // Email/password login (optional Firebase Auth Email provider)
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [authError, setAuthError] = useState('');
  const [newPassword, setNewPassword] = useState('');

  // Server-loaded admin data
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [messages, setMessages] = useState<VisitorMessage[]>([]);
  const [memorySubs, setMemorySubs] = useState<MemorySubmission[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsDaily[]>([]);

  // Draft SiteConfig
  const [cfg, setCfg] = useState<SiteConfig>(config);
  useEffect(() => {
    setCfg(config);
  }, [config]);

  useEffect(() => {
    if (!isAdmin) return;
    fetchComments().then(setComments).catch(() => {});
    fetchMessages().then(setMessages).catch(() => {});
    fetchMemorySubmissions(true).then(setMemorySubs).catch(() => {});
    fetchAnalytics().then(setAnalytics).catch(() => {});
  }, [isAdmin]);

  // About form
  const [aboutEditId, setAboutEditId] = useState<string | null>(null);
  const [aboutDraft, setAboutDraft] = useState({
    title: '',
    category: 'Cá nhân',
    content: '',
    imageUrl: '',
    order: 1,
    isVisible: true,
    isSensitive: false,
  });

  // Journal form + live preview
  const [postEditId, setPostEditId] = useState<string | null>(null);
  const [previewPost, setPreviewPost] = useState(false);
  const [postDraft, setPostDraft] = useState({
    title: '',
    excerpt: '',
    content: '',
    category: 'Nhật ký',
    tagsStr: '',
    imageUrl: '',
    dateStr: new Date().toISOString().slice(0, 10),
    isPinned: false,
    isPublic: true,
  });

  // Album & photo & vault forms
  const [albumEditId, setAlbumEditId] = useState<string | null>(null);
  const [albumDraft, setAlbumDraft] = useState({
    title: '',
    description: '',
    category: 'Editorial',
    coverUrl: '',
    dateStr: new Date().toISOString().slice(0, 7),
    isPublic: true,
    isFeatured: false,
    isPasswordProtected: false,
    passcode: '',
    order: 1,
  });
  const [photoDraft, setPhotoDraft] = useState({
    albumId: albums[0]?.id || '',
    url: '',
    caption: '',
    dateStr: new Date().toISOString().slice(0, 10),
    isFeatured: false,
    isPublic: true,
    order: 1,
  });
  const [vaultDraft, setVaultDraft] = useState({
    albumId: '',
    passcode: '',
    photoUrl: '',
    caption: '',
  });

  // Interest form
  const [intEditId, setIntEditId] = useState<string | null>(null);
  const [intDraft, setIntDraft] = useState({
    category: 'music' as InterestCategory,
    title: '',
    subtitle: '',
    description: '',
    imageUrl: '',
    linkUrl: '',
    tagsStr: '',
    order: 1,
  });

  // Memory form
  const [memEditId, setMemEditId] = useState<string | null>(null);
  const [memDraft, setMemDraft] = useState({
    title: '',
    description: '',
    dateStr: new Date().toISOString().slice(0, 10),
    location: '',
    imageUrl: '',
    isPinned: false,
    isPublic: true,
  });

  // Track form
  const [trackEditId, setTrackEditId] = useState<string | null>(null);
  const [trackDraft, setTrackDraft] = useState({
    title: '',
    artist: '',
    sourceUrl: '',
    coverUrl: '',
    order: 1,
  });

  // Announcement form
  const [annEditId, setAnnEditId] = useState<string | null>(null);
  const [annDraft, setAnnDraft] = useState({
    title: '',
    content: '',
    dateStr: new Date().toISOString().slice(0, 10),
    expiresAtStr: '',
    isPinned: false,
    isActive: true,
  });

  const handleGoogleSignIn = async () => {
    setAuthError('');
    try {
      await signInWithPopup(auth, googleProvider);
      onToast('Đăng nhập Admin thành công.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Đăng nhập thất bại.');
    }
  };

  const handleEmailLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPass);
      setLoginPass('');
      onToast('Đăng nhập thành công.');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? `${err.message} (Lưu ý: để dùng Email/Mật khẩu hãy bật provider Email/Password trong Firebase Console, hoặc đăng nhập nhanh bằng Google.)`
          : 'Không thể đăng nhập.'
      );
    }
  };

  const handlePasswordChange = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!auth.currentUser || newPassword.length < 6) {
      onToast('Mật khẩu mới phải từ 6 ký tự.');
      return;
    }
    try {
      await updatePassword(auth.currentUser, newPassword);
      setNewPassword('');
      onToast('Đã cập nhật mật khẩu thành công.');
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Vui lòng đăng nhập lại bằng Email/Mật khẩu để đổi mật khẩu.'
      );
    }
  };

  if (!user || !isAdmin) {
    return (
      <div className="max-w-md mx-auto py-16 px-6 space-y-6">
        <div className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] p-8 editorial-shadow space-y-6">
          <div className="space-y-2 text-center">
            <p className="text-xs font-mono text-[#777777] dark:text-[#A0A0A0]">
              Admin Studio · babjxoxo
            </p>
            <h1 className="font-editorial text-4xl">Đăng nhập quản trị</h1>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
              Xác thực phía máy chủ qua Firebase Authentication.
            </p>
          </div>

          {user && !isAdmin && (
            <div className="p-3.5 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B] text-xs space-y-2">
              <p>
                Tài khoản <strong>{user.email}</strong> không có quyền quản trị viên.
                Vui lòng đăng nhập bằng tài khoản chủ website ({BOOTSTRAP_ADMIN_EMAIL}).
              </p>
              <button
                onClick={() => signOut(auth)}
                className="underline font-medium"
              >
                Đăng xuất
              </button>
            </div>
          )}

          <button
            onClick={handleGoogleSignIn}
            className="w-full py-3 text-sm font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 transition-opacity"
          >
            Đăng nhập bằng Google
          </button>

          <div className="relative py-1 flex items-center">
            <div className="flex-1 border-t border-[#E5E5E5] dark:border-[#2B2B2B]" />
            <span className="px-3 text-[11px] text-[#777777] dark:text-[#A0A0A0]">
              hoặc email & mật khẩu
            </span>
            <div className="flex-1 border-t border-[#E5E5E5] dark:border-[#2B2B2B]" />
          </div>

          <form onSubmit={handleEmailLogin} className="space-y-3">
            <input
              type="email"
              value={loginEmail}
              onChange={(e) => setLoginEmail(e.target.value)}
              placeholder="Email quản trị"
              required
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#0A0A0A] focus:outline-none"
            />
            <input
              type="password"
              value={loginPass}
              onChange={(e) => setLoginPass(e.target.value)}
              placeholder="Mật khẩu"
              required
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#0A0A0A] focus:outline-none"
            />
            <button
              type="submit"
              className="w-full py-2.5 text-sm font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
            >
              Đăng nhập
            </button>
          </form>

          {authError && (
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0] leading-relaxed">
              {authError}
            </p>
          )}
        </div>
      </div>
    );
  }

  const tabs: Array<{ id: AdminTab; label: string; icon: React.ReactNode }> = [
    { id: 'stats', label: 'Thống kê', icon: <BarChart3 className="w-4 h-4" /> },
    { id: 'home', label: 'Trang chủ', icon: <Home className="w-4 h-4" /> },
    { id: 'about', label: 'About Me', icon: <UserIcon className="w-4 h-4" /> },
    { id: 'journal', label: 'Nhật ký', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'albums', label: 'Album', icon: <ImageIcon className="w-4 h-4" /> },
    { id: 'interests', label: 'Sở thích', icon: <Heart className="w-4 h-4" /> },
    { id: 'memories', label: 'Kỷ niệm', icon: <Bell className="w-4 h-4" /> },
    { id: 'custom', label: 'Mục tùy chỉnh', icon: <FolderKanban className="w-4 h-4" /> },
    { id: 'music', label: 'Âm nhạc', icon: <Music className="w-4 h-4" /> },
    { id: 'announcements', label: 'Thông báo', icon: <Bell className="w-4 h-4" /> },
    { id: 'interactions', label: 'Tương tác', icon: <MessageSquare className="w-4 h-4" /> },
    { id: 'security', label: 'Bảo mật', icon: <KeyRound className="w-4 h-4" /> },
  ];

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await saveSiteConfig(cfg);
      await onReload();
      onToast('Đã lưu cấu hình trang chủ.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi khi lưu.');
    } finally {
      setSaving(false);
    }
  };

  const handleSeed = async () => {
    setSeeding(true);
    try {
      await seedDatabaseWithDefaults();
      await onReload();
      onToast('Đã khởi tạo toàn bộ dữ liệu mẫu lên Firestore!');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Lỗi khởi tạo dữ liệu.');
    } finally {
      setSeeding(false);
    }
  };

  const inputCls =
    'w-full px-3.5 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]';
  const btnPrimary =
    'inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50';

  return (
    <div className="space-y-8 pb-20">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-6">
        <div>
          <p className="text-xs font-mono text-[#777777] dark:text-[#A0A0A0]">
            Admin Studio · {user.email}
          </p>
          <h1 className="font-editorial text-4xl">Bảng quản trị</h1>
        </div>
        <button
          onClick={() => signOut(auth)}
          className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
        >
          <LogOut className="w-3.5 h-3.5" />
          <span>Đăng xuất</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Sidebar Tabs */}
        <aside className="lg:col-span-3 flex lg:flex-col gap-1.5 overflow-x-auto lg:overflow-visible pb-2 lg:pb-0">
          {tabs.map((t) => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2.5 px-4 py-2.5 text-xs font-medium rounded-xl whitespace-nowrap transition-colors ${
                tab === t.id
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'text-[#777777] dark:text-[#A0A0A0] hover:bg-[#F5F5F5] dark:hover:bg-[#151515]'
              }`}
            >
              {t.icon}
              <span>{t.label}</span>
            </button>
          ))}
        </aside>

        {/* Panel Content */}
        <section className="lg:col-span-9 min-w-0">
          {tab === 'stats' && (
            <AdminStatsTab
              analytics={analytics}
              posts={journalPosts}
              albums={albums}
              photos={albumPhotos}
              memories={memories}
              comments={comments}
              onSeed={handleSeed}
              onBackup={() =>
                exportFullBackup({
                  siteConfig: config,
                  aboutItems,
                  journalPosts,
                  albums,
                  albumPhotos,
                  interests,
                  memories,
                  tracks,
                  announcements,
                })
              }
              seeding={seeding}
            />
          )}

          {tab === 'home' && (
            <form onSubmit={handleSaveConfig} className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-3xl">Quản lý Trang chủ & Giao diện</h2>
                <button type="submit" disabled={saving} className={btnPrimary}>
                  <Save className="w-3.5 h-3.5" />
                  <span>{saving ? 'Đang lưu…' : 'Lưu cấu hình'}</span>
                </button>
              </div>
              <div className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Tên website</label>
                  <input className={inputCls} value={cfg.siteName} onChange={(e) => setCfg({ ...cfg, siteName: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Tên hiển thị</label>
                  <input className={inputCls} value={cfg.displayName} onChange={(e) => setCfg({ ...cfg, displayName: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Username</label>
                  <input className={inputCls} value={cfg.username} onChange={(e) => setCfg({ ...cfg, username: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Tiêu đề trang chủ</label>
                  <input className={inputCls} value={cfg.homeTitle} onChange={(e) => setCfg({ ...cfg, homeTitle: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Lời chào</label>
                  <input className={inputCls} value={cfg.greeting} onChange={(e) => setCfg({ ...cfg, greeting: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Câu kết Footer</label>
                  <input className={inputCls} value={cfg.footerClosing} onChange={(e) => setCfg({ ...cfg, footerClosing: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#777777] block mb-1">Giới thiệu ngắn</label>
                  <textarea rows={2} className={inputCls} value={cfg.shortIntro} onChange={(e) => setCfg({ ...cfg, shortIntro: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#777777] block mb-1">Quote đại diện</label>
                  <input className={inputCls} value={cfg.quote} onChange={(e) => setCfg({ ...cfg, quote: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Tên khu nhật ký</label>
                  <input className={inputCls} value={cfg.journalSectionName} onChange={(e) => setCfg({ ...cfg, journalSectionName: e.target.value })} />
                </div>
                <div>
                  <label className="text-xs text-[#777777] block mb-1">Copyright</label>
                  <input className={inputCls} value={cfg.copyrightName} onChange={(e) => setCfg({ ...cfg, copyrightName: e.target.value })} />
                </div>
                <div className="sm:col-span-2">
                  <label className="text-xs text-[#777777] block mb-1">Mô tả khu nhật ký</label>
                  <input className={inputCls} value={cfg.journalSectionDesc} onChange={(e) => setCfg({ ...cfg, journalSectionDesc: e.target.value })} />
                </div>
                <div className="sm:col-span-2 space-y-3 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                  <AdminMediaUpload label="Ảnh đại diện" value={cfg.avatarUrl} onChange={(url) => setCfg({ ...cfg, avatarUrl: url })} folder="profile" onToast={onToast} />
                  <AdminMediaUpload label="Ảnh bìa" value={cfg.coverUrl} onChange={(url) => setCfg({ ...cfg, coverUrl: url })} folder="profile" onToast={onToast} />
                  <AdminMediaUpload label="Ảnh trang chủ" value={cfg.homeImageUrl} onChange={(url) => setCfg({ ...cfg, homeImageUrl: url })} folder="profile" onToast={onToast} />
                </div>
                <div className="sm:col-span-2 grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={cfg.instagramVisible} onChange={(e) => setCfg({ ...cfg, instagramVisible: e.target.checked })} />
                      Hiện Instagram
                    </label>
                    <input className={inputCls} value={cfg.instagramLabel} onChange={(e) => setCfg({ ...cfg, instagramLabel: e.target.value })} placeholder="Tên hiển thị" />
                    <input className={inputCls} value={cfg.instagramUrl} onChange={(e) => setCfg({ ...cfg, instagramUrl: e.target.value })} placeholder="URL" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={cfg.pinterestVisible} onChange={(e) => setCfg({ ...cfg, pinterestVisible: e.target.checked })} />
                      Hiện Pinterest
                    </label>
                    <input className={inputCls} value={cfg.pinterestLabel} onChange={(e) => setCfg({ ...cfg, pinterestLabel: e.target.value })} placeholder="Tên hiển thị" />
                    <input className={inputCls} value={cfg.pinterestUrl} onChange={(e) => setCfg({ ...cfg, pinterestUrl: e.target.value })} placeholder="URL" />
                  </div>
                  <div className="space-y-1.5">
                    <label className="flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={cfg.discordVisible} onChange={(e) => setCfg({ ...cfg, discordVisible: e.target.checked })} />
                      Hiện Discord
                    </label>
                    <input className={inputCls} value={cfg.discordLabel} onChange={(e) => setCfg({ ...cfg, discordLabel: e.target.value })} placeholder="Tên hiển thị" />
                    <input className={inputCls} value={cfg.discordUrl} onChange={(e) => setCfg({ ...cfg, discordUrl: e.target.value })} placeholder="URL" />
                  </div>
                </div>
                <div className="sm:col-span-2 flex flex-wrap gap-6 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B] text-xs">
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.allowComments} onChange={(e) => setCfg({ ...cfg, allowComments: e.target.checked })} />
                    Cho phép bình luận
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.allowMessages} onChange={(e) => setCfg({ ...cfg, allowMessages: e.target.checked })} />
                    Cho phép gửi tin nhắn
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.allowMemorySubmissions !== false} onChange={(e) => setCfg({ ...cfg, allowMemorySubmissions: e.target.checked })} />
                    Cho phép khách gửi ảnh & lời nhắn Kỷ niệm
                  </label>
                  <label className="flex items-center gap-2">
                    <input type="checkbox" checked={cfg.allowForumPosts !== false} onChange={(e) => setCfg({ ...cfg, allowForumPosts: e.target.checked })} />
                    Cho phép đăng bài & bình luận trên Diễn đàn
                  </label>
                </div>
              </div>
            </form>
          )}

          {tab === 'about' && (
            <div className="space-y-6">
              <h2 className="font-editorial text-3xl">Quản lý About Me</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveAboutItem(aboutDraft, aboutEditId || undefined);
                  setAboutEditId(null);
                  setAboutDraft({ title: '', category: 'Cá nhân', content: '', imageUrl: '', order: aboutItems.length + 1, isVisible: true, isSensitive: false });
                  await onReload();
                  onToast('Đã lưu mục About Me.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input className={inputCls} placeholder="Tiêu đề *" required value={aboutDraft.title} onChange={(e) => setAboutDraft({ ...aboutDraft, title: e.target.value })} />
                  <input className={inputCls} placeholder="Nhóm" value={aboutDraft.category} onChange={(e) => setAboutDraft({ ...aboutDraft, category: e.target.value })} />
                  <input type="number" className={inputCls} placeholder="Thứ tự" value={aboutDraft.order} onChange={(e) => setAboutDraft({ ...aboutDraft, order: Number(e.target.value) })} />
                </div>
                <textarea rows={3} required className={inputCls} placeholder="Nội dung *" value={aboutDraft.content} onChange={(e) => setAboutDraft({ ...aboutDraft, content: e.target.value })} />
                <AdminMediaUpload label="Ảnh minh họa" value={aboutDraft.imageUrl} onChange={(url) => setAboutDraft({ ...aboutDraft, imageUrl: url })} folder="about" onToast={onToast} />
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1 text-xs">
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={aboutDraft.isVisible} onChange={(e) => setAboutDraft({ ...aboutDraft, isVisible: e.target.checked })} /> Hiển thị</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={aboutDraft.isSensitive} onChange={(e) => setAboutDraft({ ...aboutDraft, isSensitive: e.target.checked })} /> Ẩn nhạy cảm</label>
                  </div>
                  <div className="flex gap-2">
                    {aboutEditId && <button type="button" onClick={() => setAboutEditId(null)} className="px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]">Hủy</button>}
                    <button type="submit" className={btnPrimary}><Plus className="w-3.5 h-3.5" /> {aboutEditId ? 'Cập nhật' : 'Thêm mục'}</button>
                  </div>
                </div>
              </form>
              <div className="space-y-2.5">
                {aboutItems.map((it) => (
                  <div key={it.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-editorial text-xl truncate">{it.title}</p>
                      <p className="text-xs text-[#777777] font-mono">#{it.order} · {it.category} · {it.isVisible ? 'Hiện' : 'Ẩn'}{it.isSensitive ? ' · Nhạy cảm' : ''}</p>
                    </div>
                    <div className="flex gap-2 shrink-0 text-xs">
                      <button onClick={() => { setAboutEditId(it.id); setAboutDraft({ title: it.title, category: it.category || '', content: it.content, imageUrl: it.imageUrl || '', order: it.order, isVisible: it.isVisible, isSensitive: it.isSensitive }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteAboutItem(it.id); await onReload(); onToast('Đã xóa.'); }} className="text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'journal' && (
            <div className="space-y-6">
              <div className="flex items-center justify-between">
                <h2 className="font-editorial text-3xl">Quản lý Nhật ký</h2>
                <button type="button" onClick={() => setPreviewPost((p) => !p)} className="px-3.5 py-1.5 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]">
                  {previewPost ? 'Quay lại soạn thảo' : 'Xem trước'}
                </button>
              </div>
              {previewPost ? (
                <div className="p-8 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] space-y-4">
                  <p className="text-xs font-mono text-[#777777]">{postDraft.category} · {postDraft.dateStr}</p>
                  <h3 className="font-editorial text-4xl">{postDraft.title || 'Tiêu đề bài viết'}</h3>
                  {postDraft.imageUrl && <ResilientImage src={postDraft.imageUrl} fallbackSrc={LOCAL_IMAGES.journalCafe} alt={postDraft.title} className="w-full max-h-72 object-cover rounded-xl" />}
                  <p className="whitespace-pre-wrap text-sm leading-relaxed">{postDraft.content}</p>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    await saveJournalPost(
                      { ...postDraft, tags: postDraft.tagsStr.split(',').map((t) => t.trim()).filter(Boolean) },
                      postEditId || undefined
                    );
                    setPostEditId(null);
                    setPostDraft({ title: '', excerpt: '', content: '', category: 'Nhật ký', tagsStr: '', imageUrl: '', dateStr: new Date().toISOString().slice(0, 10), isPinned: false, isPublic: true });
                    await onReload();
                    onToast('Đã lưu bài viết.');
                  }}
                  className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
                >
                  <input className={inputCls} placeholder="Tiêu đề bài viết *" required value={postDraft.title} onChange={(e) => setPostDraft({ ...postDraft, title: e.target.value })} />
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <input className={inputCls} placeholder="Danh mục" required value={postDraft.category} onChange={(e) => setPostDraft({ ...postDraft, category: e.target.value })} />
                    <input className={inputCls} placeholder="Tags (phân tách bằng dấu phẩy)" value={postDraft.tagsStr} onChange={(e) => setPostDraft({ ...postDraft, tagsStr: e.target.value })} />
                    <input type="date" className={inputCls} required value={postDraft.dateStr} onChange={(e) => setPostDraft({ ...postDraft, dateStr: e.target.value })} />
                  </div>
                  <input className={inputCls} placeholder="Tóm tắt ngắn" value={postDraft.excerpt} onChange={(e) => setPostDraft({ ...postDraft, excerpt: e.target.value })} />
                  <textarea rows={6} required className={inputCls} placeholder="Nội dung bài viết *" value={postDraft.content} onChange={(e) => setPostDraft({ ...postDraft, content: e.target.value })} />
                  <AdminMediaUpload label="Ảnh minh họa" value={postDraft.imageUrl} onChange={(url) => setPostDraft({ ...postDraft, imageUrl: url })} folder="journal" onToast={onToast} />
                  <div className="flex flex-wrap items-center justify-between gap-3 text-xs pt-1">
                    <div className="flex gap-4">
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={postDraft.isPinned} onChange={(e) => setPostDraft({ ...postDraft, isPinned: e.target.checked })} /> Ghim nổi bật</label>
                      <label className="flex items-center gap-1.5"><input type="checkbox" checked={postDraft.isPublic} onChange={(e) => setPostDraft({ ...postDraft, isPublic: e.target.checked })} /> Công khai</label>
                    </div>
                    <div className="flex gap-2">
                      {postEditId && <button type="button" onClick={() => setPostEditId(null)} className="px-3 py-2 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B]">Hủy</button>}
                      <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {postEditId ? 'Cập nhật bài viết' : 'Đăng bài viết'}</button>
                    </div>
                  </div>
                </form>
              )}
              <div className="space-y-2.5">
                {journalPosts.map((p) => (
                  <div key={p.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-editorial text-xl truncate">{p.title}</p>
                      <p className="text-xs text-[#777777] font-mono tabular-nums">{p.dateStr} · {p.category} · {p.isPublic ? 'Công khai' : 'Riêng tư'}{p.isPinned ? ' · Ghim' : ''}</p>
                    </div>
                    <div className="flex items-center gap-3 shrink-0 text-xs">
                      <button onClick={() => { setPostEditId(p.id); setPostDraft({ title: p.title, excerpt: p.excerpt || '', content: p.content, category: p.category, tagsStr: p.tags.join(', '), imageUrl: p.imageUrl || '', dateStr: p.dateStr, isPinned: p.isPinned, isPublic: p.isPublic }); setPreviewPost(false); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteJournalPost(p.id); await onReload(); onToast('Đã xóa bài viết.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'albums' && (
            <div className="space-y-8">
              <h2 className="font-editorial text-3xl">Quản lý Album & Hình ảnh</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveAlbum(albumDraft, albumEditId || undefined, albumDraft.passcode || undefined);
                  setAlbumEditId(null);
                  setAlbumDraft({ title: '', description: '', category: 'Editorial', coverUrl: '', dateStr: new Date().toISOString().slice(0, 7), isPublic: true, isFeatured: false, isPasswordProtected: false, passcode: '', order: albums.length + 1 });
                  await onReload();
                  onToast('Đã lưu album.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <p className="text-xs font-semibold">1. Tạo / Sửa Album</p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input className={inputCls} placeholder="Tên album *" required value={albumDraft.title} onChange={(e) => setAlbumDraft({ ...albumDraft, title: e.target.value })} />
                  <input className={inputCls} placeholder="Chủ đề" required value={albumDraft.category} onChange={(e) => setAlbumDraft({ ...albumDraft, category: e.target.value })} />
                  <input type="number" className={inputCls} placeholder="Thứ tự" value={albumDraft.order} onChange={(e) => setAlbumDraft({ ...albumDraft, order: Number(e.target.value) })} />
                </div>
                <input className={inputCls} placeholder="Mô tả ngắn" value={albumDraft.description} onChange={(e) => setAlbumDraft({ ...albumDraft, description: e.target.value })} />
                <AdminMediaUpload label="Ảnh bìa album" value={albumDraft.coverUrl} onChange={(url) => setAlbumDraft({ ...albumDraft, coverUrl: url })} folder="albums" onToast={onToast} />
                <div className="flex flex-wrap items-center gap-4 text-xs">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={albumDraft.isPublic} onChange={(e) => setAlbumDraft({ ...albumDraft, isPublic: e.target.checked })} /> Công khai</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={albumDraft.isFeatured} onChange={(e) => setAlbumDraft({ ...albumDraft, isFeatured: e.target.checked })} /> Nổi bật trang chủ</label>
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={albumDraft.isPasswordProtected} onChange={(e) => setAlbumDraft({ ...albumDraft, isPasswordProtected: e.target.checked })} /> Khóa mật khẩu</label>
                </div>
                {albumDraft.isPasswordProtected && (
                  <input type="password" className={inputCls} placeholder="Đặt mật khẩu bảo vệ (để trống nếu giữ nguyên)" value={albumDraft.passcode} onChange={(e) => setAlbumDraft({ ...albumDraft, passcode: e.target.value })} />
                )}
                <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {albumEditId ? 'Cập nhật album' : 'Tạo album'}</button>
              </form>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  const targetAlbum = photoDraft.albumId || albums[0]?.id;
                  if (!targetAlbum || !photoDraft.url) return;
                  await saveAlbumPhoto({ ...photoDraft, albumId: targetAlbum });
                  setPhotoDraft({ ...photoDraft, url: '', caption: '' });
                  await onReload();
                  onToast('Đã thêm ảnh vào album.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <p className="text-xs font-semibold">2. Thêm ảnh vào album công khai</p>
                <select className={inputCls} value={photoDraft.albumId || albums[0]?.id || ''} onChange={(e) => setPhotoDraft({ ...photoDraft, albumId: e.target.value })}>
                  {albums.filter((a) => !a.isPasswordProtected).map((a) => (
                    <option key={a.id} value={a.id}>{a.title}</option>
                  ))}
                </select>
                <AdminMediaUpload label="Hình ảnh (URL hoặc tải lên)" value={photoDraft.url} onChange={(url) => setPhotoDraft({ ...photoDraft, url })} folder="photos" onToast={onToast} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input className={inputCls} placeholder="Chú thích ảnh" value={photoDraft.caption} onChange={(e) => setPhotoDraft({ ...photoDraft, caption: e.target.value })} />
                  <input type="date" className={inputCls} value={photoDraft.dateStr} onChange={(e) => setPhotoDraft({ ...photoDraft, dateStr: e.target.value })} />
                </div>
                <div className="flex items-center justify-between text-xs">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={photoDraft.isFeatured} onChange={(e) => setPhotoDraft({ ...photoDraft, isFeatured: e.target.checked })} /> Nổi bật trang chủ</label>
                  <button type="submit" className={btnPrimary}><Plus className="w-3.5 h-3.5" /> Thêm ảnh</button>
                </div>
              </form>

              {albums.some((a) => a.isPasswordProtected) && (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const target = albums.find((a) => a.id === vaultDraft.albumId && a.isPasswordProtected);
                    if (!target || !target.passwordSalt || !vaultDraft.passcode || !vaultDraft.photoUrl) return;
                    const photo: VaultPhoto = {
                      id: `vp-${Date.now().toString(36)}`,
                      url: vaultDraft.photoUrl,
                      caption: vaultDraft.caption,
                      dateStr: new Date().toISOString().slice(0, 10),
                    };
                    await saveVaultPhotos(target.id, target.passwordSalt, vaultDraft.passcode, [photo]);
                    setVaultDraft({ ...vaultDraft, photoUrl: '', caption: '' });
                    onToast('Đã lưu ảnh vào kho bảo mật.');
                  }}
                  className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
                >
                  <p className="text-xs font-semibold">3. Cập nhật ảnh cho album khóa mật khẩu</p>
                  <select className={inputCls} value={vaultDraft.albumId} onChange={(e) => setVaultDraft({ ...vaultDraft, albumId: e.target.value })} required>
                    <option value="">Chọn album khóa mật khẩu</option>
                    {albums.filter((a) => a.isPasswordProtected).map((a) => (
                      <option key={a.id} value={a.id}>{a.title}</option>
                    ))}
                  </select>
                  <input type="password" className={inputCls} placeholder="Mật khẩu album *" required value={vaultDraft.passcode} onChange={(e) => setVaultDraft({ ...vaultDraft, passcode: e.target.value })} />
                  <AdminMediaUpload label="Ảnh riêng tư" value={vaultDraft.photoUrl} onChange={(url) => setVaultDraft({ ...vaultDraft, photoUrl: url })} folder="vault" onToast={onToast} />
                  <input className={inputCls} placeholder="Chú thích" value={vaultDraft.caption} onChange={(e) => setVaultDraft({ ...vaultDraft, caption: e.target.value })} />
                  <button type="submit" className={btnPrimary}>Lưu vào kho bảo mật</button>
                </form>
              )}

              <div className="space-y-2.5">
                {albums.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div>
                      <p className="font-editorial text-xl">{a.title}</p>
                      <p className="text-xs text-[#777777] font-mono">{a.category} · {a.isPublic ? 'Công khai' : 'Riêng tư'}{a.isPasswordProtected ? ' · Có mật khẩu' : ''}</p>
                    </div>
                    <div className="flex gap-3 text-xs">
                      <button onClick={() => { setAlbumEditId(a.id); setAlbumDraft({ title: a.title, description: a.description || '', category: a.category, coverUrl: a.coverUrl || '', dateStr: a.dateStr || '', isPublic: a.isPublic, isFeatured: a.isFeatured, isPasswordProtected: a.isPasswordProtected, passcode: '', order: a.order }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteAlbum(a.id); await onReload(); onToast('Đã xóa album.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {albumPhotos.map((ph) => (
                  <div key={ph.id} className="relative rounded-xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B]">
                    <ResilientImage src={ph.url} fallbackSrc={LOCAL_IMAGES.avatar} alt={ph.caption || ''} className="aspect-square w-full object-cover" />
                    <button onClick={async () => { await deleteAlbumPhoto(ph.id); await onReload(); onToast('Đã xóa ảnh.'); }} className="absolute top-2 right-2 p-1.5 rounded-full bg-black/70 text-white"><Trash2 className="w-3.5 h-3.5" /></button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'interests' && (
            <div className="space-y-6">
              <h2 className="font-editorial text-3xl">Quản lý Sở thích</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveInterest({ ...intDraft, tags: intDraft.tagsStr.split(',').map((t) => t.trim()).filter(Boolean) }, intEditId || undefined);
                  setIntEditId(null);
                  setIntDraft({ category: 'music', title: '', subtitle: '', description: '', imageUrl: '', linkUrl: '', tagsStr: '', order: interests.length + 1 });
                  await onReload();
                  onToast('Đã lưu sở thích.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <select className={inputCls} value={intDraft.category} onChange={(e) => setIntDraft({ ...intDraft, category: e.target.value as InterestCategory })}>
                    <option value="music">Âm nhạc</option>
                    <option value="movies">Phim ảnh</option>
                    <option value="books">Sách</option>
                    <option value="art">Nghệ thuật</option>
                    <option value="games">Trò chơi</option>
                    <option value="places">Địa điểm yêu thích</option>
                    <option value="curiosities">Điều quan tâm</option>
                    <option value="other">Khác</option>
                  </select>
                  <input className={inputCls} placeholder="Tiêu đề *" required value={intDraft.title} onChange={(e) => setIntDraft({ ...intDraft, title: e.target.value })} />
                  <input className={inputCls} placeholder="Phụ đề / Nghệ sĩ" value={intDraft.subtitle} onChange={(e) => setIntDraft({ ...intDraft, subtitle: e.target.value })} />
                </div>
                <textarea rows={2} className={inputCls} placeholder="Mô tả" value={intDraft.description} onChange={(e) => setIntDraft({ ...intDraft, description: e.target.value })} />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input className={inputCls} placeholder="Đường dẫn ngoài (https://...)" value={intDraft.linkUrl} onChange={(e) => setIntDraft({ ...intDraft, linkUrl: e.target.value })} />
                  <input className={inputCls} placeholder="Tags (cách bằng dấu phẩy)" value={intDraft.tagsStr} onChange={(e) => setIntDraft({ ...intDraft, tagsStr: e.target.value })} />
                </div>
                <AdminMediaUpload label="Ảnh minh họa" value={intDraft.imageUrl} onChange={(url) => setIntDraft({ ...intDraft, imageUrl: url })} folder="interests" onToast={onToast} />
                <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {intEditId ? 'Cập nhật' : 'Thêm sở thích'}</button>
              </form>
              <div className="space-y-2">
                {interests.map((i) => (
                  <div key={i.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div>
                      <p className="font-editorial text-xl">{i.title}</p>
                      <p className="text-xs text-[#777777] font-mono">{i.category} · {i.subtitle}</p>
                    </div>
                    <div className="flex gap-3 text-xs">
                      <button onClick={() => { setIntEditId(i.id); setIntDraft({ category: i.category, title: i.title, subtitle: i.subtitle || '', description: i.description || '', imageUrl: i.imageUrl || '', linkUrl: i.linkUrl || '', tagsStr: i.tags.join(', '), order: i.order }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteInterest(i.id); await onReload(); onToast('Đã xóa.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'memories' && (
            <div className="space-y-6">
              <h2 className="font-editorial text-3xl">Quản lý Kỷ niệm</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveMemory(memDraft, memEditId || undefined);
                  setMemEditId(null);
                  setMemDraft({ title: '', description: '', dateStr: new Date().toISOString().slice(0, 10), location: '', imageUrl: '', isPinned: false, isPublic: true });
                  await onReload();
                  onToast('Đã lưu kỷ niệm.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input className={inputCls} placeholder="Tiêu đề cột mốc *" required value={memDraft.title} onChange={(e) => setMemDraft({ ...memDraft, title: e.target.value })} />
                  <input type="date" className={inputCls} required value={memDraft.dateStr} onChange={(e) => setMemDraft({ ...memDraft, dateStr: e.target.value })} />
                  <input className={inputCls} placeholder="Địa điểm" value={memDraft.location} onChange={(e) => setMemDraft({ ...memDraft, location: e.target.value })} />
                </div>
                <textarea rows={3} className={inputCls} placeholder="Mô tả kỷ niệm" value={memDraft.description} onChange={(e) => setMemDraft({ ...memDraft, description: e.target.value })} />
                <AdminMediaUpload label="Hình ảnh kỷ niệm" value={memDraft.imageUrl} onChange={(url) => setMemDraft({ ...memDraft, imageUrl: url })} folder="memories" onToast={onToast} />
                <div className="flex items-center justify-between text-xs">
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={memDraft.isPinned} onChange={(e) => setMemDraft({ ...memDraft, isPinned: e.target.checked })} /> Ghim</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={memDraft.isPublic} onChange={(e) => setMemDraft({ ...memDraft, isPublic: e.target.checked })} /> Công khai</label>
                  </div>
                  <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {memEditId ? 'Cập nhật' : 'Thêm kỷ niệm'}</button>
                </div>
              </form>
              <div className="space-y-2">
                {memories.map((m) => (
                  <div key={m.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div>
                      <p className="font-editorial text-xl">{m.title}</p>
                      <p className="text-xs text-[#777777] font-mono tabular-nums">{m.dateStr} · {m.isPublic ? 'Công khai' : 'Riêng tư'}{m.isPinned ? ' · Ghim' : ''}</p>
                    </div>
                    <div className="flex gap-3 text-xs">
                      <button onClick={() => { setMemEditId(m.id); setMemDraft({ title: m.title, description: m.description || '', dateStr: m.dateStr, location: m.location || '', imageUrl: m.imageUrl || '', isPinned: m.isPinned, isPublic: m.isPublic }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteMemory(m.id); await onReload(); onToast('Đã xóa.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'music' && (
            <div className="space-y-6">
              <h2 className="font-editorial text-3xl">Quản lý Âm nhạc</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await ensureDefaultTracksSeededIfEmpty();
                  const platform = detectTrackPlatform(trackDraft.sourceUrl);
                  await saveTrack({ ...trackDraft, platform }, trackEditId || undefined);
                  setTrackEditId(null);
                  setTrackDraft({ title: '', artist: '', sourceUrl: '', coverUrl: '', order: tracks.length + 1 });
                  await onReload();
                  onToast('Đã lưu bài hát.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input className={inputCls} placeholder="Tên bài hát *" required value={trackDraft.title} onChange={(e) => setTrackDraft({ ...trackDraft, title: e.target.value })} />
                  <input className={inputCls} placeholder="Nghệ sĩ" value={trackDraft.artist} onChange={(e) => setTrackDraft({ ...trackDraft, artist: e.target.value })} />
                  <input type="number" className={inputCls} placeholder="Thứ tự" value={trackDraft.order} onChange={(e) => setTrackDraft({ ...trackDraft, order: Number(e.target.value) })} />
                </div>
                <input className={inputCls} placeholder="Link SoundCloud / YouTube / Spotify / MP3 *" required value={trackDraft.sourceUrl} onChange={(e) => setTrackDraft({ ...trackDraft, sourceUrl: e.target.value })} />
                <AdminMediaUpload label="Ảnh bìa bài hát" value={trackDraft.coverUrl} onChange={(url) => setTrackDraft({ ...trackDraft, coverUrl: url })} folder="music" onToast={onToast} />
                <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {trackEditId ? 'Cập nhật bài hát' : 'Thêm bài hát'}</button>
              </form>
              <div className="space-y-2">
                {tracks.map((tr) => (
                  <div key={tr.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <p className="font-medium text-sm truncate">{tr.title}</p>
                      <p className="text-xs text-[#777777] font-mono truncate">#{tr.order} · {tr.platform} · {tr.artist}</p>
                    </div>
                    <div className="flex gap-3 text-xs shrink-0">
                      <button onClick={() => { setTrackEditId(tr.id); setTrackDraft({ title: tr.title, artist: tr.artist || '', sourceUrl: tr.sourceUrl, coverUrl: tr.coverUrl || '', order: tr.order }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await ensureDefaultTracksSeededIfEmpty(); await deleteTrack(tr.id); await onReload(); onToast('Đã xóa bài hát.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'custom' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-editorial text-3xl">Mục tùy chỉnh</h2>
                  <p className="text-xs text-[#777777] dark:text-[#A0A0A0] mt-1">
                    Tự tạo thêm các mục hiển thị cùng Nhật ký, Kỷ niệm, Diễn đàn. Bên trong mỗi mục có thể chia nhỏ thành Album 1, 2, 3 để đăng ảnh, note và bài viết.
                  </p>
                </div>
                <button type="button" onClick={onAddCustomSection} className={btnPrimary}>
                  <Plus className="w-3.5 h-3.5" /> Thêm mục mới
                </button>
              </div>

              {customSections.length === 0 ? (
                <div className="p-8 rounded-2xl border border-dashed border-[#D8D8D8] dark:border-[#2B2B2B] text-center text-sm text-[#777777]">
                  Chưa có mục tùy chỉnh nào. Nhấn &quot;Thêm mục mới&quot; để bắt đầu.
                </div>
              ) : (
                <div className="space-y-2.5">
                  {customSections.map((sec) => (
                    <div
                      key={sec.id}
                      className={`p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex flex-wrap items-center justify-between gap-3 ${
                        !sec.isVisible ? 'opacity-65' : ''
                      }`}
                    >
                      <div className="min-w-0 flex-1 space-y-0.5">
                        <div className="flex items-center gap-2">
                          <p className="font-medium text-sm truncate">{sec.title}</p>
                          <span className="text-[10px] font-mono text-[#777777]">
                            #{sec.order} · {sec.isVisible ? 'Đang hiện' : 'Đang ẩn'}
                          </span>
                        </div>
                        {sec.description && (
                          <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-1">
                            {sec.description}
                          </p>
                        )}
                      </div>
                      <div className="flex items-center gap-2 text-xs shrink-0">
                        <button
                          type="button"
                          onClick={() => onOpenCustomSection(sec.id)}
                          className="px-3 py-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                        >
                          Mở mục
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditCustomSection(sec)}
                          className="p-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                          title="Sửa tên / nội dung"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await toggleCustomSectionVisibility(sec, !sec.isVisible);
                            await onReload();
                            onToast(sec.isVisible ? 'Đã ẩn mục.' : 'Đã hiển thị mục.');
                          }}
                          className="p-1.5 rounded-lg border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                          title={sec.isVisible ? 'Ẩn mục' : 'Hiện mục'}
                        >
                          {sec.isVisible ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            if (confirmDeleteCustomId !== sec.id) {
                              setConfirmDeleteCustomId(sec.id);
                              setTimeout(() => setConfirmDeleteCustomId((c) => (c === sec.id ? null : c)), 3500);
                              return;
                            }
                            await deleteCustomSection(sec.id);
                            setConfirmDeleteCustomId(null);
                            await onReload();
                            onToast(`Đã xóa mục "${sec.title}".`);
                          }}
                          className={`inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border ${
                            confirmDeleteCustomId === sec.id
                              ? 'bg-red-600 text-white border-red-600'
                              : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#777777] hover:text-red-600'
                          }`}
                          title="Xóa mục"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          {confirmDeleteCustomId === sec.id && <span>Xóa?</span>}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'announcements' && (
            <div className="space-y-6">
              <h2 className="font-editorial text-3xl">Quản lý Thông báo</h2>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  await saveAnnouncement(annDraft, annEditId || undefined);
                  setAnnEditId(null);
                  setAnnDraft({ title: '', content: '', dateStr: new Date().toISOString().slice(0, 10), expiresAtStr: '', isPinned: false, isActive: true });
                  await onReload();
                  onToast('Đã lưu thông báo.');
                }}
                className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-3"
              >
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <input className={inputCls} placeholder="Tiêu đề *" required value={annDraft.title} onChange={(e) => setAnnDraft({ ...annDraft, title: e.target.value })} />
                  <input type="date" className={inputCls} required value={annDraft.dateStr} onChange={(e) => setAnnDraft({ ...annDraft, dateStr: e.target.value })} />
                  <input type="date" className={inputCls} placeholder="Ngày hết hạn" value={annDraft.expiresAtStr} onChange={(e) => setAnnDraft({ ...annDraft, expiresAtStr: e.target.value })} />
                </div>
                <textarea rows={3} className={inputCls} placeholder="Nội dung *" required value={annDraft.content} onChange={(e) => setAnnDraft({ ...annDraft, content: e.target.value })} />
                <div className="flex items-center justify-between text-xs">
                  <div className="flex gap-4">
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={annDraft.isPinned} onChange={(e) => setAnnDraft({ ...annDraft, isPinned: e.target.checked })} /> Ghim quan trọng</label>
                    <label className="flex items-center gap-1.5"><input type="checkbox" checked={annDraft.isActive} onChange={(e) => setAnnDraft({ ...annDraft, isActive: e.target.checked })} /> Hiển thị</label>
                  </div>
                  <button type="submit" className={btnPrimary}><Save className="w-3.5 h-3.5" /> {annEditId ? 'Cập nhật' : 'Tạo thông báo'}</button>
                </div>
              </form>
              <div className="space-y-2">
                {announcements.map((a) => (
                  <div key={a.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between gap-4">
                    <div>
                      <p className="font-editorial text-xl">{a.title}</p>
                      <p className="text-xs text-[#777777] font-mono">{a.dateStr} · {a.isActive ? 'Đang bật' : 'Đã ẩn'}{a.isPinned ? ' · Ghim' : ''}</p>
                    </div>
                    <div className="flex gap-3 text-xs">
                      <button onClick={() => { setAnnEditId(a.id); setAnnDraft({ title: a.title, content: a.content, dateStr: a.dateStr, expiresAtStr: a.expiresAtStr || '', isPinned: a.isPinned, isActive: a.isActive }); }} className="underline">Sửa</button>
                      <button onClick={async () => { await deleteAnnouncement(a.id); await onReload(); onToast('Đã xóa.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {tab === 'interactions' && (
            <div className="space-y-8">
              <h2 className="font-editorial text-3xl">Quản lý Tương tác</h2>
              <div className="space-y-3">
                <h3 className="font-editorial text-2xl">Tin nhắn riêng ({messages.length})</h3>
                {messages.length === 0 ? (
                  <p className="text-xs text-[#777777]">Chưa có tin nhắn nào.</p>
                ) : (
                  messages.map((m) => (
                    <div key={m.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] space-y-2">
                      <div className="flex items-center justify-between text-xs text-[#777777]">
                        <span><strong className="text-[#111111] dark:text-[#F5F5F5]">{m.name}</strong> {m.contact ? `· ${m.contact}` : ''} · {m.isRead ? 'Đã đọc' : 'Mới'}</span>
                        <div className="flex gap-3">
                          <button onClick={async () => { await markMessageRead(m.id, !m.isRead); setMessages((prev) => prev.map((x) => (x.id === m.id ? { ...x, isRead: !x.isRead } : x))); }} className="underline">
                            {m.isRead ? 'Đánh dấu chưa đọc' : 'Đánh dấu đã đọc'}
                          </button>
                          <button onClick={async () => { await deleteMessage(m.id); setMessages((prev) => prev.filter((x) => x.id !== m.id)); onToast('Đã xóa tin nhắn.'); }}><Trash2 className="w-4 h-4" /></button>
                        </div>
                      </div>
                      <p className="text-sm whitespace-pre-wrap">{m.message}</p>
                    </div>
                  ))
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                <h3 className="font-editorial text-2xl">Kỷ niệm khách gửi ({memorySubs.length})</h3>
                {memorySubs.length === 0 ? (
                  <p className="text-xs text-[#777777]">Chưa có ảnh hoặc lời nhắn nào trong mục Kỷ niệm.</p>
                ) : (
                  <div className="space-y-2.5">
                    {memorySubs.map((sub) => {
                      const imgSrc = sub.imageData || sub.imageUrl || '';
                      const targetMem = sub.memoryId
                        ? memories.find((m) => m.id === sub.memoryId)
                        : null;
                      return (
                        <div
                          key={sub.id}
                          className={`p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] flex items-start justify-between gap-4 ${
                            sub.isVisible ? '' : 'opacity-60'
                          }`}
                        >
                          <div className="flex items-start gap-3 min-w-0">
                            {imgSrc && (
                              <img
                                src={imgSrc}
                                alt={sub.displayName}
                                className="w-16 h-16 rounded-lg object-cover border border-[#E5E5E5] dark:border-[#2B2B2B] shrink-0"
                              />
                            )}
                            <div className="min-w-0 space-y-1">
                              <p className="text-xs font-semibold">
                                {sub.displayName}
                                {sub.isAnonymous && (
                                  <span className="ml-1.5 font-mono font-normal text-[#777777]">(ẩn danh)</span>
                                )}
                                {!sub.isVisible && (
                                  <span className="ml-1.5 font-mono font-normal text-[#777777]">· Đang ẩn</span>
                                )}
                              </p>
                              {targetMem && (
                                <p className="text-[11px] font-mono text-[#777777] truncate">
                                  Cột mốc: {targetMem.title}
                                </p>
                              )}
                              {sub.content && (
                                <p className="text-sm whitespace-pre-wrap break-words">{sub.content}</p>
                              )}
                            </div>
                          </div>
                          <div className="flex items-center gap-2.5 shrink-0">
                            <button
                              type="button"
                              title={sub.isVisible ? 'Ẩn khỏi trang công khai' : 'Hiện lại trên trang công khai'}
                              onClick={async () => {
                                try {
                                  const next = !sub.isVisible;
                                  await toggleMemorySubmissionVisibility(sub.id, next);
                                  setMemorySubs((prev) =>
                                    prev.map((x) => (x.id === sub.id ? { ...x, isVisible: next } : x))
                                  );
                                  await onReload();
                                  onToast(next ? 'Đã hiện lại kỷ niệm.' : 'Đã ẩn kỷ niệm.');
                                } catch (err) {
                                  onToast(err instanceof Error ? err.message : 'Không thể cập nhật.');
                                }
                              }}
                              className="text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                            >
                              {sub.isVisible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                            </button>
                            <button
                              type="button"
                              title="Xóa"
                              onClick={async () => {
                                try {
                                  await deleteMemorySubmission(sub.id);
                                  setMemorySubs((prev) => prev.filter((x) => x.id !== sub.id));
                                  await onReload();
                                  onToast('Đã xóa kỷ niệm khách gửi.');
                                } catch (err) {
                                  onToast(err instanceof Error ? err.message : 'Không thể xóa.');
                                }
                              }}
                              className="text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                <h3 className="font-editorial text-2xl">Bình luận bài viết ({comments.length})</h3>
                {comments.length === 0 ? (
                  <p className="text-xs text-[#777777]">Chưa có bình luận nào.</p>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] flex items-start justify-between gap-4">
                      <div>
                        <p className="text-xs font-semibold">{c.displayName} <span className="font-mono font-normal text-[#777777]">· {c.postId}</span></p>
                        <p className="text-sm mt-1">{c.content}</p>
                      </div>
                      <button onClick={async () => { await deleteComment(c.id); setComments((prev) => prev.filter((x) => x.id !== c.id)); onToast('Đã xóa bình luận.'); }} className="text-[#777777]"><Trash2 className="w-4 h-4" /></button>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'security' && (
            <div className="space-y-6 max-w-lg">
              <h2 className="font-editorial text-3xl">Bảo mật & Tài khoản</h2>
              <form onSubmit={handlePasswordChange} className="p-6 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] space-y-4">
                <p className="text-xs text-[#777777] leading-relaxed">
                  Đổi mật khẩu cho tài khoản Firebase Email/Password (nếu bạn đăng nhập bằng Google, mật khẩu được quản lý an toàn qua Google).
                </p>
                <input
                  type="password"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mật khẩu mới (tối thiểu 6 ký tự)"
                  minLength={6}
                  required
                  className={inputCls}
                />
                <button type="submit" className={btnPrimary}>Cập nhật mật khẩu</button>
              </form>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
