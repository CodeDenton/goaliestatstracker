import { memo } from "react"

// An NHL rink drawn to regulation size: 200 x 85 ft, so one SVG unit is one foot.
// SVG x = NHL x + 100 and SVG y = 42.5 - NHL y, which puts the nets at x = 11 and x = 189.

const RED = "#d2262f"
// Faceoff dots are pale so they never pass for high-danger shots, which are drawn in strong red.
export const FACEOFF_DOT = "#f0c4c4"
const BLUE = "#2453a6"
const ZONE_DOTS: [number, number][] = [[31, 20.5], [31, 64.5], [169, 20.5], [169, 64.5]]
const NEUTRAL_DOTS: [number, number][] = [[80, 20.5], [80, 64.5], [120, 20.5], [120, 64.5]]

const Rink = ({ label }: { label: string }) => (
  <svg viewBox="0 0 200 85" className="absolute inset-0 h-full w-full" role="img" aria-label={label}>
    <defs>
      <clipPath id="rink-boards">
        <rect x="0.5" y="0.5" width="199" height="84" rx="28" />
      </clipPath>
    </defs>
    <rect x="0.5" y="0.5" width="199" height="84" rx="28" fill="#f4f8fc" />
    <g clipPath="url(#rink-boards)">
      <rect x="0" y="0" width="75" height="85" fill="#eef4fa" />
      <rect x="125" y="0" width="75" height="85" fill="#eef4fa" />
      {/* Goal creases: 6 ft radius, flattened 4 ft either side of the net. */}
      <path d="M11 38.5 H15.47 A6 6 0 0 1 15.47 46.5 H11 Z" fill="#bfddf5" stroke={RED} strokeWidth="0.2" />
      <path d="M189 38.5 H184.53 A6 6 0 0 0 184.53 46.5 H189 Z" fill="#bfddf5" stroke={RED} strokeWidth="0.2" />
      <rect x="10.88" y="0" width="0.25" height="85" fill={RED} />
      <rect x="188.87" y="0" width="0.25" height="85" fill={RED} />
      <rect x="74.5" y="0" width="1" height="85" fill={BLUE} />
      <rect x="124.5" y="0" width="1" height="85" fill={BLUE} />
      <rect x="99.5" y="0" width="1" height="85" fill={RED} />
      {/* Goalie trapezoids behind each net. */}
      <g stroke={RED} strokeWidth="0.2">
        <line x1="11" y1="31.5" x2="0" y2="28.5" />
        <line x1="11" y1="53.5" x2="0" y2="56.5" />
        <line x1="189" y1="31.5" x2="200" y2="28.5" />
        <line x1="189" y1="53.5" x2="200" y2="56.5" />
      </g>
      <rect x="7.6" y="39.5" width="3.3" height="6" rx="1" fill="#e3e9f0" stroke="#4a5a6e" strokeWidth="0.3" />
      <rect x="189.1" y="39.5" width="3.3" height="6" rx="1" fill="#e3e9f0" stroke="#4a5a6e" strokeWidth="0.3" />
      <path d="M90 85 A10 10 0 0 1 110 85" fill="none" stroke={RED} strokeWidth="0.25" />
    </g>
    <circle cx="100" cy="42.5" r="15" fill="none" stroke={BLUE} strokeWidth="0.3" />
    <circle cx="100" cy="42.5" r="0.5" fill={BLUE} />
    {ZONE_DOTS.map(([cx, cy]) => (
      <g key={`${cx}-${cy}`} stroke={RED} strokeWidth="0.25">
        <circle cx={cx} cy={cy} r="15" fill="none" strokeWidth="0.3" />
        {/* Hash marks just outside each end-zone faceoff circle. */}
        {[-2.96, 2.96].map((dx) => (
          <g key={dx}>
            <line x1={cx + dx} y1={cy - 14.7} x2={cx + dx} y2={cy - 16.7} />
            <line x1={cx + dx} y1={cy + 14.7} x2={cx + dx} y2={cy + 16.7} />
          </g>
        ))}
      </g>
    ))}
    {[...ZONE_DOTS, ...NEUTRAL_DOTS].map(([cx, cy]) => (
      <circle key={`dot-${cx}-${cy}`} cx={cx} cy={cy} r="1" fill={FACEOFF_DOT} />
    ))}
    <rect x="0.5" y="0.5" width="199" height="84" rx="28" fill="none" stroke="#1c2633" strokeWidth="0.8" />
  </svg>
)

// The rink never changes, so hovering shots shouldn't redraw it.
export default memo(Rink)
