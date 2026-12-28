// pattern-check: skip — accessor for the optional layered button map of a mouse / joystick service plus pure cell-state helpers; no state.
//
// Plan v3 §1 button contract, as the app shows it: position N is button N. On
// the base layer `transparent` is the button's native behavior; above it,
// transparent falls through to the layer below. `none` blocks the press. A
// direct action (TBL_ACTION_BINDING) wins over every layer, so the engine
// binding under it is shadowed until the user switches that button to the
// engine.
import type {
    KeyboardService,
    NodeButtonLayer,
    NodeButtonMapApi,
} from '@firmware'
import type { ConfigDevice } from '@firmware/config/device'
import type { CanonAction } from '@firmware/config/types'

export type { NodeButtonLayer, NodeButtonMapApi }

/** The service's layered button map, when its image has a behavior engine. */
export function buttonsOf(
    service: KeyboardService | null | undefined,
): NodeButtonMapApi | undefined {
    return service?.buttons
}

export type ButtonCellState = 'native' | 'fallsThrough' | 'blocked' | 'engine'

/** What a button does on `layer` by its binding alone. */
export function cellState(
    action: CanonAction | undefined,
    layer: number,
): ButtonCellState {
    if (!action || action.type === 'transparent')
        return layer === 0 ? 'native' : 'fallsThrough'
    return action.type === 'none' ? 'blocked' : 'engine'
}

/** Bindings of `layer`, padded with `transparent` up to `positions` (the
 *  draft holds no keymap yet, or a short layer). */
export function layerBindings(
    layers: readonly { bindings: readonly CanonAction[] }[],
    layer: number,
    positions: number,
): CanonAction[] {
    const b = layers[layer]?.bindings ?? []
    return Array.from(
        { length: positions },
        (_, i) => b[i] ?? ({ type: 'transparent' } as CanonAction),
    )
}

/** `doc` with button `position`'s direct action cleared, so the engine keymap
 *  drives it; null when no direct action owns it. */
export function withoutDirect(
    doc: ConfigDevice,
    position: number,
): ConfigDevice | null {
    const next = structuredClone(doc) as ConfigDevice & {
        actionBindings?: { position: number }[]
    }
    const section = (next.mouse ?? next.joystick) as
        | { buttonActions?: (object | null)[] }
        | undefined
    const listed = next.actionBindings ?? []
    const kept = listed.filter((b) => b.position !== position)
    const inSection = !!section?.buttonActions?.[position]
    if (!inSection && kept.length === listed.length) return null
    if (inSection) section!.buttonActions![position] = null
    if (kept.length) next.actionBindings = kept
    else delete next.actionBindings
    return next
}
