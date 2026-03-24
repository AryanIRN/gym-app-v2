'use client'
import { useEffect, useRef, useState } from 'react'
import { BrowserMultiFormatReader, NotFoundException } from '@zxing/library'
import { X, CameraOff, ScanLine } from 'lucide-react'

export function BarcodeScanner({ onScan, onClose }: { onScan: (code: string) => void, onClose: () => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string>('')

  useEffect(() => {
    let controls: any;
    let isScanned = false; 
    const codeReader = new BrowserMultiFormatReader();

    const startScanning = async () => {
      try {
        if (!videoRef.current) return;

        const devices = await codeReader.listVideoInputDevices();
        if (devices.length === 0) {
          setError("GEEN CAMERA GEDETECTEERD");
          return;
        }

        let selectedDeviceId = devices[0].deviceId; 
        
        if (devices.length > 1) {
          const backCamera = devices.find(device => 
            device.label.toLowerCase().includes('back') || 
            device.label.toLowerCase().includes('achter') ||
            device.label.toLowerCase().includes('environment')
          );
          selectedDeviceId = backCamera ? backCamera.deviceId : devices[devices.length - 1].deviceId;
        }

        controls = await codeReader.decodeFromVideoDevice(
          selectedDeviceId, 
          videoRef.current,
          (result, err) => {
            if (result && !isScanned) {
              isScanned = true; 
              if (controls) controls.stop(); 
              onScan(result.getText()); 
            }
          }
        );
      } catch (err: any) {
        console.error("Camera setup mislukt:", err);
        setError("TOEGANG GEWEIGERD. CHECK PERMISSIES.");
      }
    };

    startScanning();

    return () => {
      isScanned = true; 
      if (controls) controls.stop();
    };
  }, [onScan]);

  return (
    <div className="fixed inset-0 bg-black/95 z-[60] flex flex-col items-center justify-center p-6 backdrop-blur-md animate-in fade-in duration-300">
      
      {/* SCANNER CONTAINER */}
      <div className="w-full max-w-sm bg-neutral-900 rounded-[2.5rem] overflow-hidden border border-white/10 shadow-[0_0_50px_rgba(0,0,0,0.5)] relative">
        
        {/* HEADER */}
        <div className="p-4 border-b border-white/5 flex justify-between items-center bg-neutral-900/50">
          <div className="flex items-center gap-2">
            <ScanLine size={14} className="text-primary animate-pulse" />
            <span className="text-[10px] font-black text-white uppercase tracking-[0.2em]">Titan Scanner</span>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-white/5 rounded-full transition-colors text-neutral-500 hover:text-white">
            <X size={18} />
          </button>
        </div>

        {/* VIDEO FEED */}
        <div className="relative aspect-square w-full bg-black overflow-hidden">
          <video 
            ref={videoRef} 
            className="absolute inset-0 w-full h-full object-cover opacity-70" 
            autoPlay 
            playsInline 
            muted 
          />
          
          {/* SCANNING OVERLAY (INDUSTRIAL LOOK) */}
          <div className="absolute inset-0 pointer-events-none flex flex-col items-center justify-center">
            {/* HET RICHTKRUIS */}
            <div className="w-64 h-40 relative">
                {/* Geanimeerde scan lijn */}
                <div className="absolute top-0 left-0 w-full h-[2px] bg-primary shadow-[0_0_15px_var(--primary)] animate-[scan_2.5s_ease-in-out_infinite] z-20" />
                
                {/* Hoekjes (Primary Color Glow) */}
                <div className="absolute -top-1 -left-1 w-6 h-6 border-t-2 border-l-2 border-primary rounded-tl-lg shadow-[-2px_-2px_10px_rgba(var(--primary),0.3)]" />
                <div className="absolute -top-1 -right-1 w-6 h-6 border-t-2 border-r-2 border-primary rounded-tr-lg shadow-[2px_-2px_10px_rgba(var(--primary),0.3)]" />
                <div className="absolute -bottom-1 -left-1 w-6 h-6 border-b-2 border-l-2 border-primary rounded-bl-lg shadow-[-2px_2px_10px_rgba(var(--primary),0.3)]" />
                <div className="absolute -bottom-1 -right-1 w-6 h-6 border-b-2 border-r-2 border-primary rounded-br-lg shadow-[2px_2px_10px_rgba(var(--primary),0.3)]" />
                
                {/* Center dot */}
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-1 h-1 bg-primary/30 rounded-full" />
            </div>

            <div className="mt-10">
                <p className="text-[9px] font-black uppercase tracking-[0.3em] text-primary bg-primary/10 px-4 py-1.5 rounded-full border border-primary/20 animate-pulse">
                  Establishing Optical Link...
                </p>
            </div>
          </div>
          
          {error && (
            <div className="absolute inset-0 bg-black/90 flex flex-col items-center justify-center p-8 text-center z-50">
              <CameraOff size={32} className="text-red-500 mb-4" />
              <p className="text-[10px] font-black text-red-500 uppercase tracking-[0.2em]">{error}</p>
              <button onClick={onClose} className="mt-6 px-8 py-3 bg-neutral-800 border border-white/5 rounded-2xl text-[10px] font-black uppercase text-white tracking-widest active:scale-95 transition-transform">
                Terug naar menu
              </button>
            </div>
          )}
        </div>

        {/* FOOTER INFO */}
        <div className="p-6 bg-neutral-900/80 text-center border-t border-white/5">
           <p className="text-[8px] text-neutral-500 font-bold uppercase tracking-[0.2em] leading-relaxed">
             Positioneer barcode binnen het vizier<br/>
             <span className="text-neutral-700 font-black">Titan Intelligence System v4.2</span>
           </p>
        </div>
      </div>

      <style jsx>{`
        @keyframes scan {
          0% { top: 5%; opacity: 0.1; }
          50% { top: 50%; opacity: 1; }
          100% { top: 95%; opacity: 0.1; }
        }
      `}</style>
    </div>
  )
}