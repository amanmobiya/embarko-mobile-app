/**
 * Copied from the web panel: hostnsoft app/lib/capabilities.ts (commit 74cb371).
 * Change it there first, then copy the file again; do not edit it here.
 */

/**
 * What every app in a workspace can do, as the Capabilities page shows it
 * (`/app/capabilities`, PANEL-REDESIGN-BRIEF.md Phase 1).
 *
 * Two groups:
 *
 * - **Included** is Embarko's own. On for every app; nothing to turn on.
 * - **Pay as you use** runs on viaSocket, through the existing integrations
 *   API (hostnsoft-api docs/integrations.md): one workspace switch, then the
 *   AI turns it on for an app and follows viaSocket's skill. Each built-in is
 *   its own capability, named by its outcome. The words "Integrations" and
 *   "viaSocket" are not on a card; a small "Runs on viaSocket" credit sits in
 *   the card's detail (docs/WORDING.md).
 *
 * A card teaches the sentence to say to an AI (`ask`). `topic` is the agent
 * guide page (`app/lib/guide/content.js`) that teaches the AI how, so a card
 * never promises what the AI cannot do. The copied prompt points the AI there.
 */
import { SITE } from "./site";

export type CapabilityGroup = "included" | "payg";

export interface Capability {
  id: string;
  group: CapabilityGroup;
  /** The outcome, never the engine. */
  name: string;
  /** One line under the name. */
  line: string;
  /** What a member says to their AI. The card shows the first. */
  asks: string[];
  /** The agent guide topic, served at /docs/<topic>.md. */
  topic: string;
}

export const CAPABILITY_GROUPS: { id: CapabilityGroup; label: string }[] = [
  { id: "included", label: "Included" },
  { id: "payg", label: "Pay as you use" },
];

export const CAPABILITIES: Capability[] = [
  {
    id: "address",
    group: "included",
    name: "Live address and your own domain",
    line: "Every app gets a link the moment it is live. Add your own domain any time.",
    asks: ["Put my app on our own domain, app.acme.com.", "Move my app to a shorter address."],
    topic: "custom-domain",
  },
  {
    id: "database",
    group: "included",
    name: "Database",
    line: "What people save is still there tomorrow.",
    asks: ["Save what people enter in my app, so it is there next time.", "Keep a list of every order, and let me search it."],
    topic: "data",
  },
  {
    id: "files",
    group: "included",
    name: "Files",
    line: "Uploads and exports, each with its own link.",
    asks: ["Let people upload a photo to their profile.", "Make each invoice a PDF people can download."],
    topic: "files",
  },
  {
    id: "members",
    group: "included",
    name: "Members and sign-in",
    line: "Your app already has members. Your AI doesn’t need to build sign-in.",
    asks: ["Make my app private, so only our team can open it.", "Let a client in with a password."],
    topic: "lock",
  },
  {
    id: "schedules",
    group: "included",
    name: "Schedules",
    line: "A job on a timer, like a report every Monday.",
    asks: ["Every Monday at 9, make a report of last week’s orders.", "Clear out entries older than a month, every night."],
    topic: "schedules",
  },
  {
    id: "self-repair",
    group: "included",
    name: "Self-repair",
    line: "When something breaks, your AI reads what went wrong and puts it right.",
    asks: ["My app isn’t working. Read what went wrong and fix it.", "Tell me why the last update failed."],
    topic: "logs",
  },
  {
    id: "secrets",
    group: "included",
    name: "Secrets",
    line: "Keys your app needs, kept out of the code.",
    asks: ["My app needs our Stripe key. Keep it secret and give it to the app.", "Replace the old email key with this new one."],
    topic: "env-vars",
  },
  {
    id: "connect-apps",
    group: "payg",
    name: "Connect apps",
    line: "Slack, Sheets, CRMs and thousands more.",
    asks: ["Let people connect their Slack, and post there when a form is filled.", "Add each new sign-up to our Google Sheet."],
    topic: "integrations",
  },
  {
    id: "ai",
    group: "payg",
    name: "AI",
    line: "Any model. No keys. One bill.",
    asks: ["Add an assistant that answers questions about our orders.", "Write a first reply to each support ticket."],
    topic: "ai",
  },
  {
    id: "ai-memory",
    group: "payg",
    name: "AI memory",
    line: "Your app’s AI remembers each user.",
    asks: ["Make the assistant remember what each person told it.", "Let people see and delete what the assistant remembers."],
    topic: "ai-memory",
  },
  {
    id: "automations",
    group: "payg",
    name: "Automations",
    line: "On a schedule, or when something happens.",
    asks: ["When a new lead comes in, add it to our CRM and tell sales.", "Let each user set up a daily summary of their inbox."],
    topic: "automations",
  },
  {
    id: "messages",
    group: "payg",
    name: "WhatsApp, SMS and email",
    line: "Reach people where they already are.",
    asks: ["Send a WhatsApp message when an order ships.", "Text people a reminder the day before their booking."],
    topic: "messages",
  },
  {
    id: "own-database",
    group: "payg",
    name: "Your own database",
    line: "Mongo or SQL, reached securely.",
    asks: ["Show our customers from our MySQL database.", "Save new orders into our MongoDB."],
    topic: "own-database",
  },
  {
    id: "use-from-ai",
    group: "payg",
    name: "Use your app from Claude or ChatGPT",
    line: "Your app becomes something any AI can use.",
    asks: ["Let people use my app from Claude and ChatGPT.", "Let our team add orders by asking Claude."],
    topic: "use-from-ai",
  },
  {
    id: "web-reading",
    group: "payg",
    name: "Web reading",
    line: "Scrape, crawl and browse.",
    asks: ["Every morning, read the prices on these three sites into my app.", "Fill in a company’s details from its website."],
    topic: "web-reading",
  },
];

/** The prompt a card copies: the member's sentence, then where the AI learns how. */
export function capabilityPrompt(cap: Capability, ask = cap.asks[0]): string {
  return `${ask}\n\nMy app is on Embarko. Read ${SITE}/docs/${cap.topic}.md and follow it.`;
}
