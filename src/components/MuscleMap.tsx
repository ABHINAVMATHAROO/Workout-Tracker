import { useMemo } from 'react'
import MuscleMapSvg from '../MuscleMapSvg'

type MuscleMapProps = {
  weeklyCounts: Map<string, number>
  selectedGroups: string[]
  view: 'front' | 'back'
  onToggle: (group: string) => void
  onFlip: () => void
}

export default function MuscleMap({ weeklyCounts, selectedGroups, view, onToggle, onFlip }: MuscleMapProps) {
  const workedGroups = useMemo(
    () => new Set(Array.from(weeklyCounts.keys()).filter((group) => (weeklyCounts.get(group) ?? 0) > 0)),
    [weeklyCounts]
  )

  return (
    <MuscleMapSvg
      workedGroups={workedGroups}
      selectedGroups={new Set(selectedGroups)}
      view={view}
      onToggle={onToggle}
      onFlip={onFlip}
    />
  )
}
