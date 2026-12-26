export type AppMode = 'log' | 'analyse' | 'coach'

type FloatingModeNavProps = {
  mode: AppMode
  onChangeMode: (mode: AppMode) => void
}

export default function FloatingModeNav({ mode, onChangeMode }: FloatingModeNavProps) {
  return (
    <nav className="floating-mode-nav" aria-label="Mode navigation">
      <button
        type="button"
        className={`floating-mode-btn mode-log ${mode === 'log' ? 'is-active' : ''}`}
        onClick={() => onChangeMode('log')}
        aria-pressed={mode === 'log'}
      >
        Log
      </button>
      <button
        type="button"
        className={`floating-mode-btn mode-analyse ${mode === 'analyse' ? 'is-active' : ''}`}
        onClick={() => onChangeMode('analyse')}
        aria-pressed={mode === 'analyse'}
      >
        Analyse
      </button>
    </nav>
  )
}
