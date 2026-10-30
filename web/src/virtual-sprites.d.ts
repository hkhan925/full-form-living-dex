declare module "virtual:sprites" {
  /** Each sprite path a catalogue names, to the loader of the bucket holding it
   * (the plugin in vite.config.ts). A bucket maps its paths to data URIs. */
  export const bucketOf: Map<string, () => Promise<{ default: Record<string, string> }>>;
}
