import { Cache } from "@raycast/api";
import { useEffect, useState } from "react";
import { getJson } from "../providers/http";
import { needsPrices, pickPrices, type PriceList, type SavedPrices } from "./prices";

const PRICES_URL =
  "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
const cache = new Cache({ namespace: "prices-v1" });

export function usePrices(models: string[], download: boolean): PriceList {
  const [saved, setSaved] = useState(loadPrices);
  const key = [...models].sort().join(",");

  useEffect(() => {
    const latest = loadPrices();
    const triedAt = Date.now();
    if (!download || !needsPrices(latest, models, triedAt)) return;
    if (latest) cache.set("prices", JSON.stringify({ ...latest, triedAt }));
    const controller = new AbortController();
    getJson(PRICES_URL, {}, controller.signal)
      .then((payload) => {
        const prices = { ...latest?.prices, ...pickPrices(payload, models) };
        const next: SavedPrices = { fetchedAt: triedAt, triedAt, prices };
        cache.set("prices", JSON.stringify(next));
        setSaved(next);
      })
      .catch(() => undefined);
    return () => controller.abort();
  }, [key, download]);

  return saved?.prices ?? {};
}

function loadPrices(): SavedPrices | undefined {
  try {
    return JSON.parse(cache.get("prices") ?? "") as SavedPrices;
  } catch {
    return undefined;
  }
}
