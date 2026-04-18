import { Update, Start, On, Action } from 'nestjs-telegraf';
import { Context, Markup } from 'telegraf';
import { BotService } from './bot.service';
import { DownloadFormat } from '../downloader/downloader.constants';

@Update()
export class BotUpdate {
  constructor(private readonly botService: BotService) {}

  @Start()
  async onStart(ctx: Context): Promise<void> {
    await ctx.reply(
      'Привет! Отправь мне ссылку на видео (YouTube, Instagram, TikTok и др.), и я скачаю его для тебя.\n\n⚠️ Максимальный размер файла — 50 MB. Более тяжёлые видео недоступны из-за ограничений Telegram.',
    );
  }

  @On('text')
  async onText(ctx: Context): Promise<void> {
    const message = ctx.message as { text: string };
    const text = message?.text?.trim();

    if (!text || !this.botService.isUrl(text)) {
      await ctx.reply('Пожалуйста, отправь корректную ссылку.');
      return;
    }

    await ctx.reply(
      'Выбери формат:\n\n⚠️ Максимальный размер файла — 50 MB.',
      Markup.inlineKeyboard([
        Markup.button.callback('🎬 Видео', `dl:video:${text}`),
        Markup.button.callback('🎵 Аудио (MP3)', `dl:audio:${text}`),
      ]),
    );
  }

  @Action(/^dl:(video|audio):(.+)$/)
  async onFormatSelected(ctx: Context): Promise<void> {
    const callbackQuery = ctx.callbackQuery as { data: string };
    const [, format, url] = callbackQuery.data.match(/^dl:(video|audio):(.+)$/) ?? [];

    if (!format || !url) return;

    await ctx.answerCbQuery();
    await ctx.editMessageText('⏳ Скачиваю, подожди...');

    const chatId = ctx.chat?.id;
    if (!chatId) return;

    await this.botService.enqueueDownload(
      chatId,
      url,
      format as DownloadFormat,
    );
  }
}
