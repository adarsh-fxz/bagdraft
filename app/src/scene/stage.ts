import { enter, newCelebration } from "./celebrate";
import { type Orientation, orientationNow } from "./layout";
import { EMPTY_SCENE, type SceneModel, type ScenePhase } from "./model";
import { Pacer } from "./pacer";
import { paintGifts } from "./paint/gifts";
import { paintPodium } from "./paint/podium";
import { paintRace } from "./paint/race";
import { paintTitle, paintTree } from "./paint/tree";
import {
  type SceneSound,
  arrive,
  captainIndex,
  chooseGift,
  clearFinish,
  isBusy,
  landAll,
  step,
  throwPick,
  throwSnowball,
} from "./simulate";
import { type SpriteName, Sprites } from "./sprites";
import { START, raceScaleFor } from "./track";
import { type Frame, type View, createView } from "./view";
import { DEAL_FINISHED, type World, emptyBags, newWorld, settle } from "./world";

/** The longest step the physics takes at once. */
const MAX_STEP = 1 / 120;
/** The longest time one frame catches up with. */
const MAX_CATCH_UP = 0.1;
/** More canvas pixels than this cost time without looking sharper. */
const MAX_PIXELS = 2.6e6;
const MAX_DENSITY = 2;
/** A device that cannot keep up gets a canvas with fewer pixels, down to this share. */
const MIN_QUALITY = 0.5;
const LESS_QUALITY = 0.75;
/** No screen refreshes this slowly by itself. */
const SLOW_PACE_MS = 24;
const SOUND_GAP_MS = 70;
const REVENGE_MS = 1_100;

const PAINT: Record<ScenePhase, (frame: Frame) => void> = {
  title: paintTitle,
  tree: paintTree,
  gifts: paintGifts,
  race: paintRace,
  podium: paintPodium,
};

/** Art each screen draws, plus what the next one will need. */
const SPRITES: Record<ScenePhase, readonly SpriteName[]> = {
  title: [],
  tree: ["ornaments", "sleds", "sledFront", "giftBox", "giftLid"],
  gifts: ["ornaments", "giftBox", "giftLid", "sleds", "sledFront", "track"],
  race: ["ornaments", "sleds", "sledFront", "track"],
  podium: ["ornaments", "sleds", "sledFront"],
};

/** How many physics steps a frame takes: as few as keep each one short enough. */
const stepsFor = (seconds: number) => Math.max(1, Math.ceil(seconds / MAX_STEP - 0.05));

export interface StageOptions {
  play: (sound: SceneSound) => void;
  /** Skips all motion for players who ask their system for less of it. */
  still: boolean;
}

/**
 * Owns the canvas: runs the physics, paints frames, and stops when nobody is looking.
 * React hands it a new model whenever the room changes.
 */
export class Stage {
  private readonly ctx: CanvasRenderingContext2D;
  private readonly sprites: Sprites;
  private readonly resizeObserver: ResizeObserver;
  private world: World = newWorld();
  private model: SceneModel = EMPTY_SCENE;
  private view: View | null = null;
  private font = "sans-serif";
  private frame = 0;
  private readonly pacer = new Pacer();
  private quality = 1;
  /** How far apart frames were when the canvas first lost pixels. */
  private slowPace: number | null = null;
  private keepQuality = false;
  private lastSound = 0;
  private revenge: ReturnType<typeof setTimeout> | null = null;

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly options: StageOptions,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.sprites = new Sprites(() => this.refresh());
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    document.addEventListener("visibilitychange", this.wake);
    void document.fonts.ready.then(() => this.resize());
  }

  destroy(): void {
    cancelAnimationFrame(this.frame);
    if (this.revenge) clearTimeout(this.revenge);
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.wake);
  }

  update(model: SceneModel): void {
    const previous = this.model;
    this.model = model;
    this.sprites.request(SPRITES[model.phase]);
    this.follow(previous, model);
    // The running loop draws the change in its own rhythm; a new screen cannot wait for it.
    if (!this.frame || model.phase !== previous.phase) this.refresh();
  }

  /** The viewer throws a snowball at a rival. */
  toss(target: number): void {
    const { me } = this.model;
    if (me !== null) this.snowball(me, target);
  }

  /** Turns the difference between two models into motion. */
  private follow(previous: SceneModel, model: SceneModel): void {
    const { world } = this;
    const orientation = this.orientation;
    const first = previous.phase === "title" && model.phase !== "title";
    // Nothing moves in a hidden tab, so whatever happens there is simply in place later.
    const instant = first || this.options.still || this.asleep;

    // Whoever arrives in the middle of a draft finds the tree already decorated.
    if (model.pack && !previous.pack) {
      world.dealtFor = instant || model.picks.length > 0 ? DEAL_FINISHED : 0;
    }

    for (let seat = previous.names.length; seat < model.names.length; seat++) {
      if (!instant) arrive(world, seat, seat < 3);
    }

    // The player's own pick is shown before the chain has it. If it did not count, every bag
    // goes back to what the chain says.
    const kept = previous.picks.every(({ slot }, index) => model.picks[index]?.slot === slot);
    if (!kept) emptyBags(world);
    const shown = kept ? previous.picks.length : 0;
    // One pick at a time is thrown; a backlog, such as after a reload, is just placed.
    const fresh = model.picks.length - shown;
    for (let index = shown; index < model.picks.length; index++) {
      const { slot, seat } = model.picks[index]!;
      const place = model.picks.slice(0, index).filter((pick) => pick.seat === seat).length;
      if (instant || !kept || fresh > 2) settle(world, slot, seat, place);
      else throwPick(world, model, { slot, seat, index: place }, orientation);
    }

    chooseGift(world, captainIndex(model), instant || model.phase !== "gifts");

    if (model.phase !== previous.phase) {
      if (model.phase === "race") this.placeSleds();
      world.papers = [];
      world.celebration = null;
      if (model.phase === "podium" && model.winner !== null && !this.options.still) {
        world.puffs = [];
        world.celebration = newCelebration(model.winner, model.winner === model.me);
      }
    }
    if (model.phase === "race" && this.options.still) this.placeSleds();
  }

  /** Puts every sled where its score says, without animating there. */
  private placeSleds(): void {
    const { world, model } = this;
    const scale = raceScaleFor(model.totals, this.orientation);
    world.raceScale = scale;
    model.names.forEach((_, seat) => {
      world.sleds[seat]!.x = START[this.orientation] + scale * (model.totals[seat] ?? 0);
      world.sleds[seat]!.speed = 0;
    });
    landAll(world);
    clearFinish(world);
  }

  /** The winner comes in once there is something to see. */
  private welcomeWinner(): void {
    const { world, view, sprites } = this;
    if (!view || !world.celebration?.waiting || !sprites.settled(SPRITES.podium)) return;
    enter(world, view.left, view.orientation);
  }

  /** A throw is aimed at one shape of the stage, so turning the window ends it. */
  private endCelebration(): void {
    landAll(this.world);
    this.world.celebration = null;
    this.world.papers = [];
  }

  private snowball(from: number, to: number): void {
    if (this.model.phase !== "race" || this.options.still) return;
    if (throwSnowball(this.world, this.model, from, to, this.orientation)) this.play("toss");
  }

  /** A bot that gets hit throws one back. */
  private readonly onHit = (from: number, to: number): void => {
    this.play("splat");
    const { me, bots } = this.model;
    if (from !== me || !bots.includes(to)) return;
    if (this.revenge) clearTimeout(this.revenge);
    this.revenge = setTimeout(() => this.snowball(to, from), REVENGE_MS);
  };

  private readonly play = (sound: SceneSound): void => {
    const now = performance.now();
    const rattle = sound === "clink" || sound === "tink";
    if (rattle && now - this.lastSound < SOUND_GAP_MS) return;
    // Bags rattle all through a race; only the draft and the result should ring.
    if (rattle && this.model.phase === "race") return;
    this.lastSound = now;
    this.options.play(sound);
  };

  private get orientation(): Orientation {
    return this.view?.orientation ?? "landscape";
  }

  private get asleep(): boolean {
    return document.hidden;
  }

  private resize(): void {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    if (width === 0 || height === 0) return;
    const style = getComputedStyle(this.canvas);
    const unit = parseFloat(style.getPropertyValue("--u")) || 10;
    const orientation = orientationNow();
    const density =
      Math.min(MAX_DENSITY, devicePixelRatio || 1, Math.sqrt(MAX_PIXELS / (width * height))) *
      this.quality;
    this.canvas.width = Math.round(width * density);
    this.canvas.height = Math.round(height * density);
    const turned = this.view !== null && this.view.orientation !== orientation;
    this.view = createView(width, height, unit, density, orientation);
    this.font = style.fontFamily;
    this.sprites.resize();
    if (turned && this.model.phase === "race") this.placeSleds();
    if (turned && this.model.phase === "podium") this.endCelebration();
    this.refresh();
  }

  /** Paints now, and keeps going if there is anything to animate. */
  private refresh(): void {
    this.paint();
    this.wake();
  }

  private readonly wake = (): void => {
    if (this.frame || this.options.still || this.asleep) return;
    this.pacer.restart();
    // The ground stood still while the tab was hidden, but the race clock did not.
    clearFinish(this.world);
    this.frame = requestAnimationFrame(this.tick);
  };

  private readonly tick = (now: number): void => {
    this.frame = 0;
    if (this.asleep) return;
    this.frame = requestAnimationFrame(this.tick);
    const elapsed = this.pacer.tick(now, isBusy(this.world, this.model));
    if (elapsed === null) return;
    this.welcomeWinner();
    this.advance(Math.min(MAX_CATCH_UP, elapsed / 1000));
    this.paint();
    if (this.pacer.overloaded) this.relieve();
  };

  /**
   * Moves the world on by exactly the time between two frames. Whole fixed steps would
   * leave a remainder that differs from frame to frame, and the track would judder.
   */
  private advance(seconds: number): void {
    const steps = stepsFor(seconds);
    for (let done = 0; done < steps; done++) {
      step(this.world, this.model, this.orientation, seconds / steps, this.play, this.onHit);
    }
  }

  /**
   * Lowers the canvas resolution on devices that cannot keep up. If the pace stays as slow
   * with far fewer pixels, something else sets it, such as a laptop that saves power, and
   * the picture gets its sharpness back.
   */
  private relieve(): void {
    const { pacer } = this;
    pacer.overloaded = false;
    if (this.keepQuality) return;
    this.slowPace ??= pacer.refresh;
    if (this.quality > MIN_QUALITY) {
      this.quality = Math.max(MIN_QUALITY, this.quality * LESS_QUALITY);
    } else if (pacer.refresh > SLOW_PACE_MS && pacer.refresh > 0.9 * this.slowPace) {
      this.keepQuality = true;
      this.quality = 1;
    } else {
      return;
    }
    this.resize();
    pacer.restart();
  }

  private paint(): void {
    const { ctx, view, world, model, sprites, font } = this;
    if (!view) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    const scale = view.density * view.unit;
    ctx.setTransform(scale, 0, 0, scale, view.density * view.originX, view.density * view.originY);
    ctx.imageSmoothingQuality = "low";
    PAINT[model.phase]({ ctx, view, world, model, sprites, font });
  }
}
