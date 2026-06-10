export const UserRole = {
  USER: "USER",
  ADMIN: "ADMIN",
} as const;
export type UserRole = (typeof UserRole)[keyof typeof UserRole];

/** A user row as the API serializes it (timestamps are ISO strings). */
export interface User {
  id: string;
  name: string;
  email: string;
  phoneNumber: string | null;
  profilePictureUrl: string | null;
  emailVerified: boolean;
  role: UserRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

/** The trimmed user shape embedded in reviews. */
export type UserSummary = Pick<User, "id" | "name" | "profilePictureUrl">;
