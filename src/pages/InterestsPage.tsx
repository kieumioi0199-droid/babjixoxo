import { useMemo, useState } from 'react';
import { ExternalLink, Plus } from 'lucide-react';
import { InterestCategory, InterestItem, Language, SiteConfig } from '../types';
import { isSafeExternalUrl, LOCAL_IMAGES } from '../data/defaults';
import {
  DEFAULT_INTEREST_CATEGORY_LABELS,
  getInterestCategoryLabel,
  getLabel,
} from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';

interface InterestsPageProps {
  config: SiteConfig;
  interests: InterestItem[];
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
}

export function InterestsPage({ config, interests, lang, isAdmin, onQuickEdit }: InterestsPageProps) {
  const [selected, setSelected] = useState<'all' | InterestCategory>('all');
  const [tagFilter, setTagFilter] = useState('');

  const tags = useMemo(() => {
    const s = new Set<string>();
    interests.forEach((i) => i.tags.forEach((t) => s.add(t)));
    return Array.from(s);
  }, [interests]);

  const filtered = useMemo(
    () =>
      interests.filter((i) => {
        if (selected !== 'all' && i.category !== selected) return false;
        if (tagFilter && !i.tags.includes(tagFilter)) return false;
        return true;
      }),
    [interests, selected, tagFilter]
  );

  return (
    <div className="space-y-10 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-8">
        <div className="space-y-2">
          <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span>{getLabel(config, 'interests.eyebrow', lang, 'Góc yêu thích cá nhân', 'Personal Favorites')}</span>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tag tiêu đề trang' : 'Edit page tag'}
                onClick={() => onQuickEdit({ kind: 'labels', group: 'sectionHeaders' })}
                className="w-6 h-6"
              />
            )}
          </div>
          <h1 className="font-editorial text-4xl sm:text-5xl">
            {getLabel(config, 'interests.title', lang, 'Sở thích', 'My Interests')}
          </h1>
          <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
            {getLabel(
              config,
              'interests.desc',
              lang,
              'Âm nhạc, phim ảnh, sách, nghệ thuật, trò chơi và những điều nhỏ xinh mình đang để tâm.',
              'Music, films, books, art, games, places, and curiosities that shape this quiet world.'
            )}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onQuickEdit({ kind: 'interest', item: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Thêm sở thích' : 'Add interest'}</span>
          </button>
        )}
      </div>

      {/* Category & #Tag Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelected('all')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
              selected === 'all'
                ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
            }`}
          >
            {lang === 'vi' ? 'Tất cả' : 'All'}
          </button>
          {(Object.keys(DEFAULT_INTEREST_CATEGORY_LABELS) as InterestCategory[]).map((cat) => (
            <button
              key={cat}
              onClick={() => setSelected(cat)}
              className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
                selected === cat
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {getInterestCategoryLabel(config, cat, lang)}
            </button>
          ))}
          {isAdmin && (
            <PencilButton
              variant="inline"
              label={lang === 'vi' ? 'Đổi tên các tag Sở thích' : 'Rename interest tags'}
              onClick={() => onQuickEdit({ kind: 'labels', group: 'interestCategories' })}
            />
          )}
        </div>

        {tags.length > 0 && (
          <div className="flex flex-wrap items-center gap-3 text-xs text-[#777777] dark:text-[#A0A0A0]">
            {tags.slice(0, 8).map((tag) => (
              <button
                key={tag}
                onClick={() => setTagFilter(tagFilter === tag ? '' : tag)}
                className={`hover:text-[#111111] dark:hover:text-[#F5F5F5] transition-colors ${
                  tagFilter === tag ? 'underline font-semibold text-[#111111] dark:text-[#F5F5F5]' : ''
                }`}
              >
                #{tag}
              </button>
            ))}
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tên / gỡ #tag' : 'Rename #tags'}
                onClick={() =>
                  onQuickEdit({
                    kind: 'tagRename',
                    scope: 'interestTag',
                    currentValue: tagFilter || tags[0] || '',
                    allValues: tags,
                  })
                }
                className="w-6 h-6"
              />
            )}
          </div>
        )}
      </div>

      {/* Editorial Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {filtered.map((item) => (
          <article
            key={item.id}
            className="rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] overflow-hidden editorial-shadow flex flex-col"
          >
            {item.imageUrl && (
              <div className="relative aspect-[16/10] overflow-hidden bg-[#F5F5F5] dark:bg-[#0A0A0A]">
                <ResilientImage
                  src={item.imageUrl}
                  fallbackSrc={LOCAL_IMAGES.homeStillLife}
                  alt={item.title}
                  className="w-full h-full object-cover"
                />
                {isAdmin && (
                  <PencilButton
                    variant="overlay"
                    label={lang === 'vi' ? 'Đổi ảnh / nội dung' : 'Edit interest'}
                    onClick={() => onQuickEdit({ kind: 'interest', item })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
            )}
            <div className="p-6 flex-1 flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
                <span className="truncate">
                  {getInterestCategoryLabel(config, item.category, lang)}
                  {item.subtitle ? ` · ${item.subtitle}` : ''}
                </span>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa tag / tiêu đề' : 'Edit interest'}
                    onClick={() => onQuickEdit({ kind: 'interest', item })}
                  />
                )}
              </div>
              <h2 className="font-editorial text-2xl leading-snug">{item.title}</h2>
              {item.description && (
                <p className="text-xs leading-relaxed text-[#777777] dark:text-[#A0A0A0] flex-1">
                  {item.description}
                </p>
              )}
              {item.tags.length > 0 && (
                <p className="text-[11px] text-[#777777] dark:text-[#A0A0A0]">
                  {item.tags.map((t) => `#${t}`).join(' · ')}
                </p>
              )}
              {isSafeExternalUrl(item.linkUrl) && (
                <a
                  href={item.linkUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="pt-2 inline-flex items-center gap-1.5 text-xs font-medium underline underline-offset-4 hover:opacity-70 transition-opacity"
                >
                  <span>{lang === 'vi' ? 'Mở liên kết' : 'Open link'}</span>
                  <ExternalLink className="w-3 h-3" />
                </a>
              )}
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
