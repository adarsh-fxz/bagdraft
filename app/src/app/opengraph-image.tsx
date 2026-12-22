import { OG_SIZE, shareCard } from "@/components/og/card";

export const alt = "BAGDRAFT: a Santa sled with a bag of real tokens beside a Christmas tree";
export const size = OG_SIZE;
export const contentType = "image/png";

export default function Image() {
  return shareCard(
    "title",
    <div style={{ display: "flex", flexDirection: "column", width: 620, marginTop: 62 }}>
      <div style={{ display: "flex", fontSize: 92, lineHeight: 1, fontWeight: 800 }}>
        Fill your bag.
      </div>
      <div style={{ display: "flex", fontSize: 31, lineHeight: 1.35, marginTop: 24, width: 540 }}>
        Pick three real tokens, race five rivals on live prices. The best bag takes the pot.
      </div>
    </div>,
  );
}
