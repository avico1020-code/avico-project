type CvModule = {
  onRuntimeInitialized?: () => void;
  Mat?: unknown;
  ORB?: unknown;
  BFMatcher?: unknown;
};

declare global {
  // eslint-disable-next-line no-var
  var cv: CvModule | undefined;
}

let loadPromise: Promise<CvModule> | null = null;

function getGlobalCv(): CvModule | undefined {
  return (self as unknown as { cv?: CvModule }).cv;
}

/**
 * Loads local OpenCV.js (from /opencv/opencv.js) — no CDN.
 * Times out so stitching can fall back to NCC instead of hanging forever.
 */
export function loadOpenCv(
  scriptUrl = "/opencv/opencv.js",
  timeoutMs = 12_000
): Promise<CvModule> {
  const existing = getGlobalCv();
  if (existing?.Mat) {
    return Promise.resolve(existing);
  }
  if (loadPromise) return loadPromise;

  loadPromise = new Promise<CvModule>((resolve, reject) => {
    let settled = false;
    const finishOk = (cv: CvModule) => {
      if (settled) return;
      settled = true;
      resolve(cv);
    };
    const finishErr = (err: Error) => {
      if (settled) return;
      settled = true;
      loadPromise = null;
      reject(err);
    };

    const timer = setTimeout(() => {
      finishErr(new Error("OPENCV_LOAD_TIMEOUT"));
    }, timeoutMs);

    const watchReady = (cv: CvModule) => {
      if (cv.Mat) {
        clearTimeout(timer);
        finishOk(cv);
        return;
      }
      const prev = cv.onRuntimeInitialized;
      cv.onRuntimeInitialized = () => {
        try {
          prev?.();
        } catch {
          // ignore
        }
        clearTimeout(timer);
        finishOk(cv);
      };
    };

    try {
      if (typeof importScripts === "function") {
        importScripts(scriptUrl);
        const cv = getGlobalCv();
        if (!cv) {
          clearTimeout(timer);
          finishErr(new Error("OPENCV_LOAD_FAILED"));
          return;
        }
        watchReady(cv);
        return;
      }

      if (typeof document === "undefined") {
        clearTimeout(timer);
        finishErr(new Error("OPENCV_LOAD_FAILED"));
        return;
      }

      const script = document.createElement("script");
      script.src = scriptUrl;
      script.async = true;
      script.onload = () => {
        const cv = getGlobalCv();
        if (!cv) {
          clearTimeout(timer);
          finishErr(new Error("OPENCV_LOAD_FAILED"));
          return;
        }
        watchReady(cv);
      };
      script.onerror = () => {
        clearTimeout(timer);
        finishErr(new Error("OPENCV_LOAD_FAILED"));
      };
      document.head.appendChild(script);
    } catch (err) {
      clearTimeout(timer);
      finishErr(err instanceof Error ? err : new Error("OPENCV_LOAD_FAILED"));
    }
  });

  return loadPromise;
}
