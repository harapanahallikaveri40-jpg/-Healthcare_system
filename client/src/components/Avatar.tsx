interface AvatarProps {
  name: string;
  color?: string;
  size?: 'sm' | 'md' | 'lg';
}

export function Avatar({ name, color = '#0d9488', size = 'md' }: AvatarProps) {
  const initials = name
    .replace(/^Dr\.\s+/i, '')
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() || '')
    .join('');

  const sizeClasses =
    size === 'sm'
      ? 'h-8 w-8 text-xs'
      : size === 'lg'
        ? 'h-14 w-14 text-lg'
        : 'h-10 w-10 text-sm';

  return (
    <div
      className={`${sizeClasses} shrink-0 rounded-full font-bold text-white flex items-center justify-center shadow-sm ring-2 ring-white`}
      style={{ backgroundColor: color }}
      aria-label={name}
    >
      {initials || 'CS'}
    </div>
  );
}
