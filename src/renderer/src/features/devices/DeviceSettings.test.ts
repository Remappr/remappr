// pattern-check: skip — static renders of the settings panel over fake services
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import type { ConfigDevice } from '@firmware/config'
import type { KeyboardService } from '@firmware/service'

import { FEATURE_PROBES } from '@/features/firmware/useFeatureAvailable'
import { DeviceSettingsPanel } from './DeviceSettings'

const DOC: ConfigDevice = {
    schemaVersion: 1,
    kind: 'remappr.device',
    meta: { name: 'K' },
    personality: 'keyboard',
    mouse: { cpi: 1600 },
}

const pending = (): Promise<never> => new Promise(() => undefined)

function service(o: {
    kind?: 'keyboard' | 'mouse' | 'joystick' | 'dongle'
    pointer?: boolean
    gamepad?: boolean
    readOnly?: boolean
}): KeyboardService {
    const writable = !o.readOnly
    const kind = o.kind ?? 'keyboard'
    return {
        kind,
        deviceInfo: { name: 'K' },
        capabilities: { power: { battery: true } },
        ...(o.pointer || o.gamepad
            ? {
                  device: {
                      personality: kind,
                      writable,
                      read: pending,
                      ...(writable
                          ? {
                                draft: {
                                    get: () => DOC,
                                    set: () => undefined,
                                    onChanged: () => () => undefined,
                                },
                            }
                          : {}),
                  },
              }
            : {}),
        ...(o.pointer
            ? {
                  motion: { writable, getConfig: pending },
                  reportRate: { writable, get: pending },
              }
            : {}),
        ...(o.gamepad
            ? {
                  joystick: {
                      writable,
                      getConfig: pending,
                      getState: pending,
                      sticks: () => [],
                  },
              }
            : {}),
    } as unknown as KeyboardService
}

const html = (s: KeyboardService): string =>
    renderToStaticMarkup(createElement(DeviceSettingsPanel, { service: s }))

describe('device settings of a keyboard', () => {
    it.each([
        ['plain', {}, false, false],
        ['pointer only', { pointer: true }, true, false],
        ['gamepad only', { gamepad: true }, false, true],
        ['both', { pointer: true, gamepad: true }, true, true],
        [
            'both, read-only',
            { pointer: true, gamepad: true, readOnly: true },
            true,
            true,
        ],
    ] as const)('%s', (_name, opts, pointer, gamepad) => {
        const s = service(opts)
        const out = html(s)
        expect(!!FEATURE_PROBES.deviceSettings(s)).toBe(pointer || gamepad)
        expect(out.includes('Pointer settings')).toBe(pointer)
        expect(out.includes('Report rate')).toBe(pointer)
        expect(out.includes('Gamepad settings')).toBe(gamepad)
        // It has dialogs of its own for these.
        expect(out).not.toContain('2.4 GHz link')
        expect(out).not.toContain('Power')
    })

    it('offers no change on a read-only view', () => {
        const s = service({ pointer: true, gamepad: true, readOnly: true })
        const out = html(s)
        expect(out).toContain('Connect the keyboard over USB')
        expect(out).not.toContain('Changes are staged')
        // The Live section's radios sit in an aria-disabled group instead.
        const live = (out.match(/<(button|input)[^>]*>/g) ?? []).filter(
            (tag) => !/disabled=""|role="radio"/.test(tag),
        )
        expect(live).toEqual([])
    })

    it('a mouse and a joystick keep their panels and get no keymap tool', () => {
        const mouse = service({ kind: 'mouse', pointer: true })
        expect(html(mouse)).toContain('2.4 GHz link')
        expect(html(mouse)).not.toContain('Pointer settings')
        expect(FEATURE_PROBES.deviceSettings(mouse)).toBe(false)
        const joystick = service({ kind: 'joystick', gamepad: true })
        expect(html(joystick)).toContain('Calibration')
        expect(html(joystick)).not.toContain('Gamepad settings')
        expect(FEATURE_PROBES.deviceSettings(joystick)).toBe(false)
        const dongle = service({ kind: 'dongle' })
        expect(html(dongle)).toBe('')
        expect(FEATURE_PROBES.deviceSettings(dongle)).toBe(false)
    })
})
