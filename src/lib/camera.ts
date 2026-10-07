// Pure helpers for the in-page camera on the walk-in nota page. The camera itself lives in a client component.

/** Back camera and a sharp picture when the phone has them; `ideal` never makes the request fail. */
export const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    facingMode: { ideal: "environment" },
    width: { ideal: 1920 },
    height: { ideal: 1080 },
  },
};

export type CameraProblem = "insecure" | "unsupported" | "denied" | "missing" | "busy" | "constraints" | "unknown";

/** Why the camera could not start. `secure` is `window.isSecureContext`; browsers hide the camera on plain http. */
export function cameraProblem(error: unknown, secure: boolean): CameraProblem {
  if (!secure) return "insecure";
  const name = typeof error === "object" && error !== null && "name" in error ? String(error.name) : "";
  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
      return "denied";
    case "SecurityError":
      return "insecure";
    case "NotFoundError":
    case "DevicesNotFoundError":
      return "missing";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "busy";
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "constraints";
    case "TypeError":
      return "unsupported";
    default:
      return "unknown";
  }
}

const MESSAGES: Record<CameraProblem, string> = {
  insecure: "Kamera hanya bisa dibuka lewat alamat https. Pilih foto dari galeri, atau buka website lewat alamat https.",
  unsupported: "Browser ini tidak bisa membuka kamera. Pilih foto dari galeri, atau pakai Chrome terbaru.",
  denied: "Izin kamera ditolak. Izinkan kamera untuk website ini di pengaturan browser, lalu tekan Foto nota lagi.",
  missing: "Kamera tidak ditemukan di perangkat ini. Pilih foto dari galeri.",
  busy: "Kamera sedang dipakai aplikasi lain. Tutup aplikasi itu, lalu tekan Foto nota lagi.",
  constraints: "Kamera tidak bisa dibuka dengan pengaturan ini. Pilih foto dari galeri.",
  unknown: "Kamera tidak bisa dibuka. Coba lagi, atau pilih foto dari galeri.",
};

export function cameraMessage(problem: CameraProblem): string {
  return MESSAGES[problem];
}
