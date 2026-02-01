import { Html } from '@react-three/drei'

interface OrderBoxProps {
    position: readonly [number, number, number]
    orderId: string
}

export function OrderBox({ position, orderId }: OrderBoxProps) {
    // Simple cube representing an order
    return (
        <mesh position={position}>
            <boxGeometry args={[0.5, 0.5, 0.5]} />
            <meshStandardMaterial color="#facc15" />

            <Html position={[0, 0.5, 0]} center>
                <div className="text-[10px] font-bold text-yellow-500 bg-black/80 px-1 rounded pointer-events-none whitespace-nowrap">
                    {orderId}
                </div>
            </Html>
        </mesh>
    )
}
