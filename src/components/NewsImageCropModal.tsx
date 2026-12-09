import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Crop,
  Check,
  X,
  RotateCw,
  RefreshCcw,
  Maximize2,
  Eye,
} from 'lucide-react';

export interface CropRect {
  x: number; // 0..1 normalized from left
  y: number; // 0..1 normalized from top
  w: number; // 0..1 normalized width
  h: number; // 0..1 normalized height
}

type DragMode =
  | 'none'
  | 'move'
  | 'nw'
  | 'n'
  | 'ne'
  | 'e'
  | 'se'
  | 's'
  | 'sw'
  | 'w';

type AspectPreset = '16:9' | 'free' | '4:3' | '1:1' | 'full';

interface NewsImageCropModalProps {
  isOpen: boolean;
  imageSrc: string;
  onCancel: () => void;
  onComplete: (result: { fullImageUrl: string; croppedImageUrl: string }) => void;
}

export const NewsImageCropModal: React.FC<NewsImageCropModalProps> = ({
  isOpen,
  imageSrc,
  onCancel,
  onComplete,
}) => {
  const workspaceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const previewCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const [imgDimensions, setImgDimensions] = useState<{ w: number; h: number } | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [preset, setPreset] = useState<AspectPreset>('16:9');
  const [crop, setCrop] = useState<CropRect>({ x: 0, y: 0, w: 1, h: 1 });
  const [cursorClass, setCursorClass] = useState<string>('cursor-move');

  const dragRef = useRef<{
    mode: DragMode;
    startNx: number;
    startNy: number;
    startCrop: CropRect;
  }>({
    mode: 'none',
    startNx: 0,
    startNy: 0,
    startCrop: { x: 0, y: 0, w: 1, h: 1 },
  });

  const getTargetAspect = (p: AspectPreset): number | null => {
    if (p === '16:9') return 16 / 9;
    if (p === '4:3') return 4 / 3;
    if (p === '1:1') return 1;
    return null;
  };

  const computeCenteredCrop = useCallback(
    (imgW: number, imgH: number, targetPreset: AspectPreset): CropRect => {
      if (targetPreset === 'full') {
        return { x: 0, y: 0, w: 1, h: 1 };
      }
      const targetAspect = getTargetAspect(targetPreset);
      if (!targetAspect) {
        // Free crop starts with a generous 92% box so all handles are clearly visible
        return { x: 0.04, y: 0.04, w: 0.92, h: 0.92 };
      }

      const imgAspect = imgW / imgH;
      if (imgAspect > targetAspect) {
        // Image is wider than target aspect
        const h = 1;
        const w = Math.min(1, targetAspect / imgAspect);
        return {
          x: (1 - w) / 2,
          y: 0,
          w,
          h,
        };
      } else {
        // Image is taller than target aspect (most common case: square, 4:3, or portrait photo)
        const w = 1;
        const h = Math.min(1, imgAspect / targetAspect);
        // Slightly upper-centered (35% from top) so faces & headlines stay inside frame initially
        const y = Math.max(0, (1 - h) * 0.35);
        return {
          x: 0,
          y,
          w,
          h,
        };
      }
    },
    []
  );

  // Load image into an offscreen working canvas (normalized max 1280x1400)
  useEffect(() => {
    if (!isOpen || !imageSrc) return;
    setLoadError(null);
    setImgDimensions(null);

    const img = new Image();
    if (/^https?:\/\//i.test(imageSrc)) {
      img.crossOrigin = 'anonymous';
    }

    img.onload = () => {
      const maxW = 1280;
      const maxH = 1400;
      let w = img.naturalWidth || img.width;
      let h = img.naturalHeight || img.height;

      if (w > maxW || h > maxH) {
        const scale = Math.min(maxW / w, maxH / h);
        w = Math.max(1, Math.round(w * scale));
        h = Math.max(1, Math.round(h * scale));
      }

      const offCanvas = document.createElement('canvas');
      offCanvas.width = w;
      offCanvas.height = h;
      const ctx = offCanvas.getContext('2d');
      if (!ctx) {
        setLoadError('ছবি প্রসেস করতে সমস্যা হয়েছে।');
        return;
      }
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, w, h);
      ctx.drawImage(img, 0, 0, w, h);

      sourceCanvasRef.current = offCanvas;
      setImgDimensions({ w, h });
      setPreset('16:9');
      setCrop(computeCenteredCrop(w, h, '16:9'));
    };

    img.onerror = () => {
      setLoadError(
        'অনলাইন লিংকের ছবিটি সরাসরি ক্রপ করা যাচ্ছে না। অনুগ্রহ করে ডিভাইস থেকে ছবিটি আপলোড করুন।'
      );
    };

    img.src = imageSrc;
  }, [isOpen, imageSrc, computeCenteredCrop]);

  // Apply preset change
  const handleSelectPreset = (newPreset: AspectPreset) => {
    setPreset(newPreset);
    if (!imgDimensions) return;
    setCrop(computeCenteredCrop(imgDimensions.w, imgDimensions.h, newPreset));
  };

  // Rotate image 90 degrees clockwise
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

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, rotated.width, rotated.height);
    ctx.translate(rotated.width / 2, rotated.height / 2);
    ctx.rotate(Math.PI / 2);
    ctx.drawImage(src, -oldW / 2, -oldH / 2);

    sourceCanvasRef.current = rotated;
    setImgDimensions({ w: rotated.width, h: rotated.height });
    setCrop(computeCenteredCrop(rotated.width, rotated.height, preset));
  };

  // Draw interactive workspace canvas + live 16:9 card preview canvas
  useEffect(() => {
    const src = sourceCanvasRef.current;
    const ws = workspaceCanvasRef.current;
    const pv = previewCanvasRef.current;
    if (!src || !imgDimensions || !ws) return;

    // Scale workspace canvas cleanly around ~900px longest side for sharp HiDPI rendering
    const targetMax = 920;
    const scale = Math.min(targetMax / imgDimensions.w, targetMax / imgDimensions.h);
    const cw = Math.max(120, Math.round(imgDimensions.w * scale));
    const ch = Math.max(120, Math.round(imgDimensions.h * scale));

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

      // Darken outside regions (top, bottom, left, right)
      ctx.fillStyle = 'rgba(8, 26, 18, 0.62)';
      // Top
      if (cy > 0) ctx.fillRect(0, 0, cw, cy);
      // Bottom
      if (cy + bh < ch) ctx.fillRect(0, cy + bh, cw, ch - (cy + bh));
      // Left
      if (cx > 0) ctx.fillRect(0, cy, cx, bh);
      // Right
      if (cx + bw < cw) ctx.fillRect(cx + bw, cy, cw - (cx + bw), bh);

      // Rule of thirds subtle grid lines
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.42)';
      ctx.lineWidth = Math.max(1, Math.round(cw / 550));
      ctx.beginPath();
      // Vertical thirds
      ctx.moveTo(cx + bw / 3, cy);
      ctx.lineTo(cx + bw / 3, cy + bh);
      ctx.moveTo(cx + (bw * 2) / 3, cy);
      ctx.lineTo(cx + (bw * 2) / 3, cy + bh);
      // Horizontal thirds
      ctx.moveTo(cx, cy + bh / 3);
      ctx.lineTo(cx + bw, cy + bh / 3);
      ctx.moveTo(cx, cy + (bh * 2) / 3);
      ctx.lineTo(cx + bw, cy + (bh * 2) / 3);
      ctx.stroke();

      // Main crop frame border
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = Math.max(2, Math.round(cw / 360));
      ctx.strokeRect(cx, cy, bw, bh);

      // Corner & Edge Handles in gold (#c89b3c) with white stroke
      const unit = Math.max(cw, ch);
      const cornerLen = Math.max(16, Math.round(unit * 0.036));
      const handleThick = Math.max(4, Math.round(unit * 0.008));

      ctx.strokeStyle = '#c89b3c';
      ctx.lineWidth = handleThick;
      ctx.lineCap = 'square';

      // Top-left L
      ctx.beginPath();
      ctx.moveTo(cx, cy + cornerLen);
      ctx.lineTo(cx, cy);
      ctx.lineTo(cx + cornerLen, cy);
      ctx.stroke();

      // Top-right L
      ctx.beginPath();
      ctx.moveTo(cx + bw - cornerLen, cy);
      ctx.lineTo(cx + bw, cy);
      ctx.lineTo(cx + bw, cy + cornerLen);
      ctx.stroke();

      // Bottom-left L
      ctx.beginPath();
      ctx.moveTo(cx, cy + bh - cornerLen);
      ctx.lineTo(cx, cy + bh);
      ctx.lineTo(cx + cornerLen, cy + bh);
      ctx.stroke();

      // Bottom-right L
      ctx.beginPath();
      ctx.moveTo(cx + bw - cornerLen, cy + bh);
      ctx.lineTo(cx + bw, cy + bh);
      ctx.lineTo(cx + bw, cy + bh - cornerLen);
      ctx.stroke();

      // Midpoint edge bars (top, bottom, left, right)
      const barLen = Math.max(20, Math.round(unit * 0.04));
      if (bw > cornerLen * 2.6) {
        ctx.beginPath();
        // Top bar
        ctx.moveTo(cx + bw / 2 - barLen / 2, cy);
        ctx.lineTo(cx + bw / 2 + barLen / 2, cy);
        // Bottom bar
        ctx.moveTo(cx + bw / 2 - barLen / 2, cy + bh);
        ctx.lineTo(cx + bw / 2 + barLen / 2, cy + bh);
        ctx.stroke();
      }
      if (bh > cornerLen * 2.6) {
        ctx.beginPath();
        // Left bar
        ctx.moveTo(cx, cy + bh / 2 - barLen / 2);
        ctx.lineTo(cx, cy + bh / 2 + barLen / 2);
        // Right bar
        ctx.moveTo(cx + bw, cy + bh / 2 - barLen / 2);
        ctx.lineTo(cx + bw, cy + bh / 2 + barLen / 2);
        ctx.stroke();
      }
    }

    // Draw Live 16:9 Card Preview
    if (pv) {
      const pw = 480;
      const ph = 270; // 16:9 card aspect
      if (pv.width !== pw || pv.height !== ph) {
        pv.width = pw;
        pv.height = ph;
      }
      const pctx = pv.getContext('2d');
      if (pctx) {
        pctx.fillStyle = '#0e2a20';
        pctx.fillRect(0, 0, pw, ph);

        const sx = crop.x * src.width;
        const sy = crop.y * src.height;
        const sw = Math.max(1, crop.w * src.width);
        const sh = Math.max(1, crop.h * src.height);

        // Ambient soft backdrop (visible when crop is non-16:9 so nothing gets cut off)
        pctx.save();
        pctx.filter = 'blur(12px)';
        pctx.globalAlpha = 0.5;
        const coverScale = Math.max(pw / sw, ph / sh) * 1.1;
        const bgW = sw * coverScale;
        const bgH = sh * coverScale;
        pctx.drawImage(src, sx, sy, sw, sh, (pw - bgW) / 2, (ph - bgH) / 2, bgW, bgH);
        pctx.restore();

        // Foreground contained cropped image (100% visible, 0px cut off)
        const fitScale = Math.min(pw / sw, ph / sh);
        const dw = sw * fitScale;
        const dh = sh * fitScale;
        pctx.drawImage(src, sx, sy, sw, sh, (pw - dw) / 2, (ph - dh) / 2, dw, dh);
      }
    }
  }, [crop, imgDimensions]);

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
    const cMidX = (cLeft + cRight) / 2;
    const cMidY = (cTop + cBottom) / 2;

    const r = isTouch ? 24 : 14;

    if (Math.hypot(px - cLeft, py - cTop) <= r) return 'nw';
    if (Math.hypot(px - cRight, py - cTop) <= r) return 'ne';
    if (Math.hypot(px - cRight, py - cBottom) <= r) return 'se';
    if (Math.hypot(px - cLeft, py - cBottom) <= r) return 'sw';

    // Edge bars / entire border segments
    const edgeTol = isTouch ? 18 : 10;
    if (px >= cLeft + r && px <= cRight - r && Math.abs(py - cTop) <= edgeTol) return 'n';
    if (px >= cLeft + r && px <= cRight - r && Math.abs(py - cBottom) <= edgeTol) return 's';
    if (py >= cTop + r && py <= cBottom - r && Math.abs(px - cLeft) <= edgeTol) return 'w';
    if (py >= cTop + r && py <= cBottom - r && Math.abs(px - cRight) <= edgeTol) return 'e';

    if (Math.hypot(px - cMidX, py - cTop) <= r) return 'n';
    if (Math.hypot(px - cMidX, py - cBottom) <= r) return 's';
    if (Math.hypot(px - cLeft, py - cMidY) <= r) return 'w';
    if (Math.hypot(px - cRight, py - cMidY) <= r) return 'e';

    if (px >= cLeft && px <= cRight && py >= cTop && py <= cBottom) {
      return 'move';
    }
    return 'none';
  };

  const modeToCursor = (mode: DragMode): string => {
    switch (mode) {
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
    const ws = workspaceCanvasRef.current;
    if (!ws || !imgDimensions) return;
    const rect = ws.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return;

    const px = e.clientX - rect.left;
    const py = e.clientY - rect.top;
    const mode = hitTestHandle(px, py, rect.width, rect.height, e.pointerType === 'touch');

    if (mode === 'none') return;

    e.preventDefault();
    ws.setPointerCapture(e.pointerId);

    // If user was on 'full' preset and starts resizing a handle, switch to 'free' so they can freely adjust
    if (preset === 'full' && mode !== 'move') {
      setPreset('free');
    }

    dragRef.current = {
      mode,
      startNx: px / rect.width,
      startNy: py / rect.height,
      startCrop: { ...crop },
    };
    setCursorClass(modeToCursor(mode));
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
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
    const mode = dragRef.current.mode;

    const minW = Math.min(0.4, Math.max(0.08, 44 / rect.width));
    const minH = Math.min(0.4, Math.max(0.08, 44 / rect.height));

    if (mode === 'move') {
      const nextX = Math.max(0, Math.min(1 - s.w, s.x + dx));
      const nextY = Math.max(0, Math.min(1 - s.h, s.y + dy));
      setCrop({ x: nextX, y: nextY, w: s.w, h: s.h });
      return;
    }

    const activePreset = preset === 'full' ? 'free' : preset;
    const targetAspect = getTargetAspect(activePreset);

    if (!targetAspect) {
      // Free-form independent edge/corner resizing
      let left = s.x;
      let top = s.y;
      let right = s.x + s.w;
      let bottom = s.y + s.h;

      if (mode.includes('w')) {
        left = Math.max(0, Math.min(right - minW, s.x + dx));
      }
      if (mode.includes('e')) {
        right = Math.min(1, Math.max(left + minW, s.x + s.w + dx));
      }
      if (mode.includes('n')) {
        top = Math.max(0, Math.min(bottom - minH, s.y + dy));
      }
      if (mode.includes('s')) {
        bottom = Math.min(1, Math.max(top + minH, s.y + s.h + dy));
      }

      setCrop({
        x: left,
        y: top,
        w: right - left,
        h: bottom - top,
      });
      return;
    }

    // Locked aspect ratio resizing: h = w * ratioFactor
    const ratioFactor = imgDimensions.w / (imgDimensions.h * targetAspect);
    const effectiveMinW = Math.max(minW, minH / ratioFactor);

    if (mode === 'se' || mode === 'nw' || mode === 'ne' || mode === 'sw') {
      if (mode === 'se') {
        const ax = s.x;
        const ay = s.y;
        const maxW = Math.min(1 - ax, (1 - ay) / ratioFactor);
        const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? dx : dy / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
        setCrop({ x: ax, y: ay, w, h: w * ratioFactor });
      } else if (mode === 'nw') {
        const ax = s.x + s.w;
        const ay = s.y + s.h;
        const maxW = Math.min(ax, ay / ratioFactor);
        const rawW = s.w - (Math.abs(dx) >= Math.abs(dy) ? dx : dy / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
        const h = w * ratioFactor;
        setCrop({ x: ax - w, y: ay - h, w, h });
      } else if (mode === 'ne') {
        const ax = s.x;
        const ay = s.y + s.h;
        const maxW = Math.min(1 - ax, ay / ratioFactor);
        const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? dx : -dy / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
        const h = w * ratioFactor;
        setCrop({ x: ax, y: ay - h, w, h });
      } else if (mode === 'sw') {
        const ax = s.x + s.w;
        const ay = s.y;
        const maxW = Math.min(ax, (1 - ay) / ratioFactor);
        const rawW = s.w + (Math.abs(dx) >= Math.abs(dy) ? -dx : dy / ratioFactor);
        const w = Math.max(Math.min(effectiveMinW, maxW), Math.min(maxW, rawW));
        const h = w * ratioFactor;
        setCrop({ x: ax - w, y: ay, w, h });
      }
    } else if (mode === 'n' || mode === 's') {
      const cx = s.x + s.w / 2;
      if (mode === 's') {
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
    } else if (mode === 'e' || mode === 'w') {
      const cy = s.y + s.h / 2;
      if (mode === 'e') {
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

  const exportImages = (useFullWithoutCrop: boolean) => {
    const src = sourceCanvasRef.current;
    if (!src) return;

    // 1. Full original image (always preserved so opening the news shows the complete photo!)
    const fullImageUrl = src.toDataURL('image/jpeg', 0.82);

    const isEffectivelyFull =
      useFullWithoutCrop ||
      (crop.x <= 0.005 && crop.y <= 0.005 && crop.w >= 0.99 && crop.h >= 0.99);

    if (isEffectivelyFull) {
      onComplete({
        fullImageUrl,
        croppedImageUrl: '',
      });
      return;
    }

    // 2. Cropped image for card previews
    const sx = Math.round(crop.x * src.width);
    const sy = Math.round(crop.y * src.height);
    const sw = Math.max(1, Math.round(crop.w * src.width));
    const sh = Math.max(1, Math.round(crop.h * src.height));

    const maxCropW = 900;
    const maxCropH = 720;
    let outW = sw;
    let outH = sh;
    if (outW > maxCropW || outH > maxCropH) {
      const sFactor = Math.min(maxCropW / outW, maxCropH / outH);
      outW = Math.max(1, Math.round(outW * sFactor));
      outH = Math.max(1, Math.round(outH * sFactor));
    }

    const cropCanvas = document.createElement('canvas');
    cropCanvas.width = outW;
    cropCanvas.height = outH;
    const cctx = cropCanvas.getContext('2d');
    if (!cctx) {
      onComplete({ fullImageUrl, croppedImageUrl: '' });
      return;
    }
    cctx.fillStyle = '#ffffff';
    cctx.fillRect(0, 0, outW, outH);
    cctx.drawImage(src, sx, sy, sw, sh, 0, 0, outW, outH);

    const croppedImageUrl = cropCanvas.toDataURL('image/jpeg', 0.85);
    onComplete({
      fullImageUrl,
      croppedImageUrl,
    });
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2.5 sm:p-4 overflow-y-auto">
      <div className="bg-white border-2 border-[#12432f] rounded-md shadow-2xl w-full max-w-4xl max-h-[95vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="bg-[#12432f] text-white px-4 sm:px-6 py-3.5 flex items-center justify-between border-b border-[#c89b3c]">
          <div className="flex items-center gap-2.5">
            <Crop className="w-5 h-5 text-[#c89b3c] flex-none" />
            <div>
              <h3 className="font-bold text-sm sm:text-base leading-tight">
                সংবাদের ছবি ক্রপ ও ফ্রেম সমন্বয় করুন
              </h3>
              <p className="text-[11px] sm:text-xs text-emerald-100/90 mt-0.5">
                সংবাদ কার্ডে প্রদর্শনের জন্য প্রয়োজনমতো ক্রপ করুন — সংবাদ ওপেন করলে সম্পূর্ণ ছবিটিই দেখাবে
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

        {/* Aspect Ratio & Transform Toolbar */}
        <div className="bg-[#faf7f0] px-4 sm:px-6 py-2.5 border-b border-[#dcd4c0] flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="text-xs font-bold text-[#12432f] mr-1">ক্রপ ফ্রেম:</span>
            {(
              [
                { id: '16:9', label: 'কার্ড সাইজ (১৬:৯)' },
                { id: 'free', label: 'ইচ্ছামতো (Free)' },
                { id: '4:3', label: '৪:৩ ফ্রেম' },
                { id: '1:1', label: '১:১ বর্গ' },
                { id: 'full', label: 'সম্পূর্ণ ছবি' },
              ] as { id: AspectPreset; label: string }[]
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleSelectPreset(opt.id)}
                className={`px-2.5 py-1 rounded text-xs font-bold transition-colors cursor-pointer ${
                  preset === opt.id
                    ? 'bg-[#12432f] text-white shadow-2xs'
                    : 'bg-white border border-[#dcd4c0] text-gray-700 hover:bg-emerald-50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleRotate90}
              className="px-2.5 py-1 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-[#12432f] hover:bg-emerald-50 flex items-center gap-1 cursor-pointer"
              title="ছবি ৯০ ডিগ্রি ঘোরান"
            >
              <RotateCw className="w-3.5 h-3.5" />
              <span>৯০° ঘোরান</span>
            </button>
            <button
              type="button"
              onClick={() => handleSelectPreset('16:9')}
              className="px-2.5 py-1 rounded text-xs font-bold bg-white border border-[#dcd4c0] text-gray-700 hover:bg-gray-100 flex items-center gap-1 cursor-pointer"
              title="পুনরায় ডিফল্ট ফ্রেমে আনুন"
            >
              <RefreshCcw className="w-3.5 h-3.5" />
              <span>রিসেট</span>
            </button>
          </div>
        </div>

        {/* Main Body: Interactive Crop Canvas + Live Card Preview */}
        <div className="p-4 sm:p-5 overflow-y-auto flex-1 bg-[#f4f2ec]">
          {loadError ? (
            <div className="bg-red-50 border border-red-200 text-red-800 p-6 rounded text-center text-sm font-medium">
              {loadError}
            </div>
          ) : !imgDimensions ? (
            <div className="py-16 text-center text-sm font-semibold text-gray-600">
              ছবি লোড হচ্ছে...
            </div>
          ) : (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
              {/* Left: Interactive Crop Canvas */}
              <div className="lg:col-span-8 flex flex-col items-center">
                <div className="w-full bg-[#1a2420] rounded-sm p-2 sm:p-3 flex items-center justify-center border border-[#dcd4c0] min-h-[240px]">
                  <canvas
                    ref={workspaceCanvasRef}
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={`max-w-full max-h-[42vh] sm:max-h-[48vh] w-auto h-auto block mx-auto touch-none select-none rounded-2xs shadow-md ${cursorClass}`}
                  />
                </div>
                <p className="text-[11.5px] text-gray-600 mt-2 text-center font-medium">
                  💡 ছবির ওপরের বক্সটি মাউস বা আঙুল দিয়ে টেনে ওপরে-নিচে সরান অথবা যেকোনো কোণা/ধার ধরে ছোট-বড় করুন
                </p>
              </div>

              {/* Right: Live News Card Preview */}
              <div className="lg:col-span-4 bg-white border border-[#dcd4c0] rounded-sm p-3.5 shadow-2xs space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-bold text-[#12432f] border-b border-gray-100 pb-2">
                  <Eye className="w-4 h-4 text-[#c89b3c]" />
                  <span>কার্ড প্রিভিউ (যেমন দেখাবে)</span>
                </div>

                <div className="border border-[#dcd4c0] border-t-4 border-t-[#12432f] rounded-xs overflow-hidden bg-white shadow-2xs">
                  <canvas
                    ref={previewCanvasRef}
                    className="w-full aspect-video block bg-[#0e2a20]"
                  />
                  <div className="p-2.5 bg-white">
                    <div className="text-[10px] text-emerald-800 font-bold mb-1">
                      সংবাদ কার্ড থাম্বনেইল
                    </div>
                    <div className="h-2.5 bg-gray-200 rounded w-11/12 mb-1.5" />
                    <div className="h-2 bg-gray-100 rounded w-2/3" />
                  </div>
                </div>

                <div className="bg-emerald-50/80 border border-emerald-200 rounded p-2.5 text-[11.5px] text-emerald-950 leading-relaxed">
                  <strong className="block mb-0.5 text-[#12432f]">✓ পূর্ণ ছবি অক্ষত থাকবে:</strong>
                  হোমপেজ ও সংবাদ তালিকায় এই ক্রপ করা অংশটি দেখাবে, আর কেউ সংবাদটি ওপেন করলে{' '}
                  <strong>সম্পূর্ণ মূল ছবিটিই</strong> বড় আকারে দেখতে পাবে।
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="bg-white px-4 sm:px-6 py-3 border-t border-[#dcd4c0] flex flex-wrap items-center justify-between gap-2.5">
          <button
            type="button"
            onClick={onCancel}
            className="btn btn-outline text-xs py-2 px-4 cursor-pointer font-bold"
          >
            বাতিল
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={!imgDimensions}
              onClick={() => exportImages(true)}
              className="px-3.5 py-2 rounded-xs border border-[#12432f] text-[#12432f] hover:bg-emerald-50 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-50"
            >
              <Maximize2 className="w-3.5 h-3.5" />
              <span>ক্রপ ছাড়াই সম্পূর্ণ ছবি নিন</span>
            </button>

            <button
              type="button"
              disabled={!imgDimensions}
              onClick={() => exportImages(false)}
              className="btn btn-gold text-xs py-2 px-5 flex items-center gap-1.5 cursor-pointer font-bold shadow-xs disabled:opacity-50"
            >
              <Check className="w-4 h-4" />
              <span>ক্রপ সম্পন্ন ও যুক্ত করুন</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
