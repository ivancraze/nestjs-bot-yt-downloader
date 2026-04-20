import { Injectable, OnModuleInit } from '@nestjs/common';
import { PrismaClient } from '@prisma/client';
import { Context } from 'telegraf';

@Injectable()
export class UsersService extends PrismaClient implements OnModuleInit {
  async onModuleInit() {
    await this.$connect();
  }

  async upsert(ctx: Context): Promise<void> {
    const chatId = ctx.chat?.id;
    if (!chatId) return;

    const from = ctx.from;
    await this.user.upsert({
      where: { id: chatId },
      create: {
        id: chatId,
        username: from?.username ?? null,
        firstName: from?.first_name ?? null,
      },
      update: {
        username: from?.username ?? null,
        firstName: from?.first_name ?? null,
      },
    });
  }

  async count(): Promise<number> {
    return this.user.count();
  }

  async findAll(): Promise<{ id: number }[]> {
    return this.user.findMany({ select: { id: true } });
  }
}
