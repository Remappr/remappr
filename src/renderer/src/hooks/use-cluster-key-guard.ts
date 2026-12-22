// pattern-check: skip — thin store-subscription hook over two client facades
// (clusterKeyStatus, rotateClusterKey); no abstraction.
//
// Device JSON v2 F7 app mode (plan app-cluster-key-push, ruling K2): a
// coordinator whose key the app makes, with members and no key yet, gets one
// as soon as the app sees both. The coordinator hands it to its members; the
// app keeps no copy (K3). A member can join long after the connect, so the check
// repeats until it is settled.
import { useEffect } from 'react'
import { toast } from 'sonner'

import type { KeyboardService } from '@firmware/service'
import useConnectionStore from '@/stores/connectionStore'

const CHECK_MS = 5000

/** Give the cluster its key if it needs one. True once there is nothing left to
 *  do for this device; false = ask again later (no member yet, or not the
 *  coordinator now). */
export async function secureNewCluster(
    service: KeyboardService,
): Promise<boolean> {
    if (!service.rotateClusterKey || !service.clusterKeyStatus) return true
    const status = await service.clusterKeyStatus().catch(() => null)
    if (!status?.appMakes || status.held) return true
    if (!status.coordinator || status.nodes < 2) return false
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
    return true
}

export function useClusterKeyGuard(): void {
    // A device plugged in, not a node or member opened through it.
    const service = useConnectionStore((s) =>
        s.parentService ? null : s.service,
    )
    useEffect(() => {
        if (!service) return
        let timer: ReturnType<typeof setTimeout> | undefined
        let live = true
        const check = async (): Promise<void> => {
            const settled = await secureNewCluster(service)
            if (live && !settled)
                timer = setTimeout(() => void check(), CHECK_MS)
        }
        void check()
        return () => {
            live = false
            clearTimeout(timer)
        }
    }, [service])
}
