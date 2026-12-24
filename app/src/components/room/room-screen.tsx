"use client";

import { SEATS, bagScores } from "@bagdraft/sdk";
import Link from "next/link";
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";

import { useRaceMusic } from "@/audio/use-race-music";
import { Headline } from "@/components/game/headline";
import { MusicControl } from "@/components/game/music-control";
import { Notice } from "@/components/game/notice";
import { TopBar } from "@/components/game/top-bar";
import { buttonStyle } from "@/components/ui/button";
import { useConfig } from "@/hooks/use-config";
import { useDays } from "@/hooks/use-days";
import { useDelayed } from "@/hooks/use-delayed";
import { useNames } from "@/hooks/use-names";
import { usePrices } from "@/hooks/use-prices";
import { useRoom } from "@/hooks/use-room";
import { useRoomDriver } from "@/hooks/use-room-driver";
import { useShownRoom } from "@/hooks/use-shown-room";
import { chainNow } from "@/lib/clock";
import { finishLeftRooms } from "@/lib/finish-rooms";
import { usd } from "@/lib/format";
import {
  type PendingPick,
  finalRanking,
  isOver,
  playersIn,
  racePrices,
  viewRoom,
  withPick,
} from "@/lib/game";
import type { Days } from "@/lib/market";
import { useWallet } from "@/lib/wallet";
import { Scene, type SceneHandle } from "@/scene/scene";
import { FINISH_APPROACH_SECONDS } from "@/scene/track";

import { CaptainScreen } from "./captain-screen";
import { DraftScreen } from "./draft-screen";
import { LobbyPanel } from "./lobby-panel";
import { RaceScreen } from "./race-screen";
import { ResultScreen } from "./result-screen";
import { sceneModel } from "./scene-model";
import { SledNames } from "./sled-names";
import { useCaptain } from "./use-captain";
import { useRoomSounds } from "./use-room-sounds";

/** The last ornament needs this long to land in its bag. */
const LANDING_MS = 1_100;
/** A single failed read is normal and heals itself. */
const OFFLINE_AFTER_MS = 5_000;

const GETTING_READY: Partial<Record<string, string>> = {
  open: "Locking the seats…",
  starting: "Decorating the tree…",
  dealing: "Dealing the tokens…",
  dealt: "Starting the clock…",
};

interface RoomScreenProps {
  id: string;
  /** The past day of every token, if the server could fetch it. */
  days: Promise<Days | null>;
}

const roomsLink = (label: string) => (
  <Link href="/play" className={buttonStyle()}>
    {label}
  </Link>
);

/** One room from the first seat to the payout, on one scene that never unmounts. */
export function RoomScreen({ id, days: daysFromServer }: RoomScreenProps) {
  const { room: recorded, error } = useRoom(useMemo(() => BigInt(id), [id]));
  const [pending, setPending] = useState<PendingPick | null>(null);
  const latest = useMemo(
    () => recorded && withPick(recorded, pending, chainNow()),
    [recorded, pending],
  );
  const room = useShownRoom(latest);
  const config = useConfig();
  const player = useWallet((state) => state.player);
  // Someone who only watches still helps the room along with the browser's own key.
  const driver = useWallet((state) => state.player?.signer ?? state.burner);
  const load = useWallet((state) => state.load);
  const days = useDays(daysFromServer);
  const scene = useRef<SceneHandle>(null);

  useEffect(load, [load]);
  useRoomDriver(recorded, config, driver);

  const viewer = player?.authority ?? null;
  const names = useNames(
    useMemo(() => (recorded ? playersIn([recorded.account]) : []), [recorded]),
  );
  const game = useMemo(() => room && viewRoom(room, viewer, names), [room, viewer, names]);
  const latestGame = useMemo(
    () => latest && viewRoom(latest, viewer, names),
    [latest, viewer, names],
  );
  const live = game?.state === "live";
  const racing = latestGame?.state === "live";
  const over = isOver(latestGame?.state);
  const livePrices = usePrices(game?.pack ?? null, racing || game?.state === "drafting");
  const prices = useMemo(
    () => (latest ? racePrices(latest.account, livePrices) : livePrices),
    [latest, livePrices],
  );
  const totals = useMemo(
    () => (room && live && prices.length > 0 ? bagScores(room.account, prices) : null),
    [room, live, prices],
  );
  const wrapping = useDelayed(game?.draftDone ?? false, LANDING_MS);
  const [chosen, setChosen] = useState<number | null>(null);
  const captain = useCaptain(game, player);
  const offline = useDelayed(room !== null && error !== null, OFFLINE_AFTER_MS);

  const focus = useMemo(() => {
    if (game?.state !== "drafting" || !game.pack || game.draftDone) return null;
    const taken = new Set(game.picks.map((pick) => pick.slot));
    if (chosen !== null && !taken.has(chosen)) return chosen;
    return game.pack.findIndex((_, slot) => !taken.has(slot));
  }, [game, chosen]);

  const finished = isOver(game?.state);
  const model = useMemo(
    () =>
      sceneModel(game, {
        focus,
        // The box closes at once; its button says when the choice is sealed.
        captain: captain.wrapping ?? captain.slot,
        wrapping,
        totals: totals ?? [],
        over,
        winner: room && finished ? finalRanking(room.account)[0]! : null,
      }),
    [game, focus, captain.wrapping, captain.slot, wrapping, totals, over, room, finished],
  );

  // The race stays on screen after its end until the field is across the finish line.
  const crossed = useDelayed(live && over, FINISH_APPROACH_SECONDS * 1_000);
  useRoomSounds(latestGame, crossed);
  useRaceMusic(game && live && !crossed ? game.liveAt : null);

  const paidOut = latestGame?.state === "settled" && latestGame.me !== null;
  useEffect(() => {
    if (paidOut && player) void finishLeftRooms(player.signer);
  }, [paidOut, player]);

  const throwSnowball = useCallback((seat: number) => scene.current?.toss(seat), []);

  const holdsSeat = game !== null && game.me !== null && !finished && game.state !== "cancelled";

  return (
    <Scene model={model} ref={scene}>
      <TopBar playing={holdsSeat} phoneWallet={live ? "none" : "name"} onLight={finished}>
        {game && (
          <span className="flex h-11 items-center gap-1.75 rounded-full bg-board px-4.5 text-base text-mute portrait:px-3.5 portrait:text-sm">
            Pot <span className="tabular font-bold text-gold">{usd(game.pot)}</span>
          </span>
        )}
        {live && <MusicControl startedAt={game.liveAt} />}
      </TopBar>
      <main className="scene-stage">
        {renderPhase()}
        {offline && (
          <p
            role="status"
            className="absolute top-25 left-1/2 z-10 mt-(--lift) -translate-x-1/2 rounded-full bg-loss px-5 py-1.5 text-base font-bold whitespace-nowrap text-ink portrait:top-33"
          >
            Connection lost. Reconnecting…
          </p>
        )}
      </main>
    </Scene>
  );

  function renderPhase(): ReactNode {
    if (!room || !game) {
      return error?.includes("does not exist") ? (
        <Notice title={`Room ${id} does not exist`} action={roomsLink("See open rooms")} />
      ) : (
        <Headline note={error && "Solana is not answering. Trying again…"}>
          Finding your room…
        </Headline>
      );
    }
    const { pack } = game;

    if (game.state === "cancelled") {
      return (
        <Notice title="This room was called off" action={roomsLink("Find another room")}>
          Every buy-in goes back to its owner.
        </Notice>
      );
    }
    if (game.state === "live" && pack) {
      return (
        <RaceScreen
          room={room}
          game={game}
          pack={pack}
          prices={prices}
          totals={totals}
          finalOrder={latest && over ? finalRanking(latest.account) : null}
          onSnowball={throwSnowball}
        />
      );
    }
    if (finished && pack) return <ResultScreen room={room} game={game} pack={pack} />;
    if (game.state === "drafting" && pack) {
      if (!game.draftDone) {
        return (
          <>
            <DraftScreen
              room={room}
              game={game}
              pack={pack}
              player={player}
              prices={prices}
              days={days}
              focus={focus}
              onFocus={setChosen}
              onPending={setPending}
            />
            <SledNames game={game} />
          </>
        );
      }
      if (wrapping && game.me !== null) {
        return <CaptainScreen game={game} seat={game.me} pack={pack} captain={captain} />;
      }
      return (
        <>
          <Headline>
            {game.me === null ? "Captains are being wrapped" : "Your bag is full"}
          </Headline>
          <SledNames game={game} />
        </>
      );
    }
    const waiting = game.state === "open" && game.seats.length < SEATS;
    return (
      <>
        {waiting ? (
          <LobbyPanel room={room} game={game} config={config} player={player} />
        ) : (
          <Headline>{GETTING_READY[game.state]}</Headline>
        )}
        <SledNames game={game} />
      </>
    );
  }
}
