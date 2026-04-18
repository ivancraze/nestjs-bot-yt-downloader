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

    const key = this.botService.storeUrl(text);
    await ctx.reply(
      'Выбери формат:\n\n⚠️ Максимальный размер файла — 50 MB.',
      Markup.inlineKeyboard([
        Markup.button.callback('🎬 Видео', `dl:video:${key}`),
        Markup.button.callback('🎵 Аудио (MP3)', `dl:audio:${key}`),
      ]),
    );
  }

  @Action(/^dl:(video|audio):(\w+)$/)
  async onFormatSelected(ctx: Context): Promise<void> {
    const callbackQuery = ctx.callbackQuery as { data: string };
    const [, format, key] = callbackQuery.data.match(/^dl:(video|audio):(\w+)$/) ?? [];

    if (!format || !key) return;

    const url = this.botService.resolveUrl(key);
    if (!url) {
      await ctx.answerCbQuery('Ссылка устарела, отправь её заново.');
      return;
    }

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
