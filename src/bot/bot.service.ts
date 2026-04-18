import { Injectable } from '@nestjs/common';
import { InjectQueue } from '@nestjs/bullmq';
import { Queue } from 'bullmq';
import { DOWNLOAD_QUEUE, DownloadFormat } from '../downloader/downloader.constants';

@Injectable()
export class BotService {
  private readonly urlStore = new Map<string, string>();
  private readonly URL_TTL_MS = 10 * 60 * 1000; // 10 минут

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

  storeUrl(url: string): string {
    const key = Math.random().toString(36).slice(2, 10);
    this.urlStore.set(key, url);
    setTimeout(() => this.urlStore.delete(key), this.URL_TTL_MS);
    return key;
  }

  resolveUrl(key: string): string | undefined {
    return this.urlStore.get(key);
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
