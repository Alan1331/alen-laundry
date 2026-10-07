"use client";

import { useEffect, useEffectEvent, useRef, useState } from "react";
import { primaryButtonClass, secondaryButtonClass } from "@/components/styles";
import { CAMERA_CONSTRAINTS, cameraMessage, cameraProblem } from "@/lib/camera";

type Shot = { blob: Blob; url: string };

/**
 * Full-screen live back-camera view inside the app. "Ambil foto" freezes a still to confirm or retake.
 * The photo stays in the browser, like a gallery pick. The camera is off whenever no live view is shown.
 */
export function CameraCapture({
  onUse,
  onCancel,
  onFail,
}: {
  onUse: (photo: Blob) => void;
  onCancel: () => void;
  onFail: (message: string) => void;
}) {
  const dialog = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const [shot, setShot] = useState<Shot | null>(null);
  const [ready, setReady] = useState(false);

  // Full-screen view: focus moves into it, the page behind must not scroll, and Escape works like "Batal".
  const cancel = useEffectEvent(() => onCancel());
  useEffect(() => {
    dialog.current?.focus();
    const { overflow } = document.body.style;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") cancel();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = overflow;
      window.removeEventListener("keydown", onKey);
    };
  }, []);

  const fail = useEffectEvent((error: unknown) => onFail(cameraMessage(cameraProblem(error, window.isSecureContext))));

  // Runs while the live view is on screen; the cleanup stops every track, which also turns the camera light off.
  useEffect(() => {
    if (shot) return;
    let stream: MediaStream | null = null;
    let left = false;

    void (async () => {
      try {
        if (!navigator.mediaDevices?.getUserMedia) throw new TypeError("getUserMedia is not available");
        const opened = await navigator.mediaDevices.getUserMedia(CAMERA_CONSTRAINTS);
        if (left) {
          opened.getTracks().forEach((track) => track.stop());
          return;
        }
        stream = opened;
        if (video.current) {
          video.current.srcObject = opened;
          await video.current.play().catch(() => {});
        }
      } catch (error) {
        if (!left) fail(error);
      }
    })();

    return () => {
      left = true;
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [shot]);

  useEffect(() => {
    return () => {
      if (shot) URL.revokeObjectURL(shot.url);
    };
  }, [shot]);

  function takeShot() {
    const el = video.current;
    if (!el || !el.videoWidth) return;
    const canvas = document.createElement("canvas");
    canvas.width = el.videoWidth;
    canvas.height = el.videoHeight;
    canvas.getContext("2d")?.drawImage(el, 0, 0, canvas.width, canvas.height);
    canvas.toBlob(
      (blob) => {
        if (!blob) return;
        setReady(false);
        setShot({ blob, url: URL.createObjectURL(blob) });
      },
      "image/jpeg",
      0.92,
    );
  }

  return (
    <div
      ref={dialog}
      role="dialog"
      aria-modal="true"
      aria-label="Kamera foto nota"
      tabIndex={-1}
      className="fixed inset-0 z-50 flex flex-col bg-black text-white outline-none"
    >
      <div className="relative min-h-0 flex-1">
        {shot ? (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob URL, never a remote image
          <img src={shot.url} alt="Foto nota yang baru diambil" className="absolute inset-0 h-full w-full object-contain" />
        ) : (
          <>
            <video
              ref={video}
              autoPlay
              muted
              playsInline
              onPlaying={() => setReady(true)}
              aria-label="Tampilan kamera"
              className="absolute inset-0 h-full w-full object-cover"
            />
            <div aria-hidden className="pointer-events-none absolute inset-x-6 inset-y-8 rounded-2xl border-2 border-dashed border-white/80" />
            {!ready && (
              <p className="absolute inset-0 grid place-items-center text-base font-semibold" aria-live="polite">
                Membuka kamera…
              </p>
            )}
          </>
        )}
      </div>

      <div className="space-y-3 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))]">
        <p className="text-center text-sm text-white/85" aria-live="polite">
          {shot
            ? "Tulisan di foto terbaca jelas? Kalau buram atau terpotong, foto ulang."
            : "Pas-kan nota di dalam bingkai. Pegang HP lurus di atas nota, di tempat yang terang."}
        </p>
        {shot ? (
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <button type="button" onClick={() => setShot(null)} className={secondaryButtonClass}>
              Foto ulang
            </button>
            <button type="button" onClick={() => onUse(shot.blob)} className={primaryButtonClass}>
              Pakai foto ini
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-[1fr_2fr] gap-3">
            <button type="button" onClick={onCancel} className={secondaryButtonClass}>
              Batal
            </button>
            <button type="button" onClick={takeShot} disabled={!ready} className={primaryButtonClass}>
              Ambil foto
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
