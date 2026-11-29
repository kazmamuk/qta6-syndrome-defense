// The gamification layer in the real interface: the operation card, the optional challenge, stars/XP/badges on the result screen, the saved star mask.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import App from "../src/App";
import { WARM_TIMEOUT_MS, warmLazyModules } from "./warm";
beforeAll(async () => { await warmLazyModules(); }, WARM_TIMEOUT_MS);
const data = JSON.parse(readFileSync(resolve(process.cwd(), "public/data/campaign.json"), "utf8"));
const save = (ids: string[]) => ({ schema: "qta6.save/2", failures: {}, difficulty: "beginner", tutorial_done: true, completed: Object.fromEntries(ids.map((id) => [id, { best_score: 50, attempts: 1 }])) });
const boot = () => render(<App initialData={data} skipIntro />);
const goToBriefing = (id: string) => {
  fireEvent.click(screen.getByRole("button", { name: /^(Continue|Play)$/ }));
  const m = data.missions.find((x: any) => x.id === id);
  const tab = screen.queryByRole("tab", { name: new RegExp(`^${data.districts.find((d: any) => d.id === m.district).name}`) });
  if (tab) fireEvent.click(tab);
  fireEvent.click(document.querySelector(`button[data-mission="${id}"]`)!);
};

describe("gamification in the interface", () => {
  beforeEach(() => { localStorage.clear(); sessionStorage.clear(); });

  it("the briefing carries the operation: code name, operational objective, the mini-game and an opt-in challenge that is off by default", () => {
    localStorage.setItem("qta6.save", JSON.stringify(save([])));
    boot(); goToBriefing("A1");
    expect(screen.getByRole("heading", { name: /Operation STREET-LIGHT/ })).toBeInTheDocument();
    expect(screen.getByText(/Operational objective/)).toBeInTheDocument();
    expect(screen.getByText("Qubit Measurement Challenge")).toBeInTheDocument();
    const box = screen.getByRole("checkbox", { name: /Timed challenge/ });
    expect(box).not.toBeChecked();
    expect(document.body.textContent).toMatch(/no time pressure in training mode/i);
  });

  it("the main menu shows the level and XP once a save exists", () => {
    localStorage.setItem("qta6.save", JSON.stringify({ ...save(["A1", "A2"]) }));
    boot();
    expect(document.body.textContent).toMatch(/Level 2 Technician · 60 XP/);
    expect(document.body.textContent).toMatch(/QUANTUM CRISIS/);
  });

  it("finishing A1 shows the performance summary (three axes, stars, Quantum XP), saves the star mask and unlocks the next missions", async () => {
    localStorage.setItem("qta6.save", JSON.stringify(save([])));
    boot(); goToBriefing("A1");
    fireEvent.click(screen.getByRole("button", { name: /Begin mission/ }));
    fireEvent.click(await screen.findByRole("button", { name: "10000" }));
    fireEvent.click(screen.getByRole("button", { name: /Measure/ }));
    fireEvent.click(screen.getByRole("button", { name: "Complete mission" }));
    expect(screen.getByText("MISSION COMPLETE")).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "Performance summary" })).toBeInTheDocument();
    expect(screen.getByText(/Scientific accuracy/)).toBeInTheDocument();
    expect(screen.getByText(/Resource efficiency/)).toBeInTheDocument();
    expect(screen.getByText(/Problem solving/)).toBeInTheDocument();
    expect(screen.getByText(/\+\d+ Quantum XP/)).toBeInTheDocument();
    const rec = JSON.parse(localStorage.getItem("qta6.save")!).completed.A1;
    expect(rec.axes & 1).toBe(1); // the accuracy star is always part of a solved mission
    expect(screen.getByRole("img", { name: /\d of 3 stars/ })).toBeInTheDocument();
    expect(screen.getByText(/New badge: First Measurement/)).toBeInTheDocument();
  });

  it("turning the challenge on shows a countdown in the mission HUD that never blocks play", async () => {
    localStorage.setItem("qta6.save", JSON.stringify(save([])));
    boot(); goToBriefing("A1");
    fireEvent.click(screen.getByRole("checkbox", { name: /Timed challenge/ }));
    fireEvent.click(screen.getByRole("button", { name: /Begin mission/ }));
    await screen.findByRole("region", { name: "Mission status" });
    expect(screen.getByRole("timer")).toHaveTextContent(/Challenge \d+:\d\d/);
    fireEvent.click(await screen.findByRole("button", { name: "10000" })); // play continues normally
    expect(screen.getByRole("button", { name: /Measure/ })).toBeEnabled();
  });

  it("the map shows the operator profile with badges, the wing chapter and stars on solved missions", () => {
    localStorage.setItem("qta6.save", JSON.stringify({ ...save(["A1"]), completed: { A1: { best_score: 80, attempts: 1, axes: 3 } } }));
    boot();
    fireEvent.click(screen.getByRole("button", { name: /^(Continue|Play)$/ }));
    expect(screen.getByRole("heading", { name: "Operator profile" })).toBeInTheDocument();
    expect(document.body.textContent).toMatch(/Chapter 1 · First Contact/);
    expect(screen.getAllByRole("img", { name: "2 of 3 stars" }).length).toBeGreaterThan(0);
  });
});
