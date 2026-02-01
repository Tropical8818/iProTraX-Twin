import { useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { Settings } from 'lucide-react'
import { FactoryScene } from './components/FactoryScene'
import { SettingsModal } from './components/SettingsModal'

function App() {
  const [isSettingsOpen, setIsSettingsOpen] = useState(false)

  return (
    <div className="w-full h-screen bg-slate-900 relative">
      {/* Settings Modal */}
      {isSettingsOpen && <SettingsModal onClose={() => setIsSettingsOpen(false)} />}

      {/* UI Overlay */}
      <div className="absolute top-0 left-0 p-4 z-10 pointer-events-none w-full flex justify-between items-start">
        <div>
          <h1 className="text-2xl font-bold text-white mb-1 drop-shadow-md">iProTraX Digital Twin</h1>
          <p className="text-slate-300 text-sm drop-shadow-md">Real-time Shop Floor Visualization</p>
        </div>

        <button
          onClick={() => setIsSettingsOpen(true)}
          className="pointer-events-auto bg-slate-800/80 p-2 rounded-lg text-white hover:bg-slate-700 transition backdrop-blur-md border border-slate-700/50"
        >
          <Settings size={20} />
        </button>
      </div>

      {/* 3D Canvas */}
      <Canvas shadows camera={{ position: [15, 10, 15], fov: 50 }}>
        <color attach="background" args={['#1e1e1e']} />
        <FactoryScene />
      </Canvas>
    </div>
  )
}

export default App
