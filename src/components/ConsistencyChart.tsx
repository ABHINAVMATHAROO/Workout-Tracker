import { useState, type CSSProperties } from 'react'

export type ConsistencyBar = {
  key: string
  label: string
  value: number
  /** Shown in the header when the bar is tapped or hovered. */
  detail: string
  color: 'green' | 'blue' | 'orange' | 'gray'
}

type ConsistencyChartProps = {
  title: string
  bars: ConsistencyBar[]
  max: number
  target: number
}

export default function ConsistencyChart({ title, bars, max, target }: ConsistencyChartProps) {
  const [activeKey, setActiveKey] = useState<string | null>(null)
  const active = bars.find((bar) => bar.key === activeKey) ?? bars[bars.length - 1]
  // A label that would sit under the target icon is skipped.
  const visibleTicks = [0, max].filter((tick) => Math.abs(tick - target) / max > 0.12)

  return (
    <section className="card consistency-card">
      <div className="section-head section-head-inline">
        <div className="section-title">
          <h2 className="section-title-nowrap">{title}</h2>
        </div>
        <div className="chip-grid">
          <span className="pill pill-remaining" aria-live="polite">
            {active.detail}
          </span>
        </div>
      </div>
      <div
        className="consistency-chart"
        style={{ '--target-line': target / max } as CSSProperties}
      >
        <div className="consistency-bars">
          {bars.map((bar) => (
            <button
              type="button"
              className={`consistency-bar ${bar.key === active.key ? 'is-active' : ''}`}
              key={bar.key}
              aria-label={bar.detail}
              onClick={() => setActiveKey(bar.key)}
              onPointerEnter={() => setActiveKey(bar.key)}
            >
              <span className="consistency-bar-track">
                <span
                  className={`consistency-bar-fill is-${bar.color}`}
                  style={{ '--bar-height': `${Math.min(100, (bar.value / max) * 100)}%` } as CSSProperties}
                />
              </span>
              <span className="consistency-bar-label">{bar.label}</span>
            </button>
          ))}
          <div className="consistency-target" />
        </div>
        <div className="consistency-axis" aria-hidden="true">
          {visibleTicks.map((tick) => (
            <span key={tick} className="consistency-axis-tick" style={{ bottom: `${(tick / max) * 100}%` }}>
              {tick.toLocaleString('en-US')}
            </span>
          ))}
          <span className="consistency-axis-mid">
            <img className="consistency-axis-target" src={`${import.meta.env.BASE_URL}target.svg`} alt="" />
          </span>
        </div>
      </div>
    </section>
  )
}
