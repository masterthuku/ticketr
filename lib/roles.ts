export const ROLES = ["CUSTOMER", "ADMIN", "VALIDATOR"] as const;
export type Role = (typeof ROLES)[number];

export const HOME_BY_ROLE: Record<Role, string> = {
  CUSTOMER: "/dashboard",
  ADMIN: "/admin",
  VALIDATOR: "/validate",
};

const PROTECTED: ReadonlyArray<[prefix: string, role: Role]> = [
  ["/admin", "ADMIN"],
  ["/validate", "VALIDATOR"],
  ["/dashboard", "CUSTOMER"],
  ["/events", "CUSTOMER"],
  ["/checkout", "CUSTOMER"],
];

/** Returns the role a path requires, or null if the path is public. */
export function requiredRole(pathname: string): Role | null {
  const rule = PROTECTED.find(([p]) => pathname === p || pathname.startsWith(`${p}/`));
  return rule ? rule[1] : null;
}