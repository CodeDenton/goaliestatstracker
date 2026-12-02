import { initials, teamLogo } from "@/lib/games"

// NHL headshots are cut-outs with transparent backgrounds, so whatever sits behind them shows
// around the goalie. We put the team logo there. If the photo is missing or fails to load, an
// <img> with empty alt text draws nothing and the logo stands alone, with no client JavaScript.
const GoalieAvatar = ({ name, src, team, size }: {
  name: string | null; src: string | null; team: string | null; size: number
}) => {
  const logo = teamLogo(team)
  return (
    <span
      style={{ width: size, height: size, fontSize: Math.round(size * 0.32) }}
      className="relative inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full border border-line-strong bg-card font-bold text-cocoa"
    >
      {logo ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={logo} alt="" className={`absolute inset-0 m-auto h-[85%] w-[85%] object-contain ${src ? "opacity-25" : ""}`} />
      ) : (
        <span aria-hidden="true">{initials(name)}</span>
      )}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={src} alt="" className="absolute inset-0 h-full w-full object-cover" />
      )}
    </span>
  )
}

export default GoalieAvatar
