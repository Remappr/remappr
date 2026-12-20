// pattern-check: skip — tab panel wiring the shared ClusterMembers list to the
// attached coordinator (the dongle page shows the same list for its nodes).
//
// The Cluster dialog's Members tab: the members of the coordinator plugged in
// here (plan app-remove-member-factory-reset v0.4, ruling Q2), with Remove and
// the Advanced menu. Re-listed when the tab opens and after each change.
import { JSX, useCallback, useEffect, useState } from 'react'

import type { MemberView } from '@firmware/service'
import useConnectionStore from '@/stores/connectionStore'
import { Modal } from '@/ui/modal'
import { ClusterMembers } from '@/features/connection/ClusterMembers'
import type { PanelFrame } from './clusterFrame'

interface Props {
    opened: boolean
    onClose: () => void
    /** The dialog chrome; the merged Cluster dialog passes a tab frame. */
    frame?: PanelFrame
}

export function ClusterMembersPanel({
    opened,
    onClose,
    frame: Frame = Modal,
}: Props): JSX.Element {
    const service = useConnectionStore((s) => s.service)
    const api = service?.members
    const openMember = useConnectionStore((s) => s.openMember)
    const [members, setMembers] = useState<MemberView[]>([])
    // F7 app mode: this coordinator's key is the app's to write.
    const [appKey, setAppKey] = useState(false)

    useEffect(() => {
        let cancelled = false
        void (service?.clusterKeyStatus?.() ?? Promise.resolve(null))
            .catch(() => null)
            .then((s) => {
                if (!cancelled)
                    setAppKey(
                        !!(
                            s?.appMakes &&
                            s.coordinator &&
                            service?.rotateClusterKey
                        ),
                    )
            })
        return (): void => {
            cancelled = true
        }
    }, [service])

    const relist = useCallback(
        (): Promise<void> =>
            api
                ? api
                      .list()
                      .then(setMembers)
                      .catch((e: unknown) =>
                          console.warn('Failed to list cluster members', e),
                      )
                : Promise.resolve(),
        [api],
    )

    useEffect(() => {
        if (opened) void relist()
    }, [opened, relist])

    return (
        <Frame
            opened={opened}
            onClose={onClose}
            title="Members"
            subtitle="The devices in this device's cluster. Remove one to take it out and give the rest a new key."
            showFooter={false}
        >
            {api && (
                <ClusterMembers
                    api={api}
                    members={members}
                    coordinators={[0]}
                    viaLabel={() => 'this device'}
                    onOpen={(m) => {
                        onClose()
                        void openMember(m)
                    }}
                    onChanged={relist}
                    {...(appKey && service?.rotateClusterKey
                        ? { appKey: () => service.rotateClusterKey!() }
                        : {})}
                />
            )}
            {members.length === 0 && (
                <p className="px-2 text-caption text-muted-foreground">
                    No members are connected.
                </p>
            )}
        </Frame>
    )
}
