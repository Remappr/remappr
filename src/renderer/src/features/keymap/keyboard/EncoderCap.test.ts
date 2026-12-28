import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import { EncoderCap } from './EncoderCap'

const side = { text: '', category: 'trans' as const }

describe('a knob on a keymap position', () => {
    it("has its centre be that key's hit zone", () => {
        const html = renderToStaticMarkup(
            createElement(EncoderCap, {
                knob: { slot: 0, cw: side, ccw: side },
                width: 1,
                height: 1,
                oneU: 56,
                selectedDir: null,
                capStyle: 'flat',
                colorMode: 'vivid',
                keyDisplayMode: 'displayName',
                pressIdx: 3,
            }),
        )
        expect(html).toContain('data-key="true" data-idx="3"')
    })
})
