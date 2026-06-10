/**
 * Compile-time contract enforcement against @findit-mm/types.
 *
 * Every controller endpoint's inferred return type is serialized
 * (Date -> string, mirroring what Express res.json/JSON.stringify puts on
 * the wire) and asserted to be *mutually assignable* with the corresponding
 * response type in packages/types. If either side drifts — a column is
 * added/removed/renamed in the Drizzle schema, a service changes its query
 * shape, or the shared contract is edited — `pnpm --filter @findit-mm/api build`
 * fails on the corresponding line below.
 *
 * Request bodies are enforced separately: every DTO class `implements` its
 * request interface from @findit-mm/types (see the dto/ files).
 *
 * This file is types-only; it emits no runtime code.
 */
import type {
  AdminBusinessListResponse,
  AdminBusinessReviewsResponse,
  AuditLogResponse,
  AuthTokenResponse,
  BusinessDashboardResponse,
  BusinessDetailResponse,
  BusinessReviewsResponse,
  ClaimStatusResponse,
  CreateBusinessResponse,
  CreateCategoryResponse,
  CreateCityResponse,
  CreateReportResponse,
  CreateReviewResponse,
  CreateServiceResponse,
  CreateTownshipResponse,
  InviteAdminResponse,
  ListCategoriesResponse,
  ListCitiesResponse,
  ListServicesResponse,
  ListTownshipsResponse,
  ModerationQueueResponse,
  MyBusinessesResponse,
  OkResponse,
  ProfileResponse,
  RequestOtpResponse,
  RespondToReviewResponse,
  SearchResponse,
  SubmitClaimResponse,
  UpdateBusinessAdminResponse,
  UpdateBusinessResponse,
  UserBusinessReviewsResponse,
  VerifyBusinessResponse,
} from "@findit-mm/types";
import type { AuthController } from "../modules/auth/auth.controller";
import type { AuthResult } from "../modules/auth/auth.service";
import type { UserController } from "../modules/user/user.controller";
import type { BusinessController } from "../modules/business/business.controller";
import type { AdminController } from "../modules/admin/admin.controller";

/**
 * Maps a runtime value type to its JSON wire shape: Date becomes an ISO
 * string; everything else is mapped structurally. Postgres `numeric`
 * columns are already `string` in Drizzle's inferred types, so no extra
 * handling is needed for them.
 */
type Serialized<T> = T extends Date
  ? string
  : T extends (infer U)[]
    ? Serialized<U>[]
    : T extends object
      ? { [K in keyof T]: Serialized<T[K]> }
      : T;

/** What an endpoint actually puts on the wire. */
type Wire<C, M extends keyof C> = C[M] extends (...args: never[]) => infer R
  ? Serialized<Awaited<R>>
  : never;

/** True only when A and B are mutually assignable — drift in either direction breaks it. */
type MutuallyAssignable<A, B> = [A] extends [B] ? ([B] extends [A] ? true : false) : false;

type Expect<T extends true> = T;

/* ------------------------------- auth ---------------------------------- */
type _AuthRequestOtp = Expect<MutuallyAssignable<Wire<AuthController, "requestOtp">, RequestOtpResponse>>;
type _AuthVerifyOtp = Expect<MutuallyAssignable<Wire<AuthController, "verifyOtp">, AuthTokenResponse>>;
type _AuthRefresh = Expect<MutuallyAssignable<Wire<AuthController, "refresh">, AuthTokenResponse>>;
type _AuthLogout = Expect<MutuallyAssignable<Wire<AuthController, "logout">, void>>;
// The controller annotations above narrow ReturnType; also pin the service's
// actual result shape so a drift inside AuthService is caught too.
type _AuthServiceResult = Expect<MutuallyAssignable<Serialized<AuthResult>, AuthTokenResponse>>;

/* ------------------------------- /user --------------------------------- */
type _UserSearch = Expect<MutuallyAssignable<Wire<UserController, "search">, SearchResponse>>;
type _UserBusinessDetail = Expect<MutuallyAssignable<Wire<UserController, "businessDetail">, BusinessDetailResponse>>;
type _UserBusinessReviews = Expect<MutuallyAssignable<Wire<UserController, "businessReviews">, UserBusinessReviewsResponse>>;
type _UserCreateReview = Expect<MutuallyAssignable<Wire<UserController, "createReview">, CreateReviewResponse>>;
type _UserReportBusiness = Expect<MutuallyAssignable<Wire<UserController, "reportBusiness">, CreateReportResponse>>;
type _UserReportReview = Expect<MutuallyAssignable<Wire<UserController, "reportReview">, CreateReportResponse>>;
type _UserProfile = Expect<MutuallyAssignable<Wire<UserController, "profile">, ProfileResponse>>;
type _UserUpdateProfile = Expect<MutuallyAssignable<Wire<UserController, "updateProfile">, ProfileResponse>>;
type _UserCities = Expect<MutuallyAssignable<Wire<UserController, "cities">, ListCitiesResponse>>;
type _UserTownships = Expect<MutuallyAssignable<Wire<UserController, "townships">, ListTownshipsResponse>>;
type _UserCategories = Expect<MutuallyAssignable<Wire<UserController, "categories">, ListCategoriesResponse>>;
type _UserServices = Expect<MutuallyAssignable<Wire<UserController, "services">, ListServicesResponse>>;

/* ----------------------------- /business ------------------------------- */
type _BizMyBusinesses = Expect<MutuallyAssignable<Wire<BusinessController, "myBusinesses">, MyBusinessesResponse>>;
type _BizDashboard = Expect<MutuallyAssignable<Wire<BusinessController, "dashboard">, BusinessDashboardResponse>>;
type _BizReviews = Expect<MutuallyAssignable<Wire<BusinessController, "reviews">, BusinessReviewsResponse>>;
type _BizUpdate = Expect<MutuallyAssignable<Wire<BusinessController, "update">, UpdateBusinessResponse>>;
type _BizRespond = Expect<MutuallyAssignable<Wire<BusinessController, "respond">, RespondToReviewResponse>>;
type _BizSubmitClaim = Expect<MutuallyAssignable<Wire<BusinessController, "submitClaim">, SubmitClaimResponse>>;
type _BizMyClaims = Expect<MutuallyAssignable<Wire<BusinessController, "myClaims">, ClaimStatusResponse>>;
type _BizProfile = Expect<MutuallyAssignable<Wire<BusinessController, "profile">, ProfileResponse>>;
type _BizUpdateProfile = Expect<MutuallyAssignable<Wire<BusinessController, "updateProfile">, ProfileResponse>>;

/* ------------------------------- /admin -------------------------------- */
type _AdminModerationQueue = Expect<MutuallyAssignable<Wire<AdminController, "moderationQueue">, ModerationQueueResponse>>;
type _AdminResolveReport = Expect<MutuallyAssignable<Wire<AdminController, "resolveReport">, OkResponse>>;
type _AdminResolveClaim = Expect<MutuallyAssignable<Wire<AdminController, "resolveClaim">, OkResponse>>;
type _AdminHideReview = Expect<MutuallyAssignable<Wire<AdminController, "hideReview">, OkResponse>>;
type _AdminHideResponse = Expect<MutuallyAssignable<Wire<AdminController, "hideResponse">, OkResponse>>;
type _AdminListBusinesses = Expect<MutuallyAssignable<Wire<AdminController, "listBusinesses">, AdminBusinessListResponse>>;
type _AdminBusinessReviews = Expect<MutuallyAssignable<Wire<AdminController, "listBusinessReviews">, AdminBusinessReviewsResponse>>;
type _AdminVerifyBusiness = Expect<MutuallyAssignable<Wire<AdminController, "verifyBusiness">, VerifyBusinessResponse>>;
type _AdminCreateBusiness = Expect<MutuallyAssignable<Wire<AdminController, "createBusiness">, CreateBusinessResponse>>;
type _AdminUpdateBusiness = Expect<MutuallyAssignable<Wire<AdminController, "updateBusiness">, UpdateBusinessAdminResponse>>;
type _AdminCreateCity = Expect<MutuallyAssignable<Wire<AdminController, "createCity">, CreateCityResponse>>;
type _AdminCreateTownship = Expect<MutuallyAssignable<Wire<AdminController, "createTownship">, CreateTownshipResponse>>;
type _AdminCreateCategory = Expect<MutuallyAssignable<Wire<AdminController, "createCategory">, CreateCategoryResponse>>;
type _AdminCreateService = Expect<MutuallyAssignable<Wire<AdminController, "createService">, CreateServiceResponse>>;
type _AdminAuditLog = Expect<MutuallyAssignable<Wire<AdminController, "getAuditLog">, AuditLogResponse>>;
type _AdminInvite = Expect<MutuallyAssignable<Wire<AdminController, "inviteAdmin">, InviteAdminResponse>>;

export {};
