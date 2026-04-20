import { Update, Start, On, Action, Command } from 'nestjs-telegraf';
import { Context, Markup } from 'telegraf';
import { BotService } from './bot.service';
import { UsersService } from '../users/users.service';
import { DownloadFormat } from '../downloader/downloader.constants';
import { ConfigService } from '@nestjs/config';

@Update()
export class BotUpdate {
  private readonly adminChatId: number;

  constructor(
    private readonly botService: BotService,
    private readonly usersService: UsersService,
    private readonly config: ConfigService,
  ) {
    const raw = this.config.get<string>('ADMIN_CHAT_ID');
    this.adminChatId = raw ? Number(raw) : NaN;
  }

  @Start()
  async onStart(ctx: Context): Promise<void> {
    await this.usersService.upsert(ctx);
    await ctx.reply(
      'Привет! Отправь мне ссылку на видео (YouTube, Instagram, TikTok и др.), и я скачаю его для тебя.\n\n⚠️ Максимальный размер файла — 50 MB. Более тяжёлые видео недоступны из-за ограничений Telegram.',
    );
  }

  @On('text')
  async onText(ctx: Context): Promise<void> {
    const message = ctx.message as { text: string };
    const text = message?.text?.trim();

    if (!text || text.startsWith('/')) return;

    if (!this.botService.isUrl(text)) {
      await ctx.reply('Пожалуйста, отправь корректную ссылку.');
      return;
    }

    await this.usersService.upsert(ctx);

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

  @Command('stats')
  async onStats(ctx: Context): Promise<void> {
    console.log('onStats called, chatId:', ctx.chat?.id, 'adminChatId:', this.adminChatId);
    if (isNaN(this.adminChatId) || ctx.chat?.id !== this.adminChatId) return;

    const count = await this.usersService.count();
    await ctx.reply(`👥 Пользователей: ${count}`);
  }

  @Command('broadcast')
  async onBroadcast(ctx: Context): Promise<void> {
    if (isNaN(this.adminChatId) || ctx.chat?.id !== this.adminChatId) return;

    const message = ctx.message as { text: string };
    const text = message?.text?.replace(/^\/broadcast(@\w+)?/, '').trim();

    if (!text) {
      await ctx.reply('Использование: /broadcast <текст сообщения>');
      return;
    }

    const users = await this.usersService.findAll();
    let sent = 0;

    for (const user of users) {
      try {
        await ctx.telegram.sendMessage(user.id, text);
        sent++;
      } catch {
        // пользователь заблокировал бота — пропускаем
      }
    }

    await ctx.reply(`✅ Рассылка отправлена ${sent} из ${users.length} пользователей`);
  }
}
