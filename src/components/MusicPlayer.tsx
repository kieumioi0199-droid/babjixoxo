import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  ExternalLink,
  ListMusic,
  Music2,
  Pause,
  Pencil,
  Play,
  Plus,
  SkipBack,
  SkipForward,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { MusicTrack, Language } from '../types';
import {
  DEFAULT_TRACKS,
  detectTrackPlatform,
  getSpotifyEmbedUrl,
  getYouTubeEmbedUrl,
  LOCAL_IMAGES,
} from '../data/defaults';
import { ResilientImage } from './ResilientImage';
import {
  deleteTrack,
  ensureDefaultTracksSeededIfEmpty,
  restoreMissingDefaultTracks,
  saveTrack,
} from '../lib/store';

interface MusicPlayerProps {
  tracks: MusicTrack[];
  lang: Language;
  isAdmin?: boolean;
  onReloadTracks?: () => Promise<void>;
  onToast: (msg: string) => void;
}

const SESSION_KEY = 'babjxoxo_music_state_v1';
const LEGACY_LOCAL_PLAYLIST_KEY = 'babjxoxo_personal_playlist_v1';
const USER_PLAYLISTS_KEY = 'babjxoxo_user_playlists_v1';

interface UserPlaylist {
  id: string;
  name: string;
  tracks: MusicTrack[];
}

function loadInitialPlaylists(): UserPlaylist[] {
  try {
    const raw = localStorage.getItem(USER_PLAYLISTS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return parsed.filter(
          (p): p is UserPlaylist =>
            Boolean(p) && typeof p.id === 'string' && typeof p.name === 'string' && Array.isArray(p.tracks)
        );
      }
    }
    // Migrate legacy single personal playlist into a named playlist
    const legacyRaw = localStorage.getItem(LEGACY_LOCAL_PLAYLIST_KEY);
    if (legacyRaw) {
      const legacy = JSON.parse(legacyRaw);
      if (Array.isArray(legacy) && legacy.length > 0) {
        return [{ id: 'pl-legacy', name: 'Playlist của tôi', tracks: legacy as MusicTrack[] }];
      }
    }
  } catch {
    // ignore storage read errors
  }
  return [];
}

export function MusicPlayer({
  tracks,
  lang,
  isAdmin = false,
  onReloadTracks,
  onToast,
}: MusicPlayerProps) {
  const [userPlaylists, setUserPlaylists] = useState<UserPlaylist[]>(loadInitialPlaylists);
  // Which playlist is currently playing vs. which tab the user is browsing inside the drawer
  const [playingPlaylistId, setPlayingPlaylistId] = useState<string>('default');
  const [viewedPlaylistId, setViewedPlaylistId] = useState<string>('default');

  const activeTracks = useMemo(() => {
    if (playingPlaylistId !== 'default') {
      const pl = userPlaylists.find((p) => p.id === playingPlaylistId);
      if (pl && pl.tracks.length > 0) return pl.tracks;
    }
    return tracks;
  }, [playingPlaylistId, userPlaylists, tracks]);

  const viewedPlaylist = useMemo(
    () => (viewedPlaylistId === 'default' ? null : userPlaylists.find((p) => p.id === viewedPlaylistId) || null),
    [viewedPlaylistId, userPlaylists]
  );

  const viewedTracks = viewedPlaylist ? viewedPlaylist.tracks : tracks;

  const [currentIndex, setCurrentIndex] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return typeof parsed.index === 'number' ? parsed.index : 0;
      }
    } catch {
      // ignore
    }
    return 0;
  });

  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [volume, setVolume] = useState<number>(() => {
    try {
      const saved = sessionStorage.getItem(SESSION_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return typeof parsed.volume === 'number' ? parsed.volume : 0.7;
      }
    } catch {
      // ignore
    }
    return 0.7;
  });
  const [muted, setMuted] = useState(false);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const [showPlaylist, setShowPlaylist] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [resolvedUrl, setResolvedUrl] = useState<string>('');
  const [resolving, setResolving] = useState(false);
  // Keeps initial autoplay flag frozen per loaded track so toggling play/pause never reloads the iframe
  const [embedAutoPlay, setEmbedAutoPlay] = useState(false);

  // Add personal track inputs
  const [newTitle, setNewTitle] = useState('');
  const [newArtist, setNewArtist] = useState('');
  const [newUrl, setNewUrl] = useState('');
  const [addingTrack, setAddingTrack] = useState(false);
  const [savingDefaultTrack, setSavingDefaultTrack] = useState(false);

  // Admin inline edit / delete for default web tracks
  const [editingDefaultTrack, setEditingDefaultTrack] = useState<MusicTrack | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editArtist, setEditArtist] = useState('');
  const [editUrl, setEditUrl] = useState('');
  const [savingEditTrack, setSavingEditTrack] = useState(false);
  const [confirmDeleteDefaultTrackId, setConfirmDeleteDefaultTrackId] = useState<string | null>(null);
  const [restoringDefaults, setRestoringDefaults] = useState(false);

  // Create / rename / delete playlist UI state
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [renamingPlaylistId, setRenamingPlaylistId] = useState<string | null>(null);
  const [renameDraft, setRenameDraft] = useState('');
  const [confirmDeletePlaylistId, setConfirmDeletePlaylistId] = useState<string | null>(null);

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const scIframeRef = useRef<HTMLIFrameElement | null>(null);
  const ytIframeRef = useRef<HTMLIFrameElement | null>(null);
  const shouldAutoPlayRef = useRef(false);
  const scReadyRef = useRef(false);
  const autoRestoringRef = useRef(false);
  const currentTrack = activeTracks[currentIndex] || activeTracks[0] || tracks[0];

  const missingDefaultCount = useMemo(
    () =>
      DEFAULT_TRACKS.filter(
        (d) => !tracks.some((t) => t.id === d.id || t.sourceUrl === d.sourceUrl)
      ).length,
    [tracks]
  );

  // One-time auto-heal: if Firestore only has newly added custom track(s) because DEFAULT_TRACKS
  // were never seeded before the first write, restore all missing default tracks automatically.
  useEffect(() => {
    if (!isAdmin || autoRestoringRef.current || missingDefaultCount === 0) return;
    const hasAnyDefaultId = tracks.some((t) => DEFAULT_TRACKS.some((d) => d.id === t.id));
    if (tracks.length === 0 || hasAnyDefaultId) return;
    try {
      if (sessionStorage.getItem('babjxoxo_auto_restored_tracks_v1') === '1') return;
      sessionStorage.setItem('babjxoxo_auto_restored_tracks_v1', '1');
    } catch {
      // ignore storage errors
    }
    autoRestoringRef.current = true;
    restoreMissingDefaultTracks()
      .then(async (count) => {
        if (count > 0) {
          await onReloadTracks?.();
          onToast(
            lang === 'vi'
              ? `Đã khôi phục ${count} bài hát mặc định!`
              : `Restored ${count} default tracks!`
          );
        }
      })
      .catch(() => {
        autoRestoringRef.current = false;
      });
  }, [isAdmin, missingDefaultCount, tracks, onReloadTracks, onToast, lang]);

  const effectiveVolume = muted ? 0 : volume;

  // Send postMessage commands to SoundCloud Widget iframe
  const sendSoundCloudCmd = (method: string, value?: number) => {
    const win = scIframeRef.current?.contentWindow;
    if (!win) return;
    const payload = value === undefined ? { method } : { method, value };
    win.postMessage(JSON.stringify(payload), 'https://w.soundcloud.com');
  };

  // Send postMessage commands to YouTube iframe
  const sendYouTubeCmd = (func: string, args: unknown[] = []) => {
    const win = ytIframeRef.current?.contentWindow;
    if (!win) return;
    win.postMessage(
      JSON.stringify({ event: 'command', func, args }),
      'https://www.youtube.com'
    );
  };

  // Clamp index if active playlist shrinks
  useEffect(() => {
    if (activeTracks.length > 0 && currentIndex >= activeTracks.length) {
      setCurrentIndex(0);
    }
  }, [activeTracks.length, currentIndex]);

  // Persist session playback metadata
  useEffect(() => {
    try {
      sessionStorage.setItem(
        SESSION_KEY,
        JSON.stringify({ index: currentIndex, volume })
      );
    } catch {
      // ignore
    }
  }, [currentIndex, volume]);

  // Persist user playlists
  useEffect(() => {
    try {
      localStorage.setItem(USER_PLAYLISTS_KEY, JSON.stringify(userPlaylists));
    } catch {
      // ignore
    }
  }, [userPlaylists]);

  // Listen for real SoundCloud Widget events so UI stays synced even when collapsed
  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://w.soundcloud.com') return;
      if (typeof event.data !== 'string') return;
      try {
        const data = JSON.parse(event.data);
        if (!data || typeof data.method !== 'string') return;
        if (data.method === 'ready') {
          scReadyRef.current = true;
          sendSoundCloudCmd('addEventListener', 'play' as unknown as number);
          sendSoundCloudCmd('addEventListener', 'pause' as unknown as number);
          sendSoundCloudCmd('addEventListener', 'finish' as unknown as number);
          sendSoundCloudCmd('setVolume', Math.round(effectiveVolume * 100));
          if (shouldAutoPlayRef.current) {
            sendSoundCloudCmd('play');
            setIsPlaying(true);
          }
        } else if (data.method === 'play') {
          setIsPlaying(true);
        } else if (data.method === 'pause') {
          setIsPlaying(false);
        } else if (data.method === 'finish') {
          shouldAutoPlayRef.current = true;
          setCurrentIndex((prev) => (prev + 1) % Math.max(1, activeTracks.length));
        }
      } catch {
        // ignore non-JSON messages
      }
    };
    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [activeTracks.length, effectiveVolume]);

  // Resolve SoundCloud short links safely via our Express proxy
  useEffect(() => {
    if (!currentTrack) return;
    setProgress(0);
    setDuration(0);
    scReadyRef.current = false;
    setEmbedAutoPlay(shouldAutoPlayRef.current);

    if (currentTrack.platform === 'soundcloud') {
      let cancelled = false;
      setResolving(true);
      setResolvedUrl('');
      fetch(`/api/music/resolve?url=${encodeURIComponent(currentTrack.sourceUrl)}`)
        .then((r) => r.json())
        .then((d) => {
          if (!cancelled) {
            setResolvedUrl(d.resolvedUrl || currentTrack.sourceUrl);
            setResolving(false);
          }
        })
        .catch(() => {
          if (!cancelled) {
            setResolvedUrl(currentTrack.sourceUrl);
            setResolving(false);
          }
        });
      return () => {
        cancelled = true;
      };
    } else {
      setResolvedUrl(currentTrack.sourceUrl);
      setResolving(false);
    }
  }, [currentTrack?.id, currentTrack?.sourceUrl, currentTrack?.platform]);

  // Direct HTML5 audio control
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || currentTrack?.platform !== 'audio') return;
    audio.volume = effectiveVolume;
    if (isPlaying) {
      audio.play().catch(() => setIsPlaying(false));
    } else {
      audio.pause();
    }
  }, [isPlaying, effectiveVolume, currentTrack?.id, currentTrack?.platform]);

  // Keep iframe volume synced for SoundCloud & YouTube
  useEffect(() => {
    if (currentTrack?.platform === 'soundcloud' && scReadyRef.current) {
      sendSoundCloudCmd('setVolume', Math.round(effectiveVolume * 100));
    } else if (currentTrack?.platform === 'youtube') {
      sendYouTubeCmd('setVolume', [Math.round(effectiveVolume * 100)]);
    }
  }, [effectiveVolume, currentTrack?.platform]);

  // Build stable embed URLs (never dependent on `isPlaying` toggle so collapsing/pausing never reloads!)
  const scEmbedUrl = useMemo(() => {
    if (currentTrack?.platform !== 'soundcloud' || !resolvedUrl) return null;
    return `https://w.soundcloud.com/player/?url=${encodeURIComponent(resolvedUrl)}&color=%23111111&auto_play=${embedAutoPlay ? 'true' : 'false'}&hide_related=true&show_comments=false&show_user=true&show_reposts=false&show_teaser=false&visual=false`;
  }, [currentTrack?.platform, resolvedUrl, embedAutoPlay]);

  const ytEmbedUrl = useMemo(() => {
    if (currentTrack?.platform !== 'youtube') return null;
    const base = getYouTubeEmbedUrl(currentTrack.sourceUrl);
    if (!base) return null;
    return embedAutoPlay ? `${base}&autoplay=1` : base;
  }, [currentTrack?.platform, currentTrack?.sourceUrl, embedAutoPlay]);

  const spEmbedUrl = useMemo(() => {
    if (currentTrack?.platform !== 'spotify') return null;
    return getSpotifyEmbedUrl(currentTrack.sourceUrl);
  }, [currentTrack?.platform, currentTrack?.sourceUrl]);

  if (!currentTrack) return null;

  const selectTrack = (idx: number, autoPlay = true, playlistId = viewedPlaylistId) => {
    shouldAutoPlayRef.current = autoPlay;
    setPlayingPlaylistId(playlistId);
    setCurrentIndex(idx);
    setIsPlaying(autoPlay);
  };

  const handlePrev = () => {
    const nextIdx = (currentIndex - 1 + activeTracks.length) % activeTracks.length;
    selectTrack(nextIdx, true, playingPlaylistId);
  };

  const handleNext = () => {
    const nextIdx = (currentIndex + 1) % activeTracks.length;
    selectTrack(nextIdx, true, playingPlaylistId);
  };

  const handlePlayToggle = () => {
    const nextPlaying = !isPlaying;
    shouldAutoPlayRef.current = nextPlaying;
    setIsPlaying(nextPlaying);

    if (currentTrack.platform === 'soundcloud') {
      if (scReadyRef.current) {
        sendSoundCloudCmd(nextPlaying ? 'play' : 'pause');
      } else {
        setExpanded(true);
      }
    } else if (currentTrack.platform === 'youtube') {
      sendYouTubeCmd(nextPlaying ? 'playVideo' : 'pauseVideo');
    } else if (currentTrack.platform === 'spotify' && nextPlaying && !expanded) {
      setExpanded(true);
    }
  };

  const handleCollapse = () => {
    setExpanded(false);
    setShowPlaylist(false);
  };

  const handleHideCompletely = () => {
    shouldAutoPlayRef.current = false;
    setIsPlaying(false);
    if (currentTrack.platform === 'soundcloud') sendSoundCloudCmd('pause');
    if (currentTrack.platform === 'youtube') sendYouTubeCmd('pauseVideo');
    setExpanded(false);
    setHidden(true);
  };

  const handleCreatePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    const name = newPlaylistName.trim().slice(0, 40);
    if (!name) return;
    const id = `pl-${Date.now().toString(36)}`;
    const created: UserPlaylist = { id, name, tracks: [] };
    setUserPlaylists((prev) => [...prev, created]);
    setViewedPlaylistId(id);
    setNewPlaylistName('');
    setCreatingPlaylist(false);
    setAddingTrack(true);
    onToast(
      lang === 'vi'
        ? `Đã tạo playlist "${name}"!`
        : `Created playlist "${name}"!`
    );
  };

  const handleRenamePlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingPlaylistId) return;
    const name = renameDraft.trim().slice(0, 40);
    if (!name) return;
    setUserPlaylists((prev) =>
      prev.map((p) => (p.id === renamingPlaylistId ? { ...p, name } : p))
    );
    setRenamingPlaylistId(null);
    setRenameDraft('');
    onToast(lang === 'vi' ? 'Đã đổi tên playlist.' : 'Playlist renamed.');
  };

  const handleDeletePlaylist = (id: string) => {
    if (confirmDeletePlaylistId !== id) {
      setConfirmDeletePlaylistId(id);
      setTimeout(() => {
        setConfirmDeletePlaylistId((cur) => (cur === id ? null : cur));
      }, 3500);
      return;
    }
    setUserPlaylists((prev) => prev.filter((p) => p.id !== id));
    if (viewedPlaylistId === id) setViewedPlaylistId('default');
    if (playingPlaylistId === id) {
      setPlayingPlaylistId('default');
      setCurrentIndex(0);
    }
    setConfirmDeletePlaylistId(null);
    setAddingTrack(false);
    onToast(lang === 'vi' ? 'Đã xóa playlist.' : 'Playlist deleted.');
  };

  const handleAddTrackToPlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    const title = newTitle.trim();
    const sourceUrl = newUrl.trim();
    if (!title || !sourceUrl) return;
    try {
      const parsed = new URL(sourceUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        onToast(lang === 'vi' ? 'Chỉ chấp nhận liên kết https/http.' : 'Only https/http URLs allowed.');
        return;
      }
    } catch {
      onToast(lang === 'vi' ? 'Liên kết không hợp lệ.' : 'Invalid URL.');
      return;
    }

    const platform = detectTrackPlatform(sourceUrl);

    // Admin adding on the Default tab saves directly to Firestore so all visitors hear it
    if (isAdmin && viewedPlaylistId === 'default') {
      setSavingDefaultTrack(true);
      try {
        await ensureDefaultTracksSeededIfEmpty();
        const nextOrder =
          tracks.reduce((max, t) => Math.max(max, Number(t.order || 0)), 0) + 1;
        await saveTrack({
          title: title.slice(0, 120),
          artist: newArtist.trim().slice(0, 80) || 'SoundCloud',
          sourceUrl,
          platform,
          coverUrl: LOCAL_IMAGES.musicVinyl,
          order: nextOrder,
        });
        const newIdx = tracks.length;
        await onReloadTracks?.();
        setNewTitle('');
        setNewArtist('');
        setNewUrl('');
        setAddingTrack(false);
        shouldAutoPlayRef.current = true;
        setPlayingPlaylistId('default');
        setCurrentIndex(newIdx);
        setIsPlaying(true);
        setExpanded(true);
        onToast(
          lang === 'vi'
            ? 'Đã thêm bài hát vào nhạc mặc định của web!'
            : 'Added track to web default playlist!'
        );
      } catch {
        onToast(
          lang === 'vi'
            ? 'Không thể lưu bài hát vào nhạc mặc định.'
            : 'Could not save track to default playlist.'
        );
      } finally {
        setSavingDefaultTrack(false);
      }
      return;
    }

    // If visitor is on the default tab, create/use a personal localStorage playlist
    let targetId = viewedPlaylistId;
    const createdTrack: MusicTrack = {
      id: `local-${Date.now().toString(36)}`,
      title: title.slice(0, 120),
      artist: newArtist.trim().slice(0, 80) || 'Personal',
      sourceUrl,
      platform,
      coverUrl: LOCAL_IMAGES.musicVinyl,
      order: 1,
      isLocal: true,
    };

    if (targetId === 'default') {
      if (userPlaylists.length > 0) {
        targetId = userPlaylists[0].id;
        createdTrack.order = userPlaylists[0].tracks.length + 1;
        setUserPlaylists((prev) =>
          prev.map((p) => (p.id === targetId ? { ...p, tracks: [...p.tracks, createdTrack] } : p))
        );
        setCurrentIndex(userPlaylists[0].tracks.length);
      } else {
        targetId = `pl-${Date.now().toString(36)}`;
        setUserPlaylists([
          {
            id: targetId,
            name: lang === 'vi' ? 'Playlist của tôi' : 'My Playlist',
            tracks: [createdTrack],
          },
        ]);
        setCurrentIndex(0);
      }
      setViewedPlaylistId(targetId);
    } else {
      const existing = userPlaylists.find((p) => p.id === targetId);
      const nextIdx = existing ? existing.tracks.length : 0;
      createdTrack.order = nextIdx + 1;
      setUserPlaylists((prev) =>
        prev.map((p) => (p.id === targetId ? { ...p, tracks: [...p.tracks, createdTrack] } : p))
      );
      setCurrentIndex(nextIdx);
    }

    setNewTitle('');
    setNewArtist('');
    setNewUrl('');
    setAddingTrack(false);
    shouldAutoPlayRef.current = true;
    setPlayingPlaylistId(targetId);
    setIsPlaying(true);
    setExpanded(true);
    onToast(lang === 'vi' ? 'Đã thêm bài hát vào playlist của bạn.' : 'Added to your playlist.');
  };

  const handleStartEditDefaultTrack = (track: MusicTrack) => {
    setAddingTrack(false);
    setCreatingPlaylist(false);
    setEditingDefaultTrack(track);
    setEditTitle(track.title);
    setEditArtist(track.artist || '');
    setEditUrl(track.sourceUrl);
  };

  const handleSaveEditDefaultTrack = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDefaultTrack) return;
    const title = editTitle.trim();
    const sourceUrl = editUrl.trim();
    if (!title || !sourceUrl) return;
    try {
      const parsed = new URL(sourceUrl);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
        onToast(lang === 'vi' ? 'Chỉ chấp nhận liên kết https/http.' : 'Only https/http URLs allowed.');
        return;
      }
    } catch {
      onToast(lang === 'vi' ? 'Liên kết không hợp lệ.' : 'Invalid URL.');
      return;
    }

    setSavingEditTrack(true);
    try {
      await ensureDefaultTracksSeededIfEmpty();
      await saveTrack(
        {
          title: title.slice(0, 120),
          artist: editArtist.trim().slice(0, 80) || 'SoundCloud',
          sourceUrl,
          platform: detectTrackPlatform(sourceUrl),
          coverUrl: editingDefaultTrack.coverUrl || LOCAL_IMAGES.musicVinyl,
          order: editingDefaultTrack.order ?? 1,
        },
        editingDefaultTrack.id
      );
      await onReloadTracks?.();
      setEditingDefaultTrack(null);
      onToast(lang === 'vi' ? 'Đã cập nhật bài hát mặc định!' : 'Default track updated!');
    } catch {
      onToast(lang === 'vi' ? 'Không thể cập nhật bài hát.' : 'Could not update track.');
    } finally {
      setSavingEditTrack(false);
    }
  };

  const handleDeleteDefaultTrack = async (trackId: string) => {
    if (confirmDeleteDefaultTrackId !== trackId) {
      setConfirmDeleteDefaultTrackId(trackId);
      setTimeout(() => {
        setConfirmDeleteDefaultTrackId((cur) => (cur === trackId ? null : cur));
      }, 3500);
      return;
    }
    try {
      await ensureDefaultTracksSeededIfEmpty();
      await deleteTrack(trackId);
      setConfirmDeleteDefaultTrackId(null);
      if (editingDefaultTrack?.id === trackId) setEditingDefaultTrack(null);
      await onReloadTracks?.();
      onToast(lang === 'vi' ? 'Đã xóa bài hát khỏi nhạc mặc định.' : 'Removed from default playlist.');
    } catch {
      onToast(lang === 'vi' ? 'Không thể xóa bài hát.' : 'Could not delete track.');
    }
  };

  const handleRestoreDefaults = async () => {
    setRestoringDefaults(true);
    try {
      const count = await restoreMissingDefaultTracks();
      await onReloadTracks?.();
      onToast(
        count > 0
          ? lang === 'vi'
            ? `Đã khôi phục ${count} bài hát mặc định!`
            : `Restored ${count} default tracks!`
          : lang === 'vi'
          ? 'Tất cả bài mặc định đã có sẵn.'
          : 'All default tracks are already present.'
      );
    } catch {
      onToast(lang === 'vi' ? 'Không thể khôi phục bài mặc định.' : 'Could not restore default tracks.');
    } finally {
      setRestoringDefaults(false);
    }
  };

  const handleSaveDefaultTrackToPlaylist = (track: MusicTrack) => {
    let targetId = userPlaylists[0]?.id;
    const copy: MusicTrack = {
      ...track,
      id: `local-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      isLocal: true,
    };
    if (!targetId) {
      targetId = `pl-${Date.now().toString(36)}`;
      setUserPlaylists([
        {
          id: targetId,
          name: lang === 'vi' ? 'Playlist của tôi' : 'My Playlist',
          tracks: [copy],
        },
      ]);
      onToast(
        lang === 'vi'
          ? 'Đã tạo "Playlist của tôi" và lưu bài hát!'
          : 'Created "My Playlist" and saved track!'
      );
      return;
    }
    const target = userPlaylists[0];
    if (target.tracks.some((t) => t.sourceUrl === track.sourceUrl)) {
      onToast(lang === 'vi' ? `Bài này đã có trong "${target.name}".` : `Already in "${target.name}".`);
      return;
    }
    setUserPlaylists((prev) =>
      prev.map((p) => (p.id === targetId ? { ...p, tracks: [...p.tracks, copy] } : p))
    );
    onToast(
      lang === 'vi'
        ? `Đã lưu vào playlist "${target.name}".`
        : `Saved to "${target.name}".`
    );
  };

  const handleRemoveTrackFromPlaylist = (playlistId: string, trackId: string) => {
    setUserPlaylists((prev) =>
      prev.map((p) =>
        p.id === playlistId ? { ...p, tracks: p.tracks.filter((t) => t.id !== trackId) } : p
      )
    );
    onToast(lang === 'vi' ? 'Đã xóa khỏi playlist.' : 'Removed from playlist.');
  };

  const formatTime = (sec: number) => {
    if (!sec || !Number.isFinite(sec)) return '0:00';
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${m}:${String(s).padStart(2, '0')}`;
  };

  return (
    <>
      {/* Hidden pill toggle when fully turned off */}
      {hidden && (
        <button
          onClick={() => setHidden(false)}
          aria-label={lang === 'vi' ? 'Mở trình phát nhạc' : 'Open music player'}
          className="fixed bottom-4 right-4 z-50 flex items-center gap-2 px-3.5 py-2.5 rounded-full bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] editorial-shadow hover:scale-[1.03] transition-transform text-xs font-medium"
        >
          <Music2 className="w-3.5 h-3.5" />
          <span className="whitespace-nowrap">{lang === 'vi' ? 'Nhạc' : 'Music'}</span>
        </button>
      )}

      {/* Always-mounted Player Shell so collapsing keeps iframe/audio playing continuously in the background */}
      <div
        className={`fixed bottom-3 right-3 z-50 rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/92 dark:bg-[#151515]/94 backdrop-blur-xl editorial-shadow transition-all duration-200 overflow-hidden ${
          hidden
            ? 'w-0 h-0 opacity-0 pointer-events-none border-0'
            : expanded
            ? 'left-3 sm:left-auto sm:w-[360px]'
            : 'left-auto w-[calc(100vw-1.5rem)] max-w-[300px] sm:w-[310px]'
        }`}
        role="region"
        aria-label={lang === 'vi' ? 'Trình phát nhạc' : 'Music Player'}
      >
        {/* Native audio element for direct MP3/audio tracks */}
        {currentTrack.platform === 'audio' && (
          <audio
            ref={audioRef}
            src={currentTrack.sourceUrl}
            preload="none"
            onTimeUpdate={(e) => setProgress(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
            onEnded={handleNext}
          />
        )}

        {/* Header Row (visible only when expanded) */}
        {expanded && (
          <div className="flex items-center justify-between px-3.5 pt-3 pb-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span className="truncate font-medium text-[#111111] dark:text-[#F5F5F5]">
              {lang === 'vi' ? 'Đang phát' : 'Now Playing'} · {currentTrack.platform}
            </span>
            <div className="flex items-center gap-1">
              <a
                href={currentTrack.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="p-1.5 rounded-md hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
                title={lang === 'vi' ? 'Mở link gốc' : 'Open source link'}
              >
                <ExternalLink className="w-3.5 h-3.5" />
              </a>
              <button
                onClick={() => setShowPlaylist((s) => !s)}
                className={`p-1.5 rounded-md transition-colors ${
                  showPlaylist
                    ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                    : 'hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
                }`}
                title={lang === 'vi' ? 'Danh sách phát' : 'Playlist'}
              >
                <ListMusic className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleCollapse}
                className="p-1.5 rounded-md hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
                title={lang === 'vi' ? 'Gạt xuống (vẫn phát nền)' : 'Minimize (keeps playing)'}
              >
                <ChevronDown className="w-3.5 h-3.5" />
              </button>
              <button
                onClick={handleHideCompletely}
                className="p-1.5 rounded-md hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
                title={lang === 'vi' ? 'Tắt trình phát nhạc' : 'Turn off player'}
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Embed Container — stays MOUNTED when collapsed (height 0) so audio NEVER cuts off! */}
        <div
          className={
            expanded
              ? 'px-3.5 pb-2'
              : 'h-0 w-full overflow-hidden opacity-0 pointer-events-none'
          }
          aria-hidden={!expanded}
        >
          {currentTrack.platform === 'soundcloud' && (
            <div className="rounded-xl overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
              {resolving ? (
                <div className="h-[116px] flex items-center justify-center text-xs text-[#777777] dark:text-[#A0A0A0]">
                  {lang === 'vi' ? 'Đang tải SoundCloud…' : 'Loading SoundCloud…'}
                </div>
              ) : scEmbedUrl ? (
                <iframe
                  ref={scIframeRef}
                  key={`sc-${currentTrack.id}-${resolvedUrl}`}
                  title={currentTrack.title}
                  width="100%"
                  height="116"
                  allow="autoplay; encrypted-media"
                  src={scEmbedUrl}
                  className="block border-0"
                />
              ) : null}
            </div>
          )}

          {currentTrack.platform === 'youtube' && ytEmbedUrl && (
            <div className="rounded-xl overflow-hidden aspect-video bg-[#0A0A0A]">
              <iframe
                ref={ytIframeRef}
                key={`yt-${currentTrack.id}`}
                title={currentTrack.title}
                width="100%"
                height="100%"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                src={ytEmbedUrl}
                className="block border-0"
              />
            </div>
          )}

          {currentTrack.platform === 'spotify' && spEmbedUrl && (
            <div className="rounded-xl overflow-hidden">
              <iframe
                key={`sp-${currentTrack.id}`}
                title={currentTrack.title}
                width="100%"
                height="152"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                src={spEmbedUrl}
                className="block border-0"
              />
            </div>
          )}
        </div>

        {/* Expanded Controls: Progress, Volume, Hint & Playlist */}
        {expanded && (
          <div className="px-3.5 pb-3.5 space-y-3 max-h-[45vh] overflow-y-auto border-b border-[#E5E5E5] dark:border-[#2B2B2B]">
            {currentTrack.platform === 'audio' && (
              <div className="space-y-1">
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  value={progress}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setProgress(val);
                    if (audioRef.current) audioRef.current.currentTime = val;
                  }}
                  aria-label="Track progress"
                  className="w-full h-1 accent-[#111111] dark:accent-[#F5F5F5] cursor-pointer"
                />
                <div className="flex justify-between text-[11px] font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0]">
                  <span>{formatTime(progress)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>
            )}

            {/* Volume Slider */}
            <div className="flex items-center gap-2.5 pt-1">
              <button
                onClick={() => setMuted((m) => !m)}
                className="text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors"
                aria-label={muted ? 'Unmute' : 'Mute'}
              >
                {muted || volume === 0 ? <VolumeX className="w-4 h-4" /> : <Volume2 className="w-4 h-4" />}
              </button>
              <input
                type="range"
                min={0}
                max={1}
                step={0.05}
                value={muted ? 0 : volume}
                onChange={(e) => {
                  setMuted(false);
                  setVolume(Number(e.target.value));
                }}
                aria-label="Volume"
                className="flex-1 h-1 accent-[#111111] dark:accent-[#F5F5F5] cursor-pointer"
              />
              <span className="text-[11px] font-mono tabular-nums text-[#777777] dark:text-[#A0A0A0] w-8 text-right">
                {Math.round(effectiveVolume * 100)}%
              </span>
            </div>

            <div className="flex items-center justify-between gap-2 text-[11px] text-[#777777] dark:text-[#A0A0A0]">
              <button
                onClick={() => setShowPlaylist((s) => !s)}
                className="underline underline-offset-2 hover:text-[#111111] dark:hover:text-[#F5F5F5]"
              >
                {showPlaylist
                  ? lang === 'vi' ? 'Ẩn danh sách phát' : 'Hide playlist'
                  : lang === 'vi'
                  ? `Playlist (${activeTracks.length})`
                  : `Playlist (${activeTracks.length})`}
              </button>
              <button
                onClick={handleCollapse}
                className="font-medium text-[#111111] dark:text-[#F5F5F5] hover:opacity-75 transition-opacity"
              >
                {lang === 'vi' ? 'Gạt xuống nghe nền ↓' : 'Minimize & keep playing ↓'}
              </button>
            </div>

            {/* Playlist Drawer */}
            {showPlaylist && (
              <div className="space-y-2.5 pt-2 border-t border-[#E5E5E5] dark:border-[#2B2B2B]">
                {/* Playlist switcher tabs */}
                <div className="flex items-center gap-1.5 overflow-x-auto pb-1 no-scrollbar">
                  <button
                    type="button"
                    onClick={() => {
                      setViewedPlaylistId('default');
                      setAddingTrack(false);
                      setRenamingPlaylistId(null);
                      setEditingDefaultTrack(null);
                      setConfirmDeleteDefaultTrackId(null);
                    }}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                      viewedPlaylistId === 'default'
                        ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                        : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                    }`}
                  >
                    {lang === 'vi' ? 'Mặc định' : 'Default'} ({tracks.length})
                  </button>
                  {userPlaylists.map((pl) => (
                    <button
                      key={pl.id}
                      type="button"
                      onClick={() => {
                        setViewedPlaylistId(pl.id);
                        setAddingTrack(false);
                        setRenamingPlaylistId(null);
                        setEditingDefaultTrack(null);
                        setConfirmDeleteDefaultTrackId(null);
                      }}
                      className={`px-2.5 py-1 text-[11px] font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors ${
                        viewedPlaylistId === pl.id
                          ? 'bg-[#111111] text-[#FFFFFF] border-[#111111] dark:bg-[#F5F5F5] dark:text-[#111111] dark:border-[#F5F5F5]'
                          : 'border-[#E5E5E5] dark:border-[#2B2B2B] text-[#666666] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                      }`}
                    >
                      {pl.name} ({pl.tracks.length})
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      setCreatingPlaylist((c) => !c);
                      setAddingTrack(false);
                      setRenamingPlaylistId(null);
                      setEditingDefaultTrack(null);
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium rounded-lg border border-dashed border-[#B5B5B5] dark:border-[#4A4A4A] text-[#555555] dark:text-[#CCCCCC] hover:text-[#111111] dark:hover:text-[#F5F5F5] whitespace-nowrap shrink-0"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{lang === 'vi' ? 'Tạo playlist' : 'New playlist'}</span>
                  </button>
                </div>

                {/* Create new playlist inline form */}
                {creatingPlaylist && (
                  <form
                    onSubmit={handleCreatePlaylist}
                    className="flex items-center gap-1.5 p-2 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A]"
                  >
                    <input
                      value={newPlaylistName}
                      onChange={(e) => setNewPlaylistName(e.target.value)}
                      maxLength={40}
                      placeholder={lang === 'vi' ? 'Tên playlist mới (VD: Đêm khuya)' : 'Playlist name'}
                      required
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingPlaylist(false);
                        setNewPlaylistName('');
                      }}
                      className="px-2 py-1.5 text-[11px] rounded-lg text-[#777777] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
                    >
                      {lang === 'vi' ? 'Hủy' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]"
                    >
                      {lang === 'vi' ? 'Tạo' : 'Create'}
                    </button>
                  </form>
                )}

                {/* Rename custom playlist inline form */}
                {viewedPlaylist && renamingPlaylistId === viewedPlaylist.id && (
                  <form
                    onSubmit={handleRenamePlaylist}
                    className="flex items-center gap-1.5 p-2 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A]"
                  >
                    <input
                      value={renameDraft}
                      onChange={(e) => setRenameDraft(e.target.value)}
                      maxLength={40}
                      required
                      className="flex-1 min-w-0 px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setRenamingPlaylistId(null)}
                      className="px-2 py-1.5 text-[11px] rounded-lg text-[#777777]"
                    >
                      {lang === 'vi' ? 'Hủy' : 'Cancel'}
                    </button>
                    <button
                      type="submit"
                      className="px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]"
                    >
                      {lang === 'vi' ? 'Lưu' : 'Save'}
                    </button>
                  </form>
                )}

                {/* Header actions for viewed playlist */}
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span className="text-xs font-medium text-[#111111] dark:text-[#F5F5F5] truncate">
                      {viewedPlaylist ? viewedPlaylist.name : lang === 'vi' ? 'Nhạc của web' : 'Web Playlist'}
                    </span>
                    {viewedPlaylist && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRenamingPlaylistId(viewedPlaylist.id);
                            setRenameDraft(viewedPlaylist.name);
                          }}
                          title={lang === 'vi' ? 'Đổi tên playlist' : 'Rename playlist'}
                          className="p-1 rounded text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeletePlaylist(viewedPlaylist.id)}
                          title={lang === 'vi' ? 'Xóa playlist' : 'Delete playlist'}
                          className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[10px] ${
                            confirmDeletePlaylistId === viewedPlaylist.id
                              ? 'bg-red-600 text-white'
                              : 'text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                          }`}
                        >
                          <Trash2 className="w-3 h-3" />
                          {confirmDeletePlaylistId === viewedPlaylist.id && (
                            <span>{lang === 'vi' ? 'Xóa?' : 'Sure?'}</span>
                          )}
                        </button>
                      </>
                    )}
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setAddingTrack((a) => !a);
                      setCreatingPlaylist(false);
                      setEditingDefaultTrack(null);
                    }}
                    className="inline-flex items-center gap-1 text-xs text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors shrink-0"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>
                      {isAdmin && !viewedPlaylist
                        ? lang === 'vi'
                          ? 'Thêm mặc định'
                          : 'Add default'
                        : lang === 'vi'
                        ? 'Thêm nhạc'
                        : 'Add track'}
                    </span>
                  </button>
                </div>

                {isAdmin && !viewedPlaylist && missingDefaultCount > 0 && (
                  <div className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]">
                    <span className="text-[11px] text-[#666666] dark:text-[#A0A0A0] truncate">
                      {lang === 'vi'
                        ? `Thiếu ${missingDefaultCount} bài mặc định gốc`
                        : `Missing ${missingDefaultCount} default tracks`}
                    </span>
                    <button
                      type="button"
                      disabled={restoringDefaults}
                      onClick={handleRestoreDefaults}
                      className="text-[11px] font-medium underline underline-offset-2 text-[#111111] dark:text-[#F5F5F5] shrink-0 disabled:opacity-50"
                    >
                      {restoringDefaults
                        ? lang === 'vi'
                          ? 'Đang khôi phục...'
                          : 'Restoring...'
                        : lang === 'vi'
                        ? 'Khôi phục'
                        : 'Restore'}
                    </button>
                  </div>
                )}

                {addingTrack && (
                  <form onSubmit={handleAddTrackToPlaylist} className="space-y-2 p-2.5 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                    {isAdmin && !viewedPlaylist && (
                      <p className="text-[11px] text-[#666666] dark:text-[#A0A0A0]">
                        {lang === 'vi'
                          ? 'Thêm vào nhạc mặc định — tất cả mọi người vào web đều nghe được.'
                          : 'Adds to the default web playlist for all visitors.'}
                      </p>
                    )}
                    <input
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder={lang === 'vi' ? 'Tên bài hát' : 'Track title'}
                      required
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <input
                      value={newArtist}
                      onChange={(e) => setNewArtist(e.target.value)}
                      placeholder={lang === 'vi' ? 'Nghệ sĩ (tùy chọn)' : 'Artist (optional)'}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <input
                      value={newUrl}
                      onChange={(e) => setNewUrl(e.target.value)}
                      placeholder="Link SoundCloud / YouTube / Spotify / MP3"
                      required
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setAddingTrack(false)}
                        className="px-2.5 py-1 text-xs rounded-lg text-[#777777] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                      >
                        {lang === 'vi' ? 'Hủy' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={savingDefaultTrack}
                        className="px-3 py-1 text-xs font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
                      >
                        {isAdmin && !viewedPlaylist
                          ? savingDefaultTrack
                            ? lang === 'vi'
                              ? 'Đang lưu...'
                              : 'Saving...'
                            : lang === 'vi'
                            ? 'Lưu vào mặc định'
                            : 'Save to default'
                          : lang === 'vi'
                          ? 'Thêm vào playlist'
                          : 'Add'}
                      </button>
                    </div>
                  </form>
                )}

                {isAdmin && !viewedPlaylist && editingDefaultTrack && (
                  <form
                    onSubmit={handleSaveEditDefaultTrack}
                    className="space-y-2 p-2.5 rounded-xl bg-[#F5F5F5] dark:bg-[#0A0A0A] border border-[#E5E5E5] dark:border-[#2B2B2B]"
                  >
                    <p className="text-[11px] font-medium text-[#111111] dark:text-[#F5F5F5]">
                      {lang === 'vi' ? 'Chỉnh sửa bài hát mặc định' : 'Edit default track'}
                    </p>
                    <input
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      placeholder={lang === 'vi' ? 'Tên bài hát' : 'Track title'}
                      required
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <input
                      value={editArtist}
                      onChange={(e) => setEditArtist(e.target.value)}
                      placeholder={lang === 'vi' ? 'Nghệ sĩ (tùy chọn)' : 'Artist (optional)'}
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <input
                      value={editUrl}
                      onChange={(e) => setEditUrl(e.target.value)}
                      placeholder="Link SoundCloud / YouTube / Spotify / MP3"
                      required
                      className="w-full px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#151515] border border-[#E5E5E5] dark:border-[#2B2B2B] focus:outline-none"
                    />
                    <div className="flex justify-end gap-1.5">
                      <button
                        type="button"
                        onClick={() => setEditingDefaultTrack(null)}
                        className="px-2.5 py-1 text-xs rounded-lg text-[#777777] hover:bg-[#EAEAEA] dark:hover:bg-[#303030]"
                      >
                        {lang === 'vi' ? 'Hủy' : 'Cancel'}
                      </button>
                      <button
                        type="submit"
                        disabled={savingEditTrack}
                        className="px-3 py-1 text-xs font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] disabled:opacity-50"
                      >
                        {savingEditTrack
                          ? lang === 'vi'
                            ? 'Đang lưu...'
                            : 'Saving...'
                          : lang === 'vi'
                          ? 'Lưu thay đổi'
                          : 'Save'}
                      </button>
                    </div>
                  </form>
                )}

                {viewedTracks.length === 0 ? (
                  <p className="py-4 text-center text-[11px] text-[#777777] dark:text-[#A0A0A0]">
                    {lang === 'vi'
                      ? 'Playlist này chưa có bài nào. Nhấn "+ Thêm nhạc" để thêm bài đầu tiên!'
                      : 'Empty playlist. Tap "+ Add track" to get started!'}
                  </p>
                ) : (
                  <div className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                    {viewedTracks.map((tr, idx) => {
                      const isCurrentRow =
                        playingPlaylistId === viewedPlaylistId && idx === currentIndex;
                      return (
                        <div
                          key={tr.id}
                          className={`group flex items-center gap-2.5 p-1.5 rounded-xl transition-colors cursor-pointer ${
                            isCurrentRow
                              ? 'bg-[#EAEAEA] dark:bg-[#2B2B2B]'
                              : 'hover:bg-[#F5F5F5] dark:hover:bg-[#1F1F1F]'
                          }`}
                          onClick={() => selectTrack(idx, true, viewedPlaylistId)}
                        >
                          <span className="font-mono tabular-nums text-[10px] text-[#777777] dark:text-[#A0A0A0] w-4 text-center shrink-0">
                            {String(idx + 1).padStart(2, '0')}
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-medium truncate">{tr.title}</p>
                            <p className="text-[11px] text-[#777777] dark:text-[#A0A0A0] truncate">
                              {tr.artist || tr.platform}
                            </p>
                          </div>
                          {viewedPlaylist ? (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleRemoveTrackFromPlaylist(viewedPlaylist.id, tr.id);
                              }}
                              className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                              title={lang === 'vi' ? 'Xóa khỏi playlist' : 'Remove track'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          ) : (
                            <div className="flex items-center gap-0.5 shrink-0">
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleSaveDefaultTrackToPlaylist(tr);
                                }}
                                className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                                title={
                                  lang === 'vi'
                                    ? 'Lưu bài này vào playlist riêng của bạn'
                                    : 'Save to your playlist'
                                }
                              >
                                <Plus className="w-3.5 h-3.5" />
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleStartEditDefaultTrack(tr);
                                    }}
                                    className="p-1 text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                                    title={lang === 'vi' ? 'Chỉnh sửa bài mặc định' : 'Edit default track'}
                                  >
                                    <Pencil className="w-3 h-3" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      handleDeleteDefaultTrack(tr.id);
                                    }}
                                    className={`inline-flex items-center gap-0.5 px-1 py-0.5 rounded text-[10px] ${
                                      confirmDeleteDefaultTrackId === tr.id
                                        ? 'bg-red-600 text-white'
                                        : 'text-[#777777] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                                    }`}
                                    title={lang === 'vi' ? 'Xóa bài mặc định' : 'Delete default track'}
                                  >
                                    <Trash2 className="w-3 h-3" />
                                    {confirmDeleteDefaultTrackId === tr.id && (
                                      <span>{lang === 'vi' ? 'Xóa?' : 'Sure?'}</span>
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* Compact Always-Visible Mini Bar */}
        <div className="flex items-center gap-2.5 px-3 py-2">
          <button
            onClick={() => setExpanded((e) => !e)}
            className="relative w-9 h-9 rounded-full overflow-hidden shrink-0 border border-[#E5E5E5] dark:border-[#2B2B2B]"
            aria-label={expanded ? 'Collapse player' : 'Expand player'}
          >
            <ResilientImage
              src={currentTrack.coverUrl}
              fallbackSrc={LOCAL_IMAGES.musicVinyl}
              alt={currentTrack.title}
              className={`w-full h-full object-cover vinyl-spin ${isPlaying ? '' : 'vinyl-paused'}`}
            />
            <span className="absolute inset-0 flex items-center justify-center">
              <span className="w-2 h-2 rounded-full bg-[#FFFFFF] dark:bg-[#0A0A0A] border border-[#111111]/40" />
            </span>
          </button>

          <div
            className="min-w-0 flex-1 cursor-pointer"
            onClick={() => setExpanded((e) => !e)}
          >
            <p className="text-xs font-medium truncate text-[#111111] dark:text-[#F5F5F5]">
              {currentTrack.title}
            </p>
            <p className="text-[11px] truncate text-[#777777] dark:text-[#A0A0A0]">
              {isPlaying && !expanded
                ? lang === 'vi' ? 'Đang phát nền' : 'Playing in background'
                : currentTrack.artist || 'SoundCloud'}
            </p>
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              onClick={handlePrev}
              aria-label={lang === 'vi' ? 'Bài trước' : 'Previous'}
              className="p-1.5 rounded-full hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
            >
              <SkipBack className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={handlePlayToggle}
              aria-label={isPlaying ? 'Pause' : 'Play'}
              className="p-2 rounded-full bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-85 transition-opacity"
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 ml-0.5" />}
            </button>
            <button
              onClick={handleNext}
              aria-label={lang === 'vi' ? 'Bài tiếp theo' : 'Next'}
              className="p-1.5 rounded-full hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
            >
              <SkipForward className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={() => (expanded ? handleCollapse() : setExpanded(true))}
              aria-label={expanded ? 'Collapse' : 'Expand'}
              className="p-1.5 rounded-full hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors text-[#777777] dark:text-[#A0A0A0]"
            >
              {expanded ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
            </button>
          </div>
        </div>
      </div>
    </>
  );
}
