import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { ValidTokenGuard } from "../../guards/valid-token.guard";
import { UserController } from "./user.controller";

@Module({
  imports: [AuthModule],
  controllers: [UserController],
  providers: [ValidTokenGuard],
})
export class UserModule {}
