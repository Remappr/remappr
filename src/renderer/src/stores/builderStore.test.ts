// pattern-check: skip — unit tests for the builder's step state
import { beforeEach, describe, expect, it, vi } from 'vitest'

// The stores this one pulls in persist to localStorage, which node lacks.
vi.stubGlobal('localStorage', {
    getItem: () => null,
    setItem: () => undefined,
    removeItem: () => undefined,
    clear: () => undefined,
} as unknown as Storage)

const { default: useBuilderStore } = await import('./builderStore')
const store = useBuilderStore.getState

describe('builder steps', () => {
    beforeEach(() => {
        store().setDocKind('keymap')
        store().setStep('layout')
        store().clearSelection()
    })

    it('goes to the step that holds a setting', () => {
        const cases = [
            ['board', 'matrix', 'wiring'],
            ['board', 'split', 'wiring'],
            ['board', 'controller', 'pins'],
            ['lighting', 'lighting', 'firmware'],
            ['firmware', 'fw-zmk-usb', 'firmware'],
        ] as const
        for (const [group, anchor, step] of cases) {
            store().focusSetting(group, anchor)
            expect(store().step, anchor).toBe(step)
            expect(store().settingsFocus).toBe(anchor)
        }
    })

    it('opens a keyboard’s name in its details, a device’s in Layout', () => {
        store().setStep('firmware')
        store().focusSetting('board', 'identity')
        expect(store()).toMatchObject({ step: 'layout', detailsOpen: true })

        store().setDocKind('device')
        store().setStep('firmware')
        store().focusSetting('device', 'identity')
        expect(store()).toMatchObject({ step: 'layout', detailsOpen: false })
    })

    it('puts the paint brush down on leaving a step', () => {
        store().setStep('wiring')
        store().setPaint({ axis: 'row', line: 0 })
        store().setStep('pins')
        expect(store().paint).toBeNull()
    })

    it('puts a selection in the details’ place', () => {
        store().openDetails()
        store().setSelection(new Set([0]))
        expect(store().detailsOpen).toBe(false)
        store().openDetails()
        expect(store().selection.size).toBe(0)
        store().selectPart('stick-1')
        expect(store().detailsOpen).toBe(false)
    })
})
