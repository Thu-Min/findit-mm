import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { AdminRoleGuard } from "../../guards/admin-role.guard";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { AdminController } from "./admin.controller";

@Module({
  imports: [AuthModule],
  controllers: [AdminController],
  providers: [ValidTokenGuard, AdminRoleGuard],
})
export class AdminModule {}
