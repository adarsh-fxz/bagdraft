/** Pre-rendered art, loaded once per page and shared by every stage. */
const SOURCES = {
  ornaments: "/scene/ornaments.webp",
  sleds: "/scene/sleds.webp",
  sledFront: "/scene/sled-front.webp",
  track: "/scene/track.webp",
  giftBox: "/scene/gift-box.webp",
  giftLid: "/scene/gift-lid.webp",
} as const;

export type SpriteName = keyof typeof SOURCES;

const images = new Map<SpriteName, Promise<HTMLImageElement>>();

function loadImage(name: SpriteName): Promise<HTMLImageElement> {
  const pending = images.get(name);
  if (pending) return pending;
  const image = new Image();
  image.src = SOURCES[name];
  const loaded = image.decode().then(() => image);
  images.set(name, loaded);
  // A failed download may be retried by the next stage that asks for it.
  loaded.catch(() => images.delete(name));
  return loaded;
}

/** Enough for every ornament and sled at one size, plus the ones in flight. */
const MAX_SCALED = 96;

export interface Region {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * Loaded images plus copies already scaled to the size they are drawn at. Drawing a copy
 * one to one is several times cheaper than scaling the sheet on every frame.
 */
export class Sprites {
  private readonly loaded = new Map<SpriteName, HTMLImageElement>();
  private readonly failed = new Set<SpriteName>();
  private readonly scaled = new Map<string, HTMLCanvasElement>();

  constructor(private readonly onLoad: () => void) {}

  request(names: readonly SpriteName[]): void {
    for (const name of names) {
      if (this.loaded.has(name)) continue;
      loadImage(name)
        .then((image) => {
          this.loaded.set(name, image);
          this.onLoad();
        })
        .catch(() => {
          // The scene still works without a sprite; the interface carries the information.
          this.failed.add(name);
        });
    }
  }

  /** Whether nothing in the list is still on its way. */
  settled(names: readonly SpriteName[]): boolean {
    return names.every((name) => this.loaded.has(name) || this.failed.has(name));
  }

  get(name: SpriteName): HTMLImageElement | null {
    return this.loaded.get(name) ?? null;
  }

  /** A region of a sheet scaled to `width` device pixels. */
  scaledTo(name: SpriteName, region: Region, width: number): HTMLCanvasElement | null {
    const image = this.loaded.get(name);
    if (!image) return null;
    const pixels = Math.max(1, Math.round(width));
    const key = `${name}:${region.x}:${region.y}:${pixels}`;
    const cached = this.scaled.get(key);
    if (cached) return cached;
    if (this.scaled.size >= MAX_SCALED) this.scaled.clear();
    const canvas = document.createElement("canvas");
    canvas.width = pixels;
    canvas.height = Math.max(1, Math.round((pixels * region.height) / region.width));
    const context = canvas.getContext("2d")!;
    context.imageSmoothingQuality = "high";
    const { x, y, width: w, height: h } = region;
    context.drawImage(image, x, y, w, h, 0, 0, canvas.width, canvas.height);
    this.scaled.set(key, canvas);
    return canvas;
  }

  /** Drops scaled copies after the stage changes size. */
  resize(): void {
    this.scaled.clear();
  }
}
