// pattern-check: skip — unit tests for a pure-ish decision helper
import { describe, expect, it, vi } from 'vitest'
import type { ClusterKeyStatus, KeyboardService } from '@firmware/service'
import { secureNewCluster } from './use-cluster-key-guard'

const fake = (
    status: ClusterKeyStatus | null,
): { svc: KeyboardService; rotateClusterKey: ReturnType<typeof vi.fn> } => {
    const rotateClusterKey = vi.fn(async () => {})
    const svc = {
        rotateClusterKey,
        clusterKeyStatus: async () => status,
    } as unknown as KeyboardService
    return { svc, rotateClusterKey }
}

const KEYLESS: ClusterKeyStatus = {
    appMakes: true,
    held: false,
    coordinator: true,
    nodes: 2,
}

describe('secureNewCluster (F7 app mode, ruling K2)', () => {
    it('gives a keyless app-mode coordinator with members a key, once', async () => {
        const { svc, rotateClusterKey } = fake(KEYLESS)
        await secureNewCluster(svc)
        await secureNewCluster(svc)
        expect(rotateClusterKey).toHaveBeenCalledTimes(1)
    })

    it('leaves every other device alone', async () => {
        for (const s of [
            null,
            { ...KEYLESS, appMakes: false },
            { ...KEYLESS, held: true },
            { ...KEYLESS, coordinator: false },
            { ...KEYLESS, nodes: 1 },
        ]) {
            const { svc, rotateClusterKey } = fake(s)
            await secureNewCluster(svc)
            expect(rotateClusterKey).not.toHaveBeenCalled()
        }
    })
})
