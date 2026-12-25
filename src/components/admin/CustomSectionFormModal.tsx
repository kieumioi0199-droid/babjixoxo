import { useEffect, useState } from 'react';
import { Save, X } from 'lucide-react';
import { CustomSection, FIELD_LIMITS, Language } from '../../types';
import { saveCustomSection } from '../../lib/store';
import { AdminMediaUpload } from './AdminMediaUpload';

interface CustomSectionFormModalProps {
  open: boolean;
  editing: CustomSection | null;
  defaultOrder?: number;
  lang: Language;
  onClose: () => void;
  onSaved: (sectionId: string) => Promise<void> | void;
  onToast: (msg: string) => void;
}

export function CustomSectionFormModal({
  open,
  editing,
  defaultOrder = 1,
  lang,
  onClose,
  onSaved,
  onToast,
}: CustomSectionFormModalProps) {
  const [title, setTitle] = useState('');
  const [eyebrow, setEyebrow] = useState('');
  const [description, setDescription] = useState('');
  const [coverUrl, setCoverUrl] = useState('');
  const [order, setOrder] = useState(1);
  const [isVisible, setIsVisible] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editing) {
      setTitle(editing.title);
      setEyebrow(editing.eyebrow || '');
      setDescription(editing.description || '');
      setCoverUrl(editing.coverUrl || '');
      setOrder(Number(editing.order ?? 1));
      setIsVisible(editing.isVisible !== false);
    } else {
      setTitle('');
      setEyebrow(lang === 'vi' ? 'Mục riêng' : 'Custom section');
      setDescription('');
      setCoverUrl('');
      setOrder(defaultOrder);
      setIsVisible(true);
    }
  }, [open, editing, defaultOrder, lang]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    try {
      const id = await saveCustomSection(
        { title, eyebrow, description, coverUrl, order, isVisible },
        editing?.id
      );
      onToast(
        editing
          ? lang === 'vi'
            ? 'Đã cập nhật mục!'
            : 'Section updated!'
          : lang === 'vi'
          ? 'Đã tạo mục mới!'
          : 'New section created!'
      );
      await onSaved(id);
      onClose();
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : lang === 'vi'
          ? 'Không thể lưu mục.'
          : 'Could not save section.'
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/60 backdrop-blur-sm flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#151515] p-6 space-y-5 editorial-shadow max-h-[90vh] overflow-y-auto"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-editorial text-2xl text-[#111111] dark:text-[#F5F5F5]">
            {editing
              ? lang === 'vi'
                ? 'Chỉnh sửa mục'
                : 'Edit section'
              : lang === 'vi'
              ? 'Thêm mục mới'
              : 'Add new section'}
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'vi' ? 'Đóng' : 'Close'}
            className="p-1.5 rounded-lg hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] block">
              {lang === 'vi' ? 'Tên mục (hiện trên menu & nút) *' : 'Section name *'}
            </label>
            <input
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              maxLength={FIELD_LIMITS.customSectionTitle}
              required
              placeholder={lang === 'vi' ? 'VD: Nhật ký ảnh, Chuyến đi, Ghi chú...' : 'e.g. Scrapbook, Trips...'}
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2 space-y-1.5">
              <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] block">
                {lang === 'vi' ? 'Tag nhỏ phía trên tiêu đề' : 'Eyebrow tag'}
              </label>
              <input
                value={eyebrow}
                onChange={(e) => setEyebrow(e.target.value)}
                maxLength={FIELD_LIMITS.customSectionEyebrow}
                placeholder={lang === 'vi' ? 'VD: Bộ sưu tập' : 'e.g. Collection'}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
              />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] block">
                {lang === 'vi' ? 'Thứ tự' : 'Order'}
              </label>
              <input
                type="number"
                min={0}
                max={10000}
                value={order}
                onChange={(e) => setOrder(Number(e.target.value) || 0)}
                className="w-full px-3.5 py-2 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] block">
              {lang === 'vi' ? 'Mô tả ngắn / nội dung giới thiệu' : 'Description'}
            </label>
            <textarea
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              maxLength={FIELD_LIMITS.customSectionDesc}
              placeholder={
                lang === 'vi'
                  ? 'Giới thiệu ngắn về mục này...'
                  : 'Short intro for this section...'
              }
              className="w-full px-3.5 py-2.5 text-sm rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
            />
          </div>

          <AdminMediaUpload
            label={lang === 'vi' ? 'Ảnh bìa mục (tùy chọn)' : 'Cover image (optional)'}
            value={coverUrl}
            onChange={setCoverUrl}
            folder="custom-sections"
            onToast={onToast}
          />

          <label className="flex items-center gap-2.5 text-xs text-[#444444] dark:text-[#CCCCCC] cursor-pointer">
            <input
              type="checkbox"
              checked={isVisible}
              onChange={(e) => setIsVisible(e.target.checked)}
              className="w-4 h-4 accent-[#111111] dark:accent-[#F5F5F5]"
            />
            <span>
              {lang === 'vi'
                ? 'Hiển thị mục này với khách ghé thăm'
                : 'Visible to visitors'}
            </span>
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#2B2B2B]"
            >
              {lang === 'vi' ? 'Hủy' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-xl bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] hover:opacity-90 disabled:opacity-50"
            >
              <Save className="w-3.5 h-3.5" />
              <span>
                {saving
                  ? lang === 'vi'
                    ? 'Đang lưu...'
                    : 'Saving...'
                  : editing
                  ? lang === 'vi'
                    ? 'Lưu thay đổi'
                    : 'Save changes'
                  : lang === 'vi'
                  ? 'Tạo mục'
                  : 'Create'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
