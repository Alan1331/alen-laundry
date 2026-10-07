// Browser only: uses canvas and Web Workers. Import it from client components.

export const MAX_PHOTO_BYTES = 15 * 1024 * 1024;
const MAX_SIDE_PX = 1600;

/**
 * Shrinks the photo and turns it into higher-contrast greyscale, which makes Tesseract faster and
 * more accurate on phone photos. The original (a gallery file or a camera shot) is untouched and never uploaded.
 */
export async function prepareImage(file: Blob): Promise<Blob> {
  if (file.size > MAX_PHOTO_BYTES) throw new Error("Foto terlalu besar (maksimal 15 MB).");

  let bitmap: ImageBitmap;
  try {
    // Honours the photo's rotation flag, so a portrait photo is not read sideways.
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error("Foto tidak bisa dibuka. Pakai foto JPG atau PNG.");
  }

  const scale = Math.min(1, MAX_SIDE_PX / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));

  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser ini tidak bisa memproses foto.");
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  const image = context.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  for (let i = 0; i < data.length; i += 4) {
    const grey = 0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2];
    const stretched = Math.max(0, Math.min(255, (grey - 128) * 1.4 + 128));
    data[i] = data[i + 1] = data[i + 2] = stretched;
  }
  context.putImageData(image, 0, 0);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("Foto tidak bisa diproses."))), "image/png");
  });
}

export type OcrJob = { result: Promise<string>; cancel: () => void };

/**
 * Reads the text in an image with Tesseract (Indonesian and English). Tesseract is loaded only now,
 * and its files are fetched on the first scan, then cached by the browser. Report progress as 0 to 100.
 */
export function readText(image: Blob, onProgress: (percent: number, label: string) => void): OcrJob {
  let cancelled = false;
  let terminate: (() => Promise<unknown>) | null = null;

  const result = (async () => {
    onProgress(0, "Menyiapkan pembaca nota…");
    const { createWorker } = await import("tesseract.js");
    if (cancelled) throw new Error("Dibatalkan");

    const worker = await createWorker(["ind", "eng"], 1, {
      logger: (message) => {
        if (message.status === "recognizing text") onProgress(Math.round(message.progress * 100), "Membaca nota…");
        else onProgress(0, "Menyiapkan pembaca nota…");
      },
    });
    terminate = () => worker.terminate();
    if (cancelled) {
      await worker.terminate();
      throw new Error("Dibatalkan");
    }

    try {
      const { data } = await worker.recognize(image);
      return data.text;
    } finally {
      await worker.terminate();
      terminate = null;
    }
  })();

  return {
    result,
    cancel: () => {
      cancelled = true;
      void terminate?.();
    },
  };
}
