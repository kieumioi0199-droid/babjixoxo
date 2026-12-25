import { useEffect } from 'react';
import { X } from 'lucide-react';

interface ToastProps {
  message: string | null;
  onClose: () => void;
}

export function Toast({ message, onClose }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(onClose, 3200);
    return () => clearTimeout(t);
  }, [message, onClose]);

  if (!message) return null;

  return (
    <div className="fixed top-16 left-1/2 -translate-x-1/2 z-[115] px-4 py-2.5 rounded-full bg-[#111111] text-[#FFFFFF] dark:bg-[#F5F5F5] dark:text-[#111111] editorial-shadow flex items-center gap-3 text-xs font-medium max-w-[90vw]">
      <span className="truncate">{message}</span>
      <button onClick={onClose} aria-label="Close notification" className="opacity-70 hover:opacity-100">
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}
