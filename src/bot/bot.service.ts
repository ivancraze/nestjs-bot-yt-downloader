import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DOWNLOAD_QUEUE, DownloadFormat } from '../downloader/downloader.constants';

@Injectable()
export class BotService {
  constructor(
    @InjectQueue(DOWNLOAD_QUEUE) private readonly downloadQueue: Queue,
  ) {}

  isUrl(text: string): boolean {
    try {
      new URL(text.trim());
      return true;
    } catch {
      return false;
    }
  }

  async enqueueDownload(
    chatId: number,
    url: string,
    format: DownloadFormat,
  ): Promise<void> {
    await this.downloadQueue.add(
      'download',
      { chatId, url, format },
      { attempts: 3, backoff: { type: 'exponential', delay: 3000 } },
    );
  }
}
