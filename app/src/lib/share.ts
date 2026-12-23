import { ordinal } from "./format";
import type { Game } from "./game";

/** The picture of a room, the same one that X and chat apps show for its link. */
export const cardPath = (roomId: bigint) => `/room/${roomId}/opengraph-image`;

/** What a player says about a finished room. `order` lists the seats from first to last. */
export function shareText(game: Pick<Game, "id" | "me" | "seats">, order: readonly number[]) {
  const winner = game.seats[order[0]!]!;
  const who =
    game.me === null
      ? `${winner.name} won`
      : winner.mine
        ? "My bag won"
        : `My bag came ${ordinal(order.indexOf(game.me) + 1)} in`;
  return `${who} room ${game.id} on BAGDRAFT, a fantasy draft of real tokens on Solana.`;
}

/** Opens X with the post written; the player still sends it. */
export const postOnX = (text: string, url: string) =>
  `https://x.com/intent/post?${new URLSearchParams({ text, url })}`;
