import { useEffect, useState } from "react";
import { pickJson } from "../pick-json";
import { getJson } from "../providers/http";
import { readState, writeState } from "../state";
import { needsPrices, pickPrices, type PriceList, type SavedPrices } from "./prices";

const PRICES_URL =
  "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";

export function usePrices(models: string[], download: boolean): PriceList {
  const [saved, setSaved] = useState(() => readState<SavedPrices>("prices"));
  const key = [...models].sort().join(",");

  useEffect(() => {
    const latest = readState<SavedPrices>("prices");
    const triedAt = Date.now();
    if (!download || !needsPrices(latest, models, triedAt)) return;
    if (latest) writeState("prices", { ...latest, triedAt });
    const controller = new AbortController();
    getJson(PRICES_URL, {}, controller.signal, (body) => pickJson(body, models))
      .then((payload) => {
        const prices = { ...latest?.prices, ...pickPrices(payload, models) };
        const next: SavedPrices = { fetchedAt: triedAt, triedAt, prices };
        writeState("prices", next);
        setSaved(next);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [key, download]);

  return saved?.prices ?? {};
}
