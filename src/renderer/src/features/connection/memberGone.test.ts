// pattern-check: skip — unit tests for one bounded poll
import { describe, expect, it, vi } from 'vitest'
import type { MemberView } from '@firmware/service'
import { memberGone } from './memberGone'

const M = { uid: 'aa', via: 0 } as MemberView
const OTHER = { uid: 'bb', via: 0 } as MemberView

describe('memberGone', () => {
    it('waits until the removed member is off the list', async () => {
        const list = vi
            .fn<() => Promise<MemberView[]>>()
            .mockResolvedValueOnce([M, OTHER])
            .mockRejectedValueOnce(new Error('busy'))
            .mockResolvedValue([OTHER])
        await memberGone({ list }, M, { everyMs: 0 })
        expect(list).toHaveBeenCalledTimes(3)
    })

    it('gives up on a member that stays', async () => {
        const list = vi.fn(async () => [M])
        await memberGone({ list }, M, { tries: 4, everyMs: 0 })
        expect(list).toHaveBeenCalledTimes(4)
    })
})
