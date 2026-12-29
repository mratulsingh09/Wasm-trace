# WasmTrace

An interactive 3D WebAssembly (Wasm) memory, stack, and execution visualizer built with Next.js, React Three Fiber, Three.js, Monaco Editor, and Zustand.

## Features

- **Live Wasm Execution**: Runs WebAssembly modules inside a dedicated Web Worker (`public/workers/wasm-runner.js`) to keep the UI responsive.
- **3D Memory Grid Visualization**: Renders linear memory as an instanced 3D grid (`InstancedMemoryGrid.tsx`) with camera controls (`CameraManager.tsx`) and stack/pointer visualizers (`StackPointersVisualizer.tsx`).
- **Code Editor**: Integrated Monaco Editor (`EditorPanel.tsx`) for writing and inspecting code.
- **Inspector Panel**: Real-time inspection of Wasm state, memory, and execution traces (`InspectorPanel.tsx`).

## Architecture & Project Structure

```mermaid
flowchart TD
    UI["Next.js App (app/page.tsx)"] --> Navbar["Navbar (components/Navbar.tsx)"]
    UI --> Editor["EditorPanel (components/editor/EditorPanel.tsx)"]
    UI --> Canvas["3D MemoryScene (components/canvas/MemoryScene.tsx)"]
    UI --> Inspector["InspectorPanel (components/inspector/InspectorPanel.tsx)"]

    Canvas --> Grid["InstancedMemoryGrid"]
    Canvas --> Stack["StackPointersVisualizer"]
    Canvas --> Camera["CameraManager"]

    Editor --> Store["Zustand Store (store/useWasmStore.ts)"]
    Inspector --> Store
    Canvas --> Store

    Store --> Engine["Wasm Engine (lib/wasmEngine.ts)"]
    Engine --> Worker["Web Worker (public/workers/wasm-runner.js)"]
```

### Directory Layout

```text
Wasm-trace/
├── app/
│   ├── globals.css
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── Navbar.tsx
│   ├── canvas/
│   │   ├── CameraManager.tsx
│   │   ├── InstancedMemoryGrid.tsx
│   │   ├── MemoryScene.tsx
│   │   └── StackPointersVisualizer.tsx
│   ├── editor/
│   │   └── EditorPanel.tsx
│   └── inspector/
│       └── InspectorPanel.tsx
├── lib/
│   └── wasmEngine.ts
├── public/
│   └── workers/
│       └── wasm-runner.js
├── store/
│   └── useWasmStore.ts
├── next.config.mjs
├── package.json
├── tailwind.config.js
└── tsconfig.json
```

## Tech Stack

- **Framework**: Next.js 14 (App Router), React 18, TypeScript
- **3D Rendering**: Three.js, `@react-three/fiber`, `@react-three/drei`
- **Editor**: `@monaco-editor/react`
- **State Management**: Zustand
- **Styling**: Tailwind CSS, Framer Motion, Lucide Icons

## Getting Started

```bash
# Install dependencies
npm install

# Run development server
npm run dev

# Build for production
npm run build
npm start
```

Open [http://localhost:3000](http://localhost:3000) in your browser.
