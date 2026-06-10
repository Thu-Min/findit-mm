import { ArgumentsHost, Catch, ExceptionFilter, HttpException, HttpStatus, Logger } from "@nestjs/common";
import type { Response } from "express";

interface ApiErrorResponse {
  statusCode: number;
  error: string;
  message: string;
  details?: unknown;
}

@Catch()
export class GlobalExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(GlobalExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse<Response>();
    const request = ctx.getRequest<{ url?: string; method?: string; ip?: string }>();

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      const body = exception.getResponse();
      const normalized = this.normalizeHttpException(status, body);
      if (status === HttpStatus.UNAUTHORIZED || status === HttpStatus.FORBIDDEN) {
        this.logger.warn(
          `Auth failure: ${request.method} ${request.url} ${status} ${normalized.error} ip=${request.ip}`,
        );
      }
      response.status(status).json(normalized);
      return;
    }

    this.logger.error(
      `Unhandled exception at ${request.method} ${request.url}`,
      exception instanceof Error ? exception.stack : String(exception),
    );

    const payload: ApiErrorResponse = {
      statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
      error: "INTERNAL_ERROR",
      message: "An unexpected error occurred",
    };

    response.status(HttpStatus.INTERNAL_SERVER_ERROR).json(payload);
  }

  private normalizeHttpException(status: number, body: unknown): ApiErrorResponse {
    if (typeof body === "string") {
      return { statusCode: status, error: this.defaultErrorCode(status), message: body };
    }

    if (body && typeof body === "object") {
      const obj = body as Record<string, unknown>;
      const error = typeof obj.error === "string" ? obj.error : this.defaultErrorCode(status);
      const message = this.extractMessage(obj.message) ?? "Request failed";
      const details = obj.details;
      return { statusCode: status, error, message, ...(details !== undefined ? { details } : {}) };
    }

    return { statusCode: status, error: this.defaultErrorCode(status), message: "Request failed" };
  }

  private extractMessage(message: unknown): string | null {
    if (typeof message === "string") return message;
    if (Array.isArray(message)) return message.join(", ");
    return null;
  }

  private defaultErrorCode(status: number): string {
    switch (status) {
      case 400: return "VALIDATION_FAILED";
      case 401: return "UNAUTHORIZED";
      case 403: return "FORBIDDEN";
      case 404: return "NOT_FOUND";
      case 409: return "CONFLICT";
      case 429: return "RATE_LIMITED";
      case 503: return "SYSTEM_MAINTENANCE";
      default: return "ERROR";
    }
  }
}
