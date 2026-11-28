/** A workspace the signed-in person belongs to (web: CompanyMembershipSummary). */
export interface Workspace {
  companyId: string;
  companyName: string;
}

/** Who is signed in, as every screen sees it (web: MeResponse). */
export interface Me {
  id: string;
  email: string;
  name: string | null;
  avatarUrl: string | null;
  companies: Workspace[];
}
