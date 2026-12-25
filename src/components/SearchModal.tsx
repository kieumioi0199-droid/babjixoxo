import { useMemo, useState } from 'react';
import { Filter, Search, Shuffle, X } from 'lucide-react';
import {
  AlbumPhoto,
  JournalPost,
  Language,
  MemoryItem,
  PageRoute,
} from '../types';

interface SearchModalProps {
  open: boolean;
  onClose: () => void;
  lang: Language;
  posts: JournalPost[];
  photos: AlbumPhoto[];
  memories: MemoryItem[];
  onSelectPost: (post: JournalPost) => void;
  onNavigate: (route: PageRoute) => void;
  onRandomPick: () => void;
}

type ContentType = 'all' | 'journal' | 'memory' | 'photo';

export function SearchModal({
  open,
  onClose,
  lang,
  posts,
  photos,
  memories,
  onSelectPost,
  onNavigate,
  onRandomPick,
}: SearchModalProps) {
  const [query, setQuery] = useState('');
  const [type, setType] = useState<ContentType>('all');
  const [selectedTag, setSelectedTag] = useState('');
  const [dateFilter, setDateFilter] = useState('');
  const [showFilters, setShowFilters] = useState(false);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    posts.forEach((p) => p.tags.forEach((t) => s.add(t)));
    return Array.from(s).slice(0, 16);
  }, [posts]);

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    const out: Array<{
      id: string;
      kind: 'journal' | 'memory' | 'photo';
      title: string;
      meta: string;
      snippet: string;
      action: () => void;
    }> = [];

    if (type === 'all' || type === 'journal') {
      posts.forEach((p) => {
        if (selectedTag && !p.tags.includes(selectedTag)) return;
        if (dateFilter && !p.dateStr.startsWith(dateFilter)) return;
        const hay = `${p.title} ${p.excerpt || ''} ${p.content} ${p.category} ${p.tags.join(' ')}`.toLowerCase();
        if (!q || hay.includes(q)) {
          out.push({
            id: p.id,
            kind: 'journal',
            title: p.title,
            meta: `${p.category} · ${p.dateStr}`,
            snippet: p.excerpt || p.content.slice(0, 100),
            action: () => {
              onSelectPost(p);
              onClose();
            },
          });
        }
      });
    }

    if (type === 'all' || type === 'memory') {
      memories.forEach((m) => {
        if (selectedTag) return;
        if (dateFilter && !m.dateStr.startsWith(dateFilter)) return;
        const hay = `${m.title} ${m.description || ''} ${m.location || ''}`.toLowerCase();
        if (!q || hay.includes(q)) {
          out.push({
            id: m.id,
            kind: 'memory',
            title: m.title,
            meta: `${lang === 'vi' ? 'Kỷ niệm' : 'Memory'} · ${m.dateStr}`,
            snippet: m.description || '',
            action: () => {
              onNavigate('memories');
              onClose();
            },
          });
        }
      });
    }

    if (type === 'all' || type === 'photo') {
      photos.forEach((ph) => {
        if (selectedTag) return;
        if (dateFilter && ph.dateStr && !ph.dateStr.startsWith(dateFilter)) return;
        const hay = `${ph.caption || ''} ${ph.dateStr || ''}`.toLowerCase();
        if (!q || hay.includes(q)) {
          out.push({
            id: ph.id,
            kind: 'photo',
            title: ph.caption || (lang === 'vi' ? 'Ảnh trong album' : 'Album photo'),
            meta: `${lang === 'vi' ? 'Album' : 'Gallery'} · ${ph.dateStr || ''}`,
            snippet: '',
            action: () => {
              onNavigate('albums');
              onClose();
            },
          });
        }
      });
    }

    return out.slice(0, 24);
  }, [query, type, selectedTag, dateFilter, posts, memories, photos, lang, onSelectPost, onNavigate, onClose]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[105] bg-black/50 backdrop-blur-sm flex items-start justify-center pt-[10vh] p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] editorial-shadow overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Search Input Row */}
        <div className="flex items-center gap-3 px-5 py-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B]">
          <Search className="w-4 h-4 text-[#777777] dark:text-[#A0A0A0] shrink-0" />
          <input
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={
              lang === 'vi'
                ? 'Tìm bài viết, kỷ niệm, hình ảnh, tag…'
                : 'Search journal, memories, photos, tags…'
            }
            className="flex-1 bg-transparent text-sm focus:outline-none placeholder:text-[#777777] dark:placeholder:text-[#A0A0A0]"
          />
          <button
            onClick={() => setShowFilters((s) => !s)}
            className={`p-2 rounded-lg transition-colors ${
              showFilters
                ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                : 'hover:bg-[#EAEAEA] dark:hover:bg-[#303030]'
            }`}
            title={lang === 'vi' ? 'Thu gọn / mở bộ lọc' : 'Toggle filters'}
          >
            <Filter className="w-4 h-4" />
          </button>
          <button
            onClick={() => {
              onRandomPick();
              onClose();
            }}
            className="p-2 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
            title={lang === 'vi' ? 'Khám phá ngẫu nhiên' : 'Random discovery'}
          >
            <Shuffle className="w-4 h-4" />
          </button>
          <button
            onClick={onClose}
            className="p-2 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
            aria-label="Close search"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Collapsible Filter Panel */}
        {showFilters && (
          <div className="px-5 py-3.5 bg-[#F5F5F5] dark:bg-[#0F0F0F] border-b border-[#E5E5E5] dark:border-[#2B2B2B] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(['all', 'journal', 'memory', 'photo'] as ContentType[]).map((t) => (
                <button
                  key={t}
                  onClick={() => setType(t)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                    type === t
                      ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                      : 'bg-[#FFFFFF] dark:bg-[#1A1A1A] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
                  }`}
                >
                  {t === 'all'
                    ? lang === 'vi' ? 'Tất cả' : 'All'
                    : t === 'journal'
                    ? lang === 'vi' ? 'Nhật ký' : 'Journal'
                    : t === 'memory'
                    ? lang === 'vi' ? 'Kỷ niệm' : 'Memories'
                    : 'Album'}
                </button>
              ))}
              <input
                type="month"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="ml-auto px-2.5 py-1.5 text-xs rounded-lg bg-[#FFFFFF] dark:bg-[#1A1A1A] border border-[#E5E5E5] dark:border-[#2B2B2B] font-mono"
              />
            </div>
            {allTags.length > 0 && (
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <button
                  onClick={() => setSelectedTag('')}
                  className={`underline-offset-4 hover:underline ${
                    selectedTag === ''
                      ? 'font-semibold text-[#111111] dark:text-[#F5F5F5] underline'
                      : 'text-[#777777] dark:text-[#A0A0A0]'
                  }`}
                >
                  {lang === 'vi' ? 'Mọi tag' : 'All tags'}
                </button>
                {allTags.map((tag) => (
                  <button
                    key={tag}
                    onClick={() => setSelectedTag(tag === selectedTag ? '' : tag)}
                    className={`underline-offset-4 hover:underline ${
                      selectedTag === tag
                        ? 'font-semibold text-[#111111] dark:text-[#F5F5F5] underline'
                        : 'text-[#777777] dark:text-[#A0A0A0]'
                    }`}
                  >
                    #{tag}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Results */}
        <div className="max-h-[52vh] overflow-y-auto p-3 space-y-1">
          {results.length === 0 ? (
            <div className="py-12 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
              {lang === 'vi' ? 'Không tìm thấy nội dung phù hợp.' : 'No matching content found.'}
            </div>
          ) : (
            results.map((item) => (
              <button
                key={`${item.kind}-${item.id}`}
                onClick={item.action}
                className="w-full text-left px-4 py-3 rounded-xl hover:bg-[#F5F5F5] dark:hover:bg-[#1F1F1F] transition-colors space-y-1"
              >
                <div className="text-[11px] text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                  {item.meta}
                </div>
                <p className="font-editorial text-xl text-[#111111] dark:text-[#F5F5F5]">
                  {item.title}
                </p>
                {item.snippet && (
                  <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-1">
                    {item.snippet}
                  </p>
                )}
              </button>
            ))
          )}
        </div>
      </div>
    </div>
  );
}
