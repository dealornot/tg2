import { NextRequest, NextResponse } from 'next/server';
import { TelegramClient, sessions } from 'telegram';
import { StringSession } from 'telegram/sessions';
import { PROXY_CONVERTER } from '@/lib/proxyConverter';
import { DbCampaign, DbAccount, DbChat, DbSetting } from '@/lib/types';

// Типы для кампании, аккаунта и чата
type Campaign = {
  message: string;
  imageUrl?: string;
  parseMode?: "markdown" | "html";
  // другие поля кампании
};

type Account = {
  apiId: number;
  apiHash: string;
  sessionString: string;
  // другие поля аккаунта
};

type Chat = {
  chatUrl: string;
  // другие поля чата
};

// Функция отправки сообщения в Telegram с поддержкой форматирования, изображений и обработкой FloodWaitError
async function sendTelegramMessage(
  account: Account,
  chatUrl: string,
  campaign: Campaign
): Promise<{ success: boolean; error?: string }> {
  const client = new TelegramClient(
    new StringSession(account.sessionString),
    account.apiId,
    account.apiHash,
    { connectionRetries: 5 }
  );
  try {
    await client.connect();

    const messageOptions: {
      message: string;
      file?: string;
      parseMode?: string;
    } = {
      message: campaign.message,
    };

    // Добавляем изображение, если указано
    if (campaign.imageUrl) {
      messageOptions.file = campaign.imageUrl;
    }

    // Устанавливаем режим форматирования
    if (campaign.parseMode === "markdown") {
      messageOptions.parseMode = "markdown";
    } else if (campaign.parseMode === "html") {
      messageOptions.parseMode = "html";
    }

    await client.sendMessage(chatUrl, messageOptions);

    await client.disconnect();
    return { success: true };
  } catch (error: unknown) {
    await client.disconnect();
    console.error("Telegram send error:", error);

    const err = error as {
      errorMessage?: string;
      message?: string;
      seconds?: number;
    };

    // Обработка FloodWaitError
    if (
      err.errorMessage === "FLOOD_WAIT" ||
      (err.message && err.message.startsWith("A wait of"))
    ) {
      // Попытка получить количество секунд ожидания
      let waitSeconds = 60;
      if (typeof err.seconds === "number") {
        waitSeconds = err.seconds;
      } else if (err.message) {
        const match = err.message.match(/A wait of (\d+) seconds/);
        if (match) {
          waitSeconds = parseInt(match[1]);
        }
      }
      console.log(
        `Flood wait detected. Pausing for ${waitSeconds} seconds...`
      );
      return { success: false, error: `FLOOD_WAIT:${waitSeconds}` };
    }
    return { success: false, error: err.message || 'Unknown error' };
  }
}

// Основная функция обработки кампании
async function processCampaign(
  campaign: Campaign,
  accounts: Account[],
  chats: Chat[]
) {
  for (const account of accounts) {
    for (const chat of chats) {
      let sent = false;
      while (!sent) {
        const result = await sendTelegramMessage(
          account,
          chat.chatUrl,
          campaign
        );

        if (!result.success && result.error?.startsWith("FLOOD_WAIT")) {
          const waitSeconds = parseInt(result.error.split(":")[1]);
          console.log(
            `Pausing campaign due to FLOOD_WAIT. Waiting for ${waitSeconds} seconds...`
          );
          await new Promise((resolve) =>
            setTimeout(resolve, (waitSeconds + 1) * 1000)
          );
          // Повторяем отправку того же сообщения
          continue;
        }

        // Здесь можно обновить логи и прогресс
        if (result.success) {
          console.log(
            `Message sent to ${chat.chatUrl} from account ${account.apiId}`
          );
        } else {
          console.log(
            `Failed to send message to ${chat.chatUrl} from account ${account.apiId}: ${result.error}`
          );
        }
        sent = true;
      }
    }
  }
}

// Запуск рассылки кампании
export async function POST(
  request: NextRequest,
  { params }: { params: { id: string } }
) {
  const db = (await import('@/lib/db')).default;
  // Здесь будет логика получения кампании, аккаунтов и чатов из БД и вызова processCampaign
  // Пример:
  // const campaign = await db.getCampaignById(params.id);
  // const accounts = await db.getAccountsForCampaign(params.id);
  // const chats = await db.getChatsForCampaign(params.id);
  // await processCampaign(campaign, accounts, chats);
  // return NextResponse.json({ success: true });
}

// Пример использования
// (В реальном проекте эти данные будут приходить из БД или API)
const exampleCampaign: Campaign = {
  message: "Привет, это тестовое сообщение!",
  imageUrl: "path/to/image.jpg",
  parseMode: "markdown",
};

const exampleAccounts: Account[] = [
  {
    apiId: 123456,
    apiHash: "your_api_hash",
    sessionString: "your_session_string",
  },
];

const exampleChats: Chat[] = [
  { chatUrl: "@examplechannel" },
];

// Запуск кампании
// processCampaign(exampleCampaign, exampleAccounts, exampleChats);
