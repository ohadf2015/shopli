import { productImage } from '../lib/img';

/** A link to one section of the page, with a photo of what is in it. */
export default function JumpPill({ to, photo, label }: { to: string; photo?: string | null; label: string }) {
  return (
    <a href={`#${to}`} className="gift-pill">
      {photo && <img {...productImage(photo, 50)} alt="" />}
      {label}
    </a>
  );
}
