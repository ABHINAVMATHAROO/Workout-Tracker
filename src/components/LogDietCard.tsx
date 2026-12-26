import { useEffect, useRef, useState, type ChangeEvent } from 'react'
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
  target: number | null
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
  const [draft, setDraft] = useState('')
  const [progress, setProgress] = useState<number | null>(null)
  const [message, setMessage] = useState('')
  const [scan, setScan] = useState<Scan | null>(null)
  const [scanDraft, setScanDraft] = useState('')
  const [targetDraft, setTargetDraft] = useState<string | null>(null)

  useEffect(() => {
    setDraft(calories === undefined ? '' : String(calories))
  }, [selectedDate, calories])

  useEffect(() => setMessage(''), [selectedDate])

  const save = async (action: Promise<void>) => {
    setMessage('')
    try {
      await action
    } catch (error) {
      console.error('Failed to save diet data', error)
      setMessage('Could not save. Check your connection and try again.')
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

  const draftCalories = parseCalorieInput(draft)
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

  let status = 'Set a target to colour your calendar and start a streak.'
  if (target !== null) {
    if (calories === undefined) status = `Target ${format(target)} kcal`
    else if (calories > target) status = `${format(calories - target)} kcal over target`
    else status = `${format(target - calories)} kcal left of ${format(target)}`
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
        <CalorieStepper value={draft} onChange={setDraft} label={`Calories for ${dateLabel}`} />
        <button
          type="button"
          className="cta cta-orange"
          disabled={draftCalories === null || draftCalories === calories}
          onClick={() => draftCalories !== null && void save(onSaveCalories(selectedDate, draftCalories))}
        >
          {calories === undefined ? 'Log' : 'Update'}
        </button>
      </div>

      <p className="muted log-diet-status">{status}</p>

      <div className="log-diet-actions">
        <button type="button" className="ghost" disabled={isReading} onClick={() => fileInput.current?.click()}>
          {isReading ? `Reading… ${progress}%` : 'Upload screenshot'}
        </button>
        <button type="button" className="ghost" onClick={() => setTargetDraft(String(target ?? 2000))}>
          Set target
        </button>
        {calories !== undefined ? (
          <button type="button" className="ghost" onClick={() => void save(onSaveCalories(selectedDate, null))}>
            Clear
          </button>
        ) : null}
        <input
          ref={fileInput}
          type="file"
          accept="image/*"
          hidden
          aria-label="Calorie screenshot"
          onChange={(event) => void handleFile(event)}
        />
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
