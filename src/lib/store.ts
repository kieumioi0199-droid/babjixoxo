import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  increment,
  limit,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { auth, db, storage, handleFirestoreError, OperationType, safeId } from './firebase';
import {
  AboutItem,
  Album,
  AlbumPhoto,
  AnalyticsDaily,
  AnnouncementItem,
  CommentItem,
  CustomEntry,
  CustomEntryType,
  CustomSection,
  CustomSubsection,
  FIELD_LIMITS,
  ForumCardTheme,
  ForumComment,
  ForumPost,
  ForumPostType,
  InterestItem,
  JournalPost,
  MemoryItem,
  MemoryReply,
  MemorySubmission,
  MusicTrack,
  SiteConfig,
  VaultPhoto,
  VisitorMessage,
} from '../types';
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
} from '../data/defaults';

function clamp(str: string | undefined, max: number): string {
  return (str ?? '').trim().slice(0, max);
}

function getTodayKey(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export async function uploadImageToStorage(file: File, folder = 'uploads'): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chỉ chọn tệp hình ảnh.');
  }
  if (file.size > 5 * 1024 * 1024) {
    throw new Error('Dung lượng ảnh tối đa 5MB.');
  }
  const ext = file.name.split('.').pop()?.replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const filePath = `${folder}/${safeId('img')}.${ext}`;
  const storageRef = ref(storage, filePath);
  await uploadBytes(storageRef, file, { contentType: file.type });
  return await getDownloadURL(storageRef);
}

// Fetch public site config (falls back gracefully to defaults if not seeded yet)
export async function fetchSiteConfig(): Promise<SiteConfig> {
  try {
    const snap = await getDoc(doc(db, 'siteConfig', 'main'));
    if (snap.exists()) {
      return { ...DEFAULT_SITE_CONFIG, ...(snap.data() as Partial<SiteConfig>) };
    }
    return DEFAULT_SITE_CONFIG;
  } catch (err) {
    console.warn('Using default site config:', err);
    return DEFAULT_SITE_CONFIG;
  }
}

export async function saveSiteConfig(config: SiteConfig): Promise<void> {
  const path = 'siteConfig';
  try {
    const payload = {
      siteName: clamp(config.siteName, FIELD_LIMITS.siteName) || 'babjxoxo',
      displayName: clamp(config.displayName, FIELD_LIMITS.displayName) || 'ha khanh chang',
      username: clamp(config.username, FIELD_LIMITS.username) || 'kur0mij.w',
      homeTitle: clamp(config.homeTitle, FIELD_LIMITS.homeTitle) || 'halo babj',
      shortIntro: clamp(config.shortIntro, FIELD_LIMITS.shortIntro),
      quote: clamp(config.quote, FIELD_LIMITS.quote),
      greeting: clamp(config.greeting, FIELD_LIMITS.greeting),
      footerClosing: clamp(config.footerClosing, 120),
      copyrightName: clamp(config.copyrightName, 120),
      journalSectionName: clamp(config.journalSectionName, 80),
      journalSectionDesc: clamp(config.journalSectionDesc, 240),
      avatarUrl: clamp(config.avatarUrl, FIELD_LIMITS.url),
      coverUrl: clamp(config.coverUrl, FIELD_LIMITS.url),
      homeImageUrl: clamp(config.homeImageUrl, FIELD_LIMITS.url),
      instagramUrl: clamp(config.instagramUrl, 500),
      instagramLabel: clamp(config.instagramLabel, 60),
      instagramVisible: Boolean(config.instagramVisible),
      pinterestUrl: clamp(config.pinterestUrl, 500),
      pinterestLabel: clamp(config.pinterestLabel, 60),
      pinterestVisible: Boolean(config.pinterestVisible),
      discordUrl: clamp(config.discordUrl, 500),
      discordLabel: clamp(config.discordLabel, 60),
      discordVisible: Boolean(config.discordVisible),
      allowComments: Boolean(config.allowComments),
      allowMessages: Boolean(config.allowMessages),
      allowMemorySubmissions: config.allowMemorySubmissions !== false,
      allowForumPosts: config.allowForumPosts !== false,
      customLabelsJson: clamp(config.customLabelsJson, 12000),
      defaultTheme: config.defaultTheme === 'dark' ? 'dark' : 'light',
      defaultLanguage: config.defaultLanguage === 'en' ? 'en' : 'vi',
      updatedAt: serverTimestamp(),
    };
    await setDoc(doc(db, path, 'main'), payload, { merge: false });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `${path}/main`);
  }
}

export async function fetchAllData(isAdmin: boolean) {
  const safeList = async <T>(
    colName: string,
    qFactory: () => ReturnType<typeof query>,
    fallback: T[]
  ): Promise<T[]> => {
    try {
      const snap = await getDocs(qFactory());
      if (snap.empty) return fallback;
      return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Record<string, unknown>) })) as T[];
    } catch (err) {
      console.warn(`Fallback for ${colName}:`, err);
      return fallback;
    }
  };

  const [
    siteConfig,
    aboutItems,
    journalPosts,
    albums,
    albumPhotos,
    interests,
    memories,
    tracks,
    announcements,
  ] = await Promise.all([
    fetchSiteConfig(),
    safeList<AboutItem>(
      'aboutItems',
      () =>
        isAdmin
          ? query(collection(db, 'aboutItems'), orderBy('order', 'asc'), limit(50))
          : query(collection(db, 'aboutItems'), where('isVisible', '==', true), limit(50)),
      DEFAULT_ABOUT_ITEMS.filter((i) => isAdmin || i.isVisible)
    ),
    safeList<JournalPost>(
      'journalPosts',
      () =>
        isAdmin
          ? query(collection(db, 'journalPosts'), orderBy('dateStr', 'desc'), limit(100))
          : query(collection(db, 'journalPosts'), where('isPublic', '==', true), limit(100)),
      DEFAULT_JOURNAL_POSTS
    ),
    safeList<Album>(
      'albums',
      () =>
        isAdmin
          ? query(collection(db, 'albums'), orderBy('order', 'asc'), limit(50))
          : query(collection(db, 'albums'), where('isPublic', '==', true), limit(50)),
      DEFAULT_ALBUMS
    ),
    safeList<AlbumPhoto>(
      'albumPhotos',
      () =>
        isAdmin
          ? query(collection(db, 'albumPhotos'), orderBy('order', 'asc'), limit(200))
          : query(collection(db, 'albumPhotos'), where('isPublic', '==', true), limit(200)),
      DEFAULT_ALBUM_PHOTOS
    ),
    safeList<InterestItem>(
      'interests',
      () => query(collection(db, 'interests'), orderBy('order', 'asc'), limit(100)),
      DEFAULT_INTERESTS
    ),
    safeList<MemoryItem>(
      'memories',
      () =>
        isAdmin
          ? query(collection(db, 'memories'), orderBy('dateStr', 'desc'), limit(100))
          : query(collection(db, 'memories'), where('isPublic', '==', true), limit(100)),
      DEFAULT_MEMORIES
    ),
    safeList<MusicTrack>(
      'tracks',
      () => query(collection(db, 'tracks'), orderBy('order', 'asc'), limit(100)),
      DEFAULT_TRACKS
    ),
    safeList<AnnouncementItem>(
      'announcements',
      () =>
        isAdmin
          ? query(collection(db, 'announcements'), orderBy('dateStr', 'desc'), limit(50))
          : query(collection(db, 'announcements'), where('isActive', '==', true), limit(50)),
      DEFAULT_ANNOUNCEMENTS
    ),
  ]);

  // Ensure deterministic sorting even when Firestore inequality/where skips orderBy
  aboutItems.sort((a, b) => a.order - b.order);
  journalPosts.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.dateStr.localeCompare(a.dateStr));
  albums.sort((a, b) => a.order - b.order);
  albumPhotos.sort((a, b) => a.order - b.order);
  interests.sort((a, b) => a.order - b.order);
  memories.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.dateStr.localeCompare(a.dateStr));
  tracks.sort((a, b) => a.order - b.order);
  announcements.sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || b.dateStr.localeCompare(a.dateStr));

  return {
    siteConfig,
    aboutItems,
    journalPosts,
    albums,
    albumPhotos,
    interests,
    memories,
    tracks,
    announcements,
  };
}

// Explicit admin-triggered seed so initial content lives in Firestore across devices
export async function seedDatabaseWithDefaults(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Vui lòng đăng nhập Admin trước.');

  const batch = writeBatch(db);
  batch.set(doc(db, 'siteConfig', 'main'), {
    ...DEFAULT_SITE_CONFIG,
    updatedAt: serverTimestamp(),
  });

  for (const item of DEFAULT_ABOUT_ITEMS) {
    const { id, ...rest } = item;
    batch.set(doc(db, 'aboutItems', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const post of DEFAULT_JOURNAL_POSTS) {
    const { id, ...rest } = post;
    batch.set(doc(db, 'journalPosts', id), {
      ...rest,
      authorId: uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const album of DEFAULT_ALBUMS) {
    const { id, ...rest } = album;
    batch.set(doc(db, 'albums', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const photo of DEFAULT_ALBUM_PHOTOS) {
    const { id, ...rest } = photo;
    batch.set(doc(db, 'albumPhotos', id), {
      ...rest,
      createdAt: serverTimestamp(),
    });
  }

  for (const item of DEFAULT_INTERESTS) {
    const { id, ...rest } = item;
    batch.set(doc(db, 'interests', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const mem of DEFAULT_MEMORIES) {
    const { id, ...rest } = mem;
    batch.set(doc(db, 'memories', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  for (const tr of DEFAULT_TRACKS) {
    const { id, ...rest } = tr;
    batch.set(doc(db, 'tracks', id), {
      ...rest,
      createdAt: serverTimestamp(),
    });
  }

  for (const ann of DEFAULT_ANNOUNCEMENTS) {
    const { id, ...rest } = ann;
    batch.set(doc(db, 'announcements', id), {
      ...rest,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  }

  try {
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'seed');
  }
}

// ---------- About Items ----------
export async function saveAboutItem(item: Partial<AboutItem> & { title: string; content: string }, existingId?: string): Promise<string> {
  const id = existingId || safeId('about');
  const refDoc = doc(db, 'aboutItems', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(item.title, 120),
        content: clamp(item.content, 2000),
        category: clamp(item.category, 60),
        imageUrl: clamp(item.imageUrl, FIELD_LIMITS.url),
        order: Number(item.order ?? 1),
        isVisible: Boolean(item.isVisible ?? true),
        isSensitive: Boolean(item.isSensitive ?? false),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(item.title, 120),
        content: clamp(item.content, 2000),
        category: clamp(item.category, 60),
        imageUrl: clamp(item.imageUrl, FIELD_LIMITS.url),
        order: Number(item.order ?? 1),
        isVisible: Boolean(item.isVisible ?? true),
        isSensitive: Boolean(item.isSensitive ?? false),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `aboutItems/${id}`);
  }
}

export async function deleteAboutItem(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'aboutItems', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `aboutItems/${id}`);
  }
}

// ---------- Journal Posts ----------
export async function saveJournalPost(
  post: Partial<JournalPost> & { title: string; content: string; category: string; dateStr: string },
  existingId?: string
): Promise<string> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Chưa đăng nhập Admin.');
  const id = existingId || safeId('post');
  const refDoc = doc(db, 'journalPosts', id);
  const tags = (post.tags || [])
    .map((t) => t.trim().slice(0, 60))
    .filter(Boolean)
    .slice(0, FIELD_LIMITS.maxTags);

  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(post.title, FIELD_LIMITS.title),
        excerpt: clamp(post.excerpt, 400),
        content: clamp(post.content, FIELD_LIMITS.content),
        category: clamp(post.category, 60) || 'Nhật ký',
        tags,
        imageUrl: clamp(post.imageUrl, FIELD_LIMITS.url),
        dateStr: clamp(post.dateStr, 40) || getTodayKey(),
        isPinned: Boolean(post.isPinned),
        isPublic: Boolean(post.isPublic ?? true),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(post.title, FIELD_LIMITS.title),
        excerpt: clamp(post.excerpt, 400),
        content: clamp(post.content, FIELD_LIMITS.content),
        category: clamp(post.category, 60) || 'Nhật ký',
        tags,
        imageUrl: clamp(post.imageUrl, FIELD_LIMITS.url),
        dateStr: clamp(post.dateStr, 40) || getTodayKey(),
        isPinned: Boolean(post.isPinned),
        isPublic: Boolean(post.isPublic ?? true),
        likesCount: 0,
        viewsCount: 0,
        authorId: uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `journalPosts/${id}`);
  }
}

export async function deleteJournalPost(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'journalPosts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `journalPosts/${id}`);
  }
}

export async function incrementPostView(postId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'journalPosts', postId), {
      viewsCount: increment(1),
    });
  } catch {
    // Non-fatal if doc is local seed or offline
  }
}

export async function togglePostLike(postId: string, delta: 1 | -1): Promise<void> {
  try {
    await updateDoc(doc(db, 'journalPosts', postId), {
      likesCount: increment(delta),
    });
  } catch {
    // Non-fatal if doc is local seed
  }
}

// ---------- Albums & Vault ----------
export async function deriveVaultKey(salt: string, passcode: string): Promise<string> {
  const res = await fetch('/api/vault/derive', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ salt, passcode }),
  });
  const data = await res.json();
  if (!res.ok || !data.key) {
    throw new Error(data.error || 'Không thể xác thực mật khẩu album.');
  }
  return data.key as string;
}

export async function saveAlbum(
  album: Partial<Album> & { title: string; category: string },
  existingId?: string,
  newPasscode?: string
): Promise<string> {
  const id = existingId || safeId('album');
  const salt = album.passwordSalt || `salt-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  const isProtected = Boolean(album.isPasswordProtected);

  const refDoc = doc(db, 'albums', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(album.title, 120),
        description: clamp(album.description, 500),
        category: clamp(album.category, 60) || 'Editorial',
        coverUrl: clamp(album.coverUrl, FIELD_LIMITS.url),
        dateStr: clamp(album.dateStr, 40),
        isPublic: Boolean(album.isPublic ?? true),
        isFeatured: Boolean(album.isFeatured),
        isPasswordProtected: isProtected,
        passwordSalt: isProtected ? salt : '',
        order: Number(album.order ?? 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(album.title, 120),
        description: clamp(album.description, 500),
        category: clamp(album.category, 60) || 'Editorial',
        coverUrl: clamp(album.coverUrl, FIELD_LIMITS.url),
        dateStr: clamp(album.dateStr, 40) || getTodayKey().slice(0, 7),
        isPublic: Boolean(album.isPublic ?? true),
        isFeatured: Boolean(album.isFeatured),
        isPasswordProtected: isProtected,
        passwordSalt: isProtected ? salt : '',
        order: Number(album.order ?? 1),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }

    if (isProtected && newPasscode && newPasscode.trim().length >= 3) {
      op = OperationType.WRITE;
      const unlockKey = await deriveVaultKey(salt, newPasscode.trim());
      await setDoc(doc(db, 'albums', id, 'vault', unlockKey), {
        albumId: id,
        photosJson: JSON.stringify([]),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `albums/${id}`);
  }
}

export async function saveVaultPhotos(albumId: string, salt: string, passcode: string, photos: VaultPhoto[]): Promise<void> {
  const unlockKey = await deriveVaultKey(salt, passcode);
  try {
    await setDoc(doc(db, 'albums', albumId, 'vault', unlockKey), {
      albumId,
      photosJson: JSON.stringify(photos),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, `albums/${albumId}/vault/${unlockKey}`);
  }
}

export async function unlockAlbumVault(albumId: string, salt: string, passcode: string): Promise<VaultPhoto[]> {
  const unlockKey = await deriveVaultKey(salt, passcode);
  try {
    const snap = await getDoc(doc(db, 'albums', albumId, 'vault', unlockKey));
    if (!snap.exists()) {
      throw new Error('Mật khẩu không chính xác.');
    }
    const raw = snap.data().photosJson;
    return typeof raw === 'string' ? (JSON.parse(raw) as VaultPhoto[]) : [];
  } catch (err) {
    if (err instanceof Error && err.message.includes('Mật khẩu')) throw err;
    throw new Error('Mật khẩu không chính xác hoặc chưa có dữ liệu kho ảnh.');
  }
}

export async function deleteAlbum(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'albums', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `albums/${id}`);
  }
}

export async function saveAlbumPhoto(photo: Partial<AlbumPhoto> & { albumId: string; url: string }, existingId?: string): Promise<string> {
  const id = existingId || safeId('photo');
  const refDoc = doc(db, 'albumPhotos', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        url: clamp(photo.url, FIELD_LIMITS.url),
        caption: clamp(photo.caption, 400),
        dateStr: clamp(photo.dateStr, 40),
        order: Number(photo.order ?? 1),
        isFeatured: Boolean(photo.isFeatured),
        isPublic: Boolean(photo.isPublic ?? true),
      });
    } else {
      // Ensure parent album document exists in Firestore before creating a photo
      // (fixes first-time inline edits on unseeded default albums/photos)
      const parentAlbumRef = doc(db, 'albums', photo.albumId);
      const parentSnap = await getDoc(parentAlbumRef);
      if (!parentSnap.exists()) {
        const defaultAlbum = DEFAULT_ALBUMS.find((a) => a.id === photo.albumId);
        if (defaultAlbum) {
          const { id: _ignoredId, ...albumRest } = defaultAlbum;
          op = OperationType.CREATE;
          await setDoc(parentAlbumRef, {
            ...albumRest,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      }
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        albumId: photo.albumId,
        url: clamp(photo.url, FIELD_LIMITS.url),
        caption: clamp(photo.caption, 400),
        dateStr: clamp(photo.dateStr, 40) || getTodayKey(),
        order: Number(photo.order ?? 1),
        isFeatured: Boolean(photo.isFeatured),
        isPublic: Boolean(photo.isPublic ?? true),
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `albumPhotos/${id}`);
  }
}

export async function deleteAlbumPhoto(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'albumPhotos', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `albumPhotos/${id}`);
  }
}

// ---------- Interests ----------
export async function saveInterest(item: Partial<InterestItem> & { category: InterestItem['category']; title: string }, existingId?: string): Promise<string> {
  const id = existingId || safeId('int');
  const refDoc = doc(db, 'interests', id);
  const tags = (item.tags || []).map((t) => t.trim().slice(0, 60)).filter(Boolean).slice(0, 8);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        category: item.category,
        title: clamp(item.title, 140),
        subtitle: clamp(item.subtitle, 140),
        description: clamp(item.description, 1200),
        imageUrl: clamp(item.imageUrl, FIELD_LIMITS.url),
        linkUrl: clamp(item.linkUrl, 600),
        tags,
        order: Number(item.order ?? 1),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        category: item.category,
        title: clamp(item.title, 140),
        subtitle: clamp(item.subtitle, 140),
        description: clamp(item.description, 1200),
        imageUrl: clamp(item.imageUrl, FIELD_LIMITS.url),
        linkUrl: clamp(item.linkUrl, 600),
        tags,
        order: Number(item.order ?? 1),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `interests/${id}`);
  }
}

export async function deleteInterest(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'interests', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `interests/${id}`);
  }
}

// ---------- Memories ----------
export async function saveMemory(mem: Partial<MemoryItem> & { title: string; dateStr: string }, existingId?: string): Promise<string> {
  const id = existingId || safeId('mem');
  const refDoc = doc(db, 'memories', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(mem.title, 160),
        description: clamp(mem.description, 2000),
        dateStr: clamp(mem.dateStr, 40) || getTodayKey(),
        location: clamp(mem.location, 120),
        imageUrl: clamp(mem.imageUrl, FIELD_LIMITS.url),
        isPinned: Boolean(mem.isPinned),
        isPublic: Boolean(mem.isPublic ?? true),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(mem.title, 160),
        description: clamp(mem.description, 2000),
        dateStr: clamp(mem.dateStr, 40) || getTodayKey(),
        location: clamp(mem.location, 120),
        imageUrl: clamp(mem.imageUrl, FIELD_LIMITS.url),
        isPinned: Boolean(mem.isPinned),
        isPublic: Boolean(mem.isPublic ?? true),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `memories/${id}`);
  }
}

export async function deleteMemory(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memories', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `memories/${id}`);
  }
}

// ---------- Tracks ----------
export async function saveTrack(track: Partial<MusicTrack> & { title: string; sourceUrl: string; platform: MusicTrack['platform'] }, existingId?: string): Promise<string> {
  const id = existingId || safeId('track');
  const refDoc = doc(db, 'tracks', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(track.title, 160),
        artist: clamp(track.artist, 120),
        sourceUrl: clamp(track.sourceUrl, 800),
        platform: track.platform,
        coverUrl: clamp(track.coverUrl, FIELD_LIMITS.url),
        order: Number(track.order ?? 1),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(track.title, 160),
        artist: clamp(track.artist, 120),
        sourceUrl: clamp(track.sourceUrl, 800),
        platform: track.platform,
        coverUrl: clamp(track.coverUrl, FIELD_LIMITS.url),
        order: Number(track.order ?? 1),
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `tracks/${id}`);
  }
}

export async function deleteTrack(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'tracks', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `tracks/${id}`);
  }
}

// Seed DEFAULT_TRACKS into Firestore before the first admin write so the 7 defaults don't vanish
export async function ensureDefaultTracksSeededIfEmpty(): Promise<boolean> {
  try {
    const snap = await getDocs(query(collection(db, 'tracks'), limit(1)));
    if (!snap.empty) return false;
    const batch = writeBatch(db);
    for (const tr of DEFAULT_TRACKS) {
      batch.set(doc(db, 'tracks', tr.id), {
        title: clamp(tr.title, 160),
        artist: clamp(tr.artist, 120),
        sourceUrl: clamp(tr.sourceUrl, 800),
        platform: tr.platform,
        coverUrl: clamp(tr.coverUrl, FIELD_LIMITS.url),
        order: Number(tr.order ?? 1),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'tracks');
  }
}

// Restore any DEFAULT_TRACKS missing from Firestore while keeping all custom tracks intact
export async function restoreMissingDefaultTracks(): Promise<number> {
  try {
    const snap = await getDocs(query(collection(db, 'tracks'), limit(100)));
    const existingIds = new Set(snap.docs.map((d) => d.id));
    const existingUrls = new Set(
      snap.docs
        .map((d) => (d.data() as Record<string, unknown>).sourceUrl)
        .filter((u): u is string => typeof u === 'string')
    );
    const missing = DEFAULT_TRACKS.filter(
      (tr) => !existingIds.has(tr.id) && !existingUrls.has(tr.sourceUrl)
    );
    if (missing.length === 0) return 0;

    const batch = writeBatch(db);
    for (const tr of missing) {
      batch.set(doc(db, 'tracks', tr.id), {
        title: clamp(tr.title, 160),
        artist: clamp(tr.artist, 120),
        sourceUrl: clamp(tr.sourceUrl, 800),
        platform: tr.platform,
        coverUrl: clamp(tr.coverUrl, FIELD_LIMITS.url),
        order: Number(tr.order ?? 1),
        createdAt: serverTimestamp(),
      });
    }
    await batch.commit();
    return missing.length;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, 'tracks');
  }
}

// ---------- Announcements ----------
export async function saveAnnouncement(ann: Partial<AnnouncementItem> & { title: string; content: string; dateStr: string }, existingId?: string): Promise<string> {
  const id = existingId || safeId('ann');
  const refDoc = doc(db, 'announcements', id);
  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, {
        title: clamp(ann.title, 140),
        content: clamp(ann.content, 1000),
        dateStr: clamp(ann.dateStr, 40) || getTodayKey(),
        isPinned: Boolean(ann.isPinned),
        isActive: Boolean(ann.isActive ?? true),
        expiresAtStr: clamp(ann.expiresAtStr, 40),
        updatedAt: serverTimestamp(),
      });
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        title: clamp(ann.title, 140),
        content: clamp(ann.content, 1000),
        dateStr: clamp(ann.dateStr, 40) || getTodayKey(),
        isPinned: Boolean(ann.isPinned),
        isActive: Boolean(ann.isActive ?? true),
        expiresAtStr: clamp(ann.expiresAtStr, 40),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `announcements/${id}`);
  }
}

export async function deleteAnnouncement(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'announcements', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `announcements/${id}`);
  }
}

// ---------- Comments ----------
export async function fetchComments(postId?: string): Promise<CommentItem[]> {
  try {
    const q = postId
      ? query(collection(db, 'comments'), where('postId', '==', postId), limit(100))
      : query(collection(db, 'comments'), orderBy('createdAt', 'desc'), limit(100));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CommentItem, 'id'>) }));
    items.sort((a, b) => {
      const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return sb - sa;
    });
    return items;
  } catch {
    return [];
  }
}

export async function addComment(postId: string, displayName: string, content: string): Promise<CommentItem> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'comment' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Vui lòng chờ một lát trước khi bình luận tiếp.');
  }

  const id = safeId('cmt');
  const cleanName = clamp(displayName, FIELD_LIMITS.commentName);
  const cleanContent = clamp(content, FIELD_LIMITS.commentBody);
  if (!cleanName || !cleanContent) {
    throw new Error('Vui lòng nhập đầy đủ tên và nội dung bình luận.');
  }

  try {
    await setDoc(doc(db, 'comments', id), {
      postId,
      displayName: cleanName,
      content: cleanContent,
      createdAt: serverTimestamp(),
    });
    return {
      id,
      postId,
      displayName: cleanName,
      content: cleanContent,
      createdAt: { seconds: Math.floor(Date.now() / 1000) },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `comments/${id}`);
  }
}

export async function deleteComment(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comments/${id}`);
  }
}

// ---------- Visitor Messages ----------
export async function sendVisitorMessage(name: string, contact: string, message: string): Promise<void> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'message' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Vui lòng chờ một lát trước khi gửi tin nhắn tiếp.');
  }

  const id = safeId('msg');
  const cleanName = clamp(name, FIELD_LIMITS.messageName);
  const cleanMsg = clamp(message, FIELD_LIMITS.messageBody);
  if (!cleanName || !cleanMsg) {
    throw new Error('Vui lòng nhập tên và nội dung tin nhắn.');
  }

  try {
    await setDoc(doc(db, 'messages', id), {
      name: cleanName,
      contact: clamp(contact, 160),
      message: cleanMsg,
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `messages/${id}`);
  }
}

export async function fetchMessages(): Promise<VisitorMessage[]> {
  try {
    const snap = await getDocs(query(collection(db, 'messages'), orderBy('createdAt', 'desc'), limit(100)));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<VisitorMessage, 'id'>) }));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'messages');
  }
}

export async function markMessageRead(id: string, isRead: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'messages', id), { isRead });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `messages/${id}`);
  }
}

export async function deleteMessage(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'messages', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `messages/${id}`);
  }
}

// ---------- Visitor Memory Submissions (Named / Anonymous Photos & Notes) ----------
export async function compressImageToDataUrl(file: File, maxDim = 800): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Vui lòng chỉ chọn tệp hình ảnh (JPG, PNG, WebP).');
  }
  if (file.size > 10 * 1024 * 1024) {
    throw new Error('Ảnh quá lớn (tối đa 10MB trước khi nén).');
  }

  return await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Không thể đọc tệp ảnh.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Định dạng ảnh không hợp lệ.'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          if (width >= height) {
            height = Math.round((height * maxDim) / width);
            width = maxDim;
          } else {
            width = Math.round((width * maxDim) / height);
            height = maxDim;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, width);
        canvas.height = Math.max(1, height);
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Trình duyệt không hỗ trợ xử lý ảnh.'));
          return;
        }
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

        const qualities = [0.76, 0.65, 0.52, 0.4];
        for (const q of qualities) {
          const dataUrl = canvas.toDataURL('image/jpeg', q);
          if (dataUrl.length <= FIELD_LIMITS.imageData) {
            resolve(dataUrl);
            return;
          }
        }
        // Final fallback: smaller dimensions
        const smallCanvas = document.createElement('canvas');
        smallCanvas.width = Math.max(1, Math.round(canvas.width * 0.6));
        smallCanvas.height = Math.max(1, Math.round(canvas.height * 0.6));
        const sctx = smallCanvas.getContext('2d');
        if (!sctx) {
          reject(new Error('Không thể nén ảnh đủ nhỏ để gửi.'));
          return;
        }
        sctx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
        const finalUrl = smallCanvas.toDataURL('image/jpeg', 0.55);
        if (finalUrl.length > FIELD_LIMITS.imageData) {
          reject(new Error('Ảnh sau khi nén vẫn quá lớn. Hãy chọn ảnh nhẹ hơn hoặc dán link ảnh.'));
          return;
        }
        resolve(finalUrl);
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export async function fetchMemorySubmissions(isAdmin: boolean): Promise<MemorySubmission[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'memorySubmissions'), orderBy('createdAt', 'desc'), limit(60))
      : query(collection(db, 'memorySubmissions'), where('isVisible', '==', true), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MemorySubmission, 'id'>),
    }));
    items.sort((a, b) => {
      const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return sb - sa;
    });
    return items;
  } catch (err) {
    console.warn('Could not load memorySubmissions:', err);
    return [];
  }
}

export async function addMemorySubmission(input: {
  memoryId?: string;
  displayName?: string;
  isAnonymous: boolean;
  content?: string;
  imageUrl?: string;
  imageData?: string;
}): Promise<MemorySubmission> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'memory' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Vui lòng chờ một lát trước khi gửi tiếp.');
  }

  const cleanContent = clamp(input.content, FIELD_LIMITS.memorySubBody);
  const cleanUrl = clamp(input.imageUrl, FIELD_LIMITS.url);
  const cleanImageData = (input.imageData || '').trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Link ảnh phải bắt đầu bằng https:// hoặc http://');
  }
  if (
    cleanImageData &&
    (cleanImageData.length > FIELD_LIMITS.imageData ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(cleanImageData))
  ) {
    throw new Error('Dữ liệu ảnh không hợp lệ hoặc quá dung lượng.');
  }
  if (!cleanContent && !cleanUrl && !cleanImageData) {
    throw new Error('Vui lòng viết lời nhắn hoặc đính kèm ít nhất một bức ảnh.');
  }

  const isAnon = Boolean(input.isAnonymous || !input.displayName?.trim());
  const displayName = isAnon
    ? 'Ẩn danh'
    : clamp(input.displayName, FIELD_LIMITS.memorySubName) || 'Ẩn danh';
  const memoryId = clamp(input.memoryId, 128);
  const id = safeId('msub');

  const payload = {
    memoryId,
    displayName,
    isAnonymous: isAnon,
    content: cleanContent,
    imageUrl: cleanUrl,
    imageData: cleanImageData,
    isVisible: true,
    createdAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'memorySubmissions', id), payload);
    return {
      ...payload,
      id,
      createdAt: { seconds: Math.floor(Date.now() / 1000) },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `memorySubmissions/${id}`);
  }
}

export async function toggleMemorySubmissionVisibility(id: string, isVisible: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'memorySubmissions', id), { isVisible });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memorySubmissions/${id}`);
  }
}

export async function deleteMemorySubmission(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memorySubmissions', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `memorySubmissions/${id}`);
  }
}

// ---------- Analytics ----------
export async function recordPageVisit(isHome: boolean): Promise<void> {
  const dateKey = getTodayKey();
  const refDoc = doc(db, 'analyticsDaily', dateKey);
  try {
    const snap = await getDoc(refDoc);
    if (snap.exists()) {
      await updateDoc(refDoc, {
        views: increment(1),
        homeViews: increment(isHome ? 1 : 0),
        updatedAt: serverTimestamp(),
      });
    } else {
      await setDoc(refDoc, {
        dateKey,
        views: 1,
        homeViews: isHome ? 1 : 0,
        updatedAt: serverTimestamp(),
      });
    }
  } catch {
    // Non-admin visitors cannot get() analyticsDaily; safe create/update fallback
    try {
      await setDoc(refDoc, {
        dateKey,
        views: 1,
        homeViews: isHome ? 1 : 0,
        updatedAt: serverTimestamp(),
      });
    } catch {
      try {
        await updateDoc(refDoc, {
          views: increment(1),
          homeViews: increment(isHome ? 1 : 0),
          updatedAt: serverTimestamp(),
        });
      } catch {
        // Ignore silently for offline/quota-limited analytics
      }
    }
  }
}

export async function fetchAnalytics(): Promise<AnalyticsDaily[]> {
  try {
    const snap = await getDocs(query(collection(db, 'analyticsDaily'), orderBy('dateKey', 'desc'), limit(60)));
    return snap.docs
      .map((d) => d.data() as AnalyticsDaily)
      .sort((a, b) => a.dateKey.localeCompare(b.dateKey));
  } catch {
    return [];
  }
}

// ---------- Backup & Export ----------
export async function exportFullBackup(data: {
  siteConfig: SiteConfig;
  aboutItems: AboutItem[];
  journalPosts: JournalPost[];
  albums: Album[];
  albumPhotos: AlbumPhoto[];
  interests: InterestItem[];
  memories: MemoryItem[];
  tracks: MusicTrack[];
  announcements: AnnouncementItem[];
}) {
  const payload = {
    exportedAt: new Date().toISOString(),
    app: 'babjxoxo',
    ...data,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `babjxoxo-backup-${getTodayKey()}.json`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

// ---------- Batch Tag & Category Rename Helpers ----------
export async function renameAboutCategory(
  items: AboutItem[],
  oldCategory: string,
  newCategory: string
): Promise<number> {
  const cleanNew = clamp(newCategory, 60);
  const targets = items.filter((i) => (i.category || '') === oldCategory);
  for (const item of targets) {
    await saveAboutItem({ ...item, category: cleanNew }, item.id);
  }
  return targets.length;
}

export async function renameJournalCategory(
  posts: JournalPost[],
  oldCategory: string,
  newCategory: string
): Promise<number> {
  const cleanNew = clamp(newCategory, 60) || 'Nhật ký';
  const targets = posts.filter((p) => p.category === oldCategory);
  for (const post of targets) {
    await saveJournalPost({ ...post, category: cleanNew }, post.id);
  }
  return targets.length;
}

export async function renameJournalTag(
  posts: JournalPost[],
  oldTag: string,
  newTag: string
): Promise<number> {
  const cleanNew = clamp(newTag, 60);
  const targets = posts.filter((p) => p.tags.includes(oldTag));
  for (const post of targets) {
    const nextTags = cleanNew
      ? Array.from(new Set(post.tags.map((t) => (t === oldTag ? cleanNew : t))))
      : post.tags.filter((t) => t !== oldTag);
    await saveJournalPost({ ...post, tags: nextTags }, post.id);
  }
  return targets.length;
}

export async function renameAlbumCategory(
  albums: Album[],
  oldCategory: string,
  newCategory: string
): Promise<number> {
  const cleanNew = clamp(newCategory, 60) || 'Editorial';
  const targets = albums.filter((a) => a.category === oldCategory);
  for (const album of targets) {
    await saveAlbum({ ...album, category: cleanNew }, album.id);
  }
  return targets.length;
}

export async function renameInterestTag(
  items: InterestItem[],
  oldTag: string,
  newTag: string
): Promise<number> {
  const cleanNew = clamp(newTag, 60);
  const targets = items.filter((i) => i.tags.includes(oldTag));
  for (const item of targets) {
    const nextTags = cleanNew
      ? Array.from(new Set(item.tags.map((t) => (t === oldTag ? cleanNew : t))))
      : item.tags.filter((t) => t !== oldTag);
    await saveInterest({ ...item, tags: nextTags }, item.id);
  }
  return targets.length;
}

// ---------- Community Forum (Posts, Greeting Cards, Letters to Admin) ----------
export async function fetchForumPosts(isAdmin: boolean): Promise<ForumPost[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'forumPosts'), orderBy('createdAt', 'desc'), limit(80))
      : query(
          collection(db, 'forumPosts'),
          where('isVisible', '==', true),
          where('isPrivateToAdmin', '==', false),
          limit(60)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ForumPost, 'id'>),
    }));
    items.sort((a, b) => {
      if (Number(b.isPinned) !== Number(a.isPinned)) return Number(b.isPinned) - Number(a.isPinned);
      const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return sb - sa;
    });
    return items;
  } catch (err) {
    console.warn('Could not load forumPosts:', err);
    return [];
  }
}

export async function addForumPost(input: {
  postType: ForumPostType;
  title?: string;
  content?: string;
  displayName?: string;
  isAnonymous: boolean;
  imageUrl?: string;
  imageData?: string;
  cardTheme?: ForumCardTheme;
  isPrivateToAdmin: boolean;
}): Promise<ForumPost> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'forum' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Vui lòng chờ một lát trước khi đăng tiếp.');
  }

  const cleanTitle = clamp(input.title, FIELD_LIMITS.forumTitle);
  const cleanContent = clamp(input.content, FIELD_LIMITS.forumBody);
  const cleanUrl = clamp(input.imageUrl, FIELD_LIMITS.url);
  const cleanImageData = (input.imageData || '').trim();
  if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
    throw new Error('Link ảnh phải bắt đầu bằng https:// hoặc http://');
  }
  if (
    cleanImageData &&
    (cleanImageData.length > FIELD_LIMITS.imageData ||
      !/^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(cleanImageData))
  ) {
    throw new Error('Dữ liệu ảnh không hợp lệ hoặc quá dung lượng.');
  }
  if (!cleanContent && !cleanUrl && !cleanImageData) {
    throw new Error('Vui lòng viết nội dung hoặc đính kèm ít nhất một bức ảnh.');
  }

  const isAnon = Boolean(input.isAnonymous || !input.displayName?.trim());
  const displayName = isAnon
    ? 'Ẩn danh'
    : clamp(input.displayName, FIELD_LIMITS.forumName) || 'Ẩn danh';
  const postType: ForumPostType =
    input.postType === 'card' || input.postType === 'letter' ? input.postType : 'post';
  const cardTheme: ForumCardTheme =
    input.cardTheme === 'ink' || input.cardTheme === 'paper' ? input.cardTheme : 'classic';
  const id = safeId('fpost');

  const payload = {
    postType,
    title: cleanTitle,
    content: cleanContent,
    displayName,
    isAnonymous: isAnon,
    imageUrl: cleanUrl,
    imageData: cleanImageData,
    cardTheme,
    isPrivateToAdmin: Boolean(input.isPrivateToAdmin),
    isVisible: true,
    isPinned: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'forumPosts', id), payload);
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      ...payload,
      id,
      createdAt: { seconds: nowSec },
      updatedAt: { seconds: nowSec },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `forumPosts/${id}`);
  }
}

export async function updateForumPost(
  id: string,
  patch: Partial<{
    postType: ForumPostType;
    title: string;
    content: string;
    displayName: string;
    isAnonymous: boolean;
    imageUrl: string;
    imageData: string;
    cardTheme: ForumCardTheme;
    isPrivateToAdmin: boolean;
    isVisible: boolean;
    isPinned: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.postType !== undefined) payload.postType = patch.postType;
  if (patch.title !== undefined) payload.title = clamp(patch.title, FIELD_LIMITS.forumTitle);
  if (patch.content !== undefined) payload.content = clamp(patch.content, FIELD_LIMITS.forumBody);
  if (patch.isAnonymous !== undefined) payload.isAnonymous = Boolean(patch.isAnonymous);
  if (patch.displayName !== undefined) {
    payload.displayName = patch.isAnonymous
      ? 'Ẩn danh'
      : clamp(patch.displayName, FIELD_LIMITS.forumName) || 'Ẩn danh';
  }
  if (patch.imageUrl !== undefined) {
    const cleanUrl = clamp(patch.imageUrl, FIELD_LIMITS.url);
    if (cleanUrl && !/^https?:\/\//i.test(cleanUrl)) {
      throw new Error('Link ảnh phải bắt đầu bằng https:// hoặc http://');
    }
    payload.imageUrl = cleanUrl;
  }
  if (patch.imageData !== undefined) payload.imageData = patch.imageData;
  if (patch.cardTheme !== undefined) payload.cardTheme = patch.cardTheme;
  if (patch.isPrivateToAdmin !== undefined) payload.isPrivateToAdmin = Boolean(patch.isPrivateToAdmin);
  if (patch.isVisible !== undefined) payload.isVisible = Boolean(patch.isVisible);
  if (patch.isPinned !== undefined) payload.isPinned = Boolean(patch.isPinned);

  try {
    await updateDoc(doc(db, 'forumPosts', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `forumPosts/${id}`);
  }
}

export async function deleteForumPost(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'forumPosts', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `forumPosts/${id}`);
  }
}

export async function fetchForumComments(isAdmin: boolean): Promise<ForumComment[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'forumComments'), orderBy('createdAt', 'asc'), limit(200))
      : query(collection(db, 'forumComments'), where('isVisible', '==', true), limit(200));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<ForumComment, 'id'>),
    }));
    items.sort((a, b) => {
      const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return sa - sb;
    });
    return items;
  } catch (err) {
    console.warn('Could not load forumComments:', err);
    return [];
  }
}

export async function addForumComment(input: {
  postId: string;
  displayName?: string;
  isAnonymous: boolean;
  content: string;
}): Promise<ForumComment> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'forumComment' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Bạn bình luận quá nhanh. Vui lòng chờ một lát.');
  }

  const cleanContent = clamp(input.content, FIELD_LIMITS.forumCommentBody);
  if (!cleanContent) {
    throw new Error('Vui lòng nhập nội dung bình luận.');
  }
  const isAnon = Boolean(input.isAnonymous || !input.displayName?.trim());
  const displayName = isAnon
    ? 'Ẩn danh'
    : clamp(input.displayName, FIELD_LIMITS.forumName) || 'Ẩn danh';
  const id = safeId('fcmt');

  const payload = {
    postId: input.postId,
    displayName,
    isAnonymous: isAnon,
    content: cleanContent,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'forumComments', id), payload);
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      ...payload,
      id,
      createdAt: { seconds: nowSec },
      updatedAt: { seconds: nowSec },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `forumComments/${id}`);
  }
}

export async function updateForumComment(
  id: string,
  patch: Partial<{
    displayName: string;
    isAnonymous: boolean;
    content: string;
    isVisible: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.isAnonymous !== undefined) payload.isAnonymous = Boolean(patch.isAnonymous);
  if (patch.displayName !== undefined) {
    payload.displayName = patch.isAnonymous
      ? 'Ẩn danh'
      : clamp(patch.displayName, FIELD_LIMITS.forumName) || 'Ẩn danh';
  }
  if (patch.content !== undefined) {
    const clean = clamp(patch.content, FIELD_LIMITS.forumCommentBody);
    if (!clean) throw new Error('Nội dung bình luận không được để trống.');
    payload.content = clean;
  }
  if (patch.isVisible !== undefined) payload.isVisible = Boolean(patch.isVisible);

  try {
    await updateDoc(doc(db, 'forumComments', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `forumComments/${id}`);
  }
}

export async function deleteForumComment(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'forumComments', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `forumComments/${id}`);
  }
}

// ---------- Memory Replies (under Memory Submissions) ----------
export async function fetchMemoryReplies(isAdmin: boolean): Promise<MemoryReply[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'memoryReplies'), orderBy('createdAt', 'asc'), limit(200))
      : query(collection(db, 'memoryReplies'), where('isVisible', '==', true), limit(200));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<MemoryReply, 'id'>),
    }));
    items.sort((a, b) => {
      const sa = (a.createdAt as { seconds?: number })?.seconds ?? 0;
      const sb = (b.createdAt as { seconds?: number })?.seconds ?? 0;
      return sa - sb;
    });
    return items;
  } catch (err) {
    console.warn('Could not load memoryReplies:', err);
    return [];
  }
}

export async function addMemoryReply(input: {
  submissionId: string;
  displayName?: string;
  isAnonymous: boolean;
  content: string;
}): Promise<MemoryReply> {
  const rateRes = await fetch('/api/rate-check', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ action: 'memoryReply' }),
  });
  if (rateRes.status === 429) {
    const d = await rateRes.json();
    throw new Error(d.error || 'Bạn gửi trả lời quá nhanh. Vui lòng chờ một lát.');
  }

  const cleanContent = clamp(input.content, FIELD_LIMITS.memoryReplyBody);
  if (!cleanContent) {
    throw new Error('Vui lòng nhập nội dung trả lời.');
  }
  const isAnon = Boolean(input.isAnonymous || !input.displayName?.trim());
  const displayName = isAnon
    ? 'Ẩn danh'
    : clamp(input.displayName, FIELD_LIMITS.memorySubName) || 'Ẩn danh';
  const id = safeId('mrep');

  const payload = {
    submissionId: input.submissionId,
    displayName,
    isAnonymous: isAnon,
    content: cleanContent,
    isVisible: true,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };

  try {
    await setDoc(doc(db, 'memoryReplies', id), payload);
    const nowSec = Math.floor(Date.now() / 1000);
    return {
      ...payload,
      id,
      createdAt: { seconds: nowSec },
      updatedAt: { seconds: nowSec },
    };
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `memoryReplies/${id}`);
  }
}

export async function updateMemoryReply(
  id: string,
  patch: Partial<{
    displayName: string;
    isAnonymous: boolean;
    content: string;
    isVisible: boolean;
  }>
): Promise<void> {
  const payload: Record<string, unknown> = { updatedAt: serverTimestamp() };
  if (patch.isAnonymous !== undefined) payload.isAnonymous = Boolean(patch.isAnonymous);
  if (patch.displayName !== undefined) {
    payload.displayName = patch.isAnonymous
      ? 'Ẩn danh'
      : clamp(patch.displayName, FIELD_LIMITS.memorySubName) || 'Ẩn danh';
  }
  if (patch.content !== undefined) {
    const clean = clamp(patch.content, FIELD_LIMITS.memoryReplyBody);
    if (!clean) throw new Error('Nội dung trả lời không được để trống.');
    payload.content = clean;
  }
  if (patch.isVisible !== undefined) payload.isVisible = Boolean(patch.isVisible);

  try {
    await updateDoc(doc(db, 'memoryReplies', id), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `memoryReplies/${id}`);
  }
}

export async function deleteMemoryReply(id: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'memoryReplies', id));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `memoryReplies/${id}`);
  }
}

// ---------- Admin-defined Custom Sections ----------
export async function fetchCustomSections(isAdmin: boolean): Promise<CustomSection[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'customSections'), orderBy('order', 'asc'), limit(50))
      : query(collection(db, 'customSections'), where('isVisible', '==', true), limit(50));
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomSection, 'id'>),
    }));
    items.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    return items;
  } catch (err) {
    console.warn('Could not load customSections:', err);
    return [];
  }
}

export async function saveCustomSection(
  input: {
    title: string;
    eyebrow?: string;
    description?: string;
    coverUrl?: string;
    order?: number;
    isVisible?: boolean;
  },
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('csec');
  const title = clamp(input.title, FIELD_LIMITS.customSectionTitle);
  if (!title) throw new Error('Vui lòng nhập tên mục.');
  const refDoc = doc(db, 'customSections', id);
  const common = {
    title,
    eyebrow: clamp(input.eyebrow, FIELD_LIMITS.customSectionEyebrow),
    description: clamp(input.description, FIELD_LIMITS.customSectionDesc),
    coverUrl: clamp(input.coverUrl, FIELD_LIMITS.url),
    order: Math.max(0, Math.min(10000, Number(input.order ?? 1))),
    isVisible: input.isVisible !== false,
    updatedAt: serverTimestamp(),
  };

  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, common);
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, { ...common, createdAt: serverTimestamp() });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `customSections/${id}`);
  }
}

export async function toggleCustomSectionVisibility(
  section: CustomSection,
  isVisible: boolean
): Promise<void> {
  try {
    await updateDoc(doc(db, 'customSections', section.id), {
      title: clamp(section.title, FIELD_LIMITS.customSectionTitle),
      eyebrow: clamp(section.eyebrow, FIELD_LIMITS.customSectionEyebrow),
      description: clamp(section.description, FIELD_LIMITS.customSectionDesc),
      coverUrl: clamp(section.coverUrl, FIELD_LIMITS.url),
      order: Math.max(0, Math.min(10000, Number(section.order ?? 1))),
      isVisible: Boolean(isVisible),
      updatedAt: serverTimestamp(),
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `customSections/${section.id}`);
  }
}

export async function deleteCustomSection(sectionId: string): Promise<void> {
  try {
    const [subsSnap, entriesSnap] = await Promise.all([
      getDocs(query(collection(db, 'customSubsections'), where('sectionId', '==', sectionId), limit(200))),
      getDocs(query(collection(db, 'customEntries'), where('sectionId', '==', sectionId), limit(400))),
    ]);
    const batch = writeBatch(db);
    entriesSnap.docs.forEach((d) => batch.delete(d.ref));
    subsSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'customSections', sectionId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customSections/${sectionId}`);
  }
}

// ---------- Custom Sub-sections (Album 1, 2, 3...) ----------
export async function fetchCustomSubsections(
  sectionId: string,
  isAdmin: boolean
): Promise<CustomSubsection[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'customSubsections'), where('sectionId', '==', sectionId), limit(100))
      : query(
          collection(db, 'customSubsections'),
          where('sectionId', '==', sectionId),
          where('isVisible', '==', true),
          limit(100)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomSubsection, 'id'>),
    }));
    items.sort((a, b) => Number(a.order ?? 0) - Number(b.order ?? 0));
    return items;
  } catch (err) {
    console.warn('Could not load customSubsections:', err);
    return [];
  }
}

export async function saveCustomSubsection(
  input: {
    sectionId: string;
    title: string;
    description?: string;
    coverUrl?: string;
    order?: number;
    isVisible?: boolean;
  },
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('csub');
  const title = clamp(input.title, FIELD_LIMITS.customSubTitle);
  if (!title) throw new Error('Vui lòng nhập tên mục con.');
  const refDoc = doc(db, 'customSubsections', id);
  const editable = {
    title,
    description: clamp(input.description, FIELD_LIMITS.customSubDesc),
    coverUrl: clamp(input.coverUrl, FIELD_LIMITS.url),
    order: Math.max(0, Math.min(10000, Number(input.order ?? 1))),
    isVisible: input.isVisible !== false,
    updatedAt: serverTimestamp(),
  };

  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, editable);
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        ...editable,
        sectionId: input.sectionId,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `customSubsections/${id}`);
  }
}

export async function deleteCustomSubsection(subsectionId: string): Promise<void> {
  try {
    const entriesSnap = await getDocs(
      query(collection(db, 'customEntries'), where('subsectionId', '==', subsectionId), limit(300))
    );
    const batch = writeBatch(db);
    entriesSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, 'customSubsections', subsectionId));
    await batch.commit();
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customSubsections/${subsectionId}`);
  }
}

// ---------- Custom Entries (photos, notes, posts) ----------
export async function fetchCustomEntries(
  sectionId: string,
  isAdmin: boolean
): Promise<CustomEntry[]> {
  try {
    const q = isAdmin
      ? query(collection(db, 'customEntries'), where('sectionId', '==', sectionId), limit(300))
      : query(
          collection(db, 'customEntries'),
          where('sectionId', '==', sectionId),
          where('isVisible', '==', true),
          limit(300)
        );
    const snap = await getDocs(q);
    const items = snap.docs.map((d) => ({
      id: d.id,
      ...(d.data() as Omit<CustomEntry, 'id'>),
    }));
    items.sort(
      (a, b) =>
        Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)) ||
        (b.dateStr || '').localeCompare(a.dateStr || '') ||
        Number(b.order ?? 0) - Number(a.order ?? 0)
    );
    return items;
  } catch (err) {
    console.warn('Could not load customEntries:', err);
    return [];
  }
}

export async function saveCustomEntry(
  input: {
    sectionId: string;
    subsectionId?: string;
    entryType: CustomEntryType;
    title?: string;
    content?: string;
    imageUrl?: string;
    dateStr?: string;
    isVisible?: boolean;
    isPinned?: boolean;
    order?: number;
  },
  existingId?: string
): Promise<string> {
  const id = existingId || safeId('cent');
  const title = clamp(input.title, FIELD_LIMITS.customEntryTitle);
  const content = clamp(input.content, FIELD_LIMITS.customEntryBody);
  const imageUrl = clamp(input.imageUrl, FIELD_LIMITS.url);
  if (!title && !content && !imageUrl) {
    throw new Error('Vui lòng nhập tiêu đề, nội dung hoặc chọn ảnh.');
  }
  const refDoc = doc(db, 'customEntries', id);
  const editable = {
    subsectionId: clamp(input.subsectionId, 128),
    entryType: input.entryType,
    title,
    content,
    imageUrl,
    dateStr: clamp(input.dateStr, 40) || getTodayKey(),
    isVisible: input.isVisible !== false,
    isPinned: Boolean(input.isPinned),
    order: Math.max(0, Math.min(10000, Number(input.order ?? 1))),
    updatedAt: serverTimestamp(),
  };

  let op: OperationType = existingId ? OperationType.GET : OperationType.CREATE;
  try {
    const exists = existingId ? (await getDoc(refDoc)).exists() : false;
    if (exists) {
      op = OperationType.UPDATE;
      await updateDoc(refDoc, editable);
    } else {
      op = OperationType.CREATE;
      await setDoc(refDoc, {
        ...editable,
        sectionId: input.sectionId,
        createdAt: serverTimestamp(),
      });
    }
    return id;
  } catch (err) {
    handleFirestoreError(err, op, `customEntries/${id}`);
  }
}

export async function deleteCustomEntry(entryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'customEntries', entryId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `customEntries/${entryId}`);
  }
}
