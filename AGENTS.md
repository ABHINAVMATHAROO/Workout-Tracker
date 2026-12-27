# Workout Tracker Agent Notes

## Project Summary
- Vite + React + TypeScript single-page app for tracking workouts.
- Firebase Auth (Google provider) + Firestore for user profiles and workouts.
- Weekly dashboard with goal tracking, per-day selection, and muscle group logging.
- Daily calorie logging, typed in or read from a screenshot by on-device OCR.
- Analyse tab with weekly workout and 8-day calorie charts.

## Core Features Implemented
- Google sign-in, sign-out, and first-time profile creation flow.
- Targets card in Analyse: workout days a week (default 4), intake kcal (default 1,800) and net kcal (default 1,500).
- Deficit chart: logged calories minus 400 on workout days, orange at or under the net target. Days with under 1,000 kcal logged count as half logged, never as a deficit (chart and calendar). Days without logged calories are empty.
- Week calendar with per-day selection and future-day lockout.
- Muscle group chips to toggle groups for the selected day.
- Weekly roll-up that lists groups hit with counts.
- Interactive muscle map component that toggles groups on click.
- Muscle map highlight is based on "worked this week."
- Log Diet card: rotary dial (starts at 1,200 kcal, logs when it comes to rest), screenshot upload with a confirm step. Logged days also get a clear link, with an undo for 6 seconds.
- Calendar days: green ring for a workout, yellow ring for calories logged, yellow ring with a green ring inside for both. A deficit (net at or under the net target) is a yellow fill with a yellow ring, the only fill used, whether or not there was a workout.
- The Log Diet title follows the calories (`src/diet/intakeTitle.ts`), live while the dial turns.
- Diet streak: consecutive days logged at or under target. The current target applies to all past days.

## Data Model (Firestore)
- Collection: `users`
- Document: `users/{uid}`
- Fields: `userId`, `email`, `name`, `photoUrl`, `createdAt`
- Optional fields: streak fields. `coachSettings.*` may remain from the removed coach mode
- Diet fields: `dietLog.{yyyy-mm-dd}` (kcal number), `dietTargetKcal` (intake), `netTargetKcal`
- `workoutTargetDays`: weekly workout target

- Collection: `workouts`
- Document id format: `{uid}_{yyyy-mm-dd}`
- Fields: `userId`, `date`, `muscleGroups`, `updatedAt`

- `users/{uid}/trainRoutines` and `trainPreferences` may still hold data from the removed Train tab; the app no longer reads them.

## Muscle Groups
- `Chest`
- `Back`
- `Triceps`
- `Biceps`
- `Shoulder`
- `Forearms`
- `Legs`
- `Core`

## Key Files
- `src/App.tsx` puts the screens together and derives what they show
- `src/hooks/` sign-in and profile (`useAccount`), workouts, user data, best streaks, and `useToday`, which moves on at midnight
- `src/dates.ts` date helpers
- `src/hyperspeed/AuthBackground.tsx` sign-in animation, loaded on demand to keep three.js out of the main bundle
- `src/firebase.ts` Firebase config and providers
- `src/MuscleMapSvg.tsx` interactive SVG muscle map with event delegation
- `src/styles/` styles by area. `index.css` sets the order, which matters
- `src/components/CalorieDial.tsx` rotary dial
- `src/components/LogDietCard.tsx` calorie entry and upload UI
- `src/components/AnalyseModeView.tsx` + `ConsistencyChart.tsx` charts
- `src/diet/readScreenshot.ts` image clean-up and Tesseract OCR (language data in `public/ocr/`)
- `src/diet/parseCalories.ts` rules that turn OCR text into a total
- `src/diet/parseTable.ts` reads the Item / kcal / Protein table and Calories summary box
- `src/diet/parseDate.ts` finds the day a screenshot is for
- `src/diet/dietStreak.ts` streak logic
- `src/userData.ts` Firestore access for the diet log and both targets
- `src/train/data/` workout plans from the removed Train tab; nothing reads them

## Muscle Map Notes
- Current SVG is a placeholder made of simple shapes.
- Each clickable region uses `data-group` to map to the 8 muscle groups.
- Highlighting uses `.worked` when a group is hit in the current week.
- Replace placeholder shapes with traced SVG paths from the provided PNG.

## Development
- Install and run with Vite scripts in `package.json`.
- Build output goes to `dist/`.
- `npm test` runs the parser and streak tests (Node 22.6+). It also runs on every pull request and before each deploy.
