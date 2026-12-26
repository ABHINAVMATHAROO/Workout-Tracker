import { useEffect, useRef, useState, type ChangeEvent } from 'react'
import CalorieDial from './CalorieDial'
import CalorieStepper, { parseCalorieInput } from './CalorieStepper'
import DietDialog from './DietDialog'
import { isOnTarget, type DietLog } from '../diet/dietStreak'
import { parseCalories, sumItems, type CalorieParseResult } from '../diet/parseCalories'
import { parseMessageDate } from '../diet/parseDate'
import { readScreenshot } from '../diet/readScreenshot'

type LogDietCardProps = {
  selectedDate: string
  todayIso: string
  formatDateLabel: (iso: string) => string
  log: DietLog
  target: number
  onSaveCalories: (iso: string, calories: number | null) => Promise<void>
  onSaveTarget: (target: number) => Promise<void>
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

const format = (value: number) => value.toLocaleString('en-US')

export default function LogDietCard({
  selectedDate,
  todayIso,
  formatDateLabel,
  log,
  target,
  onSaveCalories,
  onSaveTarget,
}: LogDietCardProps) {
  const calories = log[selectedDate]
  const dateLabel = formatDateLabel(selectedDate)
  const fileInput = useRef<HTMLInputElement>(null)
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [scan, setScan] = useState<Scan | null>(null)
  const [scanDraft, setScanDraft] = useState('')
  const [targetDraft, setTargetDraft] = useState<string | null>(null)

  useEffect(() => setMessage(''), [selectedDate])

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
        setMessage('No calories found in that screenshot. Try another, or type them in.')
      }
    } catch (error) {
      console.error('Failed to read screenshot', error)
      setMessage('Could not read that image. Try another, or type the calories in.')
    } finally {
      setProgress(null)
    }
  }

  const scanCalories = parseCalorieInput(scanDraft)
  const targetCalories = parseCalorieInput(targetDraft ?? '')
  const scanPrevious = scan ? log[scan.iso] : undefined
  const scanItemSum = scan ? sumItems(scan.result.items) : 0
  // Stated totals are often rounded, so only a clear gap is worth flagging.
  const isScanMismatch =
    scan !== null &&
    scan.result.items.length > 1 &&
    Math.abs(scanItemSum - scan.result.total) > scan.result.total * 0.05
  const isReading = progress !== null

  let status = `Target ${format(target)} kcal`
  if (calories !== undefined) {
    status =
      calories > target
        ? `${format(calories - target)} kcal over target`
        : `${format(target - calories)} kcal left of ${format(target)}`
  }

  return (
    <section className="card log-diet-card">
      <div className="section-head section-head-inline">
        <div className="section-title">
          <h2 className="section-title-nowrap">Log Diet</h2>
        </div>
        <div className="chip-grid">
          <span className={`pill ${isOnTarget(calories, target) ? 'pill-over' : 'pill-remaining'}`}>
            {calories === undefined ? dateLabel : `${dateLabel}: ${format(calories)} kcal`}
          </span>
        </div>
      </div>

      <div className="log-diet-entry">
        <CalorieDial
          key={selectedDate}
          value={calories ?? DIAL_START}
          label={`Calories for ${dateLabel}`}
          onCommit={(next) => save(onSaveCalories(selectedDate, next))}
        />
        <button
          type="button"
          className="log-diet-upload"
          aria-label={isReading ? `Reading screenshot, ${progress}%` : 'Upload screenshot'}
          title="Upload screenshot"
          disabled={isReading}
          onClick={() => fileInput.current?.click()}
        >
          {isReading ? (
            `${progress}%`
          ) : (
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path d="M12 15V4m0 0L8 8m4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" />
            </svg>
          )}
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          aria-label="Calorie screenshot"
          onChange={(event) => void handleFile(event)}
        />
      </div>

      <p className="muted log-diet-status">{status}</p>

      <div className="log-diet-actions">
        <button type="button" className="ghost" onClick={() => setTargetDraft(String(target))}>
          Set target
        </button>
        {calories !== undefined ? (
          <button
            type="button"
            className="ghost log-diet-clear"
            onClick={() => void save(onSaveCalories(selectedDate, null))}
          >
            Clear
          </button>
        ) : null}
      </div>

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

      {targetDraft !== null ? (
        <DietDialog title="Set daily calorie target" onClose={() => setTargetDraft(null)}>
          <p className="muted">Days logged at or under this count towards your streak.</p>
          <CalorieStepper value={targetDraft} onChange={setTargetDraft} label="Daily calorie target" />
          <div className="dialog-actions">
            <button type="button" className="ghost" onClick={() => setTargetDraft(null)}>
              Cancel
            </button>
            <button
              type="button"
              className="cta cta-orange"
              disabled={targetCalories === null}
              onClick={() => {
                if (targetCalories === null) return
                void save(onSaveTarget(targetCalories))
                setTargetDraft(null)
              }}
            >
              Save target
            </button>
          </div>
        </DietDialog>
      ) : null}
    </section>
  )
}
