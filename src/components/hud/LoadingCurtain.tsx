import { useProgress } from '@react-three/drei'
import { Volume2, Sparkles } from 'lucide-react'
import { useAppStore } from '../../store/useAppStore'
import { soundEngine } from '../../utils/soundEngine'

/**
 * Custom Shiro Station Brand Crest (modular SVG — easy to swap with a custom logo image later!)
 */
function ShiroStationCrest() {
  return (
    <div className="relative mx-auto mb-3 flex h-20 w-20 items-center justify-center rounded-2xl border-3 border-[#5c4033] bg-[#2b211c] shadow-[4px_4px_0px_#5c4033]">
      <svg
        viewBox="0 0 80 80"
        className="h-14 w-14"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-label="Shiro Station Emblem"
      >
        {/* Golden sunset sun arc */}
        <circle cx="40" cy="36" r="22" fill="#ffb347" fillOpacity="0.24" />
        <circle cx="40" cy="36" r="14" fill="#ffd28a" fillOpacity="0.4" />
        {/* Stylized sakura blossom accent top-right */}
        <circle cx="57" cy="21" r="4.5" fill="#ffb7c5" />
        <circle cx="62" cy="25" r="3.5" fill="#ff9cbd" />
        <circle cx="54" cy="26" r="3.2" fill="#ffd6e0" />
        {/* Sleek N700S Shinkansen nose silhouette */}
        <path
          d="M12 52 C22 52 28 38 42 35 L68 35 L68 50 L16 54 C12.8 54.2 10.5 52 12 52 Z"
          fill="#fff8eb"
        />
        {/* Cockpit visor */}
        <path d="M35 37 L48 37 L44 42 L31 42 Z" fill="#2b211c" />
        {/* Sage & amber JR livery stripes */}
        <path d="M21 48 L68 44 L68 47.5 L18 51 Z" fill="#7bae7f" />
        <path d="M26 50.5 L68 47.5 L68 49.5 L22 52 Z" fill="#ffb347" />
        {/* Rail track underline */}
        <rect x="10" y="59" width="60" height="3.5" rx="1.75" fill="#ffb347" />
      </svg>
      <span className="absolute -right-2 -bottom-2 rounded-md border-2 border-[#2b211c] bg-[#7bae7f] px-1.5 py-0.5 font-display text-[10px] tracking-wider text-[#fff8eb]">
        SR 01
      </span>
    </div>
  )
}

/**
 * Custom Cozy Anime Loading Screen -> Seamless "ENTER STATION" Button:
 * - Shows Shiro Station custom crest + live asset progress bar while models/lightmaps load
 * - Once 100% loaded, replaces the bar with a tactile "ENTER STATION" button
 * - Clicking "ENTER STATION" unlocks Web Audio cleanly so lo-fi music + arrival chime auto-play immediately!
 */
export function LoadingCurtain() {
  const { progress } = useProgress()
  const sceneLoaded = useAppStore((s) => s.sceneLoaded)
  const stationEntered = useAppStore((s) => s.stationEntered)
  const enterStation = useAppStore((s) => s.enterStation)
  const activeTrackIndex = useAppStore((s) => s.activeTrackIndex)

  if (stationEntered) return null

  const clampedPct = sceneLoaded ? 100 : Math.min(99, Math.max(6, Math.round(progress)))

  const handleEnter = () => {
    soundEngine.setMuted(false)
    soundEngine.playStationChime()
    soundEngine.startMusic(activeTrackIndex)
    enterStation()
  }

  return (
    <div className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-gradient-to-b from-[#405688] via-[#d9856c] to-[#ffdca6] px-4 text-[#2b211c]">
      {/* Soft warm sunset glow halo behind card */}
      <div
        className="pointer-events-none absolute h-80 w-80 rounded-full opacity-50 blur-3xl"
        style={{ background: 'radial-gradient(circle, #ffe4a3 0%, rgba(255,179,71,0) 70%)' }}
      />

      <div className="persona-panel relative w-full max-w-sm px-7 py-7 text-center">
        <ShiroStationCrest />

        <p className="font-jp text-base font-black tracking-widest text-[#5c9b6b]">シロ駅</p>
        <h1 className="mt-0.5 font-display text-3xl tracking-wider text-[#2b211c]">
          SHIRO STATION
        </h1>
        <p className="mt-1 text-[11px] font-bold tracking-[0.18em] text-[#5c4033]/80 uppercase">
          GOLDEN HOUR EXPRESS · N700S
        </p>

        {/* Swap Custom Loading Bar -> "ENTER STATION" Button once assets are ready */}
        <div className="mt-6">
          {!sceneLoaded ? (
            <div className="space-y-2">
              <div className="h-3.5 w-full overflow-hidden rounded-full border-2 border-[#5c4033] bg-[#2b211c]/15 p-0.5">
                <div
                  className="h-full rounded-full bg-gradient-to-r from-[#7bae7f] via-[#ffb347] to-[#ff9cbd] transition-all duration-300"
                  style={{ width: `${clampedPct}%` }}
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-black tracking-widest text-[#5c4033] uppercase">
                <span>LOADING PLATFORM 1...</span>
                <span>{clampedPct}%</span>
              </div>
            </div>
          ) : (
            <div className="space-y-2.5">
              <button
                type="button"
                onClick={handleEnter}
                className="group flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border-3 border-[#2b211c] bg-[#ffb347] px-5 py-3 font-display text-sm tracking-widest text-[#2b211c] uppercase shadow-[4px_4px_0px_#2b211c] transition-all hover:-translate-y-0.5 hover:bg-[#ffc466] active:translate-y-0.5 active:shadow-[1px_1px_0px_#2b211c]"
              >
                <Sparkles className="h-4 w-4 transition-transform group-hover:rotate-12" />
                <span>ENTER STATION</span>
              </button>
              <p className="flex items-center justify-center gap-1.5 text-[11px] font-bold text-[#5c4033]/80">
                <Volume2 className="h-3.5 w-3.5 text-[#5c9b6b]" />
                <span>Starts cozy lo-fi soundtrack &amp; train arrival</span>
              </p>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
