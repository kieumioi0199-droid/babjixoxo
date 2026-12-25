export type PageRoute =
  | 'home'
  | 'about'
  | 'journal'
  | 'albums'
  | 'interests'
  | 'memories'
  | 'forum'
  | 'custom'
  | 'contact'
  | 'admin';

export type Language = 'vi' | 'en';
export type ThemeMode = 'light' | 'dark';

export type InterestCategory =
  | 'music'
  | 'movies'
  | 'books'
  | 'art'
  | 'games'
  | 'places'
  | 'curiosities'
  | 'other';

export type TrackPlatform = 'soundcloud' | 'youtube' | 'spotify' | 'audio';

export interface SiteConfig {
  siteName: string;
  displayName: string;
  username: string;
  homeTitle: string;
  shortIntro: string;
  quote: string;
  greeting: string;
  footerClosing: string;
  copyrightName: string;
  journalSectionName: string;
  journalSectionDesc: string;
  avatarUrl: string;
  coverUrl: string;
  homeImageUrl: string;
  instagramUrl: string;
  instagramLabel: string;
  instagramVisible: boolean;
  pinterestUrl: string;
  pinterestLabel: string;
  pinterestVisible: boolean;
  discordUrl: string;
  discordLabel: string;
  discordVisible: boolean;
  allowComments: boolean;
  allowMessages: boolean;
  allowMemorySubmissions?: boolean;
  allowForumPosts?: boolean;
  customLabelsJson?: string;
  defaultTheme: ThemeMode;
  defaultLanguage: Language;
  updatedAt?: unknown;
}

export interface AboutItem {
  id: string;
  title: string;
  content: string;
  category?: string;
  imageUrl?: string;
  order: number;
  isVisible: boolean;
  isSensitive: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface JournalPost {
  id: string;
  title: string;
  excerpt?: string;
  content: string;
  category: string;
  tags: string[];
  imageUrl?: string;
  dateStr: string;
  isPinned: boolean;
  isPublic: boolean;
  likesCount: number;
  viewsCount: number;
  authorId: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Album {
  id: string;
  title: string;
  description?: string;
  category: string;
  coverUrl?: string;
  dateStr?: string;
  isPublic: boolean;
  isFeatured: boolean;
  isPasswordProtected: boolean;
  passwordSalt?: string;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AlbumPhoto {
  id: string;
  albumId: string;
  url: string;
  caption?: string;
  dateStr?: string;
  order: number;
  isFeatured: boolean;
  isPublic: boolean;
  createdAt?: unknown;
}

export interface VaultPhoto {
  id: string;
  url: string;
  caption?: string;
  dateStr?: string;
}

export interface InterestItem {
  id: string;
  category: InterestCategory;
  title: string;
  subtitle?: string;
  description?: string;
  imageUrl?: string;
  linkUrl?: string;
  tags: string[];
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemoryItem {
  id: string;
  title: string;
  description?: string;
  dateStr: string;
  location?: string;
  imageUrl?: string;
  isPinned: boolean;
  isPublic: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface MemorySubmission {
  id: string;
  memoryId?: string;
  displayName: string;
  isAnonymous: boolean;
  content?: string;
  imageUrl?: string;
  imageData?: string;
  isVisible: boolean;
  createdAt?: { seconds?: number } | unknown;
}

export interface MemoryReply {
  id: string;
  submissionId: string;
  displayName: string;
  isAnonymous: boolean;
  content: string;
  isVisible: boolean;
  createdAt?: { seconds?: number } | unknown;
  updatedAt?: { seconds?: number } | unknown;
}

export type ForumPostType = 'post' | 'card' | 'letter';
export type ForumCardTheme = 'classic' | 'paper' | 'ink';

export interface ForumPost {
  id: string;
  postType: ForumPostType;
  title?: string;
  content?: string;
  displayName: string;
  isAnonymous: boolean;
  imageUrl?: string;
  imageData?: string;
  cardTheme?: ForumCardTheme;
  isPrivateToAdmin: boolean;
  isVisible: boolean;
  isPinned: boolean;
  createdAt?: { seconds?: number } | unknown;
  updatedAt?: { seconds?: number } | unknown;
}

export interface ForumComment {
  id: string;
  postId: string;
  displayName: string;
  isAnonymous: boolean;
  content: string;
  isVisible: boolean;
  createdAt?: { seconds?: number } | unknown;
  updatedAt?: { seconds?: number } | unknown;
}

export interface MusicTrack {
  id: string;
  title: string;
  artist?: string;
  sourceUrl: string;
  platform: TrackPlatform;
  coverUrl?: string;
  order: number;
  isLocal?: boolean;
  createdAt?: unknown;
}

export interface AnnouncementItem {
  id: string;
  title: string;
  content: string;
  dateStr: string;
  isPinned: boolean;
  isActive: boolean;
  expiresAtStr?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CommentItem {
  id: string;
  postId: string;
  displayName: string;
  content: string;
  createdAt?: { seconds?: number } | unknown;
}

export interface VisitorMessage {
  id: string;
  name: string;
  contact?: string;
  message: string;
  isRead: boolean;
  createdAt?: { seconds?: number } | unknown;
}

export interface AnalyticsDaily {
  dateKey: string;
  views: number;
  homeViews: number;
  updatedAt?: unknown;
}

export type CustomEntryType = 'photo' | 'note' | 'post';

export interface CustomSection {
  id: string;
  title: string;
  eyebrow?: string;
  description?: string;
  coverUrl?: string;
  order: number;
  isVisible: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomSubsection {
  id: string;
  sectionId: string;
  title: string;
  description?: string;
  coverUrl?: string;
  order: number;
  isVisible: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomEntry {
  id: string;
  sectionId: string;
  subsectionId: string;
  entryType: CustomEntryType;
  title?: string;
  content?: string;
  imageUrl?: string;
  dateStr: string;
  isVisible: boolean;
  isPinned: boolean;
  order: number;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export const FIELD_LIMITS = {
  siteName: 60,
  displayName: 120,
  username: 60,
  homeTitle: 120,
  shortIntro: 400,
  quote: 300,
  greeting: 120,
  title: 180,
  content: 20000,
  commentName: 60,
  commentBody: 600,
  messageName: 80,
  messageBody: 1500,
  memorySubName: 60,
  memorySubBody: 1000,
  memoryReplyBody: 800,
  forumName: 60,
  forumTitle: 140,
  forumBody: 4000,
  forumCommentBody: 1000,
  customSectionTitle: 80,
  customSectionEyebrow: 60,
  customSectionDesc: 500,
  customSubTitle: 120,
  customSubDesc: 500,
  customEntryTitle: 180,
  customEntryBody: 10000,
  url: 1000,
  imageData: 250000,
  maxTags: 10,
} as const;
