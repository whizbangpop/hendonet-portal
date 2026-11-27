export function LinkIcon({ icon, className }: { icon: string | null; className?: string }) {
  if (!icon) return null;
  const trimmed = icon.trim();

  if (trimmed.startsWith("fa-")) {
    return <i className={`${trimmed} ${className ?? ""}`} aria-hidden />;
  }

  return <span className={`font-mono ${className ?? ""}`}>{trimmed}</span>;
}
