import { useEffect, useState } from "react";

export function useRotation(seconds: number): number {
  const [offset, setOffset] = useState(0);
  useEffect(() => {
    if (!(seconds > 0)) return;
    const timer = setInterval(() => setOffset((value) => value + 1), seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds]);
  return offset;
}
