import { useEffect, useState } from 'react';
import { Bell, Check, Plus, X } from 'lucide-react';
import { AnnouncementItem, Language, SiteConfig } from '../types';
import { getLabel } from '../lib/labels';
import { PencilButton } from './admin/PencilButton';
import { QuickEditTarget } from './admin/InlineEditModal';

interface AnnouncementBarProps {
  config: SiteConfig;
  items: AnnouncementItem[];
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
}

const READ_KEY = 'babjxoxo_read_announcements_v1';

export function AnnouncementBar({
  config,
  items,
  lang,
  isAdmin,
  onQuickEdit,
}: AnnouncementBarProps) {
  const [open, setOpen] = useState(false);
  const [selected, setSelected] = useState<AnnouncementItem | null>(null);
  const [readIds, setReadIds] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem(READ_KEY);
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(READ_KEY, JSON.stringify(readIds));
    } catch {
      // ignore
    }
  }, [readIds]);

  const activeItems = items.filter((a) => a.isActive);
  if (activeItems.length === 0 && !isAdmin) return null;

  const displayList = isAdmin ? items : activeItems;
  const unreadCount = activeItems.filter((a) => !readIds.includes(a.id)).length;
  const barLabel = getLabel(config, 'announcement.label', lang, 'Thông báo', 'Notice');

  const markRead = (id: string) => {
    setReadIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
  };

  const tickerText = activeItems
    .map((a) => `${a.isPinned ? '★ ' : ''}${a.title} — ${a.content}`)
    .join('   ·   ');

  return (
    <>
      <div className="w-full h-8 bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] flex items-center overflow-hidden px-4 gap-2">
        <div
          role="button"
          tabIndex={0}
          onClick={() => setOpen(true)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') setOpen(true);
          }}
          className="flex-1 min-w-0 h-full flex items-center overflow-hidden cursor-pointer select-none"
          aria-label={lang === 'vi' ? 'Mở danh sách thông báo' : 'Open announcements'}
        >
          <div className="flex items-center gap-2 shrink-0 pr-4 border-r border-white/20 dark:border-black/20 text-[11px] font-medium">
            <Bell className="w-3 h-3" />
            <span className="whitespace-nowrap">
              {barLabel}
              {unreadCount > 0 ? ` (${unreadCount})` : ''}
            </span>
          </div>
          <div className="flex-1 overflow-hidden pl-4">
            {activeItems.length > 0 ? (
              <div className="animate-marquee text-[11px] opacity-90">
                <span className="pr-12 whitespace-nowrap">{tickerText}</span>
                <span className="pr-12 whitespace-nowrap" aria-hidden="true">
                  {tickerText}
                </span>
              </div>
            ) : (
              <span className="text-[11px] opacity-70 whitespace-nowrap">
                {lang === 'vi' ? 'Chưa có thông báo đang bật — bấm + để thêm' : 'No active announcements'}
              </span>
            )}
          </div>
        </div>
        {isAdmin && (
          <PencilButton
            variant="overlay"
            label={lang === 'vi' ? 'Quản lý / sửa thông báo' : 'Manage announcements'}
            onClick={() => setOpen(true)}
            className="w-5 h-5 shrink-0"
          />
        )}
      </div>

      {open && (
        <div
          className="fixed inset-0 z-[100] bg-black/50 backdrop-blur-sm flex items-center justify-center p-4"
          onClick={() => {
            setOpen(false);
            setSelected(null);
          }}
        >
          <div
            className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] editorial-shadow overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-2 px-6 py-4 border-b border-[#E5E5E5] dark:border-[#2B2B2B]">
              <h2 className="font-editorial text-2xl truncate">
                {selected ? selected.title : barLabel}
              </h2>
              <div className="flex items-center gap-2 shrink-0">
                {isAdmin && !selected && (
                  <button
                    type="button"
                    onClick={() => {
                      setOpen(false);
                      onQuickEdit({ kind: 'announcement', item: null });
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90"
                  >
                    <Plus className="w-3 h-3" />
                    <span>{lang === 'vi' ? 'Thêm' : 'New'}</span>
                  </button>
                )}
                {isAdmin && selected && (
                  <PencilButton
                    variant="inline"
                    label={lang === 'vi' ? 'Sửa thông báo này' : 'Edit announcement'}
                    onClick={() => {
                      const current = selected;
                      setOpen(false);
                      setSelected(null);
                      onQuickEdit({ kind: 'announcement', item: current });
                    }}
                  />
                )}
                <button
                  type="button"
                  onClick={() => {
                    if (selected) setSelected(null);
                    else setOpen(false);
                  }}
                  className="p-2 rounded-full hover:bg-[#EAEAEA] dark:hover:bg-[#303030] transition-colors"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="p-6 max-h-[65vh] overflow-y-auto space-y-3">
              {selected ? (
                <div className="space-y-4">
                  <div className="text-xs text-[#777777] dark:text-[#A0A0A0] font-mono tabular-nums">
                    {selected.dateStr}
                    {selected.isPinned && (lang === 'vi' ? ' · Đã ghim' : ' · Pinned')}
                    {!selected.isActive && (lang === 'vi' ? ' · Đang ẩn' : ' · Hidden')}
                  </div>
                  <p className="text-sm leading-relaxed whitespace-pre-wrap text-[#111111] dark:text-[#F5F5F5]">
                    {selected.content}
                  </p>
                  <div className="pt-4 border-t border-[#E5E5E5] dark:border-[#2B2B2B] flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => markRead(selected.id)}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#777777] dark:text-[#A0A0A0] hover:text-[#111111] dark:hover:text-[#F5F5F5]"
                    >
                      <Check className="w-3.5 h-3.5" />
                      {readIds.includes(selected.id)
                        ? lang === 'vi' ? 'Đã đọc' : 'Read'
                        : lang === 'vi' ? 'Đánh dấu đã đọc' : 'Mark as read'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelected(null)}
                      className="px-4 py-1.5 text-xs font-medium rounded-lg bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111]"
                    >
                      {lang === 'vi' ? 'Quay lại' : 'Back'}
                    </button>
                  </div>
                </div>
              ) : (
                displayList.map((item) => {
                  const isRead = readIds.includes(item.id);
                  return (
                    <div
                      key={item.id}
                      role="button"
                      tabIndex={0}
                      onClick={() => {
                        setSelected(item);
                        markRead(item.id);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelected(item);
                          markRead(item.id);
                        }
                      }}
                      className={`w-full cursor-pointer text-left p-4 rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#F5F5F5] dark:hover:bg-[#1E1E1E] transition-colors space-y-1.5 ${
                        item.isActive ? '' : 'opacity-60'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
                        <span className="font-mono tabular-nums">{item.dateStr}</span>
                        <div className="flex items-center gap-2">
                          <span>
                            {item.isPinned ? (lang === 'vi' ? 'Ghim · ' : 'Pinned · ') : ''}
                            {!item.isActive
                              ? lang === 'vi' ? 'Đang ẩn' : 'Hidden'
                              : isRead
                              ? lang === 'vi' ? 'Đã đọc' : 'Read'
                              : lang === 'vi' ? 'Mới' : 'New'}
                          </span>
                          {isAdmin && (
                            <PencilButton
                              variant="inline"
                              label={lang === 'vi' ? 'Sửa thông báo' : 'Edit announcement'}
                              onClick={() => {
                                setOpen(false);
                                onQuickEdit({ kind: 'announcement', item });
                              }}
                              className="w-6 h-6"
                            />
                          )}
                        </div>
                      </div>
                      <h3 className="font-editorial text-xl text-[#111111] dark:text-[#F5F5F5]">
                        {item.title}
                      </h3>
                      <p className="text-xs text-[#777777] dark:text-[#A0A0A0] line-clamp-2">
                        {item.content}
                      </p>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
