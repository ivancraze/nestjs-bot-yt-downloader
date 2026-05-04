import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { Job } from 'bullmq';
import * as fs from 'fs';
import * as path from 'path';
import { ConfigService } from '@nestjs/config';
import { DownloaderService } from './downloader.service';
import { DOWNLOAD_QUEUE, DownloadFormat } from './downloader.constants';

const TELEGRAM_LIMIT = 50 * 1024 * 1024;
const LINK_TTL_MS = 60 * 60 * 1000; // 1 час

interface DownloadJobData {
  chatId: number;
  url: string;
  format: DownloadFormat;
}

@Processor(DOWNLOAD_QUEUE)
export class DownloaderProcessor extends WorkerHost {
  private readonly logger = new Logger(DownloaderProcessor.name);
  private readonly publicUrl: string;

  constructor(
    private readonly downloaderService: DownloaderService,
    private readonly config: ConfigService,
    @InjectBot() private readonly bot: Telegraf,
  ) {
    super();
    this.publicUrl = this.config.get<string>('PUBLIC_URL', '');
  }

  async process(job: Job<DownloadJobData>): Promise<void> {
    const { chatId, url, format } = job.data;

    let filePath: string | null = null;

    try {
      filePath = await this.downloaderService.download(url, format);

      const fileSize = fs.statSync(filePath).size;

      if (fileSize <= TELEGRAM_LIMIT) {
        if (format === 'audio') {
          await this.bot.telegram.sendAudio(chatId, { source: filePath });
        } else {
          await this.bot.telegram.sendVideo(chatId, { source: filePath });
        }
        this.downloaderService.deleteFile(filePath);
        filePath = null;
      } else {
        if (!this.publicUrl) {
          throw new Error('PUBLIC_URL not set, cannot serve large files');
        }
        const filename = path.basename(filePath);
        const downloadUrl = `${this.publicUrl}/files/${encodeURIComponent(filename)}`;
        const sizeMb = (fileSize / 1024 / 1024).toFixed(1);
        await this.bot.telegram.sendMessage(
          chatId,
          `📦 Файл слишком большой для Telegram (${sizeMb} МБ).\n\n⬇️ Скачай по ссылке (доступна 1 час):\n${downloadUrl}`,
        );
        this.downloaderService.scheduleDelete(filePath, LINK_TTL_MS);
        filePath = null;
      }
    } catch (err) {
      this.logger.error(`Download failed for ${url}: ${err}`);
      const isLastAttempt = job.attemptsMade >= (job.opts.attempts ?? 1);
      if (isLastAttempt) {
        await this.bot.telegram.sendMessage(
          chatId,
          '❌ Не удалось скачать файл. Проверь ссылку и попробуй снова.',
        );
      }
      throw err;
    } finally {
      if (filePath) {
        this.downloaderService.deleteFile(filePath);
      }
    }
  }

  @OnWorkerEvent('completed')
  onCompleted(job: Job): void {
    this.logger.log(`Job ${job.id} completed`);
  }

  @OnWorkerEvent('failed')
  onFailed(job: Job, error: Error): void {
    this.logger.error(`Job ${job.id} failed: ${error.message}`);
  }
}
