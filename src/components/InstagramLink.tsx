/** A link to someone's Instagram profile, shown as @handle. */
export function InstagramLink({ handle, className = "" }: { handle: string; className?: string }) {
  return (
    <a
      href={`https://www.instagram.com/${encodeURIComponent(handle)}/`}
      target="_blank"
      rel="noopener noreferrer"
      className={`font-medium text-brand-ink hover:underline ${className}`}
    >
      @{handle}
    </a>
  );
}
