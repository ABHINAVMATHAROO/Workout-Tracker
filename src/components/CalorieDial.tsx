import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react'

type CalorieDialProps = {
  value: number
  /** An unlogged day shows its starting value greyed out. */
  isLogged: boolean
  label: string
  /** Called with the value under the needle while turning, and null if a turn is undone. */
  onTurn: (calories: number | null) => void
  /** Called once the dial comes to rest. Resolves to false if the value was not saved. */
  onCommit: (calories: number) => Promise<boolean>
}

const STEP = 10
const MIN = STEP
const MAX = 6000
const TICK = 20
const LABEL_EVERY = 100
/** Drawing units; the svg scales to the width of the card. */
const WIDTH = 240
const RADIUS = WIDTH / 2
const UNITS_PER_KCAL = 9 / TICK
/** Lets several flicks in a row count as one change. */
const SETTLE_MS = 500
const FRICTION_PER_MS = 0.996
const MIN_SPEED = 0.02
/** Pixels of sideways movement before a touch counts as turning the dial. */
const SLOP = 6

type Drag = {
  id: number
  x: number
  time: number
  speed: number
  scale: number
  hasMoved: boolean
  startPosition: number
  wasTurning: boolean
}

const clamp = (calories: number) => Math.max(MIN, Math.min(MAX, calories))
const snap = (calories: number) => clamp(Math.round(calories / STEP) * STEP)

export default function CalorieDial({ value, isLogged, label, onTurn, onCommit }: CalorieDialProps) {
  const [position, setPosition] = useState(value)
  const positionRef = useRef(value)
  const valueRef = useRef(value)
  const commitRef = useRef(onCommit)
  const turnRef = useRef(onTurn)
  /** True from the first movement until the value is handed to onCommit. */
  const isTurning = useRef(false)
  const drag = useRef<Drag | null>(null)
  const frame = useRef(0)
  const timer = useRef(0)

  const moveTo = useCallback((next: number) => {
    positionRef.current = next
    setPosition(next)
    if (isTurning.current) turnRef.current(snap(next))
  }, [])

  useEffect(() => {
    commitRef.current = onCommit
    turnRef.current = onTurn
  })

  useEffect(() => {
    valueRef.current = value
    if (!isTurning.current) moveTo(value)
  }, [value, moveTo])

  const commit = useCallback(async () => {
    window.clearTimeout(timer.current)
    cancelAnimationFrame(frame.current)
    if (!isTurning.current) return
    isTurning.current = false
    const isSaved = await commitRef.current(snap(positionRef.current))
    if (!isSaved && !isTurning.current) {
      moveTo(valueRef.current)
      turnRef.current(null)
    }
  }, [moveTo])

  // Changing day or tab right after a turn must not lose it.
  useEffect(() => () => void commit(), [commit])

  const settle = () => {
    moveTo(snap(positionRef.current))
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => void commit(), SETTLE_MS)
  }

  const spin = (startSpeed: number) => {
    let speed = startSpeed
    let last = performance.now()
    const step = (now: number) => {
      const elapsed = Math.min(50, Math.max(0, now - last))
      last = now
      const next = clamp(positionRef.current + speed * elapsed)
      moveTo(next)
      speed *= FRICTION_PER_MS ** elapsed
      if (Math.abs(speed) < MIN_SPEED || next === MIN || next === MAX) settle()
      else frame.current = requestAnimationFrame(step)
    }
    frame.current = requestAnimationFrame(step)
  }

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (drag.current || event.button !== 0) return
    event.currentTarget.setPointerCapture(event.pointerId)
    cancelAnimationFrame(frame.current)
    window.clearTimeout(timer.current)
    const scale = event.currentTarget.getBoundingClientRect().width / WIDTH
    drag.current = {
      id: event.pointerId,
      x: event.clientX,
      time: event.timeStamp,
      speed: 0,
      scale,
      hasMoved: false,
      startPosition: positionRef.current,
      wasTurning: isTurning.current,
    }
  }

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId || event.clientX === current.x) return
    if (!current.hasMoved) {
      if (Math.abs(event.clientX - current.x) < SLOP) return
      current.hasMoved = true
      current.x = event.clientX
      current.time = event.timeStamp
      return
    }
    const moved = (current.x - event.clientX) / current.scale / UNITS_PER_KCAL
    const elapsed = Math.max(1, event.timeStamp - current.time)
    current.speed = current.speed * 0.4 + (moved / elapsed) * 0.6
    current.x = event.clientX
    current.time = event.timeStamp
    isTurning.current = true
    moveTo(clamp(positionRef.current + moved))
  }

  const handlePointerEnd = (event: PointerEvent<HTMLDivElement>) => {
    const current = drag.current
    if (!current || current.id !== event.pointerId) return
    drag.current = null
    // The browser cancels the touch when it becomes a page scroll: undo any nudge.
    if (event.type === 'pointercancel') {
      isTurning.current = current.wasTurning
      moveTo(current.startPosition)
      if (!isTurning.current) onTurn(null)
    }
    if (!isTurning.current) return
    const isFlick = event.type === 'pointerup' && event.timeStamp - current.time < 60
    if (isFlick && Math.abs(current.speed) > MIN_SPEED) spin(current.speed)
    else settle()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const steps: Record<string, number> = {
      ArrowRight: STEP,
      ArrowUp: STEP,
      ArrowLeft: -STEP,
      ArrowDown: -STEP,
      PageUp: LABEL_EVERY,
      PageDown: -LABEL_EVERY,
    }
    const change = steps[event.key]
    if (change === undefined) return
    event.preventDefault()
    cancelAnimationFrame(frame.current)
    isTurning.current = true
    moveTo(clamp(positionRef.current + change))
    settle()
  }

  // Ticks sit on a cylinder seen from the front: they crowd together and fade at the edges.
  const reach = ((Math.PI / 2) * RADIUS) / UNITS_PER_KCAL
  const first = Math.max(0, Math.ceil((position - reach) / TICK) * TICK)
  const last = Math.min(Math.max(MAX, value), position + reach)
  const ticks = []
  for (let calories = first; calories <= last; calories += TICK) {
    const angle = ((calories - position) * UNITS_PER_KCAL) / RADIUS
    const isMajor = calories % LABEL_EVERY === 0
    const x = RADIUS + Math.sin(angle) * RADIUS
    ticks.push(
      <g key={calories} opacity={Math.cos(angle)}>
        <line x1={x} x2={x} y1={6} y2={isMajor ? 26 : 18} className={isMajor ? 'is-major' : ''} />
        {isMajor && Math.abs(angle) < 1.2 ? (
          <text x={x} y={40}>
            {calories}
          </text>
        ) : null}
      </g>
    )
  }

  const shown = isTurning.current ? snap(position) : Math.round(position)

  return (
    <div
      className="calorie-dial"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={MIN}
      aria-valuemax={MAX}
      aria-valuenow={shown}
      aria-valuetext={`${shown} kcal${isLogged ? '' : ', not logged'}`}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerEnd}
      onPointerCancel={handlePointerEnd}
      onKeyDown={handleKeyDown}
    >
      <p className={`calorie-dial-value ${isLogged || isTurning.current ? '' : 'is-unlogged'}`}>
        {shown.toLocaleString('en-US')} <span>kcal</span>
      </p>
      <svg viewBox={`0 0 ${WIDTH} 46`} aria-hidden="true">
        {ticks}
        <line x1={RADIUS} x2={RADIUS} y1={0} y2={28} className="calorie-dial-needle" />
      </svg>
    </div>
  )
}
