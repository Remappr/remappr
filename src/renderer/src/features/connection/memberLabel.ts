import type { MemberView } from '@firmware/service'

/** A member's name: what it is and its cluster short-id. */
export function memberLabel(m: MemberView): string {
    const kind = m.kind ? m.kind[0].toUpperCase() + m.kind.slice(1) : 'Member'
    return `${kind} 0x${m.shortId.toString(16).padStart(4, '0')}`
}
