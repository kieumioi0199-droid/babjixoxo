import { useRef, useState } from 'react';
import { Upload } from 'lucide-react';
import { uploadImageToStorage } from '../../lib/store';

interface AdminMediaUploadProps {
  value: string;
  onChange: (url: string) => void;
  label: string;
  folder?: string;
  onToast: (msg: string) => void;
}

export function AdminMediaUpload({
  value,
  onChange,
  label,
  folder = 'uploads',
  onToast,
}: AdminMediaUploadProps) {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleFile = async (file: File) => {
    setUploading(true);
    try {
      const url = await uploadImageToStorage(file, folder);
      onChange(url);
      onToast('Đã tải ảnh lên Firebase Storage.');
    } catch (err) {
      onToast(
        err instanceof Error
          ? err.message
          : 'Không thể tải ảnh lên. Bạn có thể dán URL trực tiếp.'
      );
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-medium text-[#777777] dark:text-[#A0A0A0] block">
        {label}
      </label>
      <div className="flex gap-2">
        <input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="https://... hoặc tải ảnh từ thiết bị"
          className="flex-1 min-w-0 px-3 py-2 text-xs rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF] dark:bg-[#0A0A0A] focus:outline-none focus:border-[#111111] dark:focus:border-[#F5F5F5]"
        />
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleFile(f);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => inputRef.current?.click()}
          className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-xl border border-[#E5E5E5] dark:border-[#2B2B2B] hover:bg-[#EAEAEA] dark:hover:bg-[#303030] whitespace-nowrap disabled:opacity-50"
        >
          <Upload className="w-3.5 h-3.5" />
          <span>{uploading ? 'Đang tải…' : 'Tải lên'}</span>
        </button>
      </div>
    </div>
  );
}
