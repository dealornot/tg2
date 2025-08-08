// Типы для базы данных
export interface DbAccount {
  id: string;
  phone: string;
  username: string;
  status: string;
  sessionString?: string;
  lastActivity?: string;
  proxyType?: string;
  proxyIp?: string;
  proxyPort?: number;
  proxyUsername?: string;
  proxyPassword?: string;
}

export interface DbChat {
  id: string;
  name: string;
  type: string;
  url: string;
  createdAt: string;
  updatedAt: string;
}

export interface DbCampaign {
  id: string;
  name: string;
  message: string;
  parseMode: string;
  imageUrl?: string;
  interval: number;
  status: string;
  createdAt: string;
  updatedAt: string;
  startedAt?: string;
  completedAt?: string;
  messagesSent: number;
  messagesTotal: number;
}

export interface DbSetting {
  key: string;
  value: string;
}

export interface DbLog {
  id: string;
  campaignId: string;
  accountId?: string;
  chatId?: string;
  status: string;
  error?: string;
  timestamp: string;
}

export interface DbCampaignAccount {
  campaignId: string;
  accountId: string;
}

export interface DbCampaignChat {
  campaignId: string;
  chatId: string;
}

export interface ProxySettings {
  type: 'http' | 'socks4' | 'socks5';
  ip: string;
  port: number;
  username?: string;
  password?: string;
}
