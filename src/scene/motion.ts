export const LOOP_SECONDS = 600

// The main cloud bank travels once per cycle. The upper wisps travel twice,
// with a different vertical path. At zero both align with the still painting.
export function motionAt(seconds: number) {
  const angle = (seconds % LOOP_SECONDS) * (2 * Math.PI / LOOP_SECONDS)
  return {
    angle,
    bankX: .08 + .068 * Math.sin(angle),
    bankY: .006 * (1 - Math.cos(angle)),
    wispsX: .19 + .036 * Math.sin(2 * angle),
    wispsY: .09 + .008 * (1 - Math.cos(2 * angle)),
  }
}
