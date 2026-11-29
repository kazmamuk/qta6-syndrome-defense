import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);

const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const save = { schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: true, completed: Object.fromEntries(data.missions.map((m: any) => [m.id, { best_score: 50, attempts: 1 }])) };

describe("Syndrome Defense links", () => {
  beforeEach(() => { localStorage.clear(); localStorage.setItem("qta6.save", JSON.stringify(save)); });
  it("Quantum Core district offers Syndrome Defense and opens the overlay", async () => {
    render(<App initialData={data} skipIntro />);
    fireEvent.click(screen.getByRole("button", { name: /^(Continue|Play)$/ }));
    expect(screen.queryByRole("region", { name: "Syndrome Defense" })).toBeNull();
    fireEvent.click(screen.getByRole("tab", { name: /Quantum Core/ }));
    const cta = screen.getByRole("region", { name: "Syndrome Defense" });
    fireEvent.click(cta.querySelector("button")!);
    expect(await screen.findByRole("heading", { name: "Syndrome Defense" }, { timeout: 10000 })).toBeTruthy();
  });
  it("Codex shows the Union-Find section with a play button", () => {
    render(<App initialData={data} skipIntro />);
    fireEvent.click(screen.getAllByRole("button", { name: /Codex/ })[0]);
    expect(screen.getByText("Union-Find decoder and Syndrome Defense")).toBeTruthy();
    expect(screen.getByText(/9\.9%/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Play Syndrome Defense/ })).toBeTruthy();
  });
});
