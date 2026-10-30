import { type RefObject, useEffect, useState, useSyncExternalStore } from "react";

type Bucket = () => Promise<{ default: Record<string, string> }>;

let index: Promise<Map<string, Bucket>> | undefined;
const indexed = () =>
  (index ??= import("virtual:sprites").then(
    (m) => m.bucketOf,
    (error) => {
      index = undefined;
      throw error;
    },
  ));
// Asked for now, so it arrives alongside the catalogue rather than after it.
indexed().catch(() => {});

const urls = new Map<string, string>();
const loading = new Map<Bucket, Promise<void>>();
const listeners = new Set<() => void>();

function loadBucket(bucket: Bucket) {
  let done = loading.get(bucket);
  if (!done) {
    done = bucket().then(
      ({ default: loaded }) => {
        for (const [path, url] of Object.entries(loaded)) urls.set(path, url);
        for (const listener of listeners) listener();
      },
      // Forgotten, so the next sprite that wants it asks again.
      () => void loading.delete(bucket),
    );
    loading.set(bucket, done);
  }
  return done;
}

/** Loads the buckets holding `paths`. Resolves once each has loaded or failed. */
export async function loadSprites(paths: Iterable<string>): Promise<void> {
  const bucketOf = await indexed().catch(() => null);
  if (!bucketOf) return;
  const wanted = new Set<Bucket>();
  for (const path of paths) {
    const bucket = bucketOf.get(path);
    if (bucket && !urls.has(path)) wanted.add(bucket);
  }
  await Promise.all([...wanted].map(loadBucket));
}

/** A sprite's data URI, or undefined until its bucket has loaded. */
export const spriteUrl = (path: string) => urls.get(path);

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => void listeners.delete(listener);
};

// One observer for every lazy sprite; the margin loads a list's next rows before they scroll in.
let observer: IntersectionObserver | undefined;
const nearCallbacks = new Map<Element, () => void>();
function whenNear(element: Element, callback: () => void) {
  if (typeof IntersectionObserver === "undefined") {
    callback();
    return;
  }
  observer ??= new IntersectionObserver(
    (seen) => {
      for (const { target, isIntersecting } of seen) {
        if (!isIntersecting) continue;
        nearCallbacks.get(target)?.();
        nearCallbacks.delete(target);
        observer!.unobserve(target);
      }
    },
    { rootMargin: "800px" },
  );
  nearCallbacks.set(element, callback);
  observer.observe(element);
  return () => {
    nearCallbacks.delete(element);
    observer!.unobserve(element);
  };
}

/**
 * `spriteUrl(path)`, rendering again once the bucket arrives, and asking for it
 * if no one has. With `lazy`, asks only once that element nears the viewport.
 */
export function useSprite(path: string, lazy?: RefObject<Element | null>): string | undefined {
  const url = useSyncExternalStore(subscribe, () => urls.get(path));
  const [near, setNear] = useState(!lazy);
  useEffect(() => {
    if (near || !lazy?.current) return;
    return whenNear(lazy.current, () => setNear(true));
  }, [near, lazy]);
  useEffect(() => {
    if (near && !url) loadSprites([path]);
  }, [near, url, path]);
  return url;
}
