import { InterestCategory, Language, SiteConfig } from '../types';

export type CustomLabels = Record<string, string>;

export const DEFAULT_INTEREST_CATEGORY_LABELS: Record<InterestCategory, { vi: string; en: string }> = {
  music: { vi: 'Âm nhạc', en: 'Music' },
  movies: { vi: 'Phim ảnh', en: 'Movies' },
  books: { vi: 'Sách', en: 'Books' },
  art: { vi: 'Nghệ thuật', en: 'Art' },
  games: { vi: 'Trò chơi', en: 'Games' },
  places: { vi: 'Địa điểm yêu thích', en: 'Favorite Places' },
  curiosities: { vi: 'Những điều quan tâm', en: 'Curiosities' },
  other: { vi: 'Sở thích khác', en: 'Other' },
};

export interface LabelFieldDef {
  key: string;
  fieldLabel: string;
  defaultVi: string;
  defaultEn: string;
  multiline?: boolean;
  rows?: number;
  maxLength?: number;
}

export const INTEREST_CATEGORY_FIELDS: LabelFieldDef[] = (
  Object.keys(DEFAULT_INTEREST_CATEGORY_LABELS) as InterestCategory[]
).map((cat) => ({
  key: `interestCat.${cat}`,
  fieldLabel: `Tag "${DEFAULT_INTEREST_CATEGORY_LABELS[cat].vi}"`,
  defaultVi: DEFAULT_INTEREST_CATEGORY_LABELS[cat].vi,
  defaultEn: DEFAULT_INTEREST_CATEGORY_LABELS[cat].en,
}));

export const NAV_LABEL_FIELDS: LabelFieldDef[] = [
  { key: 'nav.about', fieldLabel: 'Menu Giới thiệu', defaultVi: 'Giới thiệu', defaultEn: 'About' },
  { key: 'nav.journal', fieldLabel: 'Menu Nhật ký', defaultVi: 'Nhật ký', defaultEn: 'Journal' },
  { key: 'nav.albums', fieldLabel: 'Menu Album', defaultVi: 'Album', defaultEn: 'Album' },
  { key: 'nav.interests', fieldLabel: 'Menu Sở thích', defaultVi: 'Sở thích', defaultEn: 'Interests' },
  { key: 'nav.memories', fieldLabel: 'Menu Kỷ niệm', defaultVi: 'Kỷ niệm', defaultEn: 'Memories' },
  { key: 'nav.forum', fieldLabel: 'Menu Diễn đàn', defaultVi: 'Diễn đàn', defaultEn: 'Forum' },
  { key: 'nav.contact', fieldLabel: 'Nút Liên hệ', defaultVi: 'Liên hệ', defaultEn: 'Contact' },
  { key: 'announcement.label', fieldLabel: 'Nhãn thanh Thông báo', defaultVi: 'Thông báo', defaultEn: 'Notice' },
];

export const HOME_LABEL_FIELDS: LabelFieldDef[] = [
  { key: 'home.readBtn', fieldLabel: 'Nút đọc nhật ký', defaultVi: 'Đọc nhật ký', defaultEn: 'Read Journal' },
  { key: 'home.latestEyebrow', fieldLabel: 'Tag nhỏ mục mới nhất', defaultVi: 'Gần đây & nổi bật', defaultEn: 'Recent & Selected' },
  { key: 'home.latestTitle', fieldLabel: 'Tiêu đề mục mới nhất', defaultVi: 'Những mảnh ghép mới nhất', defaultEn: 'Latest highlights' },
  { key: 'home.viewAll', fieldLabel: 'Link xem tất cả', defaultVi: 'Xem tất cả', defaultEn: 'View all' },
  { key: 'home.galleryEyebrow', fieldLabel: 'Tag nhỏ bộ sưu tập', defaultVi: 'Bộ sưu tập chọn lọc', defaultEn: 'Curated frames' },
  { key: 'home.galleryTitle', fieldLabel: 'Tiêu đề bộ sưu tập', defaultVi: 'Hình ảnh nổi bật', defaultEn: 'Featured Gallery' },
  { key: 'home.openAlbum', fieldLabel: 'Link mở album', defaultVi: 'Mở album', defaultEn: 'Open gallery' },
  { key: 'home.lovedTag', fieldLabel: 'Tag bài yêu thích nhất', defaultVi: 'Được yêu thích nhiều nhất', defaultEn: 'Most loved entry' },
  { key: 'home.randomTag', fieldLabel: 'Tag khám phá ngẫu nhiên', defaultVi: 'Khám phá ngẫu nhiên', defaultEn: 'Serendipity' },
  { key: 'home.randomTitle', fieldLabel: 'Tiêu đề khung ngẫu nhiên', defaultVi: 'Chạm để mở một mảnh ký ức bất kỳ', defaultEn: 'Open a random moment from this world' },
  { key: 'home.randomDesc', fieldLabel: 'Mô tả khung ngẫu nhiên', defaultVi: 'Một bài viết nhật ký, một khung hình cũ hay một cột mốc kỷ niệm đang chờ bạn.', defaultEn: 'A journal thought, a quiet frame, or a cherished milestone chosen at random.', multiline: true },
  { key: 'home.randomBtn', fieldLabel: 'Nút khám phá ngay', defaultVi: 'Khám phá ngay', defaultEn: 'Surprise me' },
];

export const HOME_GREETING_FIELDS: LabelFieldDef[] = [
  { key: 'home.greetingCustom', fieldLabel: 'Lời chào cố định (để trống = tự đổi theo giờ)', defaultVi: '', defaultEn: '' },
  { key: 'home.greetingMorning', fieldLabel: 'Lời chào buổi sáng (0h–12h)', defaultVi: 'Chào buổi sáng', defaultEn: 'Good morning' },
  { key: 'home.greetingAfternoon', fieldLabel: 'Lời chào buổi chiều (12h–18h)', defaultVi: 'Chào buổi chiều', defaultEn: 'Good afternoon' },
  { key: 'home.greetingEvening', fieldLabel: 'Lời chào buổi tối (18h–24h)', defaultVi: 'Chào buổi tối', defaultEn: 'Good evening' },
];

export const HOME_ACTIONS_FIELDS: LabelFieldDef[] = [
  { key: 'home.readBtn', fieldLabel: 'Nút Đọc nhật ký', defaultVi: 'Đọc nhật ký', defaultEn: 'Read Journal' },
  { key: 'nav.albums', fieldLabel: 'Nút Xem album (đồng bộ menu)', defaultVi: 'Xem album', defaultEn: 'Browse Gallery' },
  { key: 'nav.memories', fieldLabel: 'Nút Kỷ niệm (đồng bộ menu)', defaultVi: 'Kỷ niệm', defaultEn: 'Memories' },
  { key: 'nav.interests', fieldLabel: 'Nút Sở thích (đồng bộ menu)', defaultVi: 'Sở thích', defaultEn: 'Interests' },
  { key: 'nav.forum', fieldLabel: 'Nút Diễn đàn (đồng bộ menu)', defaultVi: 'Diễn đàn', defaultEn: 'Forum' },
];

export const HOME_NOTE_FIELDS: LabelFieldDef[] = [
  { key: 'home.noteEyebrow', fieldLabel: 'Tag nhỏ phía trên', defaultVi: 'Lời nhắn nhủ', defaultEn: 'A little note' },
  { key: 'home.noteTitle', fieldLabel: 'Tiêu đề khung lời nhắn', defaultVi: 'Của chang gửi đến babj', defaultEn: 'From chang to babj' },
  {
    key: 'home.noteBody',
    fieldLabel: 'Nội dung lời nhắn nhủ',
    defaultVi: 'Cảm ơn babj đã ghé qua góc nhỏ này. Mong những ngày của bạn luôn nhẹ nhàng, bình yên và thật nhiều niềm vui nhỏ xinh ♡',
    defaultEn: 'Thank you for dropping by this quiet corner. Wishing you soft, peaceful days filled with little joys ♡',
    multiline: true,
    rows: 4,
    maxLength: 1200,
  },
  { key: 'home.noteSignature', fieldLabel: 'Chữ ký / người gửi', defaultVi: '— chang', defaultEn: '— chang' },
];

export const SECTION_HEADER_FIELDS: LabelFieldDef[] = [
  { key: 'about.eyebrow', fieldLabel: 'Tag nhỏ trang Giới thiệu', defaultVi: 'Giới thiệu bản thân', defaultEn: 'About Me' },
  { key: 'journal.eyebrow', fieldLabel: 'Tag nhỏ trang Nhật ký', defaultVi: 'Nhật ký cá nhân', defaultEn: 'Personal Journal' },
  { key: 'albums.eyebrow', fieldLabel: 'Tag nhỏ trang Album', defaultVi: 'Thư viện hình ảnh', defaultEn: 'Gallery' },
  { key: 'albums.title', fieldLabel: 'Tiêu đề trang Album', defaultVi: 'Album ảnh', defaultEn: 'Photo Albums' },
  { key: 'albums.allFramesTitle', fieldLabel: 'Tiêu đề mục Tất cả hình ảnh', defaultVi: 'Tất cả hình ảnh', defaultEn: 'All Frames' },
  { key: 'interests.eyebrow', fieldLabel: 'Tag nhỏ trang Sở thích', defaultVi: 'Góc yêu thích cá nhân', defaultEn: 'Personal Favorites' },
  { key: 'interests.title', fieldLabel: 'Tiêu đề trang Sở thích', defaultVi: 'Sở thích', defaultEn: 'My Interests' },
  { key: 'interests.desc', fieldLabel: 'Mô tả trang Sở thích', defaultVi: 'Âm nhạc, phim ảnh, sách, nghệ thuật, trò chơi và những điều nhỏ xinh mình đang để tâm.', defaultEn: 'Music, films, books, art, games, places, and curiosities that shape this quiet world.', multiline: true },
  { key: 'memories.eyebrow', fieldLabel: 'Tag nhỏ trang Kỷ niệm', defaultVi: 'Dòng thời gian', defaultEn: 'Timeline' },
  { key: 'memories.title', fieldLabel: 'Tiêu đề trang Kỷ niệm', defaultVi: 'Kỷ niệm', defaultEn: 'Memories' },
  { key: 'memories.desc', fieldLabel: 'Mô tả trang Kỷ niệm', defaultVi: 'Những cột mốc đáng nhớ được xếp lại theo thời gian — và nơi bạn cũng có thể gửi ảnh hay lời nhắn để cùng lưu giữ.', defaultEn: 'Quiet milestones arranged chronologically — plus a corner to share your own photo or note.', multiline: true },
  { key: 'memories.wallEyebrow', fieldLabel: 'Tag nhỏ góc khách gửi', defaultVi: 'Góc kỷ niệm cộng đồng', defaultEn: 'Shared Memory Wall' },
];

export const MEMORIES_WALL_FIELDS: LabelFieldDef[] = [
  { key: 'memories.wallEyebrow', fieldLabel: 'Tag nhỏ phía trên', defaultVi: 'Góc kỷ niệm cộng đồng', defaultEn: 'Shared Memory Wall' },
  { key: 'memories.wallTitle', fieldLabel: 'Tiêu đề khung gửi', defaultVi: 'Gửi ảnh & lời nhắn', defaultEn: 'Leave a photo or note' },
  { key: 'memories.wallDesc', fieldLabel: 'Mô tả hướng dẫn', defaultVi: 'Bạn có thể để lại tên của mình hoặc chọn gửi ẩn danh, kèm lời nhắn và/hoặc một tấm ảnh kỷ niệm.', defaultEn: 'Sign with your name or post anonymously, with a note and/or a photo.', multiline: true },
  { key: 'memories.namePlaceholder', fieldLabel: 'Gợi ý ô nhập tên', defaultVi: 'Tên của bạn (để trống = Ẩn danh)', defaultEn: 'Your name (blank = Anonymous)' },
  { key: 'memories.anonLabel', fieldLabel: 'Nhãn ô chọn ẩn danh', defaultVi: 'Gửi ẩn danh', defaultEn: 'Post anonymously' },
  { key: 'memories.generalOption', fieldLabel: 'Mục mặc định trong danh sách chọn', defaultVi: 'Gửi vào góc kỷ niệm chung', defaultEn: 'General memory wall' },
  { key: 'memories.bodyPlaceholder', fieldLabel: 'Gợi ý ô viết lời nhắn', defaultVi: 'Viết vài dòng lời nhắn hoặc kể lại một kỷ niệm nhỏ…', defaultEn: 'Write a short note or share a quiet memory…', multiline: true },
  { key: 'memories.uploadBtn', fieldLabel: 'Chữ nút chọn ảnh', defaultVi: 'Chọn ảnh từ máy', defaultEn: 'Upload photo' },
  { key: 'memories.orLinkText', fieldLabel: 'Chữ cạnh ô dán link', defaultVi: 'hoặc dán link ảnh:', defaultEn: 'or paste image URL:' },
  { key: 'memories.urlPlaceholder', fieldLabel: 'Gợi ý ô dán link ảnh', defaultVi: 'https://... (hoặc link Google Drive)', defaultEn: 'https://...' },
  { key: 'memories.submitBtn', fieldLabel: 'Chữ nút gửi', defaultVi: 'Gửi kỷ niệm', defaultEn: 'Send memory' },
  { key: 'memories.feedTitle', fieldLabel: 'Tiêu đề danh sách đã gửi', defaultVi: 'Những mảnh gửi gần đây', defaultEn: 'Shared moments' },
  { key: 'memories.emptyFeed', fieldLabel: 'Chữ khi chưa có ai gửi', defaultVi: 'Chưa có lời nhắn hay hình ảnh nào từ khách ghé thăm. Hãy là người đầu tiên chia sẻ nhé!', defaultEn: 'No shared notes or photos yet. Be the first to leave one!', multiline: true },
];

export const CONTACT_LABEL_FIELDS: LabelFieldDef[] = [
  { key: 'contact.eyebrow', fieldLabel: 'Tag nhỏ trang Liên hệ', defaultVi: 'Kết nối', defaultEn: 'Connect' },
  { key: 'contact.title', fieldLabel: 'Tiêu đề trang Liên hệ', defaultVi: 'Liên hệ', defaultEn: 'Contact' },
  { key: 'contact.desc', fieldLabel: 'Mô tả trang Liên hệ', defaultVi: 'Tìm thấy chang ở các góc mạng xã hội bên dưới, hoặc gửi một lời nhắn riêng tư.', defaultEn: 'Find me across these quiet corners, or drop a private note below.', multiline: true },
  { key: 'contact.igHandle', fieldLabel: 'Phụ đề Instagram', defaultVi: '@rae_t07', defaultEn: '@rae_t07' },
  { key: 'contact.igDesc', fieldLabel: 'Mô tả Instagram', defaultVi: 'Khoảnh khắc hàng ngày và story.', defaultEn: 'Daily snapshots and stories.' },
  { key: 'contact.pinHandle', fieldLabel: 'Phụ đề Pinterest', defaultVi: 'Moodboard', defaultEn: 'Moodboard' },
  { key: 'contact.pinDesc', fieldLabel: 'Mô tả Pinterest', defaultVi: 'Bảng cảm hứng monochrome & aesthetic.', defaultEn: 'Monochrome aesthetic moodboards.' },
  { key: 'contact.dcHandle', fieldLabel: 'Phụ đề Discord', defaultVi: 'Server', defaultEn: 'Server' },
  { key: 'contact.dcDesc', fieldLabel: 'Mô tả Discord', defaultVi: 'Ghé chơi, nghe nhạc và trò chuyện.', defaultEn: 'Hang out, listen, and chat.' },
  { key: 'contact.formTitle', fieldLabel: 'Tiêu đề khung nhắn tin', defaultVi: 'Gửi lời nhắn riêng', defaultEn: 'Send a private note' },
  { key: 'contact.formDesc', fieldLabel: 'Mô tả khung nhắn tin', defaultVi: 'Tin nhắn được bảo mật và chỉ chủ website mới có thể đọc được trong bảng quản trị.', defaultEn: 'Messages are private and only visible to the site owner.', multiline: true },
  { key: 'contact.namePlaceholder', fieldLabel: 'Gợi ý ô tên', defaultVi: 'Tên của bạn *', defaultEn: 'Your name *' },
  { key: 'contact.contactPlaceholder', fieldLabel: 'Gợi ý ô liên hệ', defaultVi: 'Instagram / Email (tùy chọn)', defaultEn: 'Instagram / Email (optional)' },
  { key: 'contact.bodyPlaceholder', fieldLabel: 'Gợi ý ô nội dung', defaultVi: 'Nội dung lời nhắn… *', defaultEn: 'Write your message… *' },
  { key: 'contact.submitBtn', fieldLabel: 'Chữ nút gửi', defaultVi: 'Gửi tin nhắn', defaultEn: 'Send message' },
  { key: 'contact.sentMsg', fieldLabel: 'Thông báo sau khi gửi', defaultVi: 'Đã chuyển đến chang ♡', defaultEn: 'Delivered safely ♡' },
];

export const FORUM_LABEL_FIELDS: LabelFieldDef[] = [
  { key: 'forum.eyebrow', fieldLabel: 'Tag nhỏ trang Diễn đàn', defaultVi: 'Không gian chung', defaultEn: 'Community corner' },
  { key: 'forum.title', fieldLabel: 'Tiêu đề trang Diễn đàn', defaultVi: 'Diễn đàn', defaultEn: 'Forum' },
  {
    key: 'forum.desc',
    fieldLabel: 'Mô tả trang Diễn đàn',
    defaultVi: 'Nơi mọi người đăng bài, gửi ảnh, viết thiệp chúc, gửi thư riêng cho admin và trò chuyện cùng nhau.',
    defaultEn: 'Share posts, photos, greeting cards, private letters to admin, and chat together.',
    multiline: true,
  },
  { key: 'forum.tabPost', fieldLabel: 'Nhãn chế độ Đăng bài', defaultVi: 'Đăng bài', defaultEn: 'Post' },
  { key: 'forum.tabCard', fieldLabel: 'Nhãn chế độ Viết thiệp', defaultVi: 'Viết thiệp', defaultEn: 'Write Card' },
  { key: 'forum.tabLetter', fieldLabel: 'Nhãn chế độ Thư gửi Admin', defaultVi: 'Thư gửi Admin', defaultEn: 'Letter to Admin' },
];

export const LABEL_GROUPS: Record<
  | 'interestCategories'
  | 'nav'
  | 'home'
  | 'homeGreeting'
  | 'homeActions'
  | 'homeNote'
  | 'sectionHeaders'
  | 'memoriesWall'
  | 'forum'
  | 'contact',
  { title: string; fields: LabelFieldDef[] }
> = {
  interestCategories: {
    title: 'Đổi tên các tag Sở thích',
    fields: INTEREST_CATEGORY_FIELDS,
  },
  nav: {
    title: 'Đổi tên các tab menu & thông báo',
    fields: NAV_LABEL_FIELDS,
  },
  home: {
    title: 'Chỉnh sửa chữ & tag Trang chủ',
    fields: HOME_LABEL_FIELDS,
  },
  homeGreeting: {
    title: 'Chỉnh sửa lời chào theo giờ',
    fields: HOME_GREETING_FIELDS,
  },
  homeActions: {
    title: 'Đổi tên các nút điều hướng Trang chủ',
    fields: HOME_ACTIONS_FIELDS,
  },
  homeNote: {
    title: 'Chỉnh sửa lời nhắn nhủ của chang',
    fields: HOME_NOTE_FIELDS,
  },
  sectionHeaders: {
    title: 'Chỉnh sửa tiêu đề & mô tả các trang',
    fields: SECTION_HEADER_FIELDS,
  },
  memoriesWall: {
    title: 'Chỉnh sửa Góc kỷ niệm cộng đồng',
    fields: MEMORIES_WALL_FIELDS,
  },
  forum: {
    title: 'Chỉnh sửa nội dung trang Diễn đàn',
    fields: FORUM_LABEL_FIELDS,
  },
  contact: {
    title: 'Chỉnh sửa nội dung trang Liên hệ',
    fields: CONTACT_LABEL_FIELDS,
  },
};

export function parseCustomLabels(json?: string): CustomLabels {
  if (!json) return {};
  try {
    const parsed = JSON.parse(json);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    const out: CustomLabels = {};
    for (const [k, v] of Object.entries(parsed)) {
      if (typeof v === 'string' && v.trim()) {
        const limit = k === 'home.noteBody' ? 1200 : 300;
        out[k] = v.trim().slice(0, limit);
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function getLabel(
  config: SiteConfig,
  key: string,
  lang: Language,
  fallbackVi: string,
  fallbackEn: string
): string {
  const custom = parseCustomLabels(config.customLabelsJson);
  if (custom[key]) return custom[key];
  return lang === 'vi' ? fallbackVi : fallbackEn;
}

export function getInterestCategoryLabel(
  config: SiteConfig,
  category: InterestCategory,
  lang: Language
): string {
  const def = DEFAULT_INTEREST_CATEGORY_LABELS[category];
  return getLabel(config, `interestCat.${category}`, lang, def.vi, def.en);
}
