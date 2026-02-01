import { useState } from 'react'
import type { ThreeEvent } from '@react-three/fiber'
import { Html } from '@react-three/drei'

interface StationProps {
    position: readonly [number, number, number]
    name: string
    color: string
}

export function Station({ position, name, color }: StationProps) {
    const [hovered, setHover] = useState(false)

    // Machine Block
    return (
        <group position={position}>
            {/* Machine Body */}
            <mesh
                scale={hovered ? 1.1 : 1}
                onPointerOver={(e: ThreeEvent<PointerEvent>) => { e.stopPropagation(); setHover(true) }}
                onPointerOut={() => setHover(false)}
            >
                <boxGeometry args={[2, 2, 2]} />
                <meshStandardMaterial color={hovered ? 'hotpink' : color} />
            </mesh>

            {/* Label */}
            <Html position={[0, 1.5, 0]} center>
                <div className="bg-black/80 text-white px-2 py-1 rounded text-sm whitespace-nowrap backdrop-blur-sm pointer-events-none select-none">
                    {name}
                </div>
            </Html>

            {/* Platform/Floor marker */}
            <mesh position={[0, -1.01, 0]} rotation={[-Math.PI / 2, 0, 0]}>
                <planeGeometry args={[3, 3]} />
                <meshStandardMaterial color="#444" />
            </mesh>

            {/* Placeholder for WIP Rack (Buffer) - Initial concept */}
            <mesh position={[-2, -0.5, 0]}>
                <boxGeometry args={[1, 1, 1]} />
                <meshStandardMaterial color="#666" transparent opacity={0.5} />
            </mesh>
        </group>
    )
}
