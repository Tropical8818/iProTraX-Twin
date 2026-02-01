import { X, Eye, EyeOff } from 'lucide-react'
import { useState } from 'react'

interface SettingsModalProps {
    onClose: () => void
}

export function SettingsModal({ onClose }: SettingsModalProps) {
    const [apiKey, setApiKey] = useState(() => localStorage.getItem('ipro_twin_api_key') || '')
    const [apiUrl, setApiUrl] = useState(() => localStorage.getItem('ipro_twin_api_url') || '')
    const [showKey, setShowKey] = useState(false)

    const handleSaveKey = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value
        setApiKey(val)
        localStorage.setItem('ipro_twin_api_key', val)
    }

    const handleSaveUrl = (e: React.ChangeEvent<HTMLInputElement>) => {
        const val = e.target.value
        setApiUrl(val)
        localStorage.setItem('ipro_twin_api_url', val)
    }

    return (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
            <div className="bg-slate-800 border border-slate-700 p-6 rounded-lg w-96 shadow-xl text-white">
                <div className="flex justify-between items-center mb-6">
                    <h2 className="text-xl font-bold">Settings</h2>
                    <button onClick={onClose} className="p-1 hover:bg-slate-700 rounded transition-colors">
                        <X size={20} />
                    </button>
                </div>

                <div className="space-y-6">
                    {/* API Key Section */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-300">API Key (Access Token)</label>
                        <div className="relative">
                            <input
                                type={showKey ? "text" : "password"}
                                value={apiKey}
                                onChange={handleSaveKey}
                                placeholder="Paste your API key here..."
                                className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500 pr-10"
                            />
                            <button
                                onClick={() => setShowKey(!showKey)}
                                className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                            >
                                {showKey ? <EyeOff size={16} /> : <Eye size={16} />}
                            </button>
                        </div>
                    </div>

                    {/* API URL Section */}
                    <div className="space-y-2">
                        <label className="text-sm font-medium text-slate-300">API Base URL (Optional)</label>
                        <input
                            type="text"
                            value={apiUrl}
                            onChange={handleSaveUrl}
                            placeholder="e.g. http://192.168.1.10:3000"
                            className="w-full bg-slate-900 border border-slate-600 rounded px-3 py-2 text-sm text-white focus:outline-none focus:border-blue-500"
                        />
                        <p className="text-xs text-slate-500">Leave empty to use default local proxy</p>
                    </div>

                    <hr className="border-slate-700" />

                    {/* Checks */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <label className="text-sm text-slate-300">Show Floor Grid</label>
                            <input type="checkbox" defaultChecked className="accent-blue-500 w-4 h-4" />
                        </div>

                        <div className="flex items-center justify-between">
                            <label className="text-sm text-slate-300">Show Station Labels</label>
                            <input type="checkbox" defaultChecked className="accent-blue-500 w-4 h-4" />
                        </div>

                        <div className="flex items-center justify-between">
                            <label className="text-sm text-slate-300">Polling Interval</label>
                            <select className="bg-slate-700 border border-slate-600 rounded px-2 py-1 text-sm text-white focus:outline-none">
                                <option>1s (Real-time)</option>
                                <option>2s (Default)</option>
                                <option>5s (Slow)</option>
                            </select>
                        </div>
                    </div>
                </div>

                <div className="mt-8 text-xs text-slate-500 text-center">
                    iProTraX Twin v0.1.0
                </div>
            </div>
        </div>
    )
}
