import json from "@/data/seed-fixture.json";
import type { Fixture } from "@/lib/types";

/** A fresh copy each time, so a test that edits data can't affect another. */
export const loadFixture = (): Fixture => structuredClone(json) as unknown as Fixture;

export const END = "2025-04-20";
