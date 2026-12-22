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
    it('gives a keyless app-mode coordinator with members a key', async () => {
        const { svc, rotateClusterKey } = fake(KEYLESS)
        expect(await secureNewCluster(svc)).toBe(true)
        expect(rotateClusterKey).toHaveBeenCalledTimes(1)
    })

    it('leaves a device that needs no key alone, for good', async () => {
        for (const s of [
            null,
            { ...KEYLESS, appMakes: false },
            { ...KEYLESS, held: true },
        ]) {
            const { svc, rotateClusterKey } = fake(s)
            expect(await secureNewCluster(svc)).toBe(true)
            expect(rotateClusterKey).not.toHaveBeenCalled()
        }
    })

    it('asks again while there is no member or another coordinator', async () => {
        for (const s of [
            { ...KEYLESS, coordinator: false },
            { ...KEYLESS, nodes: 1 },
        ]) {
            const { svc, rotateClusterKey } = fake(s)
            expect(await secureNewCluster(svc)).toBe(false)
            expect(rotateClusterKey).not.toHaveBeenCalled()
        }
    })
})
