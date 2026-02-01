import { useMemo } from 'react'
import { OrbitControls, Grid, Html } from '@react-three/drei'
import useSWR from 'swr'
import { Station } from './Station'
import { OrderBox } from './OrderBox'

// UTILS & TYPES -------------------------------------------------------------

export interface RawOrder {
    id: string
    woId: string
    status: string // 'P' | 'M' | 'F' | 'S' | 'C'
    currentStep: string
    totalSteps: number
    productId: string
    startDate: string
    dueDate: string
    actualStart?: string
    actualEnd?: string
    efficiency?: number
    operator?: string
}

export interface ProcessedOrder extends RawOrder {
    stateColor: string
    isDelayed: boolean
    progress: number
}

// Response Type
interface ApiResponse {
    orders: RawOrder[]
    availableSteps: string[]
}

const calculateOrderState = (order: RawOrder) => {
    const isDelayed = new Date() > new Date(order.dueDate)
    let stateColor = "#3b82f6" // Default Blue (In Progress)

    switch (order.status) {
        case 'P': stateColor = "#eab308"; break; // Planner (Yellow)
        case 'M': stateColor = "#22c55e"; break; // Material (Green - Ready)
        case 'F': stateColor = "#3b82f6"; break; // Floor (Blue - WIP)
        case 'S': stateColor = "#f97316"; break; // Stopped (Orange)
        case 'C': stateColor = "#10b981"; break; // Complete (Emerald)
    }

    if (isDelayed && order.status !== 'C') {
        stateColor = "#ef4444" // Red (Delayed)
    }

    return {
        stateColor,
        isDelayed,
        progress: (1 / order.totalSteps) * 100 // Estimate
    }
}

// ------------------------------------------------------------------
// DATA FETCHER
// ------------------------------------------------------------------

const fetcher = (path: string) => {
    const apiKey = localStorage.getItem('ipro_twin_api_key')
    const baseUrl = localStorage.getItem('ipro_twin_api_url')

    // Construct full URL if base provided, otherwise use path (proxy)
    const url = baseUrl ? `${baseUrl.replace(/\/$/, '')}${path}` : path

    const headers: HeadersInit = {}
    if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`
    }
    return fetch(url, {
        headers,
        credentials: 'omit' // STRICT MODE: Do not send cookies
    }).then(async r => {
        if (!r.ok) {
            const txt = await r.text()
            throw new Error(`${r.status}: ${txt.slice(0, 50)}`)
        }
        const json = await r.json()
        return {
            orders: Array.isArray(json.orders) ? json.orders : [],
            availableSteps: Array.isArray(json.availableSteps) ? json.availableSteps : []
        }
    })
}

export function FactoryScene() {
    // Poll every 2 seconds
    const { data: apiData, error, isLoading } = useSWR<ApiResponse>('/api/orders/all?status=active', fetcher, {
        refreshInterval: 2000,
        onError: (err) => console.error("SWR Error:", err)
    })

    const ordersData = apiData?.orders || []
    const availableSteps = apiData?.availableSteps || []

    // Compute derived state for all orders
    const orders: ProcessedOrder[] = useMemo(() => ordersData.map(o => ({
        ...o,
        ...calculateOrderState(o)
    })), [ordersData])

    // DYNAMIC LAYOUT ENGINE --------------------------------------------------
    const stationLayout = useMemo(() => {
        const layout: Record<string, { position: readonly [number, number, number], bufferPos: readonly [number, number, number], color: string }> = {}

        // Default colors for dynamic assignment
        const colors = ["#a855f7", "#3b82f6", "#06b6d4", "#22c55e", "#eab308", "#f97316", "#ec4899", "#6366f1", "#14b8a6", "#ef4444"]

        availableSteps.forEach((step, index) => {
            const rowSize = 10 // Stations per row
            const row = Math.floor(index / rowSize)
            const col = index % rowSize

            const x = col * 12 // 12 units spacing
            const z = row * 15 // 15 units row spacing

            layout[step] = {
                position: [x, 0, z],
                bufferPos: [x - 2.5, 0, z],
                color: colors[index % colors.length]
            }
        })
        return layout
    }, [availableSteps])

    // ------------------------------------------------------------------------

    // Read Settings (On mount)
    const showGrid = localStorage.getItem('ipro_twin_show_grid') !== 'false'

    return (
        <>
            {/* Debug Overlay */}
            <Html position={[-10, 10, 0]} style={{ pointerEvents: 'none' }}>
                <div className="bg-black/70 text-white p-4 rounded w-60 font-mono text-xs">
                    <div className="font-bold mb-2 text-yellow-400">STATUS PANEL</div>
                    <div>Status: {error ? '❌ Error' : isLoading ? '⏳ Loading...' : '✅ Active'}</div>
                    {error && <div className="text-red-400 break-words mt-1">{error.message || 'Unknown Error'}</div>}
                    <div>Orders: {orders.length}</div>
                    <div>Product Line: {Object.keys(stationLayout).length} Stations</div>
                </div>
            </Html>

            <ambientLight intensity={0.5} />
            <directionalLight position={[10, 10, 5]} intensity={1} castShadow />

            {/* Floor Grid */}
            {showGrid && (
                <Grid
                    position={[0, -0.01, 0]}
                    args={[200, 200]}
                    cellSize={2}
                    cellThickness={0.5}
                    cellColor="#444"
                    sectionSize={10}
                    sectionThickness={1}
                    sectionColor="#888"
                    fadeDistance={100}
                />
            )}

            {/* Stations */}
            {Object.entries(stationLayout).map(([name, config]) => (
                <Station
                    key={name}
                    position={config.position}
                    name={name}
                    color={config.color}
                />
            ))}

            {/* Active Orders */}
            {(() => {
                const locationCounts: Record<string, number> = {}

                return orders.map((order) => {
                    // Normalize step matching
                    const stepName = order.currentStep
                    const matchKey = Object.keys(stationLayout).find(k => k === stepName || k.toLowerCase() === stepName?.toLowerCase())
                    const stationConfig = matchKey ? stationLayout[matchKey] : null

                    // FALLBACK: If step not found (e.g. unknown status), show as RED BOX in center
                    if (!stationConfig) {
                        const unknownIdx = locationCounts['unknown'] || 0
                        locationCounts['unknown'] = unknownIdx + 1

                        return (
                            <mesh key={order.id} position={[-5, 5 + (unknownIdx * 1.5), -5]}>
                                <boxGeometry args={[1, 1, 1]} />
                                <meshStandardMaterial color="#ef4444" />
                                <Html position={[0, 1.2, 0]} center>
                                    <div className="text-xs bg-red-900/90 text-white px-1 rounded whitespace-nowrap z-50">
                                        ? {order.currentStep}
                                    </div>
                                </Html>
                            </mesh>
                        )
                    }

                    // Determine base position (Machine vs Buffer)
                    const isBuffer = order.status === 'P'
                    const basePos = isBuffer ? stationConfig.bufferPos : stationConfig.position

                    // Track stack count
                    const locKey = `${matchKey}-${isBuffer ? 'BUF' : 'MAC'}`
                    const indexAtLoc = locationCounts[locKey] || 0
                    locationCounts[locKey] = indexAtLoc + 1

                    // Distribute in a Grid pattern (2x2 for tighter stacking)
                    const cols = 2
                    const spacing = 0.8
                    const row = Math.floor(indexAtLoc / cols)
                    const col = indexAtLoc % cols

                    const offsetX = (col - 0.5) * spacing
                    const offsetZ = (row - 0.5) * spacing
                    const layer = Math.floor(indexAtLoc / 4) // Stack up after 4 items
                    const offsetY = layer * 1.0

                    const [x, y, z] = basePos
                    const targetPos = [x + offsetX, y + 1.2 + offsetY, z + offsetZ] as const

                    return (
                        <OrderBox
                            key={order.id}
                            position={targetPos}
                            orderId={order.woId || order.id.slice(0, 4)}
                        />
                    )
                })
            })()}

            {/* Camera Controls: Enabled Pan and adjusted limits */}
            <OrbitControls
                makeDefault
                enablePan={true}
                minDistance={5}
                maxDistance={150}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 2.1}
            />
        </>
    )
}
