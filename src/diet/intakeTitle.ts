/**
 * Card title for a day's calories, for an adult in their 30s of either sex.
 *
 * 1,200 is the usual floor for eating without medical supervision. Daily needs run from about
 * 1,800 (sedentary woman) to 2,600 (moderately active man), and reach 3,000 for a very active
 * man (Dietary Guidelines for Americans 2020-2025, ages 31-35).
 */
export const getIntakeTitle = (calories: number) => {
  if (calories < 1200) return 'Running low'
  if (calories < 1800) return 'Light day'
  if (calories <= 2600) return 'Balanced day'
  if (calories <= 3000) return 'Big day'
  return 'Feast day'
}
