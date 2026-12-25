import {
  AboutItem,
  Album,
  AlbumPhoto,
  AnnouncementItem,
  InterestItem,
  JournalPost,
  MemoryItem,
  MusicTrack,
  SiteConfig,
} from '../types';

// Generated local high-res monochrome editorial imagery (guaranteed zero broken images)
export const LOCAL_IMAGES = {
  heroCover: '/src/assets/images/hero_monochrome_cover_1798132754959.jpg',
  avatar: '/src/assets/images/avatar_editorial_portrait_1798132755610.jpg',
  homeStillLife: '/src/assets/images/home_editorial_stilllife_1798132756978.jpg',
  journalCafe: '/src/assets/images/journal_memory_cafe_1798132755827.jpg',
  albumSky: '/src/assets/images/album_sky_monochrome_1798132757453.jpg',
  musicVinyl: '/src/assets/images/music_vinyl_cover_1798132757379.jpg',
} as const;

/**
 * Normalizes Google Drive sharing links to direct thumbnail URLs and blocks unsafe schemes.
 */
export function resolveImageUrl(raw: string | undefined, fallback: string): string {
  if (!raw || !raw.trim()) return fallback;
  const trimmed = raw.trim();
  if (
    trimmed.startsWith('/src/assets/') ||
    /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)
  ) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return fallback;
    }
    // Convert Google Drive /file/d/<ID>/view links to direct thumbnail endpoint
    if (parsed.hostname.includes('drive.google.com')) {
      const match = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const id = match?.[1] || parsed.searchParams.get('id');
      if (id) {
        return `https://drive.google.com/thumbnail?id=${id}&sz=w1400`;
      }
    }
    return parsed.toString();
  } catch {
    return fallback;
  }
}

export function isSafeExternalUrl(raw: string | undefined): boolean {
  if (!raw || !raw.trim()) return false;
  try {
    const parsed = new URL(raw.trim());
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export function detectTrackPlatform(url: string): 'soundcloud' | 'youtube' | 'spotify' | 'audio' {
  const lower = url.toLowerCase();
  if (lower.includes('soundcloud.com')) return 'soundcloud';
  if (lower.includes('youtube.com') || lower.includes('youtu.be')) return 'youtube';
  if (lower.includes('spotify.com')) return 'spotify';
  return 'audio';
}

export function getYouTubeEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (parsed.hostname.includes('youtu.be')) {
      const id = parsed.pathname.replace('/', '');
      return id ? `https://www.youtube.com/embed/${id}?enablejsapi=1&rel=0` : null;
    }
    if (parsed.hostname.includes('youtube.com')) {
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${v}?enablejsapi=1&rel=0`;
      if (parsed.pathname.startsWith('/embed/')) return url;
    }
  } catch {
    return null;
  }
  return null;
}

export function getSpotifyEmbedUrl(url: string): string | null {
  try {
    const parsed = new URL(url);
    if (!parsed.hostname.includes('spotify.com')) return null;
    const cleanPath = parsed.pathname.replace(/^\/intl-[a-z]{2}\//, '/');
    if (cleanPath.startsWith('/embed/')) return `https://open.spotify.com${cleanPath}`;
    return `https://open.spotify.com/embed${cleanPath}`;
  } catch {
    return null;
  }
}

export const DEFAULT_SITE_CONFIG: SiteConfig = {
  siteName: 'babjxoxo',
  displayName: '𝘩𝘢 𝘬𝘩𝘢𝘯𝘩 𝘤𝘩𝘢𝘯𝘨 𝘴𝘰 𝘤𝘶𝘵𝘦𝘦',
  username: 'kur0mij.w',
  homeTitle: 'halo babj ᐢ. ֑ .ᐢ',
  shortIntro: 'Một góc nhỏ màu trắng và đen — nơi lưu giữ những tấm ảnh mờ sương, vài dòng suy nghĩ ngẫu hứng, những bản nhạc đêm khuya và kỷ niệm riêng của chang.',
  quote: '“Keep the days quiet, keep the memories soft, and keep the black-and-white frames timeless.”',
  greeting: 'xjn chao cuc cug ♡',
  footerClosing: 'pai pai babj  ૮ ◞ ﻌ ◟ ა',
  copyrightName: 'ha khanh chang',
  journalSectionName: 'album',
  journalSectionDesc: 'babj chang — nơi cất giữ những trang nhật ký, dòng cảm xúc nhỏ và những buổi chiều yên lặng.',
  avatarUrl: 'https://drive.google.com/file/d/1rgo5MfirsVcZ5TQTvpGjx_kxoWqVxdcI/view?usp=drivesdk',
  coverUrl: 'https://cdn.discordapp.com/attachments/1579128747146219705/1585648350093639741/quote_1585648309450838098.png?ex=6b2e6d9a&is=6b2d1c1a&hm=0dad02b7fdaf8df7c9220a8064efd0f392e1f87cfb837622e701eb958c8a29ba&',
  homeImageUrl: 'https://drive.google.com/file/d/1LSMkGWYG1oonvtBVwodGc-Lt-QGvow1O/view?usp=drivesdk',
  instagramUrl: 'https://www.instagram.com/rae_t07?dmpr=MW5laXBiaXF4aXZtcw',
  instagramLabel: 'Instagram (@rae_t07)',
  instagramVisible: true,
  pinterestUrl: 'https://pin.it/3Kitb5nGw',
  pinterestLabel: 'Pinterest',
  pinterestVisible: true,
  discordUrl: 'https://discord.gg/eqHYfH5r',
  discordLabel: 'Discord',
  discordVisible: true,
  allowComments: true,
  allowMessages: true,
  allowMemorySubmissions: true,
  allowForumPosts: true,
  defaultTheme: 'light',
  defaultLanguage: 'vi',
};

export const DEFAULT_ABOUT_ITEMS: AboutItem[] = [
  {
    id: 'about-intro',
    title: 'ha khanh chang',
    category: 'Hồ sơ',
    content: 'cuc cug iu oy la iu ૮₍ ´𖦹 ˕ ×` ₎ა — Mình thích gom nhặt những khoảnh khắc bình dị, ánh sáng xuyên qua rèm cửa, nhạc buồn đêm muộn và những tấm ảnh trắng đen có hạt film nhẹ.',
    imageUrl: LOCAL_IMAGES.avatar,
    order: 1,
    isVisible: true,
    isSensitive: false,
  },
  {
    id: 'about-nickname',
    title: 'Tên gọi thân mật',
    category: 'Cá nhân',
    content: 'Nickname: chang thuis · Username: @kur0mij.w. Đây là thế giới riêng để mình lưu lại những điều dịu dàng nhất mà không cần chạy theo mạng xã hội ồn ào.',
    order: 2,
    isVisible: true,
    isSensitive: false,
  },
  {
    id: 'about-vibe',
    title: 'Phong cách & Vibe',
    category: 'Thẩm mỹ',
    content: 'Monochrome aesthetic, tối giản, tinh tế, có chiều sâu. Thích sự yên tĩnh của những quán cà phê góc phố ngày mưa, ruy băng đen trên nền lụa trắng và những bản ballad sâu lắng.',
    imageUrl: LOCAL_IMAGES.homeStillLife,
    order: 3,
    isVisible: true,
    isSensitive: false,
  },
  {
    id: 'about-birthday',
    title: 'Ngày sinh',
    category: 'Riêng tư',
    content: 'Chưa công khai — bạn có thể tự cập nhật hoặc bật hiển thị thông tin này bất cứ lúc nào trong bảng quản trị Admin.',
    order: 4,
    isVisible: false,
    isSensitive: true,
  },
];

export const DEFAULT_JOURNAL_POSTS: JournalPost[] = [
  {
    id: 'post-first-note',
    title: 'Những ngày trời nhiều mây và tách cà phê yên lặng',
    excerpt: 'Một buổi chiều chỉ có tiếng mưa lách tách bên khung kính và vài trang giấy chưa viết xong.',
    content:
      'Có những ngày mình chẳng muốn nói gì nhiều, chỉ muốn ngồi yên bên ô cửa sổ nhìn từng giọt mưa trượt chậm xuống mặt kính. Mở một bản nhạc cũ từ SoundCloud, nhâm nhi ly cà phê đá và ghi lại vài dòng ngắn ngủi trước khi quên mất cảm giác lúc ấy.\n\nWebsite này ra đời từ mong muốn đơn giản như thế — có một nơi thuộc về riêng mình, không ồn ào, không vội vã, chỉ có sắc trắng, đen và những mảnh ký ức thật mềm.',
    category: 'Nhật ký',
    tags: ['mưa', 'monochrome', 'cảm xúc'],
    imageUrl: LOCAL_IMAGES.journalCafe,
    dateStr: '2026-12-20',
    isPinned: true,
    isPublic: true,
    likesCount: 12,
    viewsCount: 48,
    authorId: 'seed',
  },
  {
    id: 'post-midnight-music',
    title: 'Danh sách nhạc cho những đêm khó ngủ',
    excerpt: 'Vài giai điệu quen thuộc nghe lại vẫn thấy lòng chậm hơn một nhịp.',
    content:
      'Âm nhạc luôn là cách nhanh nhất để kéo một kỷ niệm cũ quay trở lại. Từ Kiếp Má Hồng x Có Sao Cũng Đành cho đến Sợ Rằng Em Biết Anh Còn Yêu — mỗi bài hát trong thanh phát nhạc phía dưới đều gắn với một quãng thời gian đặc biệt.\n\nCậu có thể mở thanh nhạc ở góc màn hình và nghe trong lúc dạo quanh những tấm ảnh ở đây nhé.',
    category: 'Âm nhạc',
    tags: ['playlist', 'đêm khuya', 'soundcloud'],
    imageUrl: LOCAL_IMAGES.musicVinyl,
    dateStr: '2026-12-14',
    isPinned: false,
    isPublic: true,
    likesCount: 9,
    viewsCount: 34,
    authorId: 'seed',
  },
  {
    id: 'post-white-curtains',
    title: 'Ánh nắng buổi sáng xuyên qua rèm vải',
    excerpt: 'Chụp lại khoảnh khắc ánh sáng vẽ thành những ô vuông nhỏ trên bức tường trắng.',
    content:
      'Không cần filter phức tạp, đôi khi chỉ một vệt nắng sớm nghiêng qua tấm rèm mỏng cũng đủ làm căn phòng trở nên dịu dàng hẳn. Mình luôn thích lưu giữ những chi tiết nhỏ bé ấy như một lời nhắc nhở rằng bình yên vẫn ở rất gần.',
    category: 'Đời thường',
    tags: ['ánh sáng', 'film', 'tối giản'],
    imageUrl: LOCAL_IMAGES.heroCover,
    dateStr: '2026-12-06',
    isPinned: false,
    isPublic: true,
    likesCount: 15,
    viewsCount: 57,
    authorId: 'seed',
  },
];

export const DEFAULT_ALBUMS: Album[] = [
  {
    id: 'album-frames',
    title: 'Khung hình trắng đen',
    description: 'Những tấm ảnh giữ lại ánh sáng, bóng đổ và sự yên tĩnh.',
    category: 'Editorial',
    coverUrl: 'https://drive.google.com/file/d/1C1byUvY3vFHWhIJEsCYCO1ePlQay4ckn/view?usp=drivesdk',
    dateStr: '2026-12',
    isPublic: true,
    isFeatured: true,
    isPasswordProtected: false,
    order: 1,
  },
  {
    id: 'album-corners',
    title: 'Những góc phố & quán nhỏ',
    description: 'Cà phê chiều, ô cửa kính đọng mưa và bàn đá cẩm thạch.',
    category: 'Đời thường',
    coverUrl: LOCAL_IMAGES.journalCafe,
    dateStr: '2026-11',
    isPublic: true,
    isFeatured: true,
    isPasswordProtected: false,
    order: 2,
  },
  {
    id: 'album-skies',
    title: 'Bầu trời lúc chạng vạng',
    description: 'Chân trời mờ sương và những đám mây trôi chậm.',
    category: 'Phong cảnh',
    coverUrl: LOCAL_IMAGES.albumSky,
    dateStr: '2026-10',
    isPublic: true,
    isFeatured: false,
    isPasswordProtected: false,
    order: 3,
  },
];

export const DEFAULT_ALBUM_PHOTOS: AlbumPhoto[] = [
  {
    id: 'photo-1',
    albumId: 'album-frames',
    url: 'https://drive.google.com/file/d/1C1byUvY3vFHWhIJEsCYCO1ePlQay4ckn/view?usp=drivesdk',
    caption: 'Khoảnh khắc đầu tiên lưu trong album của chang',
    dateStr: '2026-12-20',
    order: 1,
    isFeatured: true,
    isPublic: true,
  },
  {
    id: 'photo-2',
    albumId: 'album-frames',
    url: LOCAL_IMAGES.avatar,
    caption: 'Ruy băng đen và kẹp ngọc trai trên nền lụa trắng',
    dateStr: '2026-12-18',
    order: 2,
    isFeatured: true,
    isPublic: true,
  },
  {
    id: 'photo-3',
    albumId: 'album-frames',
    url: LOCAL_IMAGES.heroCover,
    caption: 'Bóng nắng buổi sớm qua lớp rèm mỏng',
    dateStr: '2026-12-12',
    order: 3,
    isFeatured: true,
    isPublic: true,
  },
  {
    id: 'photo-4',
    albumId: 'album-corners',
    url: LOCAL_IMAGES.homeStillLife,
    caption: 'Cuốn sổ tay, máy film và ly espresso sáng',
    dateStr: '2026-11-28',
    order: 1,
    isFeatured: true,
    isPublic: true,
  },
  {
    id: 'photo-5',
    albumId: 'album-corners',
    url: LOCAL_IMAGES.journalCafe,
    caption: 'Chiều mưa ngồi đọc sách cạnh ô cửa kính',
    dateStr: '2026-11-15',
    order: 2,
    isFeatured: false,
    isPublic: true,
  },
  {
    id: 'photo-6',
    albumId: 'album-skies',
    url: LOCAL_IMAGES.albumSky,
    caption: 'Phố lặng dưới tầng mây xám bạc',
    dateStr: '2026-10-29',
    order: 1,
    isFeatured: true,
    isPublic: true,
  },
];

export const DEFAULT_INTERESTS: InterestItem[] = [
  {
    id: 'int-music',
    category: 'music',
    title: 'Nhạc buồn & Remix nhẹ đêm khuya',
    subtitle: 'SoundCloud Playlist',
    description: 'Những bản phối chậm rãi và ballad Việt gợi nhiều ký ức cũ. Có thể chỉnh sửa nghệ sĩ & bài hát yêu thích trực tiếp trong Admin.',
    imageUrl: LOCAL_IMAGES.musicVinyl,
    linkUrl: 'https://on.soundcloud.com/8pVB0XweFOdn8xEDxs',
    tags: ['ballad', 'soundcloud', 'late-night'],
    order: 1,
  },
  {
    id: 'int-movies',
    category: 'movies',
    title: 'Phim nghệ thuật & đen trắng',
    subtitle: 'Gợi ý cá nhân',
    description: 'Thích những thước phim có nhịp kể chậm, ánh sáng giàu tương phản và cái kết khiến người xem còn nghĩ mãi sau khi đèn bật.',
    imageUrl: LOCAL_IMAGES.heroCover,
    tags: ['cinema', 'minimal', 'aesthetic'],
    order: 2,
  },
  {
    id: 'int-books',
    category: 'books',
    title: 'Tản văn & nhật ký đời thường',
    subtitle: 'Sách đầu giường',
    description: 'Những trang viết ngắn nhẹ nhàng về tuổi trẻ, sự cô đơn dịu dàng và cách yêu bản thân hơn mỗi ngày.',
    imageUrl: LOCAL_IMAGES.homeStillLife,
    tags: ['reading', 'journal'],
    order: 3,
  },
  {
    id: 'int-art',
    category: 'art',
    title: 'Nhiếp ảnh film & Monochrome Editorial',
    subtitle: 'Thẩm mỹ yêu thích',
    description: 'Bố cục tối giản, khoảng trắng thoáng đãng, hạt grain 35mm và hai gam màu trắng đen không bao giờ lỗi thời.',
    imageUrl: LOCAL_IMAGES.avatar,
    tags: ['photography', 'editorial', 'bw'],
    order: 4,
  },
  {
    id: 'int-games',
    category: 'games',
    title: 'Trò chơi thư giãn & chill',
    subtitle: 'Góc giải trí',
    description: 'Chơi để thư giãn cuối ngày cùng bạn bè trên Discord.',
    tags: ['chill', 'co-op'],
    order: 5,
  },
  {
    id: 'int-places',
    category: 'places',
    title: 'Quán cà phê góc phố ngày mưa',
    subtitle: 'Địa điểm yêu thích',
    description: 'Nơi có bàn gỗ cũ, ánh đèn vàng ấm và một góc cửa sổ nhìn ra phố.',
    imageUrl: LOCAL_IMAGES.journalCafe,
    tags: ['cafe', 'rainy-day'],
    order: 6,
  },
  {
    id: 'int-curiosities',
    category: 'curiosities',
    title: 'Thẩm mỹ Coquette & Minimalism',
    subtitle: 'Điều mình quan tâm',
    description: 'Lưu bảng cảm hứng mới mỗi tuần trên Pinterest — nơ satin đen, lụa trắng, trang sức ngọc trai nhỏ.',
    linkUrl: 'https://pin.it/3Kitb5nGw',
    tags: ['pinterest', 'moodboard'],
    order: 7,
  },
  {
    id: 'int-other',
    category: 'other',
    title: 'Gom nhặt những điều nhỏ xinh',
    subtitle: 'Sở thích khác',
    description: 'Chụp ảnh bầu trời, viết vài dòng ghi chú bất chợt và chăm chút cho thế giới riêng mang tên babjxoxo.',
    imageUrl: LOCAL_IMAGES.albumSky,
    tags: ['memories', 'lifestyle'],
    order: 8,
  },
];

export const DEFAULT_MEMORIES: MemoryItem[] = [
  {
    id: 'mem-1',
    title: 'Khởi tạo thế giới riêng babjxoxo',
    description: 'Ngày đầu tiên gom hết hình ảnh, bản nhạc SoundCloud quen thuộc và những dòng nhật ký vào một ngôi nhà chung trắng – đen.',
    dateStr: '2026-12-24',
    location: 'babjxoxo',
    imageUrl: LOCAL_IMAGES.homeStillLife,
    isPinned: true,
    isPublic: true,
  },
  {
    id: 'mem-2',
    title: 'Buổi chiều mưa và cuốn sách dở dang',
    description: 'Ngồi trú mưa hơn hai tiếng, nghe trọn playlist cũ và nhận ra đôi khi chậm lại một chút lại thấy dễ thở đến thế.',
    dateStr: '2026-11-15',
    location: 'Góc cửa sổ',
    imageUrl: LOCAL_IMAGES.journalCafe,
    isPinned: true,
    isPublic: true,
  },
  {
    id: 'mem-3',
    title: 'Chiều hoàng hôn xám bạc',
    description: 'Đứng trên sân thượng nhìn mây trôi ngang thành phố, lưu lại khoảnh khắc này trước khi màn đêm buông hẳn.',
    dateStr: '2026-10-29',
    location: 'Sân thượng',
    imageUrl: LOCAL_IMAGES.albumSky,
    isPinned: false,
    isPublic: true,
  },
];

export const DEFAULT_TRACKS: MusicTrack[] = [
  {
    id: 'track-1',
    title: 'Kiếp Má Hồng x Có Sao Cũng Đành',
    artist: 'SoundCloud Mix',
    sourceUrl: 'https://on.soundcloud.com/8pVB0XweFOdn8xEDxs',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.musicVinyl,
    order: 1,
  },
  {
    id: 'track-2',
    title: 'SỢ RẰNG EM BIẾT ANH CÒN YÊU',
    artist: 'SoundCloud Track',
    sourceUrl: 'https://on.soundcloud.com/iRhYMh2MPBbIdZWh0h',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.avatar,
    order: 2,
  },
  {
    id: 'track-3',
    title: 'Có lẽ em',
    artist: 'SoundCloud Track',
    sourceUrl: 'https://on.soundcloud.com/djw3oRw8TXQLTZO8l7',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.journalCafe,
    order: 3,
  },
  {
    id: 'track-4',
    title: 'Nếu cho quay thời gian trở lại anh vẫn sẽ yêu em',
    artist: 'SoundCloud Track',
    sourceUrl: 'https://on.soundcloud.com/u79Y8OIygpWNr3oSSI',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.heroCover,
    order: 4,
  },
  {
    id: 'track-5',
    title: 'Nghèo Thì Ai Thương Remix',
    artist: 'SoundCloud Remix',
    sourceUrl: 'https://on.soundcloud.com/TqHe3E3JyoZH6Law4l',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.albumSky,
    order: 5,
  },
  {
    id: 'track-6',
    title: 'Sau này em cưới ai rồi ft Lỗi tại anh',
    artist: 'SoundCloud Mashup',
    sourceUrl: 'https://on.soundcloud.com/Po2lQP14tVp523sqgE',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.homeStillLife,
    order: 6,
  },
  {
    id: 'track-7',
    title: 'ANH DA TUNG CO GANG-DK',
    artist: 'DK',
    sourceUrl: 'https://on.soundcloud.com/xZbPnjZR37u45bgBqA',
    platform: 'soundcloud',
    coverUrl: LOCAL_IMAGES.musicVinyl,
    order: 7,
  },
];

export const DEFAULT_ANNOUNCEMENTS: AnnouncementItem[] = [
  {
    id: 'ann-welcome',
    title: 'Chào mừng đến với babjxoxo',
    content: 'xjn chao cuc cug ♡ — Đây là phiên bản mới nhất của thế giới cá nhân ha khanh chang. Nhấn vào trình phát nhạc ở góc dưới để cùng nghe playlist SoundCloud nhé!',
    dateStr: '2026-12-24',
    isPinned: true,
    isActive: true,
  },
  {
    id: 'ann-gallery',
    title: 'Album khung hình tháng 12 đã mở',
    content: 'Mình vừa thêm vài khung hình trắng đen mới và những dòng nhật ký mùa đông. Bạn có thể thả tim, lưu bài yêu thích hoặc để lại lời nhắn ở mục Liên hệ.',
    dateStr: '2026-12-20',
    isPinned: false,
    isActive: true,
  },
];
