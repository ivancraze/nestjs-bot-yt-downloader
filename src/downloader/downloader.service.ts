import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as path from 'path';
import * as fs from 'fs';
import { execFile } from 'child_process';
import { promisify } from 'util';
import { DownloadFormat } from './downloader.constants';

const execFileAsync = promisify(execFile);

@Injectable()
export class DownloaderService { çç
  private readonly logger = new Logger(DownloaderService.name);
  private readonly downloadDir: string;

  constructor(private readonly config: ConfigService) {
    this.downloadDir = this.config.get<string>('DOWNLOAD_DIR', '/tmp/downloads');

    if (!fs.existsSync(this.downloadDir)) {
      fs.mkdirSync(this.downloadDir, { recursive: true });
    }
  }

  async download(url: string, format: DownloadFormat): Promise<string> {
    const filename = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    const ext = format === 'audio' ? 'mp3' : 'mp4';
    const outputPath = path.join(this.downloadDir, `${filename}.${ext}`);

    this.logger.log(`Downloading ${format} from ${url} → ${outputPath}`);

    const args =
      format === 'audio'
        ? ['-x', '--audio-format', 'mp3', '-o', outputPath, url]
        : ['-f', 'bestvideo[ext=mp4]+bestaudio[ext=m4a]/best[ext=mp4]/best', '--merge-output-format', 'mp4', '-o', outputPath, url];

    try {
      const { stdout, stderr } = await execFileAsync('yt-dlp', args, {
        maxBuffer: 100 * 1024 * 1024, // 100MB буфер
      });
      this.logger.log(`yt-dlp stdout: ${stdout}`);
      if (stderr) this.logger.warn(`yt-dlp stderr: ${stderr}`);
    } catch (err) {
      this.logger.error(`yt-dlp failed: ${err.message}`);
      this.logger.error(`yt-dlp stderr: ${err.stderr}`);
      throw err;
    }

    if (!fs.existsSync(outputPath)) {
      throw new Error(`File not found after download: ${outputPath}`);
    }

    return outputPath;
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
}