import { X, Eye, EyeOff, Save, RotateCcw } from 'lucide-react'
import { useState } from 'react'

interface SettingsModalProps {
    onClose: () => void
}

export function SettingsModal({ onClose }: SettingsModalProps) {
    // Load defaults from LocalStorage or Env
    const [apiKey, setApiKey] = useState(() =>
        localStorage.getItem('ipro_twin_api_key') || import.meta.env.VITE_API_KEY || ''
    )
    const [showGrid, setShowGrid] = useState(() =>
        localStorage.getItem('ipro_twin_show_grid') !== 'false'
    )
    const [showKey, setShowKey] = useState(false)

    const handleSave = () => {
        localStorage.setItem('ipro_twin_api_key', apiKey)
        localStorage.setItem('ipro_twin_show_grid', String(showGrid))
        window.location.reload() // Force reload to apply changes
    }

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-md">
            <div className="bg-slate-900 border border-slate-700 p-8 rounded-2xl w-[480px] shadow-2xl text-white relative overflow-hidden">
                {/* Decoration */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-blue-500 via-purple-500 to-pink-500" />

                <div className="flex justify-between items-center mb-8">
                    <div>
                        <h2 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400">
                            System Configuration
                        </h2>
                        <p className="text-xs text-slate-500 mt-1">Digital Twin Control Panel</p>
                    </div>
                    <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-full transition-colors text-slate-400 hover:text-white">
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-6">
                    {/* Auth Section */}
                    <div className="space-y-3">
                        <label className="text-xs font-semibold uppercase tracking-wider text-blue-400">Authentication</label>
                        <div className="space-y-2">
                            <div className="flex justify-between items-baseline">
                                <label className="text-sm font-medium text-slate-300">Session Token</label>
                                <span className="text-[10px] text-slate-500">Bearer Payload (iprotrax_sess)</span>
                            </div>
                            <div className="relative group">
                                <input
                                    type={showKey ? "text" : "password"}
                                    value={apiKey}
                                    onChange={(e) => setApiKey(e.target.value)}
                                    placeholder="Paste encrypted session string..."
                                    className="w-full bg-slate-950 border border-slate-700 rounded-lg px-4 py-3 text-sm text-white focus:outline-none focus:border-blue-500 focus:ring-1 focus:ring-blue-500 transition-all font-mono shadow-inner pr-10"
                                />
                                <button
                                    onClick={() => setShowKey(!showKey)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-white transition-colors"
                                >
                                    {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                                </button>
                            </div>
                            <p className="text-xs text-slate-500">
                                Enter the value of the <code>iprotrax_sess</code> cookie or Bearer token.
                            </p>
                        </div>
                    </div>

                    <hr className="border-slate-800" />

                    {/* Visuals Section */}
                    <div className="space-y-3">
                        <label className="text-xs font-semibold uppercase tracking-wider text-purple-400">Visualization</label>

                        <label className="flex items-center justify-between p-3 rounded-lg bg-slate-800/50 border border-slate-700/50 hover:bg-slate-800 transition-colors cursor-pointer">
                            <span className="text-sm font-medium text-slate-200">Enable Floor Grid</span>
                            <div className="relative inline-flex items-center cursor-pointer">
                                <input
                                    type="checkbox"
                                    checked={showGrid}
                                    onChange={(e) => setShowGrid(e.target.checked)}
                                    className="sr-only peer"
                                />
                                <div className="w-11 h-6 bg-slate-700 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-blue-600"></div>
                            </div>
                        </label>
                    </div>
                </div>

                <div className="mt-8 pt-6 border-t border-slate-800 flex justify-end gap-3">
                    <button
                        onClick={onClose}
                        className="px-4 py-2 text-sm text-slate-400 hover:text-white transition-colors"
                    >
                        Cancel
                    </button>
                    <button
                        onClick={handleSave}
                        className="px-6 py-2 bg-blue-600 hover:bg-blue-500 text-white text-sm font-semibold rounded-lg shadow-lg shadow-blue-900/20 flex items-center gap-2 transition-all active:scale-95"
                    >
                        <Save size={16} />
                        Save & Reload
                    </button>
                </div>
            </div>
        </div>
    )
}
