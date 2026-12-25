"use client";

import { Camera } from "lucide-react";
import { useState } from "react";
import { api } from "@/lib/api";
import type { Wardrobe } from "@/lib/types";
import { useStore } from "./store";
import { Button, Empty, LinkButton } from "./ui";

export function StartPanel() {
  const { today, attempt, replaceAll } = useStore();
  const [busy, setBusy] = useState(false);
  return (
    <Empty title="Start with five things you wear a lot" text="A couple of tops, a couple of bottoms and a pair of shoes are enough for WearWise to start making outfits.">
      <LinkButton href="/wardrobe/add">
        <Camera />
        Add your clothes
      </LinkButton>
      <Button
        look="plain"
        busy={busy}
        onClick={async () => {
          setBusy(true);
          await attempt(async () => replaceAll(await api<Wardrobe>("POST", "sample", { today })));
          setBusy(false);
        }}
      >
        {busy ? "Hanging it up…" : "Try a sample wardrobe"}
      </Button>
    </Empty>
  );
}
