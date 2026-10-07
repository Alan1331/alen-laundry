import { describe, expect, it } from "vitest";
import { CAMERA_CONSTRAINTS, cameraMessage, cameraProblem, type CameraProblem } from "./camera";

const named = (name: string) => ({ name, message: "" });

describe("camera start failures [camera-capture/AC-1]", () => {
  it("names each browser error [camera-capture/AC-1]", () => {
    const cases: [unknown, CameraProblem][] = [
      [named("NotAllowedError"), "denied"],
      [named("PermissionDeniedError"), "denied"],
      [named("SecurityError"), "insecure"],
      [named("NotFoundError"), "missing"],
      [named("DevicesNotFoundError"), "missing"],
      [named("NotReadableError"), "busy"],
      [named("TrackStartError"), "busy"],
      [named("AbortError"), "busy"],
      [named("OverconstrainedError"), "constraints"],
      [new TypeError("getUserMedia is not a function"), "unsupported"],
      [named("SomethingNew"), "unknown"],
      [null, "unknown"],
      ["kaboom", "unknown"],
    ];
    for (const [error, problem] of cases) expect(cameraProblem(error, true)).toBe(problem);
  });

  it("blames the plain-http address first, whatever the error [camera-capture/AC-1]", () => {
    expect(cameraProblem(named("NotAllowedError"), false)).toBe("insecure");
    expect(cameraProblem(undefined, false)).toBe("insecure");
  });

  it("gives every problem its own Indonesian message that says what to do [camera-capture/AC-1]", () => {
    const problems: CameraProblem[] = ["insecure", "unsupported", "denied", "missing", "busy", "constraints", "unknown"];
    const messages = problems.map(cameraMessage);
    expect(new Set(messages).size).toBe(problems.length);
    expect(cameraMessage("denied")).toContain("Izinkan kamera");
    expect(cameraMessage("insecure")).toContain("https");
    expect(cameraMessage("missing")).toContain("galeri");
  });
});

describe("camera constraints [camera-capture/AC-2]", () => {
  it("prefers the back camera and a sharp picture, as wishes only [camera-capture/AC-2]", () => {
    expect(CAMERA_CONSTRAINTS.audio).toBe(false);
    expect(CAMERA_CONSTRAINTS.video).toEqual({
      facingMode: { ideal: "environment" },
      width: { ideal: 1920 },
      height: { ideal: 1080 },
    });
  });
});
