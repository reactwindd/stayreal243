"use client";

import { useEffect, useRef, useState } from "react";
import { Check, Crop, X, ZoomIn } from "lucide-react";
import { useBackToClose } from "@/lib/use-back-to-close";
import { useScrollLock } from "@/lib/use-scroll-lock";
import { useLocale } from "./LocaleProvider";

const VIEWPORT_PX = 300;
const OUTPUT_PX = 800;

export function SquareImageCropper({
  file,
  onCancel,
  onCropped,
}: {
  file: File;
  onCancel: () => void;
  onCropped: (croppedFile: File, previewUrl: string) => void;
}) {
  const { t } = useLocale();
  useScrollLock(true);
  useBackToClose(true, onCancel);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const [naturalSize, setNaturalSize] = useState({ w: 1, h: 1 });
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  }>({ active: false, startX: 0, startY: 0, origX: 0, origY: 0 });
  const imgRef = useRef<HTMLImageElement | null>(null);

  useEffect(() => {
    const url = URL.createObjectURL(file);
    setImageUrl(url);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    return () => URL.revokeObjectURL(url);
  }, [file]);

  // Base scale so the shorter side fills the 1:1 square viewport at zoom = 1
  const baseScale = Math.max(
    VIEWPORT_PX / naturalSize.w,
    VIEWPORT_PX / naturalSize.h
  );
  const effectiveScale = baseScale * zoom;
  const renderedW = naturalSize.w * effectiveScale;
  const renderedH = naturalSize.h * effectiveScale;

  function clampOffset(nextX: number, nextY: number, scale = effectiveScale) {
    const maxX = Math.max(0, (naturalSize.w * scale - VIEWPORT_PX) / 2);
    const maxY = Math.max(0, (naturalSize.h * scale - VIEWPORT_PX) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, nextX)),
      y: Math.min(maxY, Math.max(-maxY, nextY)),
    };
  }

  function handlePointerDown(e: React.PointerEvent<HTMLDivElement>) {
    e.currentTarget.setPointerCapture(e.pointerId);
    dragRef.current = {
      active: true,
      startX: e.clientX,
      startY: e.clientY,
      origX: offset.x,
      origY: offset.y,
    };
  }

  function handlePointerMove(e: React.PointerEvent<HTMLDivElement>) {
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    setOffset(clampOffset(dragRef.current.origX + dx, dragRef.current.origY + dy));
  }

  function handlePointerUp() {
    dragRef.current.active = false;
  }

  function handleZoomChange(nextZoom: number) {
    setZoom(nextZoom);
    setOffset((prev) => clampOffset(prev.x, prev.y, baseScale * nextZoom));
  }

  function handleApplyCrop() {
    const img = imgRef.current;
    if (!img) return;

    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_PX;
    canvas.height = OUTPUT_PX;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Map viewport coordinates back to natural image pixels
    const ratio = OUTPUT_PX / VIEWPORT_PX;
    const drawW = renderedW * ratio;
    const drawH = renderedH * ratio;
    const drawX = (OUTPUT_PX - drawW) / 2 + offset.x * ratio;
    const drawY = (OUTPUT_PX - drawH) / 2 + offset.y * ratio;

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, OUTPUT_PX, OUTPUT_PX);
    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        const cropped = new File([blob], "product-1x1.jpg", {
          type: "image/jpeg",
        });
        const previewUrl = URL.createObjectURL(blob);
        onCropped(cropped, previewUrl);
      },
      "image/jpeg",
      0.9
    );
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div
        className="fixed inset-0 bg-zinc-950/60 backdrop-blur-[1px]"
        onClick={onCancel}
      />
      <div
        role="dialog"
        aria-label="Crop product image to 1:1 square"
        className="relative z-10 w-full max-w-md rounded-2xl border border-zinc-200 bg-white p-6 shadow-2xl"
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Crop className="h-4 w-4 text-zinc-700" />
            <h3 className="text-base font-semibold text-zinc-900">
              {t.products.cropTitle}
            </h3>
          </div>
          <button
            type="button"
            onClick={onCancel}
            className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <p className="mb-3 text-xs text-zinc-500">{t.products.cropDesc}</p>

        {/* Forced 1:1 square viewport */}
        <div className="flex justify-center">
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            style={{ width: VIEWPORT_PX, height: VIEWPORT_PX }}
            className="relative cursor-grab touch-none overflow-hidden rounded-xl border-2 border-zinc-900 bg-zinc-100 active:cursor-grabbing"
          >
            {imageUrl && (
              <img
                ref={imgRef}
                src={imageUrl}
                alt="Crop preview"
                draggable={false}
                onLoad={(e) => {
                  const target = e.currentTarget;
                  setNaturalSize({
                    w: target.naturalWidth || 1,
                    h: target.naturalHeight || 1,
                  });
                }}
                style={{
                  width: renderedW,
                  height: renderedH,
                  transform: `translate(${(VIEWPORT_PX - renderedW) / 2 + offset.x}px, ${(VIEWPORT_PX - renderedH) / 2 + offset.y}px)`,
                }}
                className="pointer-events-none max-w-none select-none"
              />
            )}

            {/* Rule-of-thirds overlay */}
            <div className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3">
              <div className="border-r border-b border-white/35" />
              <div className="border-r border-b border-white/35" />
              <div className="border-b border-white/35" />
              <div className="border-r border-b border-white/35" />
              <div className="border-r border-b border-white/35" />
              <div className="border-b border-white/35" />
              <div className="border-r border-white/35" />
              <div className="border-r border-white/35" />
              <div />
            </div>
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <ZoomIn className="h-4 w-4 shrink-0 text-zinc-500" />
          <input
            type="range"
            min={1}
            max={4}
            step={0.05}
            value={zoom}
            onChange={(e) => handleZoomChange(Number(e.target.value))}
            className="w-full accent-zinc-900"
            aria-label="Zoom"
          />
          <span className="w-10 text-right text-xs font-medium text-zinc-600">
            {zoom.toFixed(1)}×
          </span>
        </div>

        <div className="mt-5 flex justify-end gap-2">
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-zinc-300 bg-white px-4 py-2 text-sm font-medium text-zinc-700 hover:bg-zinc-50"
          >
            {t.products.cancel}
          </button>
          <button
            type="button"
            onClick={handleApplyCrop}
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
          >
            <Check className="h-4 w-4" />
            {t.products.usePhoto}
          </button>
        </div>
      </div>
    </div>
  );
}
