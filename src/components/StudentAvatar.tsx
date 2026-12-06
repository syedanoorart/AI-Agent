import { User } from 'lucide-react';

interface StudentAvatarProps {
  src?: string;
  fullName?: string;
  email?: string;
  sizeClass?: string;
  textClass?: string;
  borderClass?: string;
}

export function StudentAvatar({
  src,
  fullName,
  email,
  sizeClass = 'w-10 h-10',
  textClass = 'text-xs',
  borderClass = 'border border-[#14B8A6]/50',
}: StudentAvatarProps) {
  const cleanSrc = src?.trim() || '';

  const initials = (() => {
    const trimmedName = (fullName || '').trim();
    if (trimmedName) {
      return trimmedName
        .split(/\s+/)
        .filter(Boolean)
        .map((part) => part[0])
        .join('')
        .slice(0, 2)
        .toUpperCase();
    }
    const trimmedEmail = (email || '').trim();
    if (trimmedEmail) {
      return trimmedEmail.slice(0, 2).toUpperCase();
    }
    return '';
  })();

  if (cleanSrc) {
    return (
      <img
        src={cleanSrc}
        alt={fullName?.trim() || 'Student profile'}
        referrerPolicy="no-referrer"
        className={`${sizeClass} rounded-full object-cover ${borderClass} bg-[#132741] shrink-0`}
      />
    );
  }

  return (
    <span
      aria-label={fullName?.trim() || 'Student avatar'}
      className={`${sizeClass} rounded-full bg-gradient-to-br from-[#132741] via-[#183556] to-[#0E243D] ${borderClass} text-[#22D3EE] ${textClass} font-display font-bold flex items-center justify-center shrink-0 select-none`}
    >
      {initials ? initials : <User className="w-1/2 h-1/2 text-[#94A3B8]" />}
    </span>
  );
}
