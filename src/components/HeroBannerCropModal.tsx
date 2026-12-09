import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Crop,
  Check,
  X,
  RotateCw,
  RefreshCcw,
  Maximize2,
  Eye,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';

export interface BannerCropRect {
  x: number; // 0..1 normalized from left
  y: number; // 0..1 normalized from top
  w: number; // 0..1 normalized width
  h: number; // 0..1 normalized height
}

type DragMode = 'none' | 'move' | 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';
type CoverMode = 'crop-fb-cover' | 'fit-full-cover';

// Exact Facebook Page Cover Dimensions: 820 x 312 px (exported at crisp 2x retina: 1640 x 624 px)
export const FB_COVER_WIDTH = 820;
export const FB_COVER_HEIGHT = 312;
export const FB_COVER_OUTPUT_WIDTH = 1640;
export const FB_COVER_OUTPUT_HEIGHT = 624;
export const FB_COVER_ASPECT = FB_COVER_WIDTH / FB_COVER_HEIGHT;

interface HeroBannerCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  onCancel: () => void;
  onComplete: (croppedBannerDataUrl: string) => void;
}

export const HeroBannerCropModal: React.FC<HeroBannerCropModalProps> = ({
  isOpen,
  imageSrc,
  onCancel,
  onComplete,
}) => {
  const workspaceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [naturalSize, setNaturalSize] = useState<{ w: number; h: number } | null>(null);
  const [imgDimensions, setImgDimensions] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<CoverMode>('crop-fb-cover');
  const [crop, setCrop] = useState<BannerCropRect>({ x: 0, y: 0, w: 1, h: 1 });
  const [fitZoom, setFitZoom] = useState<number>(100);
  const [cursorClass, setCursorClass] = useState<string>('cursor-move');

  const dragRef = useRef<{
    mode: DragMode;
    startNx: number;
    startNy: number;
    startCrop: BannerCropRect;
  }>({
    mode: 'none',
    startNx: 0,
    startNy: 0,
    startCrop: { x: 0, y: 0, w: 1, h: 1 },
  });

  const computeFbCoverCrop = useCallback((imgW: number, imgH: number): BannerCropRect => {
    const imgAspect = imgW / imgH;
    if (imgAspect > FB_COVER_ASPECT) {
      const h = 1;
      const w = Math.min(1, FB_COVER_ASPECT / imgAspect);
      return {
        x: (1 - w) / 2,
        y: 0,
        w,
        h,
      };
    } else {
      const w = 1;
      const h = Math.min(1, imgAspect / FB_COVER_ASPECT);
      const y = Math.max(0, (1 - h) * 0.42);
      return {
        x: 0,
        y,
        w,
        h,
      };
    }
  }, []);

  // Load any uploaded image cleanly (supports huge 4K/8K photos up to 2400px working canvas)
  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    setLoadError(null);
    setImgDimensions(null);
    setNaturalSize(null);
    setFitZoom(100);

    const img = new Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      const origW = img.naturalWidth || img.width;
      const origH = img.naturalHeight || img.height;
      setNaturalSize({ w: origW, h: origH });

      const maxDim = 2200;
      let w = origW;
      let h = origH;
      if (w > maxDim || h > maxDim) {
        const scale = Math.min(maxDim / w, maxDim / h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }

      const offCanvas = document.createElement('canvas');
      offCanvas.width = w;
      offCanvas.height = h;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) {
        setLoadError('ছবি প্রসেস করতে সমস্যা হয়েছে।');
        return;
      }
      ctx.fillStyle = '#0c2a1f';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      sourceCanvasRef.current = offCanvas;
      setImgDimensions({ w, h });
      setMode('crop-fb-cover');
      setCrop(computeFbCoverCrop(w, h));
    };

    img.onerror = () => {
      setLoadError(
        'ছবিটি লোড করা যায়নি। অনুগ্রহ করে ডিভাইস থেকে একটি JPG, PNG বা WebP ব্যানার ছবি নির্বাচন করুন।'
      );
    };

    img.src = imageSrc;
  }, [isOpen, imageSrc, computeFbCoverCrop]);

  const handleReset = () => {
    if (!imgDimensions) return;
    setMode('crop-fb-cover');
    setFitZoom(100);
    setCrop(computeFbCoverCrop(imgDimensions.w, imgDimensions.h));
  };

  const handleRotate90 = () => {
    const src = sourceCanvasRef.current;
    if (!src) return;
    const oldW = src.width;
    const oldH = src.height;

    const rotated = document.createElement('canvas');
    rotated.width = oldH;
    rotated.height = oldW;
    const ctx = rotated.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#0c2a1f';
    ctx.fillRect(0, 0, rotated.width, rotated.height);
    ctx.translate(rotated.width / 2, rotated.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src, -oldW / 2, -oldH / 2);

    sourceCanvasRef.current = rotated;
    setImgDimensions({ w: rotated.width, h: rotated.height });
    setCrop(computeFbCoverCrop(rotated.width, rotated.height));
  };

  // Zoom inside locked FB Cover crop box or full-fit canvas
  const applyCropZoom = (nextZoomPercent: number) => {
    if (!imgDimensions) return;
    if (mode === 'fit-full-cover') {
      const clampedFit = Math.max(70, Math.min(160, nextZoomPercent));
      setFitZoom(clampedFit);
      return;
    }

    const clamped = Math.max(100, Math.min(250, nextZoomPercent));
    setFitZoom(clamped);

    const base = computeFbCoverCrop(imgDimensions.w, imgDimensions.h);
    const factor = 100 / clamped;
    const newW = base.w * factor;
    const newH = base.h * factor;
    const centerX = crop.x + crop.w / 2;
    const centerY = crop.y + crop.h / 2;

    const nx = Math.max(0, Math.min(1 - newW, centerX - newW / 2));
    const ny = Math.max(0, Math.min(1 - newH, centerY - newH / 2));
    setCrop({ x: nx, y: ny, w: newW, h: newH });
  };

  // Draw interactive workspace + live 820x312 Facebook Cover preview
  useEffect(() => {
    const src = sourceCanvasRef.current;
    const ws = workspaceCanvasRef.current;
    const pv = previewCanvasRef.current;
    if (!src || !imgDimensions) return;

    // 1. Workspace Canvas (only visible in crop mode)
    if (ws && mode === 'crop-fb-cover') {
      const targetMax = 920;
      const scale = Math.min(targetMax / imgDimensions.w, targetMax / imgDimensions.h);
      const cw = Math.max(140, Math.round(imgDimensions.w * scale));
      const ch = Math.max(140, Math.round(imgDimensions.h * scale));

      if (ws.width !== cw || ws.height !== ch) {
        ws.width = cw;
        ws.height = ch;
      }

      const ctx = ws.getContext('2d');
      if (ctx) {
        ctx.clearRect(0, 0, cw, ch);
        ctx.drawImage(src, 0, 0, cw, ch);

        const cx = crop.x * cw;
        const cy = crop.y * ch;
        const bw = crop.w * cw;
        const bh = crop.h * ch;

        // Dim cropped-out region
        ctx.fillStyle = 'rgba(8, 26, 18, 0.65)';
        if (cy > 0) ctx.fillRect(0, 0, cw, cy);
        if (cy + bh < ch) ctx.fillRect(0, cy + bh, cw, ch - (cy + bh));
        if (cx > 0) ctx.fillRect(0, cy, cx, bh);
        if (cx + bw < cw) ctx.fillRect(cx + bw, cy, cw - (cx + bw), bh);

        // Rule of thirds subtle grid
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx + bw / 3, cy);
        ctx.lineTo(cx + bw / 3, cy + bh);
        ctx.moveTo(cx + (bw * 2) / 3, cy);
        ctx.lineTo(cx + (bw * 2) / 3, cy + bh);
        ctx.moveTo(cx, cy + bh / 3);
        ctx.lineTo(cx + bw, cy + bh / 3);
        ctx.moveTo(cx, cy + (bh * 2) / 3);
        ctx.lineTo(cx + bw, cy + (bh * 2) / 3);
        ctx.stroke();

        // Crisp white frame
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = Math.max(2, Math.round(cw / 380));
        ctx.strokeRect(cx, cy, bw, bh);

        // Gold corner handles
        const cornerLen = Math.max(16, Math.round(Math.max(cw, ch) * 0.036));
        ctx.strokeStyle = '#c89b3c';
        ctx.lineWidth = Math.max(4, Math.round(Math.max(cw, ch) * 0.008));
        ctx.lineCap = 'square';

        ctx.beginPath();
        ctx.moveTo(cx, cy + cornerLen);
        ctx.lineTo(cx, cy);
        ctx.lineTo(cx + cornerLen, cy);

        ctx.moveTo(cx + bw - cornerLen, cy);
        ctx.lineTo(cx + bw, cy);
        ctx.lineTo(cx + bw, cy + cornerLen);

        ctx.moveTo(cx, cy + bh - cornerLen);
        ctx.lineTo(cx, cy + bh);
        ctx.lineTo(cx + cornerLen, cy + bh);

        ctx.moveTo(cx + bw - cornerLen, cy + bh);
        ctx.lineTo(cx + bw, cy + bh);
        ctx.lineTo(cx + bw, cy + bh - cornerLen);
        ctx.stroke();
      }
    }

    // 2. Live 820x312 Facebook Cover Preview Canvas
    if (pv) {
      const pw = FB_COVER_WIDTH;
      const ph = FB_COVER_HEIGHT;
      if (pv.width !== pw || pv.height !== ph) {
        pv.width = pw;
        pv.height = ph;
      }
      const pctx = pv.getContext('2d');
      if (pctx) {
        renderTargetBannerToContext(pctx, pw, ph, src, crop, mode, fitZoom);
      }
    }
  }, [crop, imgDimensions, mode, fitZoom]);

  const renderTargetBannerToContext = (
    ctx: CanvasRenderingContext2D,
    pw: number,
    ph: number,
    src: HTMLCanvasElement,
    cropRect: BannerCropRect,
    coverMode: CoverMode,
    zoomPct: number
  ) => {
    ctx.fillStyle = '#0c2a1f';
    ctx.fillRect(0, 0, pw, ph);

    if (coverMode === 'fit-full-cover') {
      // Backdrop blur fill so full image fits completely without cutting off top/bottom/sides
      ctx.save();
      ctx.filter = 'blur(18px) brightness(0.62)';
      const bgScale = Math.max(pw / src.width, ph / src.height) * 1.1;
      const bgW = src.width * bgScale;
      const bgH = src.height * bgScale;
      ctx.drawImage(src, (pw - bgW) / 2, (ph - bgH) / 2, bgW, bgH);
      ctx.restore();

      const fitScale = Math.min(pw / src.width, ph / src.height) * (zoomPct / 100);
      const dw = src.width * fitScale;
      const dh = src.height * fitScale;
      ctx.drawImage(src, (pw - dw) / 2, (ph - dh) / 2, dw, dh);
      return;
    }

    const sx = cropRect.x * src.width;
    const sy = cropRect.y * src.height;
    const sw = Math.max(1, cropRect.w * src.width);
    const sh = Math.max(1, cropRect.h * src.height);
    ctx.drawImage(src, sx, sy, sw, sh, 0, 0, pw, ph);
  };

  const hitTestHandle = (
    px: number,
    py: number,
    rectW: number,
    rectH: number,
    isTouch: boolean
  ): DragMode => {
    const cLeft = crop.x * rectW;
    const cTop = crop.y * rectH;
    const cRight = (crop.x + crop.w) * rectW;
    const cBottom = (crop.y + crop.h) * rectH;
    const r = isTouch ? 24 : 14;

    if (Math.hypot(px - cLeft, py - cTop) <= r) return 'nw';
    if (Math.hypot(px - cRight, py - cTop) <= r) return 'ne';
    if (Math.hypot(px - cRight, py - cBottom) <= r) return 'se';
    if (Math.hypot(px - cLeft, py - cBottom) <= r) return 'sw';

    const edgeTol = isTouch ? 18 : 10;
    if (px >= cLeft + r && px <= cRight - r && Math.abs(py - cTop) <= edgeTol) return 'n';
    if (px >= cLeft + r && px <= cRight - r && Math.abs(py - cBottom) <= edgeTol) return 's';
    if (py >= cTop + r && py <= cBottom - r && Math.abs(px - cLeft) <= edgeTol) return 'w';
    if (py >= cTop + r && py <= cBottom - r && Math.abs(px - cRight) <= edgeTol) return 'e';

    if (px >= cLeft && px <= cRight && py >= cTop && py <= cBottom) {
      return 'move';
    }
    return 'none';
  };

  const modeToCursor = (m: DragMode): string => {
    switch (m) {
      case 'nw':
      case 'se':
        return 'cursor-nwse-resize';
      case 'ne':
      case 'sw':
        return 'cursor-nesw-resize';
      case 'n':
      case 's':
        return 'cursor-ns-resize';
      case 'e':
      case 'w':
        return 'cursor-ew-resize';
      case 'move':
        return 'cursor-move';
      default:
        return 'cursor-default';
    }
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'crop-fb-cover') return;
    const ws = workspaceCanvasRef.current;
    if (!ws || !imgDimensions) return;
    const rect = ws.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const dragMode = hitTestHandle(px, py, rect.width, rect.height, e.pointerType === 'touch');
    if (dragMode === 'none') return;

    e.preventDefault();
    ws.setPointerCapture(e.pointerId);
    dragRef.current = {
      mode: dragMode,
      startNx: px / rect.width,
      startNy: py / rect.height,
      startCrop: { ...crop },
    };
    setCursorClass(modeToCursor(dragMode));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (mode !== 'crop-fb-cover') return;
    const ws = workspaceCanvasRef.current;
    if (!ws || !imgDimensions) return;
    const rect = ws.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;

    if (dragRef.current.mode === 'none') {
      const hoverMode = hitTestHandle(px, py, rect.width, rect.height, false);
      setCursorClass(modeToCursor(hoverMode));
      return;
    }

    e.preventDefault();
    const nx = px / rect.width;
    const ny = py / rect.height;
    const dx = nx - dragRef.current.startNx;
    const dy = ny - dragRef.current.startNy;
    const s = dragRef.current.startCrop;
    const dragMode = dragRef.current.mode;

    if (dragMode === 'move') {
      const nextX = Math.max(0, Math.min(1 - s.w, s.x + dx));
      const nextY = Math.max(0, Math.min(1 - s.h, s.y + dy));
      setCrop({ x: nextX, y: nextY, w: s.w, h: s.h });
      return;
    }

    // Aspect-locked 820:312 resizing: h = w * ratioFactor
    const ratioFactor = imgDimensions.w / (imgDimensions.h * FB_COVER_ASPECT);
    const minW = Math.min(0.4, Math.max(0.12, 48 / rect.width));
    const minH = Math.min(0.4, Math.max(0.06, 22 / rect.height));
    const effectiveMinW = Math.max(minW, minH / ratioFactor);

    if (dragMode === 'se') {
      const ax = s.x;
      const ay = s.y;
      const maxW = Math.min(1 - ax, (1 - ay) / ratioFactor);
      const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? dx : dy / ratioFactor);
      const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
      setCrop({ x: ax, y: ay, w, h: w * ratioFactor });
    } else if (dragMode === 'nw') {
      const ax = s.x + s.w;
      const ay = s.y + s.h;
      const maxW = Math.min(ax, ay / ratioFactor);
      const rawW = s.w - (Math.abs(dx) >= Math.abs(dy) ? dx : dy / ratioFactor);
      const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
      const h = w * ratioFactor;
      setCrop({ x: ax - w, y: ay - h, w, h });
    } else if (dragMode === 'ne') {
      const ax = s.x;
      const ay = s.y + s.h;
      const maxW = Math.min(1 - ax, ay / ratioFactor);
      const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? dx : -dy / ratioFactor);
      const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
      const h = w * ratioFactor;
      setCrop({ x: ax, y: ay - h, w, h });
    } else if (dragMode === 'sw') {
      const ax = s.x + s.w;
      const ay = s.y;
      const maxW = Math.min(ax, (1 - ay) / ratioFactor);
      const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? -dx : dy / ratioFactor);
      const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
      const h = w * ratioFactor;
      setCrop({ x: ax - w, y: ay, w, h });
    } else if (dragMode === 'n' || dragMode === 's') {
      const cx = s.x + s.w / 2;
      if (dragMode === 's') {
        const ay = s.y;
        const maxH = Math.min(1 - ay, ratioFactor);
        const rawH = Math.max(minH, Math.min(maxH, s.h + dy));
        const w = Math.min(1, rawH / ratioFactor);
        const h = w * ratioFactor;
        const x = Math.max(0, Math.min(1 - w, cx - w / 2));
        setCrop({ x, y: ay, w, h });
      } else {
        const ay = s.y + s.h;
        const maxH = Math.min(ay, ratioFactor);
        const rawH = Math.max(minH, Math.min(maxH, s.h - dy));
        const w = Math.min(1, rawH / ratioFactor);
        const h = w * ratioFactor;
        const x = Math.max(0, Math.min(1 - w, cx - w / 2));
        setCrop({ x, y: ay - h, w, h });
      }
    } else if (dragMode === 'e' || dragMode === 'w') {
      const cy = s.y + s.h / 2;
      if (dragMode === 'e') {
        const ax = s.x;
        const maxW = Math.min(1 - ax, 1 / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, s.w + dx));
        const h = w * ratioFactor;
        const y = Math.max(0, Math.min(1 - h, cy - h / 2));
        setCrop({ x: ax, y, w, h });
      } else {
        const ax = s.x + s.w;
        const maxW = Math.min(ax, 1 / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, s.w - dx));
        const h = w * ratioFactor;
        const y = Math.max(0, Math.min(1 - h, cy - h / 2));
        setCrop({ x: ax - w, y, w, h });
      }
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    if (dragRef.current.mode !== 'none') {
      dragRef.current.mode = 'none';
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        // Ignore if already released
      }
    }
  };

  const handleConfirmBanner = () => {
    const src = sourceCanvasRef.current;
    if (!src) return;

    const outCanvas = document.createElement('canvas');
    outCanvas.width = FB_COVER_OUTPUT_WIDTH;
    outCanvas.height = FB_COVER_OUTPUT_HEIGHT;
    const octx = outCanvas.getContext('2d');
    if (!octx) return;

    renderTargetBannerToContext(
      octx,
      FB_COVER_OUTPUT_WIDTH,
      FB_COVER_OUTPUT_HEIGHT,
      src,
      crop,
      mode,
      fitZoom
    );

    const dataUrl = outCanvas.toDataURL('image/jpeg', 0.86);
    onComplete(dataUrl);
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[1050] bg-black/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white border-2 border-[#12432f] rounded-md shadow-2xl w-full max-w-4xl max-h-[95vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="bg-[#12432f] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-[#c89b3c]">
          <div className="flex items-center gap-2.5">
            <Crop className="w-5 h-5 text-[#c89b3c] flex-none" />
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                Facebook পেজ কভার সাইজে (৮২০ × ৩১২) ব্যানার ক্রপ ও সেট করুন
              </h3>
              <p className="text-[11px] sm:text-xs text-emerald-100/90 mt-0.5">
                {naturalSize
                  ? `আপলোডকৃত ছবি: ${naturalSize.w} × ${naturalSize.h} px — আউটপুট: ১৬৪০ × ৬২৪ px (HD Facebook Cover)`
                  : 'যেকোনো বড় বা ভিন্ন মাপের ছবিকে ঠিকমতো ক্রপ করে কভার ব্যানার বানান'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="p-1.5 rounded hover:bg-white/15 text-white cursor-pointer transition-colors"
            title="বন্ধ করুন"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode & Controls Toolbar */}
        <div className="bg-[#faf7f0] px-4 sm:px-6 py-2.5 border-b border-[#dcd4c0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <button
              type="button"
              onClick={() => {
                setMode('crop-fb-cover');
                setFitZoom(100);
                if (imgDimensions) setCrop(computeFbCoverCrop(imgDimensions.w, imgDimensions.h));
              }}
              className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer ${
                mode === 'crop-fb-cover'
                  ? 'bg-[#12432f] text-white shadow-2xs'
                  : 'bg-white border border-[#dcd4c0] text-gray-700 hover:bg-emerald-50'
              }`}
            >
              কভার ক্রপ (৮২০ × ৩১২)
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('fit-full-cover');
                setFitZoom(100);
              }}
              className={`px-3 py-1.5 rounded text-xs font-bold transition-colors cursor-pointer flex items-center gap-1 ${
                mode === 'fit-full-cover'
                  ? 'bg-[#12432f] text-white shadow-2xs'
                  : 'bg-white border border-[#dcd4c0] text-gray-700 hover:bg-emerald-50'
              }`}
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>সম্পূর্ণ ছবি ফিট করুন (কোনো অংশ কাটবে না)</span>
            </button>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="flex items-center gap-1.5 bg-white border border-[#dcd4c0] rounded px-2 py-1">
              <button
                type="button"
                onClick={() => applyCropZoom(fitZoom - 10)}
                className="text-gray-600 hover:text-[#12432f] cursor-pointer"
                title="জুম আউট"
              >
                <ZoomOut className="w-3.5 h-3.5" />
              </button>
              <input
                type="range"
                min={mode === 'fit-full-cover' ? 70 : 100}
                max={mode === 'fit-full-cover' ? 160 : 250}
                step={5}
                value={fitZoom}
                onChange={(e) => {
                  const val = Number(e.target.value);
                  if (mode === 'fit-full-cover') {
                    setFitZoom(val);
                  } else {
                    applyCropZoom(val);
                  }
                }}
                className="w-20 accent-[#12432f] cursor-pointer"
              />
              <button
                type="button"
                onClick={() => applyCropZoom(fitZoom + 10)}
                className="text-gray-600 hover:text-[#12432f] cursor-pointer"
                title="জুম ইন"
              >
                <ZoomIn className="w-3.5 h-3.5" />
              </button>
              <span className="text-[11px] font-mono font-bold text-[#12432f] w-10 text-right tabular-nums">
                {fitZoom}%
              </span>
            </div>

            <button
              type="button"
              onClick={handleRotate90}
              className="px-2.5 py-1.5 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-[#12432f] hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>৯০°</span>
            </button>
            <button
              type="button"
              onClick={handleReset}
              className="px-2.5 py-1.5 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-gray-700 hover:bg-gray-100 flex items-center gap-1 cursor-pointer"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        {/* Workspace & Live Banner Preview */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-[#f4f2ec] space-y-4">
          {loadError ? (
            <div className="bg-red-50 border border-red-200 text-red-800 p-6 rounded text-center text-sm font-medium">
              {loadError}
            </div>
          ) : !imgDimensions ? (
            <div className="py-16 text-center text-sm font-semibold text-gray-600">
              ব্যানার লোড হচ্ছে...
            </div>
          ) : (
            <>
              {mode === 'crop-fb-cover' && (
                <div className="flex flex-col items-center">
                  <div className="w-full bg-[#16201c] rounded-sm p-2 sm:p-3 flex items-center justify-center border border-[#dcd4c0] min-h-[200px]">
                    <canvas
                      ref={workspaceCanvasRef}
                      onPointerDown={handlePointerDown}
                      onPointerMove={handlePointerMove}
                      onPointerUp={handlePointerUp}
                      onPointerCancel={handlePointerUp}
                      className={`max-w-full max-h-[40vh] w-auto h-auto block mx-auto touch-none select-none rounded-2xs shadow-md ${cursorClass}`}
                    />
                  </div>
                  <p className="text-[11.5px] text-gray-600 mt-1.5 text-center font-medium">
                    💡 ছবির ওপরের বক্সটি মাউস বা আঙুল দিয়ে ওপরে-নিচে সরিয়ে অথবা কোণা টেনে কভারের অংশ বাছাই করুন
                  </p>
                </div>
              )}

              {/* Live Facebook Cover Preview */}
              <div className="bg-white border border-[#dcd4c0] rounded-sm p-3.5 shadow-2xs space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#12432f]">
                  <span className="flex items-center gap-1.5">
                    <Eye className="w-4 h-4 text-[#c89b3c]" />
                    <span>হোমপেজ লাইভ প্রিভিউ (Facebook Page Cover Size — ৮২০ × ৩১২)</span>
                  </span>
                  <span className="text-[11px] font-mono text-gray-500">1640 × 624 px HD</span>
                </div>
                <div className="border border-[#dcd4c0] rounded-xs overflow-hidden bg-[#0c2a1f]">
                  <canvas
                    ref={previewCanvasRef}
                    className="w-full aspect-[820/312] block"
                  />
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="bg-white px-4 sm:px-6 py-3 border-t border-[#dcd4c0] flex items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline text-xs py-2 px-4 cursor-pointer font-bold"
          >
            বাতিল
          </button>

          <button
            type="button"
            disabled={!imgDimensions}
            onClick={handleConfirmBanner}
            className="btn btn-gold text-xs py-2 px-5 flex items-center gap-1.5 cursor-pointer font-bold shadow-xs disabled:opacity-50"
          >
            <Check className="w-4 h-4" />
            <span>ক্রপ সম্পন্ন ও ব্যানার সেট করুন</span>
          </button>
        </div>
      </div>
    </div>
  );
};
