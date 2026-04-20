import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TelegrafModule } from 'nestjs-telegraf';
import { BullModule } from '@nestjs/bullmq';
import { BotUpdate } from './bot.update';
import { BotService } from './bot.service';
import { DOWNLOAD_QUEUE } from '../downloader/downloader.constants';
import { UsersModule } from '../users/users.module';

@Module({
  imports: [
    TelegrafModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        token: config.getOrThrow<string>('BOT_TOKEN'),
      }),
    }),
    BullModule.registerQueue({ name: DOWNLOAD_QUEUE }),
    UsersModule,
  ],
  providers: [BotUpdate, BotService],
})
export class BotModule {}
