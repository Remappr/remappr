// pattern-check: skip — thin store-subscription hook over two client facades
// (clusterKeyStatus, rotateClusterKey); no abstraction.
//
// Device JSON v2 F7 app mode (plan app-cluster-key-push, ruling K2): a
// coordinator whose key the app makes, with members and no key yet, gets one
// the first time it connects. The coordinator hands it to its members; the
// app keeps no copy (K3).
import { useEffect } from 'react'
import { toast } from 'sonner'

import type { KeyboardService } from '@firmware/service'
import useConnectionStore from '@/stores/connectionStore'

const checked = new WeakSet<KeyboardService>()

export async function secureNewCluster(
    service: KeyboardService,
): Promise<void> {
    if (
        checked.has(service) ||
        !service.rotateClusterKey ||
        !service.clusterKeyStatus
    )
        return
    checked.add(service)
    const status = await service.clusterKeyStatus().catch(() => null)
    if (
        !status?.appMakes ||
        !status.coordinator ||
        status.held ||
        status.nodes < 2
    )
        return
    try {
        await service.rotateClusterKey()
        toast.success('Cluster secured', {
            description:
                'The coordinator got a new cluster key and passes it to its members.',
        })
    } catch (e) {
        toast.error('The cluster key was not set', {
            description: e instanceof Error ? e.message : String(e),
        })
    }
}

export function useClusterKeyGuard(): void {
    useEffect(
        () =>
            useConnectionStore.subscribe((state, prev) => {
                // A device plugged in, not a node or member opened through it.
                if (
                    state.service &&
                    state.service !== prev.service &&
                    !state.parentService
                ) {
                    void secureNewCluster(state.service)
                }
            }),
        [],
    )
}
