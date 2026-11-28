/**
 * Copied from the web panel: hostnsoft app/lib/deployPrompt.ts (commit 74cb371).
 * Change it there first, then copy the file again; do not edit it here.
 */

import { SHIP_HOST, SITE, appUrl } from "./site";

/** The canonical "copy prompt for agent" text, shared by the landing page,
 *  the docs and the console so they never drift apart.
 *
 *  Two lines: the intent (put it online, share the link) and the quickstart URL. Everything else (access,
 *  packaging, polling, errors) lives in /docs/quickstart.md, which is
 *  maintained with the platform. The raw markdown URL, not the rendered page,
 *  so the agent gets the prose without the HTML.
 *
 *  One extra line is added only where the quickstart can't know something:
 *  a token already in hand, an existing app to update, or that the person is
 *  signed in and must not get an anonymous deploy. */

/** Who is copying the prompt, which decides the extra line. */
type PromptContext = {
  /** An app that already exists. The prompt should update it, not fork it. */
  appName?: string | null;
  /** A raw token, available only while it is first shown. */
  token?: string | null;
  /** Copied from inside the console, so there's an account to deploy into. */
  signedIn?: boolean;
};

/**
 * - **`token`**: use it, so the agent doesn't ask for one again.
 * - **`appName`**: name it, because the platform treats a name it hasn't seen
 *   as a new app, on a second subdomain.
 * - **`signedIn`** without a token: an anonymous deploy lands under an orphan
 *   company, so it never shows in this person's console and is deleted after
 *   24 hours. Say so, or the agent may pick the quickstart's "skip".
 * - **none**: the marketing pages. The quickstart handles access.
 */
function build({ appName, token, signedIn }: PromptContext = {}, head?: string[]): string {
  /* `head` replaces the opening lines for a prompt with a different job (see
     bringPrompt); the access lines below stay the same for every prompt. */
  const lines = head ?? [
    // Says "put this online" and names small things first (owner,
    // 2026-11-21): "Deploy this app" made a page or a report sound too small
    // for Embarko. It never calls Embarko a host (docs/VISION.md).
    "Put this online with Embarko and give me the link to share. It can be one HTML page, a report, a deck, a dashboard or a full app. No Dockerfile, no signup.",
    "",
    `Read ${SITE}/docs/quickstart.md and follow it. Nothing to install.`,
  ];
  if (appName) lines.push(`Redeploy it as the existing Embarko app "${appName}" — that exact name, so it updates that app instead of standing up a second one on a second subdomain.`);
  const useSavedToken = "use DEPLOY_TOKEN or ~/.embarko/credentials if either is already set";
  const askForToken = `if neither is, ask me for one — I can get an Embarko key in Settings → Developer at ${SITE}/app/settings/developer — and save it to ~/.embarko/credentials so later deploys reuse it`;
  if (token) {
    lines.push(`Use this Embarko key (the deploy token): ${token}`);
    lines.push("Set it as DEPLOY_TOKEN and save it to ~/.embarko/credentials so later deploys reuse it. Don't deploy anonymously.");
  } else if (appName) {
    lines.push(`That app is already claimed, so this needs my Embarko key (the deploy token): ${useSavedToken}, and ${askForToken}.`);
  } else if (signedIn) {
    lines.push(`Deploy it under my account, not anonymously: ${useSavedToken}, and ${askForToken}.`);
    lines.push("This matters — an anonymous deploy isn't attached to my account, so it won't show up in my Embarko console and is deleted after 24 hours.");
  } else {
    lines.push("Deploy anonymously first — no Embarko key, no account — then give me the live URL.");
    lines.push("Only once it's live, ask me for my email: Embarko mails back an Embarko key that makes the app permanent.");
  }
  lines.push("", "Faster, if your tools let you install one: npx skills add embarko-ai/skill --skill embarko-deploy -g");
  return lines.join("\n");
}

/** The public prompt: landing page and docs. */
export const DEPLOY_PROMPT = build();

/* ---------------------------------------------------------------- E08 R2
   "Bring an existing app": the prompt fits where the app lives now. Each one
   states the job in the person's words and points at /docs/bring.md, which
   holds the safe order (find the code, check it fits, ask for settings,
   deploy as a new app, compare, stop). The access lines are build()'s. */

/** Where the app is today. "folder" has no prompt of its own: it is an
 *  upload in the panel, and the ordinary deploy prompt outside it. */
export type BringSource = "host" | "builder" | "address";

const BRING_HEAD: Record<BringSource, string[]> = {
  host: [
    "Move my existing app to Embarko. It is online on another host today.",
    "",
    `Read ${SITE}/docs/bring.md and follow it. If you don't have the app's code here, ask me where it is.`,
    "Deploy it to Embarko as a new app and give me the link so I can compare the two. Leave the current site running and don't touch my domain: I'll decide when to switch.",
  ],
  builder: [
    "Move my app to Embarko. I built it in an AI app builder (such as Lovable, Bolt or v0) and I have exported the project.",
    "",
    `Read ${SITE}/docs/bring.md and follow it. If you can't see the exported project, ask me for it.`,
    "Deploy it to Embarko as a new app and give me the link. Tell me about anything that depended on the builder and won't work outside it.",
  ],
  address: [
    "Rebuild my existing website on Embarko. I own the site but only have its address, not its code. Ask me for the address first.",
    "",
    `Read ${SITE}/docs/bring.md and follow it, including what cannot be rebuilt from an address alone.`,
    "Recreate the public pages, deploy them to Embarko as a new app and give me the link so I can compare. Tell me plainly about anything you could not bring across. Leave the current site running.",
  ],
};

/** The public "bring" prompt: landing pages and /bring. */
export function bringPrompt(source: BringSource): string {
  return build({}, [...BRING_HEAD[source]]);
}

/** The console's "bring" prompt, with a fresh deploy token when there is one. */
export function consoleBringPrompt(source: BringSource, token?: string | null): string {
  return build({ token, signedIn: true }, [...BRING_HEAD[source]]);
}

/** The prompt for whoever is looking at the page right now. */
export function currentDeployPrompt(): string {
  return DEPLOY_PROMPT;
}

/** The console's "Put something online" prompt. */
export const CONSOLE_DEPLOY_PROMPT = build({ signedIn: true });

/**
 * The console prompt with the app already named, for redeploying that app.
 * Pass the slug, not the display name: `X-App-Name` is the live subdomain.
 * Falls back to the generic prompt when the slug hasn't loaded. With a token,
 * the agent uses it instead of asking for one.
 */
export function consoleDeployPromptFor(appSlug: string | null | undefined, token?: string | null): string {
  return build({ appName: appSlug, token, signedIn: true });
}

/* ---------------------------------------------------------------- P1.7
   Changing an app that already exists, starting from its latest code
   (docs/previews-collaboration-plan.md in the workspace). The code link is
   a 10-minute download made at the moment of copying; when there is none
   (an older version, or the owner turned downloads off for contributors)
   the prompt says where the AI can ask for it instead. The AI-facing
   details of previews live in /docs/previews.md, not here. */

/** Where the change goes: straight to live, or a preview first. */
export type ChangeTarget = "live" | "preview";

export type CodeLink = { url: string } | { missing: "not_kept" | "not_allowed" | "unavailable" };

function codeLines(code: CodeLink | null | undefined): string[] {
  if (code && "url" in code) {
    return [
      "1. Get the latest code of the live app from here (this link works for 10 minutes):",
      `   ${code.url}`,
      `   If it has expired, ask Embarko for a new one, as ${SITE}/docs/previews.md says.`,
    ];
  }
  if (code && code.missing === "not_kept") {
    return ["1. Embarko doesn't have this version's code yet. Use the code you already have for this app, or ask me where it is."];
  }
  if (code && code.missing === "not_allowed") {
    return ["1. The owner keeps this app's code private. Ask me for the code, or ask someone who can edit the app to send it."];
  }
  return [`1. Get the latest code of the live app from Embarko, as ${SITE}/docs/previews.md says.`];
}

/**
 * "Make a change" (Can contribute) and Update (Can edit), which picks live
 * or a preview. `contributor`: this person's AI may only make previews, and
 * someone else puts them live.
 */
export function consoleChangePrompt(input: {
  appSlug: string;
  target: ChangeTarget;
  code?: CodeLink | null;
  token?: string | null;
  contributor?: boolean;
}): string {
  const { appSlug, target, code, token, contributor } = input;
  const keyLine = token
    ? [`   Use this Embarko key (the deploy token): ${token}. Set it as DEPLOY_TOKEN and save it to ~/.embarko/credentials so later deploys reuse it.`]
    : [`   Use my Embarko key: DEPLOY_TOKEN or ~/.embarko/credentials if either is set; if neither is, ask me for one (Settings → Developer at ${SITE}/app/settings/developer).`];
  const head = contributor
    ? `I can contribute to the Embarko app "${appSlug}". Help me make a change to it.`
    : `Help me make a change to my Embarko app "${appSlug}".`;
  const step3 =
    target === "preview"
      ? [
          `3. Put it online as a preview, not on the live app: follow ${SITE}/docs/previews.md`,
          '   and name the preview after the change (for example "new-look"). Deploying again to the same name updates that preview.',
          "   Send a short note with it saying what you changed, in one or two plain sentences for the person who will look at it.",
        ]
      : [
          `3. Put it online as the existing app "${appSlug}": follow ${SITE}/docs/quickstart.md and use that exact name,`,
          "   so it updates this app instead of making a second one.",
        ];
  const step4 =
    target === "preview"
      ? contributor
        ? "4. Give me the preview's link. Someone who can edit the app looks at it and puts it live."
        : "4. Give me the preview's link. I'll look at it and put it live from Embarko."
      : "4. Give me the link once the new version is live.";
  return [
    head,
    "",
    ...codeLines(code),
    `2. ${code && "url" in code ? "Unpack it and make" : "Make"} this change: [I will tell you what to change].`,
    ...step3,
    ...keyLine,
    step4,
  ].join("\n");
}

/**
 * Put it live was refused because live's code moved on since the preview
 * started: redo the preview's change on the latest code in a new preview.
 */
export function consoleRedoPreviewPrompt(input: { appSlug: string; previewName: string; code?: CodeLink | null }): string {
  const { appSlug, previewName, code } = input;
  return [
    `The live Embarko app "${appSlug}" changed after the preview "${previewName}" was made, so that preview can't go live as it is.`,
    "",
    ...codeLines(code),
    `2. Make the same change the preview "${previewName}" makes, on top of that code. Ask me what it was if you don't know.`,
    `3. Deploy it as a new preview with a new name, with a short note saying what the change is (one or two plain sentences): follow ${SITE}/docs/previews.md. The old preview "${previewName}" keeps its original starting point, even after redeploying it. Leave it in place unless I ask you to delete it.`,
    "   Use my Embarko key: DEPLOY_TOKEN or ~/.embarko/credentials.",
    "4. Give me the preview's link, so it can be looked at and put live.",
  ].join("\n");
}

/** The console prompt with a freshly issued deploy token inside it. */
export function consoleDeployPromptWithToken(token: string): string {
  return build({ token, signedIn: true });
}

/**
 * The empty console's main action: keep an app deployed before signing up,
 * with a token made on the spot. No app name — the agent that deployed it
 * still has the project and knows the name it used, so the person has
 * nothing to look up or paste.
 */
export function consoleKeepPromptWithToken(token: string): string {
  return `Keep the Embarko app you deployed for me without an account. It will be deleted after 24 hours unless it's claimed.

Read ${SITE}/docs/claim.md and follow it: redeploy that same app with the exact same name, using this Embarko key (the deploy token): ${token}
Set it as DEPLOY_TOKEN and save it to ~/.embarko/credentials so later deploys reuse it. Don't print the key back to me.

If you haven't deployed an app to Embarko in this project, tell me instead of deploying a new one.

Then confirm the deploy succeeded and tell me the app is now permanent.`;
}

/**
 * After the claim link has done its job: the app is permanent, and the
 * agent that deployed it needs the account's token for every later deploy
 * of that name — an anonymous redeploy of a claimed name is refused. Made
 * on the claim page's success screen with a token created on the spot, so
 * the person has nothing to look up. Nothing is deployed by this prompt.
 */
export function consoleClaimedPromptWithToken(appName: string, token: string): string {
  return `My Embarko app "${appName}" (${appUrl(appName)}) is claimed now: it's permanent and belongs to my account, so nothing needs redeploying for that.

From now on every deploy of it needs my Embarko key (the deploy token) — an anonymous redeploy of that name is refused. Use this one: ${token}
Set it as DEPLOY_TOKEN and save it to ~/.embarko/credentials (chmod 600) so later deploys reuse it. Don't print the key back to me.

When I ask for changes, redeploy it as the existing app "${appName}", that exact name, with that key. Read ${SITE}/docs/quickstart.md if you need the deploy steps.`;
}

/**
 * "Fix with your AI" for a scheduled job that is failing. Carries what the
 * agent needs to start without asking: which app, which job, and the last
 * error, plus where the run history is. The agent fixes the route in the
 * same project and redeploys the same app name, which re-runs the job.
 *
 * The failing-job email's "Fix with your AI" (via the /fix page) copies the
 * same prompt, built server-side (hostnsoft-api
 * src/services/scheduleAlerts.ts fixPrompt): change both. The app's cover
 * copies consoleFixAppPrompt for the same job: keep the three in step.
 */
export function consoleFixSchedulePrompt(input: {
  appName: string;
  job: string;
  path: string;
  scheduleId: string;
  error: string | null;
  reply: string | null;
}): string {
  const { appName, job, path, scheduleId, error, reply } = input;
  const lastError = [error, reply && reply !== error ? `the app replied: ${reply}` : null].filter(Boolean).join("; ");
  return `My Embarko app "${appName}" (${appUrl(appName)}) has a scheduled job that is failing: ${job} (GET ${path}).
Last error: ${lastError || "unknown"}.

Read ${SITE}/docs/schedules.md and fix it. Use my Embarko key (the deploy token): DEPLOY_TOKEN or ~/.embarko/credentials if either is set; if neither is, ask me for one from ${SITE}/app/tokens and save it to ~/.embarko/credentials.
Check the job's recent runs at https://ship.embarko.ai/api/apps/${appName}/schedules/${scheduleId}/runs, fix the route in this app's code, then redeploy it as the existing app "${appName}" — that exact name. Tell me it's fixed only when the job's test run says "ok".`;
}

// "Fix with your AI" for a deploy that failed while building (E03). The AI
// reads the app's own state first, so the error it acts on is the real one
// and not the two lines the panel had room for.
export function consoleFixBuildPrompt(input: { appName: string; error: string | null }): string {
  const { appName, error } = input;
  return `The last deploy of my Embarko app "${appName}" failed${error ? `: ${error.slice(0, 300)}` : "."}
Read ${SITE}/docs/resume.md and look at the app's latest deployment to see why it failed. Use my Embarko key (the deploy token): DEPLOY_TOKEN or ~/.embarko/credentials if either is set; if neither is, ask me for one from ${SITE}/app/tokens and save it to ~/.embarko/credentials.
Fix the cause in this app's code, then redeploy it as the existing app "${appName}" — that exact name. Tell me it's fixed only when its status says "live".`;
}

// "Fix with your AI" for a crashing app. Keep in step with hostnsoft-api's
// services/alertSenders.ts fixUrl prompt (the crash email's button).
// The app's cover copies consoleFixAppPrompt for the same crash: keep the
// three in step.
export function consoleFixCrashPrompt(input: { appName: string; keepsCrashing: boolean; reason: string | null }): string {
  const { appName, keepsCrashing, reason } = input;
  return `My Embarko app "${appName}" (${appUrl(appName)}) ${keepsCrashing ? "keeps crashing" : "has stopped"}: ${reason ?? "it exited with an error"}.
Read ${SITE}/docs/logs.md and look at the app's error log (stream=stderr) to find why. Use my Embarko key (the deploy token): DEPLOY_TOKEN or ~/.embarko/credentials if either is set; if neither is, ask me for one from ${SITE}/app/tokens and save it to ~/.embarko/credentials.
Fix the cause in this app's code, then redeploy it as the existing app "${appName}" — that exact name. Tell me it's fixed only when its status says "live" and it has stayed up for a few minutes.`;
}

// A job on one app, handed to the AI from the app's Details tab
// (PANEL-REDESIGN-BRIEF.md Phase 2): the member's sentence, which app, and
// the guide page that teaches the AI how. Prompts come first there; the
// manual page is one level down.
export function consoleAppTaskPrompt(input: { appName: string; ask: string; topic: string }): string {
  const { appName, ask, topic } = input;
  return `${ask}

My app is on Embarko, named "${appName}" (${appUrl(appName)}). Read ${SITE}/docs/${topic}.md and follow it for that app.`;
}

/** What kind of trouble an app is in, as its cover sees it (AppProblem.tsx). */
export type AppProblemKind = "crash" | "paused" | "job" | "unknown";

/**
 * "Fix with your AI" on the app itself, when it needs attention (the App
 * tab's cover, AppProblem.tsx). One prompt the AI can act on without asking:
 * what is wrong as the panel knows it, then how to see the real state for
 * itself (status, the error log, the last deploys, and the crash or job
 * runs), how to get in, what "fixed" means, and how to tell the person.
 * The API addresses live here, inside the prompt, never on screen
 * (CLAUDE.md §3).
 *
 * There are three prompts for a crash or a failing job: this one (the
 * cover), consoleFixCrashPrompt and consoleFixSchedulePrompt (Activity,
 * the paused and incident cards, the job list, and hostnsoft-api's alert
 * emails, which copy those two). They are worded differently on purpose
 * today; change what the AI is told to read, where it gets a key, or what
 * "fixed" means in all three, and in the API's two, together.
 */
export function consoleFixAppPrompt(input: {
  appName: string;
  kind: AppProblemKind;
  /** What is wrong, in a few words: "keeps crashing", "a scheduled job is failing". */
  problem: string;
  /** The error as the API gave it, if any. */
  error?: string | null;
  /** The failing job, for its runs. */
  schedule?: { id: string; label: string } | null;
}): string {
  const { appName, kind, problem, error, schedule } = input;
  const ship = `https://${SHIP_HOST}`;
  const checks = [
    `Status: GET ${ship}/apps/${appName}/status`,
    `Error log: GET ${ship}/apps/${appName}/logs?stream=stderr`,
    `Last deploys, newest first: GET ${ship}/api/apps/${appName}/deployments`,
  ];
  if (kind === "crash" || kind === "paused" || kind === "unknown") checks.push(`Crashes and outages: GET ${ship}/api/apps/${appName}/incidents`);
  if (schedule) checks.push(`The job's recent runs: GET ${ship}/api/apps/${appName}/schedules/${schedule.id}/runs`);
  const guide = kind === "job" ? `${SITE}/docs/schedules.md` : `${SITE}/docs/logs.md`;
  const done =
    kind === "job"
      ? `the job's test run says "ok" (POST ${ship}/api/apps/${appName}/schedules/run)`
      : `its status says "live" and it has stayed up for a few minutes`;
  return [
    `My Embarko app "${appName}" (${appUrl(appName)}) needs attention: ${problem}.`,
    error ? `What Embarko reports: ${error.slice(0, 500)}` : null,
    // The opening line already says Embarko paused it (AppProblem.tsx:fromRow), so this only adds what follows from that.
    kind === "paused" ? "Its data is kept, and deploying a fix starts it again on its own." : null,
    "",
    "Find out why, fix it, and put it back online. Check the app's real state first; don't act on a guess.",
    "",
    `Access: use my Embarko key (the deploy token) from DEPLOY_TOKEN or ~/.embarko/credentials. If neither is set, ask me for one from ${SITE}/app/settings/developer and save it to ~/.embarko/credentials. Send it as "Authorization: Bearer <key>". With the Embarko connector, read_app (status, logs, deployments) reads the same things.`,
    "",
    "What to read:",
    ...checks.map((c, i) => `${i + 1}. ${c}`),
    `How to read them: ${guide}`,
    "",
    `Fix the cause in this app's code, then redeploy it as the existing app "${appName}" — that exact name, so it updates this app instead of making a second one.`,
    `It is fixed only when ${done}.`,
    "Then tell me in one or two plain sentences what was wrong and what you changed.",
  ]
    .filter((l) => l !== null)
    .join("\n");
}
