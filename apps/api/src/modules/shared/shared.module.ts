import { Global, Module } from "@nestjs/common";
import { AuditLogService } from "./audit-log.service";
import { BusinessService } from "./business.service";
import { CatalogService } from "./catalog.service";
import { ClaimService } from "./claim.service";
import { ReportService } from "./report.service";
import { ReviewService } from "./review.service";
import { UserService } from "./user.service";

@Global()
@Module({
  providers: [
    AuditLogService,
    BusinessService,
    CatalogService,
    ClaimService,
    ReportService,
    ReviewService,
    UserService,
  ],
  exports: [
    AuditLogService,
    BusinessService,
    CatalogService,
    ClaimService,
    ReportService,
    ReviewService,
    UserService,
  ],
})
export class SharedModule {}
