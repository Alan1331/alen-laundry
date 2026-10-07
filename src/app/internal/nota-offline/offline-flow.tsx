"use client";

import { useEffect, useRef, useState } from "react";
import { secondaryButtonClass } from "@/components/styles";
import { prepareImage, readText, type OcrJob } from "@/lib/ocr-client";
import type { Prices } from "@/lib/pricing";
import { parseReceipt, type ParsedReceipt } from "@/lib/receipt";
import { CameraCapture } from "./camera-capture";
import { OfflineForm } from "./offline-form";

type Stage =
  | { kind: "choose"; error: string | null }
  | { kind: "camera" }
  | { kind: "reading"; percent: number; label: string }
  | { kind: "form"; parsed: ParsedReceipt | null; ocrText: string | null; notice: string | null };

const READ_HINT = "Periksa setiap isian dengan foto nota. Tanda \"Perlu dicek\" berarti bacaannya belum pasti.";

export function OfflineFlow({ prices }: { prices: Prices }) {
  const [stage, setStage] = useState<Stage>({ kind: "choose", error: null });
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);
  const job = useRef<OcrJob | null>(null);

  // Free the preview image when it is replaced or the page is left.
  useEffect(() => {
    return () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    };
  }, [photoUrl]);
  useEffect(() => () => job.current?.cancel(), []);

  function restart() {
    job.current?.cancel();
    setPhotoUrl(null);
    setStage({ kind: "choose", error: null });
  }

  function enterByHand() {
    setPhotoUrl(null);
    setStage({ kind: "form", parsed: null, ocrText: null, notice: null });
  }

  async function onPhoto(file: Blob) {
    setPhotoUrl(URL.createObjectURL(file));
    setStage({ kind: "reading", percent: 0, label: "Menyiapkan foto…" });

    let image: Blob;
    try {
      image = await prepareImage(file);
    } catch (error) {
      // The file itself is the problem (too big, not a picture), so no point blaming the connection.
      const reason = error instanceof Error ? error.message : "Foto tidak bisa diproses.";
      setStage({ kind: "form", parsed: null, ocrText: null, notice: `${reason} Pilih foto lain, atau isi manual di bawah.` });
      return;
    }

    try {
      const running = readText(image, (percent, label) => setStage({ kind: "reading", percent, label }));
      job.current = running;
      const text = await running.result;
      job.current = null;

      const parsed = parseReceipt(text);
      const readAnything = Object.values(parsed).some((field) => field.value !== null);
      setStage({
        kind: "form",
        parsed,
        ocrText: text,
        notice: readAnything
          ? READ_HINT
          : "Tidak ada tulisan yang bisa dibaca dari foto ini. Isi manual di bawah, atau ganti foto yang lebih terang dan lurus.",
      });
    } catch (error) {
      job.current = null;
      if (error instanceof Error && error.message === "Dibatalkan") return;
      console.error("OCR failed", error);
      const reason = error instanceof Error ? error.message : "";
      setStage({
        kind: "form",
        parsed: null,
        ocrText: null,
        notice: `Foto belum bisa dibaca${reason ? ` (${reason})` : ""}. Cek koneksi internet, lalu coba lagi, atau isi manual di bawah.`,
      });
    }
  }

  if (stage.kind === "form") {
    return (
      <OfflineForm
        key={`${photoUrl ?? "manual"}-${stage.ocrText?.length ?? 0}`}
        prices={prices}
        parsed={stage.parsed}
        photoUrl={photoUrl}
        ocrText={stage.ocrText}
        notice={stage.notice}
        onRestart={restart}
      />
    );
  }

  if (stage.kind === "camera") {
    return (
      <CameraCapture
        onUse={(photo) => void onPhoto(photo)}
        onCancel={restart}
        onFail={(message) => setStage({ kind: "choose", error: message })}
      />
    );
  }

  if (stage.kind === "reading") {
    return (
      <div className="space-y-4" aria-live="polite">
        {photoUrl && (
          // eslint-disable-next-line @next/next/no-img-element -- a local blob URL, never a remote image
          <img src={photoUrl} alt="Foto nota yang sedang dibaca" className="max-h-64 w-full rounded-2xl border border-line object-contain" />
        )}
        <p className="font-semibold">
          {stage.label} {stage.percent > 0 && <span className="font-mono">{stage.percent}%</span>}
        </p>
        <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={stage.percent} className="h-3 overflow-hidden rounded-full bg-brand-wash">
          <div className="h-full rounded-full bg-brand transition-[width] duration-200 ease-out" style={{ width: `${Math.max(stage.percent, 4)}%` }} />
        </div>
        <p className="text-sm text-ink-soft">Foto hanya diproses di HP ini dan tidak dikirim ke mana pun. Scan pertama bisa lebih lama.</p>
        <button type="button" onClick={restart} className={secondaryButtonClass}>
          Batal
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {stage.error && (
        <p role="alert" className="rounded-xl bg-bad-wash px-4 py-3 text-sm font-medium text-bad">
          {stage.error}
        </p>
      )}
      <button
        type="button"
        onClick={() => setStage({ kind: "camera" })}
        className="press flex min-h-14 w-full items-center justify-center rounded-xl bg-brand px-5 text-base font-semibold text-white hover:bg-brand-strong"
      >
        Foto nota
      </button>
      <label
        htmlFor="nota-photo"
        className={`${secondaryButtonClass} w-full cursor-pointer has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-brand`}
      >
        Pilih dari galeri
        <input
          id="nota-photo"
          type="file"
          accept="image/*"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onPhoto(file);
          }}
        />
      </label>
      <button type="button" onClick={enterByHand} className={`${secondaryButtonClass} w-full`}>
        Isi manual
      </button>
      <p className="text-sm text-ink-soft">
        Ambil foto nota yang terang dan lurus, tulisan memenuhi layar. Hasil bacaan selalu kamu periksa dulu sebelum disimpan.
      </p>
    </div>
  );
}
