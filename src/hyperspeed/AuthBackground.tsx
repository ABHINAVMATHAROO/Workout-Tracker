import { memo } from 'react'
import Hyperspeed, { type HyperspeedOptions } from './background'

const hyperspeedOptions: HyperspeedOptions = {
  distortion: 'turbulentDistortion',
  length: 400,
  roadWidth: 10,
  islandWidth: 2,
  lanesPerRoad: 3,
  fov: 90,
  fovSpeedUp: 150,
  speedUp: 2,
  carLightsFade: 0.4,
  totalSideLightSticks: 20,
  lightPairsPerRoadWay: 40,
  shoulderLinesWidthPercentage: 0.05,
  brokenLinesWidthPercentage: 0.1,
  brokenLinesLengthPercentage: 0.5,
  lightStickWidth: [0.12, 0.5],
  lightStickHeight: [1.3, 1.7],
  movingAwaySpeed: [60, 80],
  movingCloserSpeed: [-120, -160],
  carLightsLength: [12, 80],
  carLightsRadius: [0.05, 0.14],
  carWidthPercentage: [0.3, 0.5],
  carShiftX: [-0.8, 0.8],
  carFloorSeparation: [0, 5],
  colors: {
    roadColor: 0x04070f,
    islandColor: 0x0a1020,
    background: 0x0a1020,
    shoulderLines: 0xaeea00,
    brokenLines: 0xffb300,
    leftCars: [0xaeea00, 0xffb300],
    rightCars: [0x4dd0e1, 0xffb300],
    sticks: 0x4dd0e1,
  },
}

/** Loaded on demand (see AuthScreen), because it brings in three.js. Memoised: re-rendering restarts the animation. */
export default memo(function AuthBackground() {
  return (
    <div className="auth-effect">
      <Hyperspeed effectOptions={hyperspeedOptions} />
    </div>
  )
})
