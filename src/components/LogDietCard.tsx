import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import CalorieDial from './CalorieDial'
import CalorieStepper, { parseCalorieInput } from './CalorieStepper'
import DietDialog from './DietDialog'
import type { DietLog } from '../diet/dietStreak'
import { getIntakeTitle } from '../diet/intakeTitle'
import { parseCalories, sumItems, type CalorieParseResult } from '../diet/parseCalories'
import { parseMessageDate } from '../diet/parseDate'
import { readScreenshot } from '../diet/readScreenshot'

type LogDietCardProps = {
  selectedDate: string
  todayIso: string
  formatDateLabel: (iso: string) => string
  log: DietLog
  onSaveCalories: (iso: string, calories: number) => Promise<void>
  onClearCalories: (iso: string) => Promise<void>
}

type Scan = {
  /** Day it will be logged to. */
  iso: string
  selectedIso: string
  messageIso: string | null
  result: CalorieParseResult
}

const RULE_TEXT = {
  total: 'Used the total stated in the message.',
  'meal-totals': 'Added up the meal totals.',
  items: 'No total in the message, so the items were added up.',
}

/** Where the dial rests on a day with nothing logged. */
const DIAL_START = 1200

const UNDO_MS = 6000

const format = (value: number) => value.toLocaleString('en-US')

export default function LogDietCard({
  selectedDate,
  todayIso,
  formatDateLabel,
  log,
  onSaveCalories,
  onClearCalories,
}: LogDietCardProps) {
  const calories = log[selectedDate]
  const dateLabel = formatDateLabel(selectedDate)
  const fileInput = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  /** Value under the needle, until it shows up in the log. */
  const [turning, setTurning] = useState<number | null>(null)
  /** What was just cleared, while it can still be undone. */
  const [cleared, setCleared] = useState<{ iso: string; calories: number } | null>(null)
  const [scan, setScan] = useState<Scan | null>(null)
  const [scanDraft, setScanDraft] = useState('')

  useEffect(() => setMessage(''), [selectedDate])
  useEffect(() => setTurning(null), [selectedDate, calories])

  useEffect(() => {
    if (!cleared) return undefined
    const timer = window.setTimeout(() => setCleared(null), UNDO_MS)
    return () => window.clearTimeout(timer)
  }, [cleared])

  const save = async (action: Promise<void>) => {
    setMessage('')
    try {
      await action
      return true
    } catch (error) {
      console.error('Failed to save diet data', error)
      setMessage('Could not save. Check your connection and try again.')
      return false
    }
  }

  const clear = async () => {
    if (calories === undefined) return
    setCleared({ iso: selectedDate, calories })
    if (!(await save(onClearCalories(selectedDate)))) setCleared(null)
  }

  const undoClear = () => {
    if (!cleared) return
    setCleared(null)
    void save(onSaveCalories(cleared.iso, cleared.calories))
  }

  const handleFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setMessage('')
    setProgress(0)
    try {
      const text = await readScreenshot(file, setProgress)
      const result = parseCalories(text)
      if (result) {
        setScanDraft(String(result.total))
        const messageIso = parseMessageDate(text, todayIso)
        setScan({ iso: messageIso ?? selectedDate, selectedIso: selectedDate, messageIso, result })
      } else {
        setMessage('No calories found in that screenshot. Try another, or use the dial.')
      }
    } catch (error) {
      console.error('Failed to read screenshot', error)
      setMessage('Could not read that image. Try another, or use the dial.')
    } finally {
      setProgress(null)
    }
  }

  const scanCalories = parseCalorieInput(scanDraft)
  const scanPrevious = scan ? log[scan.iso] : undefined
  const scanItemSum = scan ? sumItems(scan.result.items) : 0
  // Stated totals are often rounded, so only a clear gap is worth flagging.
  const isScanMismatch =
    scan !== null &&
    scan.result.items.length > 1 &&
    Math.abs(scanItemSum - scan.result.total) > scan.result.total * 0.05
  const isReading = progress !== null

  const isLogged = calories !== undefined
  const canUndo = !isLogged && turning === null && cleared?.iso === selectedDate

  const shownCalories = turning ?? calories

  return (
    <section className="card log-diet-card">
      <div className="section-head section-head-inline">
        <div className="section-title">
          <h2 className="section-title-nowrap">
            {shownCalories === undefined ? 'Log diet' : getIntakeTitle(shownCalories)}
          </h2>
        </div>
        <div className="chip-grid">
          <span className="pill pill-remaining">{dateLabel}</span>
        </div>
      </div>

      <CalorieDial
        key={selectedDate}
        value={calories ?? DIAL_START}
        isLogged={isLogged}
        label={`Calories for ${dateLabel}`}
        onTurn={setTurning}
        onCommit={(next) => {
          // Turned back to the logged value: the log will not change, so stop here.
          if (next === calories) setTurning(null)
          return save(onSaveCalories(selectedDate, next))
        }}
      />

      <div className="log-diet-actions">
        {canUndo ? (
          <span role="status">cleared</span>
        ) : (
          <button
            type="button"
            aria-label={isReading ? undefined : 'Upload a calorie screenshot'}
            disabled={isReading}
            onClick={() => fileInput.current?.click()}
          >
            {isReading ? `Reading… ${progress}%` : isLogged ? 'upload' : 'or, upload here'}
          </button>
        )}
        {!isReading && (isLogged || canUndo) ? (
          <>
            <span aria-hidden="true">·</span>
            <button
              type="button"
              aria-label={canUndo ? 'Undo clear' : `Clear calories for ${dateLabel}`}
              // Until a turn is logged, clearing would be overwritten by it.
              disabled={turning !== null}
              // The second tap of a double tap would undo the first.
              onClick={(event) => {
                if (event.detail > 1) return
                if (canUndo) undoClear()
                else void clear()
              }}
            >
              {canUndo ? 'undo' : 'clear'}
            </button>
          </>
        ) : null}
      </div>
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        hidden
        aria-label="Calorie screenshot"
        onChange={(event) => void handleFile(event)}
      />

      <p className="log-diet-message" role="status">
        {message}
      </p>

      {scan ? (
        <DietDialog title="Is this right?" onClose={() => setScan(null)}>
          <p className="muted">
            {RULE_TEXT[scan.result.rule]} Correct the number if needed.
          </p>
          <p className="scan-date">
            Logging to <strong>{formatDateLabel(scan.iso)}</strong>
            {scan.iso === scan.messageIso ? ', the date in the screenshot.' : '.'}
          </p>
          {scan.messageIso !== null && scan.messageIso !== scan.selectedIso ? (
            <button
              type="button"
              className="ghost scan-date-switch"
              onClick={() =>
                setScan({ ...scan, iso: scan.iso === scan.messageIso ? scan.selectedIso : scan.messageIso! })
              }
            >
              Use {formatDateLabel(scan.iso === scan.messageIso ? scan.selectedIso : scan.messageIso)} instead
            </button>
          ) : null}
          {scan.result.items.length > 0 ? (
            <ul className="scan-items">
              {scan.result.items.map((item, index) => (
                <li key={index}>
                  <span>{item.label}</span>
                  <span>{format(item.calories)}</span>
                </li>
              ))}
            </ul>
          ) : null}
          <CalorieStepper value={scanDraft} onChange={setScanDraft} label="Total calories" />
          {isScanMismatch ? (
            <p className="scan-warning">
              The items add up to {format(scanItemSum)} kcal, which doesn't match. Please check the total.
            </p>
          ) : null}
          {scanPrevious !== undefined ? (
            <p className="muted">This replaces the {format(scanPrevious)} kcal already logged.</p>
          ) : null}
          <div className="dialog-actions">
            <button type="button" className="ghost" onClick={() => setScan(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="cta cta-orange"
              disabled={scanCalories === null}
              onClick={() => {
                if (scanCalories === null) return
                void save(onSaveCalories(scan.iso, scanCalories))
                setScan(null)
              }}
            >
              Confirm and log
            </button>
          </div>
        </DietDialog>
      ) : null}
    </section>
  )
}
