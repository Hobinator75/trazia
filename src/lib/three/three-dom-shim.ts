// Hermes ships without a DOM. three.js and @react-three/fiber/native cope
// with most of that on their own (fiber polyfills TextureLoader to use
// expo-asset, and three guards its DOM-only paths with
// `typeof HTMLImageElement !== 'undefined'`), but there are still a few
// callsites that touch `document.*` / `window.*` directly:
//
//   - three.core.js → `function createElementNS(name) { return
//     document.createElementNS(...); }` is the helper behind every canvas
//     and image construction. Whenever a code path slips past the typed
//     guards (e.g. Material disposal in dev, ImageUtils helpers), the
//     bare `document.X` throws "Property 'document' doesn't exist".
//   - its-fine (dep of @react-three/fiber) reads `window.document?.createElement`
//     and `window.navigator?.product` to pick `useLayoutEffect` vs
//     `useEffect`. RN aliases `window` to `globalThis`, so it actually
//     reaches the optional-chained accesses. We just need them to exist
//     and return undefined.
//
// This shim installs a minimal `globalThis.document` + a few related
// shapes. Everything returns inert stub objects so three/fiber/its-fine
// never throw on the access itself; the real rendering goes through
// expo-gl's GLView, which doesn't depend on any of these stubs.
//
// Import once from app/_layout.tsx *before* any `three` /
// `@react-three/fiber/native` import in any production-rendered file.

interface StubCanvasContext2D {
  drawImage: (...args: unknown[]) => void;
  getImageData: () => { data: Uint8ClampedArray; width: number; height: number };
  putImageData: (...args: unknown[]) => void;
  fillRect: (...args: unknown[]) => void;
  clearRect: (...args: unknown[]) => void;
}

interface StubCanvas {
  width: number;
  height: number;
  style: Record<string, string>;
  getContext: (kind: string) => StubCanvasContext2D | null;
  toDataURL: () => string;
  addEventListener?: () => void;
  removeEventListener?: () => void;
}

interface StubElement {
  width: number;
  height: number;
  style: Record<string, string>;
  setAttribute: () => void;
  appendChild: () => void;
  addEventListener: () => void;
  removeEventListener: () => void;
  getContext?: (kind: string) => StubCanvasContext2D | null;
  toDataURL?: () => string;
  src?: string;
  onload?: ((this: unknown) => void) | null;
  onerror?: ((this: unknown, err: unknown) => void) | null;
}

function makeStubCanvas(): StubCanvas {
  return {
    width: 0,
    height: 0,
    style: {},
    getContext() {
      return {
        drawImage() {},
        getImageData() {
          return { data: new Uint8ClampedArray(0), width: 0, height: 0 };
        },
        putImageData() {},
        fillRect() {},
        clearRect() {},
      };
    },
    toDataURL() {
      return '';
    },
    addEventListener() {},
    removeEventListener() {},
  };
}

function makeStubElement(tag: string): StubElement | StubCanvas {
  if (tag === 'canvas') return makeStubCanvas();
  return {
    width: 0,
    height: 0,
    style: {},
    src: '',
    onload: null,
    onerror: null,
    setAttribute() {},
    appendChild() {},
    addEventListener() {},
    removeEventListener() {},
  };
}

type DocumentLike = {
  createElementNS?: (ns: string, tag: string) => StubElement | StubCanvas;
  createElement?: (tag: string) => StubElement | StubCanvas;
  hidden?: boolean;
  body?: { appendChild: () => void; removeChild: () => void };
  documentElement?: { style: Record<string, string> };
  addEventListener?: () => void;
  removeEventListener?: () => void;
  visibilityState?: string;
};

const g = globalThis as unknown as {
  document?: DocumentLike;
  HTMLImageElement?: unknown;
  HTMLCanvasElement?: unknown;
  HTMLVideoElement?: unknown;
};

if (typeof g.document === 'undefined') {
  g.document = {
    createElementNS: (_ns: string, tag: string) => makeStubElement(tag),
    createElement: (tag: string) => makeStubElement(tag),
    hidden: false,
    visibilityState: 'visible',
    body: { appendChild() {}, removeChild() {} },
    documentElement: { style: {} },
    addEventListener() {},
    removeEventListener() {},
  };
}

// three uses `typeof HTMLImageElement !== 'undefined' && image instanceof
// HTMLImageElement` to gate DOM paths. Leaving these globals undefined
// makes the gate evaluate false and three takes the safe branch — that's
// exactly what we want. Don't shim them with sentinel classes; that would
// trip the dangerous paths.

export {};
