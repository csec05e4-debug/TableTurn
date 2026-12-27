import { RequestHandler, Response } from "express";
import { UserRole } from "@prisma/client";

export interface SessionUser {
  id: string;
  name: string | null;
  email: string;
  role: UserRole;
  companyId: string | null;
  outletId: string | null;
  assignedStation: string | null;
  singleCompany?: boolean;
}

export function getSessionUser(res: Response): SessionUser {
  return res.locals.user as SessionUser;
}

// BRD §6 role-based permission checks (legacy OPERATOR stays allowed on basic First Slice workspace actions).
export function requireRoles(...allowed: UserRole[]): RequestHandler {
  return (_req, res, next) => {
    const user = res.locals.user as SessionUser | undefined;
    if (!user) { res.status(401).json({ error: "Please sign in." }); return; }
    if (!allowed.includes(user.role)) {
      res.status(403).json({ error: "You do not have permission for this action." });
      return;
    }
    next();
  };
}

// Strict R3 multi-company tenant check.
// Users assigned to a company can ONLY access resources belonging to that company (returns 404 to prevent IDOR enumeration).
// Legacy users with companyId = null are permitted ONLY when the database has at most 1 company (single-company First Slice).
// As soon as 2+ companies exist, unassigned legacy users FAIL CLOSED on cross-company checks until assigned by an admin.
import { db } from "./db";

export async function isSingleCompanyDatabase(): Promise<boolean> {
  const companies = await db.company.findMany({ select: { id: true }, take: 2 });
  return companies.length <= 1;
}

export function assertCompanyScope(user: SessionUser, targetCompanyId: string | null | undefined): boolean {
  if (!user.companyId) return user.singleCompany === true;
  if (!targetCompanyId) return false;
  return user.companyId === targetCompanyId;
}

export function assertOutletScope(user: SessionUser, targetOutletId: string): boolean {
  if (!user.outletId) return true;
  return user.outletId === targetOutletId;
}

export const ROLE_GROUPS = {
  admins: [UserRole.ADMIN] as UserRole[],
  leadership: [UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD] as UserRole[],
  orderDesk: [UserRole.ADMIN, UserRole.SHIFT_LEAD, UserRole.ORDER_DESK, UserRole.OPERATOR] as UserRole[],
  kitchen: [UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD, UserRole.STATION, UserRole.OPERATOR] as UserRole[],
  packing: [UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD, UserRole.PACKER, UserRole.OPERATOR] as UserRole[],
  handover: [UserRole.ADMIN, UserRole.SHIFT_LEAD, UserRole.PACKER, UserRole.ORDER_DESK, UserRole.OPERATOR] as UserRole[],
  shiftLeadOnly: [UserRole.ADMIN, UserRole.SHIFT_LEAD] as UserRole[],
  reports: [UserRole.ADMIN, UserRole.HEAD_CHEF, UserRole.SHIFT_LEAD, UserRole.VIEWER, UserRole.OPERATOR] as UserRole[],
  menuImport: [UserRole.ADMIN, UserRole.HEAD_CHEF] as UserRole[],
};
