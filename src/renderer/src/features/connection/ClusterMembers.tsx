// pattern-check: skip — presentational list + thin facade calls (members.forget,
// members.rekey) behind confirms, shared by the dongle page and the Cluster dialog.
//
// Cluster members and what the app can do to them (device JSON v2 F7, plan
// app-remove-member-factory-reset v0.4): open one, Remove one (CLUSTER.FORGET),
// and per coordinator an Advanced menu with "Forget paired peer" (FORGET of the
// peer id, for a peer that is off) and "Re-key cluster" (CLUSTER.REKEY).
import { JSX, useCallback, useEffect, useState } from 'react'
import { MoreHorizontal, Trash2 } from 'lucide-react'
import { toast } from 'sonner'

import type { MembersApi, MemberView } from '@firmware/service'
import { Button } from '@/ui/button'
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuTrigger,
} from '@/ui/dropdown-menu'
import { useConfirm } from '@/components/ConfirmDialog'
import { NodeIcon } from '@/features/devices/NodeIcon'
import { BatteryIndicator } from '@/features/battery/BatteryIndicator'
import { shownBattery } from '@/features/battery/battery'
import { memberGone } from './memberGone'
import { memberLabel } from './memberLabel'

const errText = (e: unknown): string =>
    e instanceof Error ? e.message : String(e)

const LINK_LABEL: Record<NonNullable<MemberView['link']>, string> = {
    wired: 'Cable',
    esb: '2.4 GHz peer',
    ble: 'Bluetooth peer',
}

type Caps = { rekey: boolean; forget: boolean }

export function ClusterMembers({
    api,
    members,
    coordinators,
    viaLabel,
    onOpen,
    onChanged,
    appKey,
}: {
    api: MembersApi
    members: MemberView[]
    /** The coordinators to offer the Advanced menu for (0 = this device). */
    coordinators: number[]
    /** The name of the coordinator a member hangs off. */
    viaLabel: (via: number) => string
    onOpen: (m: MemberView) => void
    /** Re-list after a change. */
    onChanged: () => Promise<void>
    /** App mode (F7, plan app-cluster-key-push K2): the attached coordinator's
     *  key is the app's to make. A removal then writes a new key, and Re-key
     *  writes one instead of CLUSTER.REKEY (a device-made key only). */
    appKey?: () => Promise<void>
}): JSX.Element | null {
    const { confirm, dialog } = useConfirm()
    const [caps, setCaps] = useState<Record<number, Caps>>({})
    const coordKey = coordinators.join()

    useEffect(() => {
        let cancelled = false
        void Promise.all(
            coordinators.map((via) =>
                api
                    .capabilities(via)
                    .catch((): Caps => ({ rekey: false, forget: false }))
                    .then((c) => [via, c] as const),
            ),
        ).then((all) => {
            if (!cancelled) setCaps(Object.fromEntries(all))
        })
        return (): void => {
            cancelled = true
        }
        // coordKey stands in for the array (a new array each render).
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [api, coordKey])

    const run = useCallback(
        async (done: string, fail: string, act: () => Promise<void>) => {
            try {
                await act()
                toast.success(done)
            } catch (e) {
                toast.error(fail, { description: errText(e) })
            }
            await onChanged()
        },
        [onChanged],
    )

    // App mode: the removal stands, then the coordinator gets a new key.
    const withNewKey = useCallback(
        async (act: () => Promise<void>, via: number): Promise<void> => {
            await act()
            if (appKey && via === 0) await appKey()
        },
        [appKey],
    )

    const handleRemove = useCallback(
        async (m: MemberView): Promise<void> => {
            const label = memberLabel(m)
            const ok = await confirm({
                title: `Remove ${label}?`,
                description:
                    'It leaves the cluster and forgets its cluster settings; it has to pair again to come back. The cluster gets a new key.',
                confirmLabel: 'Remove',
                destructive: true,
            })
            if (!ok) return
            await run(`Removed ${label}`, 'Failed to remove member', () =>
                withNewKey(async () => {
                    await api.forget(m.shortId, m.via)
                    await memberGone(api, m)
                }, m.via),
            )
        },
        [api, confirm, run, withNewKey],
    )

    const handleForgetPeer = useCallback(
        async (via: number): Promise<void> => {
            const ok = await confirm({
                title: 'Forget the paired peer?',
                description:
                    'The coordinator drops its bond with its peer half, even if that half is off. The peer has to pair again to come back. The cluster gets a new key.',
                confirmLabel: 'Forget peer',
                destructive: true,
            })
            if (!ok) return
            await run('Peer forgotten', 'Failed to forget the peer', () =>
                withNewKey(async () => {
                    await api.forgetPeer(via)
                    // Listed only while it is on.
                    const peer = members.find(
                        (m) =>
                            m.via === via &&
                            (m.link === 'esb' || m.link === 'ble'),
                    )
                    if (peer) await memberGone(api, peer)
                }, via),
            )
        },
        [api, confirm, members, run, withNewKey],
    )

    const handleRekey = useCallback(
        async (via: number): Promise<void> => {
            const ok = await confirm({
                title: 'Re-key the cluster?',
                description:
                    'The coordinator makes a new cluster key and sends it to its members. A member that is off gets it when it reconnects; one plugged in by cable asks for it again.',
                confirmLabel: 'Re-key',
            })
            if (!ok) return
            await run('Cluster re-keyed', 'Failed to re-key the cluster', () =>
                appKey && via === 0 ? appKey() : api.rekey(via),
            )
        },
        [api, confirm, run, appKey],
    )

    const advanced = coordinators.filter(
        (via) => caps[via]?.forget || caps[via]?.rekey || (appKey && via === 0),
    )
    if (members.length === 0 && advanced.length === 0) return null

    return (
        <>
            <div className="mt-6 mb-3 flex items-center gap-2">
                <h2 className="eyebrow font-medium">Cluster members</h2>
                {advanced.map((via) => (
                    <DropdownMenu key={via}>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="sm"
                                className="ml-auto text-muted-foreground"
                            >
                                <MoreHorizontal className="mr-1 size-4" />
                                Advanced
                                {coordinators.length > 1
                                    ? ` · ${viaLabel(via)}`
                                    : ''}
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end">
                            <DropdownMenuLabel className="eyebrow">
                                {viaLabel(via)}
                            </DropdownMenuLabel>
                            {caps[via]?.forget && (
                                <DropdownMenuItem
                                    onSelect={() => void handleForgetPeer(via)}
                                >
                                    Forget paired peer…
                                </DropdownMenuItem>
                            )}
                            {(caps[via]?.rekey || (appKey && via === 0)) && (
                                <DropdownMenuItem
                                    onSelect={() => void handleRekey(via)}
                                >
                                    Re-key cluster…
                                </DropdownMenuItem>
                            )}
                        </DropdownMenuContent>
                    </DropdownMenu>
                ))}
            </div>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                {members.map((m) => {
                    // Ruling F-a: a cabled member is refused while plugged in.
                    const wired = m.link === 'wired'
                    return (
                        <div
                            key={m.uid}
                            className="flex items-center gap-1 rounded-lg border border-border bg-card pr-1.5 transition-colors hover:border-foreground/30"
                        >
                            <button
                                type="button"
                                onClick={() => onOpen(m)}
                                className="flex min-w-0 flex-1 items-center gap-3 rounded-l-lg px-3.5 py-3 text-left transition-colors hover:bg-accent"
                            >
                                <NodeIcon
                                    kind={m.kind}
                                    className="size-5 shrink-0 text-muted-foreground"
                                />
                                <div className="min-w-0 flex-1">
                                    <div className="flex items-center gap-1.5">
                                        <span className="truncate text-sm font-semibold">
                                            {memberLabel(m)}
                                        </span>
                                        {m.battery && (
                                            <BatteryIndicator
                                                battery={shownBattery(
                                                    m.battery,
                                                )}
                                                className="ml-auto"
                                            />
                                        )}
                                    </div>
                                    <div className="text-caption text-muted-foreground">
                                        {m.link
                                            ? `${LINK_LABEL[m.link]} · `
                                            : ''}
                                        via {viaLabel(m.via)}
                                        {' · '}v{m.firmwareVersion}
                                    </div>
                                </div>
                            </button>
                            {m.forgettable && (
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    disabled={wired}
                                    className="size-8 shrink-0 text-muted-foreground hover:text-destructive disabled:cursor-not-allowed disabled:opacity-50"
                                    title={
                                        wired
                                            ? 'Unplug its cable to remove it, then use Advanced → Re-key cluster'
                                            : 'Remove member'
                                    }
                                    onClick={() => void handleRemove(m)}
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            )}
                        </div>
                    )
                })}
            </div>
            {dialog}
        </>
    )
}
