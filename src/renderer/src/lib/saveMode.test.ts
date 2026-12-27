// Pattern check: no GoF pattern (-) — rejected — unit tests; fake services +
// fake timers assert staging, passthrough, debounced auto-commit, mode flips.
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

vi.mock('sonner', () => ({ toast: { error: vi.fn() } }))

import { toast } from 'sonner'
import type { ConfigDevice } from '@firmware/config'
import type { KeyboardService } from '@firmware/service'
import type { KeyAction } from '@firmware/types'
import {
    withSaveMode,
    applySaveMode,
    cancelAutoSave,
    isSaveModeManaged,
    unwrapSaveMode,
} from './saveMode'

const action = (kind: string): KeyAction =>
    ({ kind, params: [] }) as unknown as KeyAction

interface FakeOpts {
    saveMode?: 'manual' | 'automatic' | 'none'
    readOnly?: boolean
    withEncoders?: boolean
    /** A device edited as controls: edits stage on the service itself. */
    withControls?: boolean
}

function fakeService(opts: FakeOpts = {}): KeyboardService {
    let pending = false
    const listeners = new Set<(p: boolean) => void>()
    const svc = {
        deviceInfo: { name: 'Fake KB', firmware: 'fake' },
        capabilities: {
            saveMode: opts.saveMode ?? 'automatic',
            ...(opts.readOnly ? { readOnly: true } : {}),
        },
        setKey: vi.fn(async () => {
            if ((opts.saveMode ?? 'automatic') === 'manual') {
                pending = true
                for (const cb of listeners) cb(true)
            }
        }),
        setKeys: vi.fn(async () => undefined),
        commit: vi.fn(async () => {
            pending = false
            for (const cb of listeners) cb(false)
        }),
        discardChanges: vi.fn(async () => undefined),
        hasPendingChanges: vi.fn(() => pending),
        refreshPendingChanges: vi.fn(async () => pending),
        onPendingChangesChanged: vi.fn((cb: (p: boolean) => void) => {
            listeners.add(cb)
            return () => listeners.delete(cb)
        }),
        getKeymap: vi.fn(async () => ({ layers: [] })),
        ...(opts.withEncoders
            ? { encoders: { setEncoder: vi.fn(async () => undefined) } }
            : {}),
        ...(opts.withControls
            ? {
                  controls: { setBinding: vi.fn() },
                  // what a controls edit or a settings-draft edit does
                  stage: () => {
                      pending = true
                      for (const cb of listeners) cb(true)
                  },
              }
            : {}),
    }
    return svc as unknown as KeyboardService
}

describe('withSaveMode — wrapping rules', () => {
    it('identity for none / readOnly; wraps manual AND automatic', () => {
        const none = fakeService({ saveMode: 'none' })
        const ro = fakeService({ readOnly: true })
        expect(withSaveMode(none, false)).toBe(none)
        expect(withSaveMode(ro, false)).toBe(ro)
        const manual = fakeService({ saveMode: 'manual' })
        const auto = fakeService({ saveMode: 'automatic' })
        expect(withSaveMode(manual, false)).not.toBe(manual)
        expect(withSaveMode(auto, false)).not.toBe(auto)
    })

    it('does not double-wrap and unwraps to the base', () => {
        const base = fakeService()
        const svc = withSaveMode(base, false)
        expect(withSaveMode(svc, false)).toBe(svc)
        expect(isSaveModeManaged(svc)).toBe(true)
        expect(isSaveModeManaged(base)).toBe(false)
        expect(unwrapSaveMode(svc)).toBe(base)
    })

    it('derives capabilities.saveMode from the mode flag', async () => {
        const svc = withSaveMode(fakeService(), false)
        expect(svc.capabilities.saveMode).toBe('manual')
        await applySaveMode(svc, true)
        expect(svc.capabilities.saveMode).toBe('automatic')
        await applySaveMode(svc, false)
        expect(svc.capabilities.saveMode).toBe('manual')
    })
})

describe('underlying automatic (QMK-family)', () => {
    it('manual mode stages (last-wins) and commit flushes one batch', async () => {
        const base = fakeService()
        const svc = withSaveMode(base, false)
        const seen: boolean[] = []
        svc.onPendingChangesChanged((p) => seen.push(p))

        await svc.setKey(1, 0, action('kc_a'))
        await svc.setKey(1, 0, action('kc_b')) // overwrites
        await svc.setKey(1, 5, action('kc_c'))
        expect(base.setKey).not.toHaveBeenCalled()
        expect(svc.hasPendingChanges()).toBe(true)
        expect(seen).toEqual([true])

        await svc.commit()
        expect(base.setKeys).toHaveBeenCalledTimes(1)
        expect(base.setKeys).toHaveBeenCalledWith([
            { layerId: 1, position: 0, action: action('kc_b') },
            { layerId: 1, position: 5, action: action('kc_c') },
        ])
        expect(svc.hasPendingChanges()).toBe(false)
        expect(seen).toEqual([true, false])
    })

    it('manual-mode discard drops the queue without device calls', async () => {
        const base = fakeService()
        const svc = withSaveMode(base, false)
        await svc.setKey(0, 0, action('kc_z'))
        await svc.discardChanges()
        expect(svc.hasPendingChanges()).toBe(false)
        expect(base.discardChanges).not.toHaveBeenCalled()
        await svc.commit()
        expect(base.setKeys).not.toHaveBeenCalled()
    })

    it('failed flush keeps ops staged', async () => {
        const base = fakeService()
        ;(base.setKeys as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
            new Error('write failed'),
        )
        const svc = withSaveMode(base, false)
        await svc.setKey(0, 0, action('kc_a'))
        await expect(svc.commit()).rejects.toThrow('write failed')
        expect(svc.hasPendingChanges()).toBe(true)
        await svc.commit()
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it('auto mode passes writes straight through', async () => {
        const base = fakeService()
        const svc = withSaveMode(base, true)
        await svc.setKey(2, 7, action('kc_q'))
        expect(base.setKey).toHaveBeenCalledWith(2, 7, action('kc_q'))
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it('turning auto ON flushes staged edits first; flush failure propagates and keeps manual', async () => {
        const base = fakeService()
        ;(base.setKeys as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
            new Error('flush failed'),
        )
        const svc = withSaveMode(base, false)
        await svc.setKey(0, 0, action('kc_a'))
        await expect(applySaveMode(svc, true)).rejects.toThrow('flush failed')
        expect(svc.capabilities.saveMode).toBe('manual')
        expect(svc.hasPendingChanges()).toBe(true)
        await applySaveMode(svc, true) // succeeds now
        expect(svc.capabilities.saveMode).toBe('automatic')
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it('stages encoder writes behind the facade in manual mode', async () => {
        const base = fakeService({ withEncoders: true })
        const svc = withSaveMode(base, false)
        await svc.encoders!.setEncoder(0, 1, 0, action('kc_up'))
        expect(base.encoders!.setEncoder).not.toHaveBeenCalled()
        await svc.commit()
        expect(base.encoders!.setEncoder).toHaveBeenCalledWith(
            0,
            1,
            0,
            action('kc_up'),
        )
    })
})

describe('underlying manual (ZMK/Remappr)', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    it('manual mode is pure passthrough incl. pending delegation', async () => {
        const base = fakeService({ saveMode: 'manual' })
        const svc = withSaveMode(base, false)
        await svc.setKey(0, 0, action('kc_a'))
        expect(base.setKey).toHaveBeenCalled()
        expect(svc.hasPendingChanges()).toBe(true) // device truth
        await svc.commit()
        expect(base.commit).toHaveBeenCalledTimes(1)
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it('auto mode debounces one commit after a burst of edits', async () => {
        const base = fakeService({ saveMode: 'manual' })
        const svc = withSaveMode(base, true)
        await svc.setKey(0, 0, action('kc_a'))
        await svc.setKey(0, 1, action('kc_b'))
        await svc.setKey(0, 2, action('kc_c'))
        expect(base.commit).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
    })

    it('auto mode commits a device that stages edits on itself', async () => {
        const base = fakeService({ saveMode: 'manual', withControls: true })
        const svc = withSaveMode(base, true)
        ;(base as unknown as { stage: () => void }).stage()
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
        await applySaveMode(svc, false)
        ;(base as unknown as { stage: () => void }).stage()
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
    })

    it('auto mode saves an edit staged while a save runs, once', async () => {
        const base = fakeService({ saveMode: 'manual', withControls: true })
        withSaveMode(base, true)
        const { stage } = base as unknown as { stage: () => void }
        // This save ends with the later edit still pending, and does not say so.
        ;(base.commit as ReturnType<typeof vi.fn>).mockResolvedValueOnce(
            undefined,
        )
        stage()
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.hasPendingChanges()).toBe(true)
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.commit).toHaveBeenCalledTimes(2)
        expect(base.hasPendingChanges()).toBe(false)
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).toHaveBeenCalledTimes(2)
    })

    it('auto-commit failure surfaces a toast', async () => {
        const base = fakeService({ saveMode: 'manual' })
        ;(base.commit as ReturnType<typeof vi.fn>).mockRejectedValueOnce(
            new Error('NVS full'),
        )
        const svc = withSaveMode(base, true)
        await svc.setKey(0, 0, action('kc_a'))
        await vi.advanceTimersByTimeAsync(1_000)
        expect(toast.error).toHaveBeenCalledWith(
            'Auto-save failed: NVS full',
            {},
        )
    })

    it('switching back to manual cancels a pending auto-commit', async () => {
        const base = fakeService({ saveMode: 'manual' })
        const svc = withSaveMode(base, true)
        await svc.setKey(0, 0, action('kc_a'))
        await applySaveMode(svc, false)
        await vi.advanceTimersByTimeAsync(2_000)
        expect(base.commit).not.toHaveBeenCalled()
    })

    it('discard forwards to the device and cancels auto-commit', async () => {
        const base = fakeService({ saveMode: 'manual' })
        const svc = withSaveMode(base, true)
        await svc.setKey(0, 0, action('kc_a'))
        await svc.discardChanges()
        expect(base.discardChanges).toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(2_000)
        expect(base.commit).not.toHaveBeenCalled()
    })
})

describe('the pointer and gamepad settings of a keyboard', () => {
    beforeEach(() => vi.useFakeTimers())
    afterEach(() => vi.useRealTimers())

    /** A keyboard whose settings draft and keymap share one pending flag. */
    function composite(): {
        base: KeyboardService
        settings: (cpi: number) => ConfigDevice
        cpi: () => number | undefined
    } {
        const base = fakeService({ saveMode: 'manual' })
        const settings = (cpi: number): ConfigDevice => ({
            schemaVersion: 1,
            kind: 'remappr.device',
            meta: { name: 'K' },
            personality: 'keyboard',
            mouse: { cpi },
        })
        let doc = settings(800)
        let saved = doc
        const commit = base.commit
        const set = (next: ConfigDevice): void => {
            if (JSON.stringify(next) === JSON.stringify(doc)) return
            doc = next
            void base.setKey(0, 0, action('raises the pending flag'))
        }
        Object.assign(base, {
            kind: 'keyboard',
            commit: vi.fn(async () => {
                saved = doc
                await commit()
            }),
            discardChanges: vi.fn(async () => {
                doc = saved
                await commit()
            }),
            device: {
                personality: 'keyboard',
                writable: true,
                write: vi.fn(async () => 2),
                draft: {
                    get: () => doc,
                    set,
                    onChanged: () => () => undefined,
                },
            },
        })
        return { base, settings, cpi: () => doc.mouse?.cpi }
    }

    it('auto mode saves a change shortly after, like a key edit', async () => {
        const { base, settings } = composite()
        const svc = withSaveMode(base, true)
        svc.device!.draft!.set(settings(1600))
        expect(base.commit).not.toHaveBeenCalled()
        await vi.advanceTimersByTimeAsync(1_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
        // The flag was already up at the second change of a burst.
        svc.device!.draft!.set(settings(400))
        await vi.advanceTimersByTimeAsync(600)
        svc.device!.draft!.set(settings(1200))
        await vi.advanceTimersByTimeAsync(600)
        expect(base.commit).toHaveBeenCalledTimes(1)
        await vi.advanceTimersByTimeAsync(400)
        expect(base.commit).toHaveBeenCalledTimes(2)
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it('auto mode takes a change and a key edit in one save', async () => {
        const { base, settings } = composite()
        const svc = withSaveMode(base, true)
        svc.device!.draft!.set(settings(1600))
        await vi.advanceTimersByTimeAsync(500)
        await svc.setKey(0, 0, action('kc_a'))
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
    })

    it('a change during a save waits for it, then gets its own', async () => {
        const { base, settings } = composite()
        let finish = (): void => undefined
        ;(base.commit as ReturnType<typeof vi.fn>).mockImplementationOnce(
            () => new Promise<void>((done) => (finish = done)),
        )
        const svc = withSaveMode(base, true)
        await svc.setKey(0, 0, action('kc_a'))
        await vi.advanceTimersByTimeAsync(1_000)
        svc.device!.draft!.set(settings(1600))
        await vi.advanceTimersByTimeAsync(3_000)
        expect(base.commit).toHaveBeenCalledTimes(1)
        finish()
        await vi.advanceTimersByTimeAsync(0)
        expect(base.commit).toHaveBeenCalledTimes(2)
    })

    it('manual mode only stages it; Save and Discard take it', async () => {
        const { base, settings, cpi } = composite()
        const svc = withSaveMode(base, false)
        svc.device!.draft!.set(settings(1600))
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).not.toHaveBeenCalled()
        expect(svc.hasPendingChanges()).toBe(true)
        await svc.commit()
        svc.device!.draft!.set(settings(400))
        await svc.discardChanges()
        expect(cpi()).toBe(1600)
        expect(svc.hasPendingChanges()).toBe(false)
    })

    it.each([
        ['discard', (s: KeyboardService) => s.discardChanges()],
        ['leaving it', async (s: KeyboardService) => cancelAutoSave(s)],
        [
            'switching to manual',
            (s: KeyboardService) => applySaveMode(s, false),
        ],
    ])('%s cancels its pending auto-save', async (_name, stop) => {
        const { base, settings } = composite()
        const svc = withSaveMode(base, true)
        svc.device!.draft!.set(settings(1600))
        await stop(svc)
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).not.toHaveBeenCalled()
    })

    it('disconnecting cancels its pending auto-save', async () => {
        const { base, settings } = composite()
        Object.assign(base, { disconnect: vi.fn(async () => undefined) })
        const svc = withSaveMode(base, true)
        svc.device!.draft!.set(settings(1600))
        await svc.disconnect()
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).not.toHaveBeenCalled()
    })

    it('setting what it already holds saves nothing', async () => {
        const { base, settings } = composite()
        const svc = withSaveMode(base, true)
        svc.device!.draft!.set(settings(800))
        await vi.advanceTimersByTimeAsync(5_000)
        expect(base.commit).not.toHaveBeenCalled()
    })

    it('write() waits for a running save', async () => {
        const { base, settings } = composite()
        let finish = (): void => undefined
        ;(base.commit as ReturnType<typeof vi.fn>).mockImplementationOnce(
            () => new Promise<void>((done) => (finish = done)),
        )
        const svc = withSaveMode(base, true)
        const save = svc.commit()
        const write = svc.device!.write(settings(400))
        await vi.advanceTimersByTimeAsync(0)
        expect(base.device!.write).not.toHaveBeenCalled()
        finish()
        await save
        expect(await write).toBe(2)
    })

    it('a keyboard without them, a mouse and a dongle are left alone', () => {
        const plain = fakeService({ saveMode: 'manual' })
        expect(withSaveMode(plain, true).device).toBeUndefined()
        for (const personality of ['mouse', 'dongle']) {
            const other = fakeService({ saveMode: 'manual' })
            const device = { personality, draft: { set: vi.fn() } }
            Object.assign(other, { device })
            expect(withSaveMode(other, true).device).toBe(device)
        }
    })
})

describe('forwarding', () => {
    it('unrelated members pass through with stable identity', async () => {
        const base = fakeService()
        const svc = withSaveMode(base, false)
        expect(svc.deviceInfo).toBe(base.deviceInfo)
        expect(svc.getKeymap).toBe(svc.getKeymap)
        await svc.getKeymap()
        expect(base.getKeymap).toHaveBeenCalled()
    })
})
