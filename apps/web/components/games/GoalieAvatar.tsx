import { initials } from "@/lib/games"

// Initials sit underneath the headshot. If the image is missing or fails to load, an <img>
// with empty alt text draws nothing, so the initials show through with no client JavaScript.
const GoalieAvatar = ({ name, src, size }: { name: string | null; src: string | null; size: number }) => (
  <span
    style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
    className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-sand font-bold text-cocoa"
  >
    <span aria-hidden="true">{initials(name)}</span>
    {src && (
      // eslint-disable-next-line @next/next/no-img-element
      <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
    )}
  </span>
)

export default GoalieAvatar
