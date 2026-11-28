/**
 * Which addresses the live app may load inside the app. Its own address and
 * anything it embeds stay; a link to anywhere else opens in the browser, so
 * the panel never becomes a general web browser.
 */
export type NavigationRequest = {
  url: string;
  /** iOS says whether this is the page itself or a frame inside it. Android asks only about the page. */
  isTopFrame?: boolean;
};

function hostOf(url: string): string | null {
  const m = /^https?:\/\/([^/?#:]+)/i.exec(url);
  return m ? m[1].toLowerCase() : null;
}

export function staysInApp(request: NavigationRequest, appHost: string): boolean {
  // Something the app embeds (a video, a map) is the app's own business.
  if (request.isTopFrame === false) return true;
  // about:blank, data: and blob: pages are made by the app itself.
  if (!/^https?:/i.test(request.url)) return /^(about|data|blob):/i.test(request.url);
  return hostOf(request.url) === appHost.toLowerCase();
}
