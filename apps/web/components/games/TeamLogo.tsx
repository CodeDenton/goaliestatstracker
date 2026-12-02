import { teamLogo } from "@/lib/games"

const TeamLogo = ({ abbreviation, size }: { abbreviation: string | null; size: number }) => {
  const src = teamLogo(abbreviation)
  return src ? (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt="" width={size} height={size} className="shrink-0" />
  ) : (
    <span style={{ width: size, height: size }} className="shrink-0" aria-hidden="true" />
  )
}

export default TeamLogo
