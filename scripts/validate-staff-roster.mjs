#!/usr/bin/env node
// Read-only validator for the official Bowlful Kitchens staff roster (JSON array).
// Usage: node scripts/validate-staff-roster.mjs path/to/official-roster.json
import { readFileSync } from "node:fs";

const ALLOWED_ROLES = new Set([
  "OPERATOR",
  "ADMIN",
  "HEAD_CHEF",
  "SHIFT_LEAD",
  "ORDER_DESK",
  "STATION",
  "PACKER",
  "VIEWER",
]);
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const filePath = process.argv[2];
if (!filePath) {
  console.error("Usage: node scripts/validate-staff-roster.mjs <roster.json>");
  process.exit(2);
}

let rows;
try {
  rows = JSON.parse(readFileSync(filePath, "utf8"));
} catch (err) {
  console.error("Failed to parse JSON:", err instanceof Error ? err.message : String(err));
  process.exit(2);
}

if (!Array.isArray(rows) || rows.length === 0) {
  console.error("Roster must be a non-empty JSON array.");
  process.exit(1);
}

const seenEmails = new Set();
const errors = [];

rows.forEach((row, idx) => {
  const n = idx + 1;
  if (!row || typeof row !== "object") {
    errors.push(`Row ${n}: must be an object.`);
    return;
  }
  if ("password" in row || "passwordHash" in row) {
    errors.push(`Row ${n}: must NOT include passwords or hashes.`);
  }
  const name = typeof row.name === "string" ? row.name.trim() : "";
  const email = typeof row.email === "string" ? row.email.trim().toLowerCase() : "";
  const company = typeof row.company === "string" ? row.company.trim() : "";
  const outlet = typeof row.outlet === "string" ? row.outlet.trim() : "";
  const role = typeof row.role === "string" ? row.role.trim().toUpperCase() : "";
  const station = typeof row.station === "string" ? row.station.trim() : "";

  if (!name) errors.push(`Row ${n}: missing name.`);
  if (!EMAIL_RE.test(email)) errors.push(`Row ${n}: invalid email.`);
  else if (seenEmails.has(email)) errors.push(`Row ${n}: duplicate email "${email}".`);
  else seenEmails.add(email);

  if (!company) errors.push(`Row ${n}: missing company.`);
  if (!ALLOWED_ROLES.has(role)) errors.push(`Row ${n}: invalid role "${role}".`);
  if (role === "STATION" && !station) errors.push(`Row ${n}: STATION role requires station.`);
  if (["SHIFT_LEAD", "ORDER_DESK", "STATION", "PACKER"].includes(role) && !outlet) {
    errors.push(`Row ${n}: role "${role}" requires outlet.`);
  }
});

if (errors.length > 0) {
  console.error(`Roster validation FAILED (${errors.length} issue(s) across ${rows.length} row(s)):`);
  for (const e of errors) console.error(" -", e);
  process.exit(1);
}

console.log(`Roster validation PASSED (${rows.length} row(s), ${seenEmails.size} unique email(s), zero passwords).`);
