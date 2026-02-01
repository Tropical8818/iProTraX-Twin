import { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import { OrbitControls, Grid, Html, Line as ReactLine } from '@react-three/drei'
import * as THREE from 'three'
import useSWR from 'swr'
import { Station } from './Station'
import { OrderBox } from './OrderBox'

// Station Config (Mapped to Real Steps found in production)
const STATIONS: Record<string, { position: readonly [number, number, number], bufferPos: readonly [number, number, number], color: string }> = {
    "Release date": { position: [0, 0, 0], bufferPos: [-2, 0, 0], color: "#9ca3af" }, // Grey (Planning)
    "Step 1": { position: [10, 0, 0], bufferPos: [8, 0, 0], color: "#a855f7" }, // Purple
    "Step 2": { position: [20, 0, 0], bufferPos: [18, 0, 0], color: "#3b82f6" }, // Blue
    "Step 3": { position: [30, 0, 0], bufferPos: [28, 0, 0], color: "#06b6d4" }, // Cyan
    "Step 4": { position: [40, 0, 0], bufferPos: [38, 0, 0], color: "#22c55e" }, // Green

    "Step 5": { position: [0, 0, 10], bufferPos: [-2, 0, 10], color: "#eab308" }, // Yellow (Row 2)
    "Step 6": { position: [10, 0, 10], bufferPos: [8, 0, 10], color: "#f97316" }, // Orange
    "Step 7": { position: [20, 0, 10], bufferPos: [18, 0, 10], color: "#ec4899" }, // Pink
    "Step 8": { position: [30, 0, 10], bufferPos: [28, 0, 10], color: "#6366f1" }, // Indigo
    "Step 9": { position: [40, 0, 10], bufferPos: [38, 0, 10], color: "#14b8a6" }, // Teal

    "Step 10": { position: [0, 0, 20], bufferPos: [-2, 0, 20], color: "#84cc16" }, // Lime (Row 3)
    "Receipt": { position: [10, 0, 20], bufferPos: [8, 0, 20], color: "#ef4444" }, // Red (End)
}

// Logical Sequence of steps for the flow line
const SEQUENCE = [
    "Release date", "Step 1", "Step 2", "Step 3", "Step 4",
    "Step 5", "Step 6", "Step 7", "Step 8", "Step 9",
    "Step 10", "Receipt"
]

// Custom interface to assert dashOffset exists on the material
interface FlowMaterial extends THREE.Material {
    dashOffset: number
}

// Animated Flow Line Component
function ProcessFlow() {
    const materialRef = useRef<FlowMaterial>(null)

    // Create Orthogonal (Manhattan) points
    const points = useMemo(() => {
        const ptrs: THREE.Vector3[] = []

        for (let i = 0; i < SEQUENCE.length - 1; i++) {
            const current = STATIONS[SEQUENCE[i]].position
            const next = STATIONS[SEQUENCE[i + 1]].position

            const start = new THREE.Vector3(current[0], 0.5, current[2])
            const end = new THREE.Vector3(next[0], 0.5, next[2])

            ptrs.push(start)

            // Check for "Row Jump" (Large negative X change implies new row)
            // e.g. Step 4 (x=40) -> Step 5 (x=0)
            if (next[0] < current[0]) {
                const midZ = (start.z + end.z) / 2
                // Go Right out of the lane
                ptrs.push(new THREE.Vector3(start.x + 4, 0.5, start.z))
                // Go Down to mid-aisle
                ptrs.push(new THREE.Vector3(start.x + 4, 0.5, midZ))
                // Go Left across the factory
                ptrs.push(new THREE.Vector3(end.x - 4, 0.5, midZ))
                // Go Down to new row Z
                ptrs.push(new THREE.Vector3(end.x - 4, 0.5, end.z))
                // Go Right into station
                ptrs.push(new THREE.Vector3(end.x, 0.5, end.z))
            } else {
                // Simple intra-row connection (Straight line)
                // Just let line connect point to point? 
                // Since Z is same, it IS straight.
                // But if Z is different but X increases (unlikely in this grid), handle it?
                // For this grid, intra-row is always straight X-axis.
            }
            // Note: The loop adds 'start' and intermediates. 'end' is added as 'start' of next iter
            // except for the very last point.
        }

        // Add final point
        const last = STATIONS[SEQUENCE[SEQUENCE.length - 1]].position
        ptrs.push(new THREE.Vector3(last[0], 0.5, last[2]))

        return ptrs
    }, [])

    useFrame((_, delta) => {
        if (materialRef.current) {
            // Animate dash offset to simulate flow
            materialRef.current.dashOffset -= delta * 5
        }
    })

    // Use <Line> instead of CatmullRom for straight segments
    return (
        <ReactLine
            points={points}       // Array of Vector3
            color="#fbbf24"
            lineWidth={3}
            dashed
            dashScale={1}
            dashSize={2}
            gapSize={1}
            onUpdate={(line: THREE.Object3D) => {
                // drei Line renders a Line2 (Mesh)
                if (line && line instanceof THREE.Mesh && line.material) {
                    materialRef.current = line.material as FlowMaterial
                }
            }}
        />
    )
}

// Raw Order from API
interface RawOrder {
    id: string
    woId: string
    productName: string
    data: Record<string, string>
    steps: string[]
    updatedAt: string
}

// Processed Order with visual state
interface ProcessedOrder extends RawOrder {
    currentStep: string
    status: 'WIP' | 'P' | 'DONE' | 'Unknown'
}

// Helper to determine current step and status from raw data
function calculateOrderState(order: RawOrder): { currentStep: string, status: ProcessedOrder['status'] } {
    // 1. Find the first step that is NOT completed
    // Completed = Has a value that is not 'P'
    // Buffer = Has value 'P'
    // WIP = Empty value (this is the one we are working on)

    let currentStep = order.steps[0] || 'Unknown'
    let status: ProcessedOrder['status'] = 'WIP'

    for (const step of order.steps) {
        const value = order.data[step]

        // If 'P', it's in Buffer (Planned/Paused) at this step
        if (value === 'P') {
            currentStep = step
            status = 'P'
            break
        }

        // If it has ANY other value, it's considered "Done" or "Passed"
        // (Date, 'S' skipped, etc.) -> Move to next step
        if (value) {
            continue
        }

        // If value is empty/falsy, this is the current active step
        currentStep = step
        status = 'WIP'
        break
    }

    return { currentStep, status }
}

const fetcher = (path: string) => {
    const apiKey = localStorage.getItem('ipro_twin_api_key')
    const baseUrl = localStorage.getItem('ipro_twin_api_url')

    // console.log("[Twin] Using API Key:", apiKey ? apiKey.slice(0, 10) + '...' : 'NONE')

    // Construct full URL if base provided, otherwise use path (proxy)
    const url = baseUrl ? `${baseUrl.replace(/\/$/, '')}${path}` : path

    const headers: HeadersInit = {}
    if (apiKey) {
        headers['Authorization'] = `Bearer ${apiKey}`
    }
    return fetch(url, {
        headers,
        credentials: 'omit' // STRICT MODE: Do not send cookies (prevents "Ghost Login" via localhost cookies)
    }).then(async r => {
        if (!r.ok) {
            const txt = await r.text()
            throw new Error(`${r.status}: ${txt.slice(0, 50)}`)
        }
        const json = await r.json()
        return Array.isArray(json.orders) ? json.orders : []
    })
}

export function FactoryScene() {
    // Poll every 2 seconds
    const { data: rawOrders, error, isLoading } = useSWR<RawOrder[]>('/api/orders/all?status=active', fetcher, {
        refreshInterval: 2000,
        onError: (err) => console.error("SWR Error:", err)
    })

    // Compute derived state for all orders
    const orders: ProcessedOrder[] = rawOrders ? rawOrders.map(o => ({
        ...o,
        ...calculateOrderState(o)
    })) : []

    // Get unique steps for debug
    const uniqueSteps = [...new Set(orders.map(o => o.currentStep))]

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
                </div>
            </Html>

            <ambientLight intensity={0.5} />
            <directionalLight position={[10, 10, 5]} intensity={1} castShadow />

            {/* Floor Grid */}
            {showGrid && (
                <Grid
                    position={[0, -0.01, 0]}
                    args={[100, 100]}
                    cellSize={1}
                    cellThickness={0.5}
                    cellColor="#6f6f6f"
                    sectionSize={5}
                    sectionThickness={1}
                    sectionColor="#9d4b4b"
                    fadeDistance={50}
                />
            )}

            {/* FLOW LINES */}
            <ProcessFlow />

            {/* Stations */}
            {Object.entries(STATIONS).map(([name, config]) => (
                <Station
                    key={name}
                    position={config.position}
                    name={name}
                    color={config.color}
                />
            ))}

            {/* Active Orders */}
            {(() => {
                // Group orders by their visual location key (Station + Status)
                // This allows us to calculate an index for each order at the same spot to distribute them
                const locationCounts: Record<string, number> = {}

                return orders.map((order) => {
                    // Case-insensitive matching
                    const stepKey = Object.keys(STATIONS).find(k => k.toLowerCase() === order.currentStep?.toLowerCase())
                    const stationConfig = stepKey ? STATIONS[stepKey] : null

                    // FALLBACK: If step not found, show as RED BOX in center
                    if (!stationConfig) {
                        return (
                            <mesh key={order.id} position={[0, 5 + (uniqueSteps.indexOf(order.currentStep) * 1.5), 0]}>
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

                    // Create a unique key for this location to track count
                    const locKey = `${stepKey}-${isBuffer ? 'BUF' : 'MAC'}`
                    const indexAtLoc = locationCounts[locKey] || 0
                    locationCounts[locKey] = indexAtLoc + 1

                    // Distribute in a 3x3 Grid pattern
                    // col = index % 3, row = floor(index / 3)
                    const cols = 3
                    const spacing = 0.6 // Space between small boxes
                    const row = Math.floor(indexAtLoc / cols)
                    const col = indexAtLoc % cols

                    // Center the grid around the station center
                    const offsetX = (col - 1) * spacing
                    const offsetZ = (row - 1) * spacing

                    // Stack height increases slightly every 9 items (layers)
                    const layer = Math.floor(indexAtLoc / 9)
                    const offsetY = layer * 0.8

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

            <OrbitControls makeDefault minPolarAngle={0} maxPolarAngle={Math.PI / 2.1} />
        </>
    )
}
