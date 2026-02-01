# 🏭 iProTraX Digital Twin (3D)

A High-Fidelity 3D Visualization interface for the iProTraX Manufacturing System.
Built with **React**, **Three.js (Fiber/Drei)**, and **Vite**.

![Digital Twin](https://via.placeholder.com/800x450?text=iProTraX+Digital+Twin+Preview)

## 🌟 Features

*   **Real-time Synchronization**: Fetches live order status from the iProTraX Core API.
*   **3D Factory Floor**: Interactive view of production lines, stations, and buffers.
*   **Visual Status Indicators**:
    *   🔵 **Blue**: Work In Progress (WIP)
    *   🟢 **Green**: Completed
    *   🟡 **Yellow**: Planned / Buffer
    *   🔴 **Red**: Hold / Issue
*   **Smart Configuration**:
    *   Configurable API Endpoint (Local/Remote)
    *   API Key / Session Token Authentication
    *   Floor Grid & Lighting controls

## 🛠️ Setup & Installation

### Prerequisites
*   Node.js 18+
*   iProTraX Core Server (Running on port 3000 or remote)

### 1. Installation
```bash
npm install
```

### 2. Configuration (.env)
Create a `.env` file in the root directory (DO NOT commit this file).
A template is provided as `.env.example` (optional).

```ini
# Default Target (Can be overridden in UI Settings)
# For Local Development:
VITE_API_TARGET=http://localhost:3000

# For Production:
# VITE_API_TARGET=https://your-production-server.com
```

### 3. Running Locally
```bash
npm run dev
```
Access the Twin at `http://localhost:5173`.

## 🔐 Authentication & Security

The Twin operates as an independent client. To access Digital Twin data:

1.  **Local "Ghost" Mode (Dev Only)**:
    *   If running on `localhost` and you are logged into the Main Project in the same browser, cookies *might* pass through if strict mode is off.
    *   **Recommended**: Always use an API Key.

2.  **Production / Remote Mode**:
    *   Go to **Main Project -> Settings -> API Keys**.
    *   Generate a new Key (`sk_live_...`).
    *   Open **Twin Settings (Gear Icon)**.
    *   Paste the Key into the **API Key** field.

### Strict Mode (Enabled)
The client is configured to `omit` credentials (cookies) by default to ensure robust API Key testing.
**You must provide a valid API Key to connect.**

## 📦 Building for Production

```bash
npm run build
```
The output will be in the `dist/` folder, ready for static hosting (Vercel, Netlify, Nginx, etc.).

## 🏗️ Architecture

*   **Scene**: `src/components/FactoryScene.tsx` - Main 3D Logic & SWR Data Fetching.
*   **Stations**: `src/components/Station.tsx` - 3D Models of workstations.
*   **Orders**: `src/components/OrderBox.tsx` - Physical representation of orders.
*   **UI**: `src/components/SettingsModal.tsx` - Configuration interface.
