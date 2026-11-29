// Runtime configuration. Nothing here is a secret; the app is a static bundle that works from any sub-path.

/** Studio name shown on the Credits screen; the opening opens with its logo (src/art/StudioLogo.tsx, public/brand/). Configure with VITE_QTA6_STUDIO. */
export const STUDIO_NAME: string = ((import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env?.VITE_QTA6_STUDIO as string | undefined) || "GTU QOS GAMES";

export const REPO_URL = "https://github.com/kazmamuk/qta6-syndrome-defense";
export const researchUrl = (ref: string): string => `${REPO_URL}/blob/main/${ref.replace(/^\/+/, "")}`;

/** Team member names are not recorded anywhere in the repository; list them here when known (shown in Credits). */
export const TEAM_MEMBERS: string[] = [];
export const REPO_OWNER = "kazmamuk";
