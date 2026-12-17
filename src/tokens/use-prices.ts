import { Cache } from "@raycast/api";
import { useEffect, useState } from "react";
import { getJson } from "../providers/http";
import { pickPrices, type PriceList } from "./prices";

const PRICES_URL =
  "https://raw.githubusercontent.com/BerriAI/litellm/main/model_prices_and_context_window.json";
const PRICES_LIFETIME = 24 * 3_600_000;
const cache = new Cache({ namespace: "prices-v1" });

type SavedPrices = { fetchedAt: number; prices: PriceList };

export function usePrices(models: string[], download: boolean): PriceList {
  const [saved, setSaved] = useState(loadPrices);
  const key = [...models].sort().join(",");

  useEffect(() => {
    const known = saved?.prices ?? {};
    const fresh = saved !== undefined && Date.now() - saved.fetchedAt < PRICES_LIFETIME;
    const missing = models.some((model) => !(model in known));
    if (!download || models.length === 0 || (fresh && !missing)) return;
    const controller = new AbortController();
    getJson(PRICES_URL, {}, controller.signal)
      .then((payload) => {
        const next = { fetchedAt: Date.now(), prices: { ...known, ...pickPrices(payload, models) } };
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
