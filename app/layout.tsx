import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'WasmTrace - 3D WebAssembly Memory & Bytecode Execution Debugger',
  description:
    'Interactive 3D WebGL WebAssembly linear memory heap and bytecode execution step-debugger with time-travel scrubbing.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark">
      <body className="bg-[#080b11] text-slate-100 antialiased overflow-hidden">
        {children}
      </body>
    </html>
  );
}
