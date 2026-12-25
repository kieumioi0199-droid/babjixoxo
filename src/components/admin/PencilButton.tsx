import { Pencil } from 'lucide-react';

interface PencilButtonProps {
  onClick: () => void;
  label?: string;
  variant?: 'overlay' | 'inline';
  className?: string;
}

export function PencilButton({
  onClick,
  label = 'Chỉnh sửa',
  variant = 'overlay',
  className = '',
}: PencilButtonProps) {
  const handle = (e: React.MouseEvent) => {
    e.stopPropagation();
    e.preventDefault();
    onClick();
  };

  if (variant === 'inline') {
    return (
      <button
        type="button"
        onClick={handle}
        title={label}
        aria-label={label}
        className={`inline-flex items-center justify-center w-7 h-7 rounded-full border border-[#E5E5E5] dark:border-[#2B2B2B] bg-[#FFFFFF]/90 dark:bg-[#151515]/90 text-[#111111] dark:text-[#F5F5F5] hover:bg-[#111111] hover:text-[#FFFFFF] dark:hover:bg-[#F5F5F5] dark:hover:text-[#111111] transition-colors shrink-0 ${className}`}
      >
        <Pencil className="w-3.5 h-3.5" />
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={handle}
      title={label}
      aria-label={label}
      className={`inline-flex items-center justify-center w-8 h-8 rounded-full bg-black/70 text-white backdrop-blur-md border border-white/25 hover:bg-black/90 hover:scale-105 transition-all editorial-shadow shrink-0 ${className}`}
    >
      <Pencil className="w-3.5 h-3.5" />
    </button>
  );
}
