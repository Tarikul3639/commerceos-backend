import {
  CanActivate,
  ExecutionContext,
  HttpException,
  HttpStatus,
  Injectable,
} from '@nestjs/common';
import type { Request, Response } from 'express';
import type { Role } from '../../../../infrastructure/database/generated/prisma/enums.js';
import type { AIThrottleActor } from '../config/ai-throttling.config.js';
import { AIThrottlingService } from '../services/ai-throttling.service.js';

interface AIThrottleRequest extends Request {
  user?: {
    id: string;
    role?: Role;
  };
}

@Injectable()
export class AIThrottlingGuard implements CanActivate {
  constructor(private readonly throttling: AIThrottlingService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const http = context.switchToHttp();
    const request = http.getRequest<AIThrottleRequest>();
    const response = http.getResponse<Response>();
    const { actor, identity } = this.resolveActor(request);
    const result = await this.throttling.consume(actor, identity);
    const resetAt = Math.ceil((Date.now() + result.resetAfterMs) / 1000);

    response.setHeader('X-RateLimit-Limit', result.limit);
    response.setHeader('X-RateLimit-Remaining', result.remaining);
    response.setHeader('X-RateLimit-Reset', resetAt);

    if (result.current > result.limit) {
      const retryAfterSeconds = Math.max(
        1,
        Math.ceil(result.resetAfterMs / 1000),
      );
      response.setHeader('Retry-After', retryAfterSeconds);
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          message: 'AI request limit exceeded. Please try again later.',
          retryAfterSeconds,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }

    return true;
  }

  private resolveActor(request: AIThrottleRequest): {
    actor: AIThrottleActor;
    identity: string;
  } {
    const route = `${request.originalUrl}${request.baseUrl}${request.path}`;

    if (route.includes('/ai/public/')) {
      return {
        actor: 'GUEST',
        identity: request.ip || 'unknown-guest',
      };
    }

    if (route.includes('/ai/customer/')) {
      return {
        actor: 'CUSTOMER',
        identity: request.user?.id ?? 'unknown-customer',
      };
    }

    const role = request.user?.role;
    if (
      role &&
      ['SUPER_ADMIN', 'ADMIN', 'MANAGER', 'EMPLOYEE'].includes(role)
    ) {
      return {
        actor: role,
        identity: request.user?.id ?? 'unknown-staff',
      };
    }

    return {
      actor: 'GUEST',
      identity: request.ip || 'unknown-guest',
    };
  }
}
