import { vi } from "vitest";

// Sprites resolve to the path the catalogue names, at once, so tests can tell
// which picture is shown. sprites.test.tsx unmocks this to test the real loading.
vi.mock("./sprites", () => ({
  loadSprites: async () => {},
  spriteUrl: (path: string) => path,
  useSprite: (path: string) => path,
}));
