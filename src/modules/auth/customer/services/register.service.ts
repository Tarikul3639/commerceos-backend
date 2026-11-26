import { ConflictException, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

import { PrismaService } from '../../../../infrastructure/database/prisma.service.js';
import { RegisterDto } from '../dto/requests/register.dto.js';

import { hashPassword } from '../../../../common/utils/password.util.js';

@Injectable()
export class CustomerRegisterService {
  constructor(
    private readonly prismaService: PrismaService,
    private readonly configService: ConfigService,
  ) {}

  async execute(dto: RegisterDto): Promise<string> {
    const { name, email, password } = dto;

    const existingCustomer = await this.prismaService.customer.findUnique({
      where: {
        email,
      },
      select: {
        id: true,
      },
    });

    if (existingCustomer) {
      throw new ConflictException('An account with this email already exists.');
    }

    const hashedPassword = await hashPassword(
      password,
      this.configService.getOrThrow<number>('bcrypt.saltRounds'),
    );

    const customer = await this.prismaService.customer.create({
      data: {
        name,
        email,
        password: hashedPassword,
        isVerified: false,
      },
      select: { id: true },
    });

    return customer.id;
  }
}
