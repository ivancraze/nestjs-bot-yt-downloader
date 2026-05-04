import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { DownloadFormat } from './downloader.constants';

const execFileAsync = promisify(execFile);

@Injectable()
export class DownloaderService {
  private readonly logger = new Logger(DownloaderService.name);
  private readonly downloadDir: string;

  constructor(private readonly config: ConfigService) {
    this.downloadDir = this.config.get<string>('DOWNLOAD_DIR', '/tmp/downloads');

    if (!fs.existsSync(this.downloadDir)) {
      fs.mkdirSync(this.downloadDir, { recursive: true });
    }
  }

  async download(url: string, format: DownloadFormat): Promise<string> {
    const suffix = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const ext = format === 'audio' ? 'mp3' : 'mp4';
    const outputTemplate = path.join(this.downloadDir, `%(title)s_${suffix}.${ext}`);

    this.logger.log(`Downloading ${format} from ${url}`);

    const videoFormat = [
      'bestvideo[ext=mp4][height<=1080]+bestaudio[ext=m4a]',
      'bestvideo[ext=mp4][height<=720]+bestaudio[ext=m4a]',
      'bestvideo[ext=mp4][height<=480]+bestaudio[ext=m4a]',
      'best[ext=mp4]',
      'best',
    ].join('/');

    const args =
      format === 'audio'
        ? ['-x', '--audio-format', 'mp3', '--restrict-filenames', '-o', outputTemplate, url]
        : ['-f', videoFormat, '--merge-output-format', 'mp4', '--restrict-filenames', '-o', outputTemplate, url];

    try {
      const { stdout, stderr } = await execFileAsync('yt-dlp', args, {
        maxBuffer: 100 * 1024 * 1024,
      });
      this.logger.log(`yt-dlp stdout: ${stdout}`);
      if (stderr) this.logger.warn(`yt-dlp stderr: ${stderr}`);
    } catch (err) {
      this.logger.error(`yt-dlp failed: ${err.message}`);
      this.logger.error(`yt-dlp stderr: ${err.stderr}`);
      throw err;
    }

    // yt-dlp подставляет реальное название — ищем файл по суффиксу
    const files = fs.readdirSync(this.downloadDir).filter(f => f.includes(suffix));
    if (files.length === 0) {
      throw new Error(`File not found after download (suffix: ${suffix})`);
    }

    return path.join(this.downloadDir, files[0]);
  }

  deleteFile(filePath: string): void {
    try {
      if (fs.existsSync(filePath)) {
        fs.unlinkSync(filePath);
      }
    } catch (err) {
      this.logger.warn(`Failed to delete file ${filePath}: ${err}`);
    }
  }

  scheduleDelete(filePath: string, delayMs: number): void {
    setTimeout(() => this.deleteFile(filePath), delayMs);
  }
}