// pattern-check: skip — one filter shared by the places that draw or count a layout's keys
import type { PhysicalLayout, PhysicalLayoutKey } from '@firmware/types'

/** The keys the board has. A hidden one only keeps its place in the list, so
 *  this is for drawing and counting, never for a position. */
export const visibleKeys = (
    layout: Pick<PhysicalLayout, 'keys'>,
): PhysicalLayoutKey[] => layout.keys.filter((k) => !k.hidden)
