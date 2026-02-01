import { useMemo } from 'react'
import { OrbitControls, Grid, Html, Line } from '@react-three/drei'
import useSWR from 'swr'
import { Station } from './Station'
import { OrderBox } from './OrderBox'

// UTILS & TYPES -------------------------------------------------------------

export interface RawOrder {
    id: string
    woId: string
    status: string // 'P' | 'M' | 'F' | 'S' | 'C'
    currentStep: string // derived property or from API
    totalSteps: number
    productId: string
    startDate: string
    dueDate: string
    actualStart?: string
    actualEnd?: string
    efficiency?: number
    operator?: string
    // Added fields
    steps?: string[]
    data?: Record<string, string>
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
    // 1. Determine Current Step & Status
    let currentStep = order.steps?.[0] || 'Unknown' // Default to first step
    let status = 'WIP' // Default status

    if (order.steps && order.data) {
        // Iterate steps in order to find where the order currently is
        for (const step of order.steps) {
            const val = order.data[step]

            // value exists?
            if (val) {
                if (val === 'P') {
                    // Planned/Buffer at this step
                    currentStep = step
                    status = 'P'
                    break
                }
                // If it has a date/value (e.g. "12-Jan"), it is completed at this step.
                // Continue to next step loop to see if *that* one is the active one.
                // If this is the last step and it has a value, order is 'C' (Complete)
                // But usually we want to find the *first* empty or 'P' step.
            } else {
                // Empty value means "WIP" or "Waiting" at this step
                // This is our active step
                currentStep = step
                status = 'F' // Floor/WIP
                break
            }
        }
    }

    const isDelayed = order.dueDate ? new Date() > new Date(order.dueDate) : false
    let stateColor = "#3b82f6" // Default Blue (In Progress)

    switch (status) {
        case 'P': stateColor = "#eab308"; break; // Planner (Yellow)
        case 'M': stateColor = "#22c55e"; break; // Material (Green - Ready)
        case 'F': stateColor = "#3b82f6"; break; // Floor (Blue - WIP)
        case 'S': stateColor = "#f97316"; break; // Stopped (Orange)
        case 'C': stateColor = "#10b981"; break; // Complete (Emerald)
    }

    if (isDelayed && status !== 'C') {
        stateColor = "#ef4444" // Red (Delayed)
    }

    return {
        currentStep,
        status,
        stateColor,
        isDelayed,
        progress: (1 / (order.totalSteps || order.steps?.length || 1)) * 100 // Estimate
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

// Dynamic Flow Line Component
function ProcessFlow({ steps, layout }: { steps: string[], layout: Record<string, { position: readonly [number, number, number] }> }) {
    const points = useMemo(() => {
        const ptrs: [number, number, number][] = []
        if (steps.length < 2) return ptrs

        for (let i = 0; i < steps.length - 1; i++) {
            const curr = layout[steps[i]]?.position
            const next = layout[steps[i + 1]]?.position

            if (!curr || !next) continue

            // Start point (lifted slightly)
            const p1 = [curr[0], 0.5, curr[2]] as const
            const p2 = [next[0], 0.5, next[2]] as const

            ptrs.push(p1 as [number, number, number])

            // Smart Routing
            if (p1[2] !== p2[2]) {
                // Row Change (Zig-Zag)
                // 1. Go Right (out of station)
                ptrs.push([p1[0] + 5, 0.5, p1[2]])
                // 2. Go Down (halfway to next row)
                const midZ = (p1[2] + p2[2]) / 2
                ptrs.push([p1[0] + 5, 0.5, midZ])
                // 3. Go Left (to align with next station start) - simplified to just cross
                ptrs.push([p2[0] - 5, 0.5, midZ])
                // 4. Go Down (to next row)
                ptrs.push([p2[0] - 5, 0.5, p2[2]])
                // 5. Go Right (into next station)
                ptrs.push(p2 as [number, number, number])
            } else {
                // Straight line
                ptrs.push(p2 as [number, number, number])
            }
        }
        return ptrs
    }, [steps, layout])

    if (points.length === 0) return null

    return (
        <Line
            points={points}
            color="#fbbf24"
            lineWidth={3}
            dashed
            dashScale={1}
            dashSize={2}
            gapSize={1}
            opacity={0.6}
            transparent
        />
    )
}

export function FactoryScene() {
    // Poll every 2 seconds
    const { data: apiData, error, isLoading } = useSWR<ApiResponse>('/api/orders/all?status=active', fetcher, {
        refreshInterval: 2000,
        onError: (err) => console.error("SWR Error:", err)
    })

    // Memoize extracted data (prevents dependency warnings)
    const ordersData = useMemo(() => apiData?.orders || [], [apiData])
    const availableSteps = useMemo(() => apiData?.availableSteps || [], [apiData])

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

            {/* Dynamic Process Flow Lines */}
            <ProcessFlow steps={availableSteps} layout={stationLayout} />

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

            {/* Camera Controls: Swapped to Map-Style (Left=Pan, Right=Rotate) */}
            <OrbitControls
                makeDefault
                enablePan={true}
                enableRotate={true}
                enableZoom={true}
                mouseButtons={{
                    LEFT: 2, // THREE.MOUSE.PAN
                    MIDDLE: 1, // THREE.MOUSE.DOLLY
                    RIGHT: 0 // THREE.MOUSE.ROTATE
                }}
                minDistance={5}
                maxDistance={150}
                minPolarAngle={0}
                maxPolarAngle={Math.PI / 2.1}
            />
        </>
    )
}
