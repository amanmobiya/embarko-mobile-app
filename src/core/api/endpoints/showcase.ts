// Ported from the web panel: hostnsoft app/lib/hnsApi.ts (commit 74cb371).
// Same paths and names, sent straight to hostnsoft-api. Keep in step with it.

import { api } from '../client';
import type {
  ShowcaseCollection,
  ShowcaseCollectionDetail,
  ShowcaseListing,
  ShowcasePage,
  ShowcaseSubmissionInput,
} from '@/shared/types';

/** The status that means "pipeline down", as distinct from "no traffic". */

// hostnsoft-api docs/showcase.md. A company is ORGANISER of its own pages
// and SUBMITTER of its apps onto any public board.
export const showcaseApi = {
  // ---- organiser
  // GET /companies/:companyId/showcase/collections — owned pages, company page first.
  listCollections: (companyId: string) =>
    api<ShowcaseCollection[]>(`/companies/${companyId}/showcase/collections`),

  // POST /companies/:companyId/showcase/collections — create a public board. 409 SHOWCASE_SLUG_TAKEN.
  createCollection: (
    companyId: string,
    body: {
      slug: string;
      title: string;
      intro?: string | null;
      customHtml?: string | null;
      autoApprove?: boolean;
    },
  ) =>
    api<ShowcaseCollection>(`/companies/${companyId}/showcase/collections`, {
      method: 'POST',
      body,
    }),

  // PATCH .../collections/:collectionId {autoApprove} — turn auto-approve on or off.
  setAutoApprove: (companyId: string, collectionId: string, autoApprove: boolean) =>
    api<ShowcaseCollection>(`/companies/${companyId}/showcase/collections/${collectionId}`, {
      method: 'PATCH',
      body: { autoApprove },
    }),

  // GET .../collections/:collectionId — plus everything listed under it.
  getCollection: (companyId: string, collectionId: string) =>
    api<ShowcaseCollectionDetail>(`/companies/${companyId}/showcase/collections/${collectionId}`),

  // DELETE .../collections/:collectionId — public boards only, while empty (409 otherwise).
  removeCollection: (companyId: string, collectionId: string) =>
    api<null>(`/companies/${companyId}/showcase/collections/${collectionId}`, { method: 'DELETE' }),

  // PATCH .../collections/:collectionId/projects/:listingId — hide/unhide a listing.
  setListingPrivate: (
    companyId: string,
    collectionId: string,
    listingId: string,
    isPrivate: boolean,
  ) =>
    api<ShowcaseListing>(
      `/companies/${companyId}/showcase/collections/${collectionId}/projects/${listingId}`,
      {
        method: 'PATCH',
        body: { isPrivate },
      },
    ),

  // Same route with {approve:true} / {reject:true, reason?} — review a pending listing.
  approveListing: (companyId: string, collectionId: string, listingId: string) =>
    api<ShowcaseListing>(
      `/companies/${companyId}/showcase/collections/${collectionId}/projects/${listingId}`,
      {
        method: 'PATCH',
        body: { approve: true },
      },
    ),
  rejectListing: (companyId: string, collectionId: string, listingId: string, reason?: string) =>
    api<ShowcaseListing>(
      `/companies/${companyId}/showcase/collections/${collectionId}/projects/${listingId}`,
      {
        method: 'PATCH',
        body: { reject: true, reason: reason || undefined },
      },
    ),

  // Same route with {remove:true} — take a listing off this page for good.
  removeListing: (companyId: string, collectionId: string, listingId: string) =>
    api<null>(
      `/companies/${companyId}/showcase/collections/${collectionId}/projects/${listingId}`,
      {
        method: 'PATCH',
        body: { remove: true },
      },
    ),

  // ---- submitter
  // GET /companies/:companyId/showcase/pages — every page this company may list on.
  listPages: (companyId: string) => api<ShowcasePage[]>(`/companies/${companyId}/showcase/pages`),

  // GET /public/showcase/collections/:slug — resolve a typed slug. Open; 404 if unknown.
  lookupPage: (slug: string) =>
    api<{ collection: ShowcasePage }>(
      `/public/showcase/collections/${encodeURIComponent(slug)}`,
    ).then((r) => r.collection),

  // POST /companies/:companyId/showcase/submissions — list an app; live at once.
  // 404 SHOWCASE_COLLECTION_UNKNOWN, 403 SHOWCASE_COLLECTION_PRIVATE, 409 SHOWCASE_ALREADY_LISTED.
  submit: (companyId: string, body: ShowcaseSubmissionInput) =>
    api<ShowcaseListing>(`/companies/${companyId}/showcase/submissions`, { method: 'POST', body }),

  // GET /companies/:companyId/showcase/submissions?projectId= — this company's listings, or one app's.
  listMySubmissions: (companyId: string, projectId?: string) =>
    api<ShowcaseListing[]>(
      `/companies/${companyId}/showcase/submissions${projectId ? `?projectId=${encodeURIComponent(projectId)}` : ''}`,
    ),

  // DELETE /companies/:companyId/showcase/submissions/:listingId — withdraw.
  withdraw: (companyId: string, listingId: string) =>
    api<null>(`/companies/${companyId}/showcase/submissions/${listingId}`, { method: 'DELETE' }),
};
