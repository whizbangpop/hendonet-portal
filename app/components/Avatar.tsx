// A person's picture from authentik, or their initials in a small grey square.
export function Avatar({ name, image, size = 40 }: { name: string | null; image?: string | null; size?: number }) {
  const initials =
    (name ?? "?")
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase())
      .join("") || "?";

  if (image) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={image} alt="" width={size} height={size} className="shrink-0 border border-(--line-strong) object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className="inline-grid shrink-0 place-items-center border border-(--line-strong) bg-(--header-bg) font-bold text-(--navy)"
      style={{ width: size, height: size, fontSize: Math.max(9, Math.round(size * 0.38)) }}
    >
      {initials}
    </span>
  );
}
