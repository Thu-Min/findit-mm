import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { BusinessOwnershipGuard } from "../../guards/business-ownership.guard";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { BusinessController } from "./business.controller";

@Module({
  imports: [AuthModule],
  controllers: [BusinessController],
  providers: [ValidTokenGuard, BusinessOwnershipGuard],
})
export class BusinessModule {}
