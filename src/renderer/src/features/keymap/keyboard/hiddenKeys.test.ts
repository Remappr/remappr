// pattern-check: skip — static renders and pure helpers over one layout with a hidden position
import { createElement, type FunctionComponent } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it, vi } from 'vitest'
import type { KeyAction, Keymap, PhysicalLayout } from '@firmware/types'

import { findKeyPositionForDomKey } from '@/lib/keypress/keypressDetector'
import { visibleKeys } from '@/lib/keymap/visibleKeys'
import { LayoutThumb } from '../layout-picker/LayoutThumb'
import { type KeyPosition, PhysicalLayoutCanvas } from './PhysicalLayoutCanvas'
import { neighborInDirection } from './stage/helpers'
import { useStageBindings } from './stage/useStageBindings'
import { useStageSelection } from './stage/useStageSelection'

const key = (x: number, over = {}): PhysicalLayout['keys'][number] => ({
    x: x * 100,
    y: 0,
    w: 100,
    h: 100,
    ...over,
})

/** Four positions; the third is one the board has nothing at, far out. The
 *  last is a stick's click. */
const LAYOUT: PhysicalLayout = {
    id: 0,
    name: 'L',
    keys: [
        key(0),
        key(1),
        key(50, { hidden: true }),
        key(2, { element: 'button' }),
    ],
    parts: [
        {
            id: 'stick',
            name: 'Stick',
            shape: 'stick',
            x: 200,
            y: 0,
            w: 100,
            h: 100,
            key: 3,
        },
        {
            id: 'ball',
            name: 'Ball',
            shape: 'sensor',
            x: 300,
            y: 0,
            w: 100,
            h: 100,
        },
    ],
}

const press = (usage: number): KeyAction =>
    ({
        kind: 'kp',
        params: [usage],
        label: { primary: 'Key', primaryUsage: usage },
    }) as unknown as KeyAction

const A = 0x070004
const B = 0x070005
const C = 0x070006
const KEYMAP: Keymap = {
    layers: [{ id: 0, name: 'Base', keys: [A, B, A, C].map(press) }],
    availableLayers: 0,
    activeLayoutId: 0,
    layouts: [LAYOUT],
}

/** What `hook` returns on its first render. */
function once<T>(hook: () => T): T {
    let out: T
    const Probe: FunctionComponent = () => {
        out = hook()
        return null
    }
    renderToStaticMarkup(createElement(Probe))
    return out!
}

const positions = once(() =>
    useStageBindings({
        layouts: [LAYOUT],
        keymap: KEYMAP,
        selectedPhysicalLayoutIndex: 0,
        displayLayerIndex: 0,
        heatmapEnabled: false,
        heatmapCounts: {},
    }),
)

const drawn = (html: string): string[] =>
    [...html.matchAll(/data-idx="(\d+)"/g)].map((m) => m[1]!)

const canvas = (parts = LAYOUT.parts): string =>
    renderToStaticMarkup(
        createElement(PhysicalLayoutCanvas, { positions, parts, oneU: 10 }),
    )

describe('a hidden key', () => {
    it('is not drawn and does not size the board; the others keep their index', () => {
        expect(positions.map((p) => !!p.hidden)).toEqual([
            false,
            false,
            true,
            false,
        ])
        expect(drawn(canvas())).toEqual(['0', '1', '3'])
        expect(canvas()).toContain('width:40px')
    })

    it('is not counted, nor in the layout thumbnail', () => {
        expect(visibleKeys(LAYOUT)).toHaveLength(3)
        const thumb = renderToStaticMarkup(
            createElement(LayoutThumb, {
                layout: LAYOUT,
                fit: { width: 300, height: 300 },
                maxOneU: 10,
            }),
        )
        expect(drawn(thumb)).toHaveLength(3)
        expect(thumb).toContain('width:30px')
    })

    it('is skipped by the arrow keys and by a pressed key', () => {
        const apart: KeyPosition[] = positions.map((p, i) =>
            i === 2 ? { ...p, x: 1.5 } : p,
        )
        expect(neighborInDirection(apart, 1, 'right')).toBe(3)
        const config = {
            layouts: [LAYOUT],
            keymap: {
                ...KEYMAP,
                layers: [
                    { id: 0, name: 'Base', keys: [B, B, A, A].map(press) },
                ],
            },
            selectedLayerIndex: 0,
            selectedPhysicalLayoutIndex: 0,
        }
        expect(findKeyPositionForDomKey('KeyA', config)).toBe(3)
    })

    it('is left out of a shift-click range', () => {
        const setMultiSelection = vi.fn()
        const sel = once(() =>
            useStageSelection({
                keyCount: 4,
                positions,
                multiSelection: new Set(),
                selectedKeyPosition: undefined,
                setSelectedKeyPosition: vi.fn(),
                setMultiSelection,
                workspace: 'workbench',
                setPaletteOpen: vi.fn(),
                setAssignOpen: vi.fn(),
            }),
        )
        sel.handlePositionClicked(0)
        sel.handlePositionClicked(3, {
            shiftKey: true,
            metaKey: false,
            ctrlKey: false,
        })
        expect(setMultiSelection).toHaveBeenLastCalledWith(new Set([0, 1, 3]))
    })
})

describe('a part with a key', () => {
    it("is drawn once, as its key's cap with the binding on it", () => {
        const html = canvas()
        const cap = html.slice(html.indexOf('data-idx="3"'))
        expect(cap).toContain('radial-gradient') // the stick's thumb
        expect(cap).toMatch(/>C<\/span>/)
        // Only the ball is left as a part of its own.
        expect(html.match(/pointer-events-none absolute"/g)).toHaveLength(1)
    })

    it('without that position stays a part', () => {
        const parts = [{ ...LAYOUT.parts![0]!, key: 9 }]
        expect(
            canvas(parts).match(/pointer-events-none absolute"/g),
        ).toHaveLength(1)
    })
})
