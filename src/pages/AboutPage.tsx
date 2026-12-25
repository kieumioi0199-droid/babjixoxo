import { useMemo, useState } from 'react';
import { Plus } from 'lucide-react';
import { AboutItem, Language, SiteConfig } from '../types';
import { LOCAL_IMAGES } from '../data/defaults';
import { getLabel } from '../lib/labels';
import { ResilientImage } from '../components/ResilientImage';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';

interface AboutPageProps {
  config: SiteConfig;
  items: AboutItem[];
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
}

export function AboutPage({ config, items, lang, isAdmin, onQuickEdit }: AboutPageProps) {
  const [selectedCategory, setSelectedCategory] = useState<string>('all');

  const visibleItems = useMemo(
    () => items.filter((item) => isAdmin || (item.isVisible && !item.isSensitive)),
    [items, isAdmin]
  );

  const categories = useMemo(() => {
    const s = new Set<string>();
    visibleItems.forEach((i) => {
      if (i.category) s.add(i.category);
    });
    return Array.from(s);
  }, [visibleItems]);

  const filtered = useMemo(
    () =>
      selectedCategory === 'all'
        ? visibleItems
        : visibleItems.filter((i) => i.category === selectedCategory),
    [visibleItems, selectedCategory]
  );

  return (
    <div className="space-y-12 pb-16">
      {/* Header */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-8 items-center border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-12">
        <div className="md:col-span-4">
          <div className="relative aspect-square max-w-[300px] rounded-2xl overflow-hidden border border-[#E5E5E5] dark:border-[#2B2B2B] editorial-shadow">
            <ResilientImage
              src={config.avatarUrl}
              fallbackSrc={LOCAL_IMAGES.avatar}
              alt={config.displayName}
              className="w-full h-full object-cover"
            />
            {isAdmin && (
              <PencilButton
                variant="overlay"
                label={lang === 'vi' ? 'Đổi ảnh đại diện' : 'Edit avatar'}
                onClick={() => onQuickEdit({ kind: 'site', focus: 'avatar' })}
                className="absolute top-3 right-3 z-10"
              />
            )}
          </div>
        </div>
        <div className="md:col-span-8 space-y-4">
          <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
            <span>
              {getLabel(config, 'about.eyebrow', lang, 'Giới thiệu bản thân', 'About Me')} · @{config.username}
            </span>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Đổi tag tiêu đề trang' : 'Edit page tag'}
                onClick={() => onQuickEdit({ kind: 'labels', group: 'sectionHeaders' })}
                className="w-6 h-6"
              />
            )}
          </div>
          <div className="flex items-center gap-3">
            <h1 className="font-editorial text-4xl sm:text-5xl leading-tight">
              {config.displayName}
            </h1>
            {isAdmin && (
              <PencilButton
                variant="inline"
                label={lang === 'vi' ? 'Sửa thông tin giới thiệu' : 'Edit profile'}
                onClick={() => onQuickEdit({ kind: 'site', focus: 'about' })}
              />
            )}
          </div>
          <p className="text-base leading-relaxed text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
            {config.shortIntro}
          </p>
          {config.quote && (
            <p className="font-editorial italic text-xl text-[#111111] dark:text-[#F5F5F5] pt-2">
              {config.quote}
            </p>
          )}
        </div>
      </div>

      {/* Category Switch + Admin Create */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
            }`}
          >
            {lang === 'vi' ? 'Tất cả' : 'All'}
          </button>
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2 text-xs font-medium rounded-xl transition-colors whitespace-nowrap ${
                selectedCategory === cat
                  ? 'bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]'
                  : 'bg-[#F5F5F5] dark:bg-[#151515] text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]'
              }`}
            >
              {cat}
            </button>
          ))}
          {isAdmin && categories.length > 0 && (
            <PencilButton
              variant="inline"
              label={lang === 'vi' ? 'Đổi tên / gỡ tag nhóm' : 'Rename category tags'}
              onClick={() =>
                onQuickEdit({
                  kind: 'tagRename',
                  scope: 'aboutCategory',
                  currentValue: selectedCategory !== 'all' ? selectedCategory : categories[0] || '',
                  allValues: categories,
                })
              }
            />
          )}
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={() => onQuickEdit({ kind: 'about', item: null })}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>{lang === 'vi' ? 'Thêm mục giới thiệu' : 'Add section'}</span>
          </button>
        )}
      </div>

      {/* Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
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
                    label={lang === 'vi' ? 'Đổi ảnh / nội dung' : 'Edit item'}
                    onClick={() => onQuickEdit({ kind: 'about', item })}
                    className="absolute top-3 right-3 z-10"
                  />
                )}
              </div>
            )}
            <div className="p-6 space-y-3">
              <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
                <span>
                  {item.category || (lang === 'vi' ? 'Thông tin' : 'Info')}
                  {item.isSensitive && isAdmin
                    ? lang === 'vi'
                      ? ' · Đang ẩn nhạy cảm'
                      : ' · Hidden (sensitive)'
                    : ''}
                </span>
                {isAdmin && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa tag / tiêu đề / nội dung' : 'Edit item'}
                    onClick={() => onQuickEdit({ kind: 'about', item })}
                  />
                )}
              </div>
              <h2 className="font-editorial text-2xl sm:text-3xl text-[#111111] dark:text-[#F5F5F5]">
                {item.title}
              </h2>
              <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#111111]/85 dark:text-[#F5F5F5]/85">
                {item.content}
              </p>
            </div>
          </article>
        ))}
      </div>

      {filtered.length === 0 && (
        <div className="py-16 text-center text-sm text-[#777777] dark:text-[#A0A0A0]">
          {lang === 'vi'
            ? 'Chưa có thông tin hiển thị trong mục này.'
            : 'No visible items in this section yet.'}
        </div>
      )}
    </div>
  );
}
