import { Module } from '@nestjs/common';
import { BullModule } from '@nestjs/bullmq';
import { DownloaderService } from './downloader.service';
import { DownloaderProcessor } from './downloader.processor';
import { DOWNLOAD_QUEUE } from './downloader.constants';

@Module({
  imports: [BullModule.registerQueue({ name: DOWNLOAD_QUEUE })],
  providers: [DownloaderService, DownloaderProcessor],
  exports: [DownloaderService],
})
export class DownloaderModule {}
