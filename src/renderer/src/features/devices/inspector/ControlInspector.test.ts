import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { demoCatalog } from '@firmware/clients/mock/devices/catalog'
import { defaultBinding } from '@firmware/devices/defaults'
import { control } from '@firmware/devices/stockLayouts'
import { indexCatalog, summarizeBinding } from '@/lib/devices/bindingSummary'
import { ControlInspector } from './ControlInspector'

const knob = control('e0', 'Knob', 'encoder', 'knob', [0, 0, 1, 1])
// The demo catalog declares `press`; a knob here has no key to edit.
const index = indexCatalog(demoCatalog('macropad'))
const binding = defaultBinding('encoder', index.catalog)

describe('encoder control', () => {
    it('offers both turns and no Press', () => {
        const html = renderToStaticMarkup(
            createElement(ControlInspector, {
                control: knob,
                binding,
                index,
                form: 'macropad',
                editable: true,
                live: false,
                analog: undefined,
                onPatch: () => {},
                onPick: () => {},
            }),
        )
        expect(html).toContain('Clockwise')
        expect(html).toContain('Counter-CW')
        expect(html).not.toContain('Press')
        expect(summarizeBinding(knob, binding, index).sub).toBeUndefined()
    })
})
