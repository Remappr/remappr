// pattern-check: skip — one bounded poll over the members facade
import type { MembersApi, MemberView } from '@firmware/service'

/** Wait until `member` has left the list. A coordinator accepts the removal
 *  first and drops the member a moment later (it lets the goodbye go out), so a
 *  list read at once still shows it. Gives up quietly: the caller re-lists. */
export async function memberGone(
    api: Pick<MembersApi, 'list'>,
    member: MemberView,
    { tries = 10, everyMs = 200 } = {},
): Promise<void> {
    for (let i = 0; i < tries; i++) {
        await new Promise((r) => setTimeout(r, everyMs))
        const list = await api.list().catch(() => null)
        if (
            list &&
            !list.some((m) => m.uid === member.uid && m.via === member.via)
        )
            return
    }
}
