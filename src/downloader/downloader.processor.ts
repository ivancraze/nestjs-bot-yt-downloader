import { Processor, WorkerHost, OnWorkerEvent } from '@nestjs/bullmq';
import { Logger } from '@nestjs/common';
import { InjectBot } from 'nestjs-telegraf';
import { Telegraf } from 'telegraf';
import { Job } from 'bullmq';
import { DownloaderService } from './downloader.service';
import { DOWNLOAD_QUEUE, DownloadFormat } from './downloader.constants';

interface DownloadJobData {
  chatId: number;
  url: string;
  format: DownloadFormat;
}

@Processor(DOWNLOAD_QUEUE)
export class DownloaderProcessor extends WorkerHost {
  private readonly logger = new Logger(DownloaderProcessor.name);

  constructor(
    private readonly downloaderService: DownloaderService,
    @InjectBot() private readonly bot: Telegraf,
  ) {
    super();
  }

  async process(job: Job<DownloadJobData>): Promise<void> {
    const { chatId, url, format } = job.data;

    let filePath: string | null = null;

    try {
      filePath = await this.downloaderService.download(url, format);

      if (format === 'audio') {
        await this.bot.telegram.sendAudio(chatId, { source: filePath});
      } else {
        await this.bot.telegram.sendVideo(chatId, { source: filePath });
      }
    } catch (err) {
      this.logger.error(`Download failed for ${url}: ${err}`);
      const isLastAttempt = job.attemptsMade >= (job.opts.attempts ?? 1);
      if (isLastAttempt) {
        const isTooBig = err?.message?.includes('413') || err?.message?.includes('Request Entity Too Large');
        await this.bot.telegram.sendMessage(
          chatId,
          isTooBig
            ? '❌ Файл слишком большой для отправки через Telegram (лимит 50 MB). Попробуй другое видео.'
            : '❌ Не удалось скачать файл. Проверь ссылку и попробуй снова.',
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
