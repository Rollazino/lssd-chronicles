import { useEffect, useMemo, useRef, useState, type PointerEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

type ProfileImageCropperProps = {
  file: File | null;
  onCancel: () => void;
  onApply: (file: File) => void | Promise<void>;
};

const CROP_SIZE = 360;
const OUTPUT_SIZE = 512;

const ProfileImageCropper = ({ file, onCancel, onApply }: ProfileImageCropperProps) => {
  const imageUrl = useMemo(() => file ? URL.createObjectURL(file) : "", [file]);
  const cropAreaRef = useRef<HTMLDivElement>(null);
  const [image, setImage] = useState<HTMLImageElement | null>(null);
  const [cropSize, setCropSize] = useState(CROP_SIZE);
  const [zoom, setZoom] = useState(1);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [drag, setDrag] = useState<{
    pointerId: number;
    clientX: number;
    clientY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    return () => {
      if (imageUrl) URL.revokeObjectURL(imageUrl);
    };
  }, [imageUrl]);

  useEffect(() => {
    setImage(null);
    setZoom(1);
    setOffset({ x: 0, y: 0 });
    setError("");
  }, [file]);

  const scale = image
    ? Math.max(cropSize / image.naturalWidth, cropSize / image.naturalHeight) * zoom
    : 1;
  const renderedWidth = image ? image.naturalWidth * scale : cropSize;
  const renderedHeight = image ? image.naturalHeight * scale : cropSize;
  const currentOffset = {
    x: Math.max(-(renderedWidth - cropSize) / 2, Math.min((renderedWidth - cropSize) / 2, offset.x)),
    y: Math.max(-(renderedHeight - cropSize) / 2, Math.min((renderedHeight - cropSize) / 2, offset.y)),
  };

  useEffect(() => {
    const cropArea = cropAreaRef.current;
    if (!cropArea) return;
    const observer = new ResizeObserver(([entry]) => setCropSize(entry.contentRect.width));
    observer.observe(cropArea);
    return () => observer.disconnect();
  }, []);

  const handlePointerDown = (event: PointerEvent<HTMLDivElement>) => {
    if (!image) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    setDrag({
      pointerId: event.pointerId,
      clientX: event.clientX,
      clientY: event.clientY,
      offsetX: currentOffset.x,
      offsetY: currentOffset.y,
    });
  };

  const handlePointerMove = (event: PointerEvent<HTMLDivElement>) => {
    if (!drag || drag.pointerId !== event.pointerId) return;
    setOffset({ x: drag.offsetX + event.clientX - drag.clientX, y: drag.offsetY + event.clientY - drag.clientY });
  };

  const createCroppedImage = async () => {
    if (!image || !file) return;
    setSaving(true);
    setError("");
    const canvas = document.createElement("canvas");
    canvas.width = OUTPUT_SIZE;
    canvas.height = OUTPUT_SIZE;
    const context = canvas.getContext("2d");
    if (!context) {
      setError("Ořez obrázku se nepodařilo připravit.");
      setSaving(false);
      return;
    }

    const sourceSize = cropSize / scale;
    const sourceX = image.naturalWidth / 2 - currentOffset.x / scale - sourceSize / 2;
    const sourceY = image.naturalHeight / 2 - currentOffset.y / scale - sourceSize / 2;
    context.drawImage(image, sourceX, sourceY, sourceSize, sourceSize, 0, 0, OUTPUT_SIZE, OUTPUT_SIZE);

    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/png"));
    if (!blob) {
      setError("Ořezaný obrázek se nepodařilo vytvořit.");
      setSaving(false);
      return;
    }
    try {
      await onApply(new File([blob], "profile.png", { type: "image/png", lastModified: Date.now() }));
    } catch (applyError) {
      setError(`Ořezanou fotografii se nepodařilo uložit: ${applyError instanceof Error ? applyError.message : "Neznámá chyba"}`);
      setSaving(false);
      return;
    }
    setSaving(false);
    onCancel();
  };

  return (
    <Dialog open={Boolean(file)} onOpenChange={(open) => { if (!open && !saving) onCancel(); }}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle>Upravit obrázek</DialogTitle>
          <DialogDescription>Posuňte fotografii a nastavte přiblížení. Výsledný portrét bude kruhový.</DialogDescription>
        </DialogHeader>
        <div
            ref={cropAreaRef}
          className="relative mx-auto aspect-square w-full max-w-[360px] touch-none cursor-grab overflow-hidden rounded-full border-4 border-background bg-muted active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={() => setDrag(null)}
          onPointerCancel={() => setDrag(null)}
          aria-label="Oblast ořezu fotografie"
        >
          {imageUrl && (
            <img
              src={imageUrl}
              alt="Náhled ořezu fotografie"
              onLoad={(event) => setImage(event.currentTarget)}
              onError={() => setError("Vybraný obrázek se nepodařilo načíst.")}
              draggable={false}
              className="pointer-events-none max-w-none select-none"
              style={{
                position: "absolute",
                left: "50%",
                top: "50%",
                width: renderedWidth,
                height: renderedHeight,
                transform: `translate(calc(-50% + ${currentOffset.x}px), calc(-50% + ${currentOffset.y}px))`,
              }}
            />
          )}
        </div>
        <label className="flex items-center gap-3 text-sm text-muted-foreground">
          <span aria-hidden="true">−</span>
          <input
            type="range"
            min="1"
            max="3"
            step="0.01"
            value={zoom}
            onChange={(event) => setZoom(Number(event.target.value))}
            className="w-full accent-primary"
            aria-label="Přiblížení fotografie"
          />
          <span aria-hidden="true">+</span>
        </label>
        {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
        <div className="flex justify-end gap-2">
          <Button type="button" variant="outline" disabled={saving} onClick={onCancel}>Zrušit</Button>
          <Button type="button" disabled={!image || saving} onClick={() => void createCroppedImage()}>
            {saving ? "Ukládám…" : "Použít fotografii"}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export default ProfileImageCropper;
