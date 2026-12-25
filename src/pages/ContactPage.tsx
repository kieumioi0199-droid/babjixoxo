import { useState } from 'react';
import { ArrowUpRight, Send } from 'lucide-react';
import { Language, SiteConfig } from '../types';
import { isSafeExternalUrl } from '../data/defaults';
import { sendVisitorMessage } from '../lib/store';
import { getLabel } from '../lib/labels';
import { PencilButton } from '../components/admin/PencilButton';
import { QuickEditTarget } from '../components/admin/InlineEditModal';

interface ContactPageProps {
  config: SiteConfig;
  lang: Language;
  isAdmin: boolean;
  onQuickEdit: (target: QuickEditTarget) => void;
  onToast: (msg: string) => void;
}

export function InstagramIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  );
}

export function PinterestIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <circle cx="12" cy="12" r="10" />
      <path d="M8.5 14.5c-.5-1-.8-2-.8-3.1C7.7 8.4 10 6.5 12.8 6.5c2.5 0 4.5 1.8 4.5 4.2 0 2.5-1.5 4.5-3.6 4.5-.8 0-1.5-.4-1.8-.9" />
      <path d="M12.2 10.5l-2 7.5" />
    </svg>
  );
}

export function DiscordIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      <path d="M18.9 5.3A16 16 0 0 0 15 4l-.2.4a14 14 0 0 1 3.7 1.8 14 14 0 0 0-13 0A14 14 0 0 1 9.2 4.4L9 4a16 16 0 0 0-3.9 1.3C2.6 9.1 2 12.8 2.3 16.4A16 16 0 0 0 7.1 19l1-1.6a10 10 0 0 1-1.6-.8l.4-.3a11 11 0 0 0 10.2 0l.4.3c-.5.3-1 .6-1.6.8l1 1.6a16 16 0 0 0 4.8-2.6c.4-4.2-.7-7.8-2.8-11.1z" />
      <circle cx="9" cy="12.5" r="1" />
      <circle cx="15" cy="12.5" r="1" />
    </svg>
  );
}

export function ContactPage({ config, lang, isAdmin, onQuickEdit, onToast }: ContactPageProps) {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  const socials = [
    {
      key: 'instagram',
      visible: config.instagramVisible && isSafeExternalUrl(config.instagramUrl),
      label: config.instagramLabel || 'Instagram',
      url: config.instagramUrl,
      handle: getLabel(config, 'contact.igHandle', lang, '@rae_t07', '@rae_t07'),
      desc: getLabel(config, 'contact.igDesc', lang, 'Khoảnh khắc hàng ngày và story.', 'Daily snapshots and stories.'),
      icon: <InstagramIcon className="w-6 h-6" />,
    },
    {
      key: 'pinterest',
      visible: config.pinterestVisible && isSafeExternalUrl(config.pinterestUrl),
      label: config.pinterestLabel || 'Pinterest',
      url: config.pinterestUrl,
      handle: getLabel(config, 'contact.pinHandle', lang, 'Moodboard', 'Moodboard'),
      desc: getLabel(config, 'contact.pinDesc', lang, 'Bảng cảm hứng monochrome & aesthetic.', 'Monochrome aesthetic moodboards.'),
      icon: <PinterestIcon className="w-6 h-6" />,
    },
    {
      key: 'discord',
      visible: config.discordVisible && isSafeExternalUrl(config.discordUrl),
      label: config.discordLabel || 'Discord',
      url: config.discordUrl,
      handle: getLabel(config, 'contact.dcHandle', lang, 'Server', 'Server'),
      desc: getLabel(config, 'contact.dcDesc', lang, 'Ghé chơi, nghe nhạc và trò chuyện.', 'Hang out, listen, and chat.'),
      icon: <DiscordIcon className="w-6 h-6" />,
    },
  ].filter((s) => s.visible);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !message.trim()) return;
    setSending(true);
    try {
      await sendVisitorMessage(name, contact, message);
      setName('');
      setContact('');
      setMessage('');
      setSent(true);
      onToast(lang === 'vi' ? 'Đã gửi tin nhắn thành công!' : 'Message sent!');
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Không thể gửi tin nhắn lúc này.'
          : 'Could not send message right now.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="space-y-12 pb-16">
      <div className="space-y-2 border-b border-[#E5E5E5] dark:border-[#2B2B2B] pb-8">
        <div className="flex items-center gap-2 text-xs text-[#777777] dark:text-[#A0A0A0]">
          <span>{getLabel(config, 'contact.eyebrow', lang, 'Kết nối', 'Connect')}</span>
          {isAdmin && (
            <PencilButton
              variant="inline"
              label={lang === 'vi' ? 'Sửa nội dung trang Liên hệ' : 'Edit contact texts'}
              onClick={() => onQuickEdit({ kind: 'labels', group: 'contact' })}
              className="w-6 h-6"
            />
          )}
        </div>
        <div className="flex items-center gap-3">
          <h1 className="font-editorial text-4xl sm:text-5xl">
            {getLabel(config, 'contact.title', lang, 'Liên hệ', 'Contact')}
          </h1>
          {isAdmin && (
            <PencilButton
              variant="inline"
              label={lang === 'vi' ? 'Sửa link mạng xã hội' : 'Edit social links'}
              onClick={() => onQuickEdit({ kind: 'site', focus: 'footer' })}
            />
          )}
        </div>
        <p className="text-sm text-[#777777] dark:text-[#A0A0A0] max-w-[60ch]">
          {getLabel(
            config,
            'contact.desc',
            lang,
            'Tìm thấy chang ở các góc mạng xã hội bên dưới, hoặc gửi một lời nhắn riêng tư.',
            'Find me across these quiet corners, or drop a private note below.'
          )}
        </p>
      </div>

      {/* Social Links Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {socials.map((s) => (
          <a
            key={s.key}
            href={s.url}
            target="_blank"
            rel="noopener noreferrer"
            className="group rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] p-7 editorial-shadow flex flex-col justify-between gap-6 hover:-translate-y-0.5 transition-transform duration-200"
          >
            <div className="flex items-center justify-between">
              <div className="w-12 h-12 rounded-xl bg-[#F5F5F5] dark:bg-[#222222] flex items-center justify-center text-[#111111] dark:text-[#F5F5F5]">
                {s.icon}
              </div>
              <ArrowUpRight className="w-5 h-5 text-[#777777] group-hover:text-[#111111] dark:group-hover:text-[#F5F5F5] transition-colors" />
            </div>
            <div className="space-y-1">
              <p className="text-xs font-mono text-[#777777] dark:text-[#A0A0A0]">{s.handle}</p>
              <h2 className="font-editorial text-3xl">{s.label}</h2>
              <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">{s.desc}</p>
            </div>
          </a>
        ))}
      </div>

      {/* Visitor Message Form */}
      {config.allowMessages && (
        <section className="max-w-2xl rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#F5F5F5] dark:bg-[#151515] p-6 sm:p-8 space-y-5">
          <div className="space-y-1">
            <div className="flex items-center gap-2">
              <h2 className="font-editorial text-3xl">
                {getLabel(config, 'contact.formTitle', lang, 'Gửi lời nhắn riêng', 'Send a private note')}
              </h2>
              {isAdmin && (
                <PencilButton
                  variant="inline"
                  label={lang === 'vi' ? 'Sửa chữ khung nhắn tin' : 'Edit form labels'}
                  onClick={() => onQuickEdit({ kind: 'labels', group: 'contact' })}
                />
              )}
            </div>
            <p className="text-xs text-[#777777] dark:text-[#A0A0A0]">
              {getLabel(
                config,
                'contact.formDesc',
                lang,
                'Tin nhắn được bảo mật và chỉ chủ website mới có thể đọc được trong bảng quản trị.',
                'Messages are private and only visible to the site owner.'
              )}
            </p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3.5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <input
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={getLabel(config, 'contact.namePlaceholder', lang, 'Tên của bạn *', 'Your name *')}
                maxLength={80}
                required
                className="px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
              />
              <input
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                placeholder={getLabel(config, 'contact.contactPlaceholder', lang, 'Instagram / Email (tùy chọn)', 'Instagram / Email (optional)')}
                maxLength={160}
                className="px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
              />
            </div>
            <textarea
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={getLabel(config, 'contact.bodyPlaceholder', lang, 'Nội dung lời nhắn… *', 'Write your message… *')}
              rows={4}
              maxLength={1500}
              required
              className="w-full px-4 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5] resize-none"
            />
            <div className="flex items-center justify-between gap-4">
              <button
                type="submit"
                disabled={sending}
                className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50"
              >
                <Send className="w-4 h-4" />
                <span>
                  {sending
                    ? lang === 'vi' ? 'Đang gửi…' : 'Sending…'
                    : getLabel(config, 'contact.submitBtn', lang, 'Gửi tin nhắn', 'Send message')}
                </span>
              </button>
              {sent && (
                <span className="text-xs text-[#777777] dark:text-[#A0A0A0]">
                  {getLabel(config, 'contact.sentMsg', lang, 'Đã chuyển đến chang ♡', 'Delivered safely ♡')}
                </span>
              )}
            </div>
          </form>
        </section>
      )}
    </div>
  );
}
