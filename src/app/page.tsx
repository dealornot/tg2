"use client";

import { useState, useEffect } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Checkbox } from "@/components/ui/checkbox";
import { Progress } from "@/components/ui/progress";
import { Users, MessageSquare, Settings, Send, Plus, Trash2, Edit, Play, Pause, BarChart3, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { AccountAuthDialog } from "@/components/AccountAuthDialog";
import { SettingsTab } from "@/components/SettingsTab";

interface TelegramAccount {
  id: string;
  phone: string;
  username: string;
  status: "active" | "inactive" | "banned";
  lastActivity?: string;
}

interface Chat {
  id: string;
  name: string;
  type: "group" | "channel" | "private";
  url: string;
  createdAt?: string;
  updatedAt?: string;
}

interface Campaign {
  id: string;
  name: string;
  message: string;
  accounts: string[];
  chats: string[];
  interval: number;
  parseMode: 'none' | 'markdown' | 'html';
  imageUrl?: string;
  status: "draft" | "active" | "paused" | "completed" | "failed";
  createdAt?: string;
  updatedAt?: string;
  startedAt?: string;
  completedAt?: string;
  messagesSent?: number;
  messagesTotal?: number;
  errors?: string[];
}

export default function TelegramSender() {
  const [accounts, setAccounts] = useState<TelegramAccount[]>([]);
  const [chats, setChats] = useState<Chat[]>([]);
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [loading, setLoading] = useState(false);

  const [newChat, setNewChat] = useState({ name: "", type: "group", url: "" });
  const [newCampaign, setNewCampaign] = useState({
    name: "",
    message: "",
    accounts: [] as string[],
    chats: [] as string[],
    interval: 60,
    parseMode: 'none' as 'none' | 'markdown' | 'html',
    imageUrl: ''
  });

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, []);

  const loadData = async () => {
    try {
      const [accountsRes, chatsRes, campaignsRes] = await Promise.all([
        fetch('/api/accounts'),
        fetch('/api/chats'),
        fetch('/api/campaigns')
      ]);

      if (accountsRes.ok) {
        const accountsData = await accountsRes.json();
        setAccounts(accountsData);
      }

      if (chatsRes.ok) {
        const chatsData = await chatsRes.json();
        setChats(chatsData);
      }

      if (campaignsRes.ok) {
        const campaignsData = await campaignsRes.json();
        setCampaigns(campaignsData);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    }
  };

  const handleAccountAdded = (newAccount: TelegramAccount) => {
    const existingIndex = accounts.findIndex(acc => acc.id === newAccount.id);

    if (existingIndex !== -1) {
      const updatedAccounts = [...accounts];
      updatedAccounts[existingIndex] = newAccount;
      setAccounts(updatedAccounts);
    } else {
      setAccounts([...accounts, newAccount]);
    }
  };

  const deleteAccount = async (id: string) => {
    try {
      const response = await fetch(`/api/accounts?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setAccounts(accounts.filter(acc => acc.id !== id));
        toast.success("Аккаунт удален");
      } else {
        toast.error("Ошибка при удалении аккаунта");
      }
    } catch (error) {
      toast.error("Ошибка сети при удалении аккаунта");
    }
  };

  const addChat = async () => {
    if (!newChat.name || !newChat.url) {
      toast.error("Заполните все поля для чата");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/chats', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newChat)
      });

      if (response.ok) {
        const newChatData = await response.json();
        setChats([...chats, newChatData]);
        setNewChat({ name: "", type: "group", url: "" });
        toast.success("Чат успешно добавлен");
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при добавлении чата");
      }
    } catch (error) {
      toast.error("Ошибка сети при добавлении чата");
    }
    setLoading(false);
  };

  const deleteChat = async (id: string) => {
    try {
      const response = await fetch(`/api/chats?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setChats(chats.filter(chat => chat.id !== id));
        toast.success("Чат удален");
      } else {
        toast.error("Ошибка при удалении чата");
      }
    } catch (error) {
      toast.error("Ошибка сети при удалении чата");
    }
  };

  const addCampaign = async () => {
    if (!newCampaign.name || !newCampaign.message) {
      toast.error("Заполните название и сообщение");
      return;
    }

    if (newCampaign.accounts.length === 0) {
      toast.error("Выберите хотя бы один аккаунт");
      return;
    }

    if (newCampaign.chats.length === 0) {
      toast.error("Выберите хотя бы один чат");
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/campaigns', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newCampaign)
      });

      if (response.ok) {
        const newCampaignData = await response.json();
        setCampaigns([...campaigns, newCampaignData]);
        setNewCampaign({
          name: "",
          message: "",
          accounts: [],
          chats: [],
          interval: 60,
          parseMode: 'none',
          imageUrl: ''
        });
        toast.success("Рассылка создана");
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при создании рассылки");
      }
    } catch (error) {
      toast.error("Ошибка сети при создании рассылки");
    }
    setLoading(false);
  };

  const startCampaign = async (campaignId: string) => {
    try {
      const response = await fetch(`/api/campaigns/${campaignId}/send`, {
        method: 'POST'
      });

      if (response.ok) {
        toast.success("Рассылка запущена");
        loadData();
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при запуске рассылки");
      }
    } catch (error) {
      toast.error("Ошибка сети при запуске рассылки");
    }
  };

  const deleteCampaign = async (id: string) => {
    try {
      const response = await fetch(`/api/campaigns?id=${id}`, {
        method: 'DELETE'
      });

      if (response.ok) {
        setCampaigns(campaigns.filter(camp => camp.id !== id));
        toast.success("Рассылка удалена");
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при удалении рассылки");
      }
    } catch (error) {
      toast.error("Ошибка сети при удалении рассылки");
    }
  };

  const getStatusBadgeVariant = (status: string) => {
    switch (status) {
      case "active": return "default";
      case "completed": return "secondary";
      case "failed": return "destructive";
      case "paused": return "outline";
      default: return "secondary";
    }
  };

  const getStatusText = (status: string) => {
    switch (status) {
      case "active": return "Активна";
      case "draft": return "Черновик";
      case "paused": return "Приостановлена";
      case "completed": return "Завершена";
      case "failed": return "Ошибка";
      default: return status;
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 to-slate-100 p-4">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-4xl font-bold text-slate-800 mb-2">Telegram Sender</h1>
          <p className="text-slate-600">Инструмент для управления рассылками в Telegram</p>
        </div>

        <Tabs defaultValue="accounts" className="space-y-6">
          <TabsList className="grid w-full grid-cols-4">
            <TabsTrigger value="accounts" className="flex items-center gap-2">
              <Users className="w-4 h-4" />
              Аккаунты ({accounts.length})
            </TabsTrigger>
            <TabsTrigger value="chats" className="flex items-center gap-2">
              <MessageSquare className="w-4 h-4" />
              Чаты ({chats.length})
            </TabsTrigger>
            <TabsTrigger value="campaigns" className="flex items-center gap-2">
              <Send className="w-4 h-4" />
              Рассылки ({campaigns.length})
            </TabsTrigger>
            <TabsTrigger value="settings" className="flex items-center gap-2">
              <Settings className="w-4 h-4" />
              Настройки
            </TabsTrigger>
          </TabsList>

          <TabsContent value="accounts" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Управление аккаунтами</CardTitle>
                <CardDescription>
                  Добавляйте и управляйте Telegram аккаунтами для рассылки
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="flex justify-between items-center">
                  <p className="text-sm text-gray-600">
                    Для добавления аккаунта потребуется подтверждение через SMS код
                  </p>
                  <AccountAuthDialog
                    onAccountAdded={handleAccountAdded}
                    trigger={
                      <Button disabled={loading}>
                        {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                        Добавить аккаунт
                      </Button>
                    }
                  />
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Телефон</TableHead>
                      <TableHead>Имя пользователя</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead>Последняя активность</TableHead>
                      <TableHead>Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {accounts.map((account) => (
                      <TableRow key={account.id}>
                        <TableCell>{account.phone}</TableCell>
                        <TableCell>{account.username}</TableCell>
                        <TableCell>
                          <Badge variant={account.status === "active" ? "default" : account.status === "banned" ? "destructive" : "secondary"}>
                            {account.status === "active" ? "Активен" : account.status === "banned" ? "Заблокирован" : "Неактивен"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          {account.lastActivity ? new Date(account.lastActivity).toLocaleString('ru-RU') : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button variant="outline" size="sm">
                              <Edit className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => deleteAccount(account.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="chats" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Управление чатами</CardTitle>
                <CardDescription>
                  Добавляйте целевые чаты и группы для рассылки
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
                  <div>
                    <Label htmlFor="chatName">Название чата</Label>
                    <Input
                      id="chatName"
                      placeholder="Мой чат"
                      value={newChat.name}
                      onChange={(e) => setNewChat({ ...newChat, name: e.target.value })}
                    />
                  </div>
                  <div>
                    <Label htmlFor="chatType">Тип</Label>
                    <Select value={newChat.type} onValueChange={(value) => setNewChat({ ...newChat, type: value })}>
                      <SelectTrigger>
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="group">Группа</SelectItem>
                        <SelectItem value="channel">Канал</SelectItem>
                        <SelectItem value="private">Личный чат</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label htmlFor="chatUrl">Ссылка</Label>
                    <Input
                      id="chatUrl"
                      placeholder="https://t.me/mychat"
                      value={newChat.url}
                      onChange={(e) => setNewChat({ ...newChat, url: e.target.value })}
                    />
                  </div>
                  <div className="flex items-end">
                    <Button onClick={addChat} className="w-full" disabled={loading}>
                      {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                      Добавить
                    </Button>
                  </div>
                </div>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Название</TableHead>
                      <TableHead>Тип</TableHead>
                      <TableHead>Ссылка</TableHead>
                      <TableHead>Добавлен</TableHead>
                      <TableHead>Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {chats.map((chat) => (
                      <TableRow key={chat.id}>
                        <TableCell>{chat.name}</TableCell>
                        <TableCell>
                          <Badge variant="outline">
                            {chat.type === "group" ? "Группа" : chat.type === "channel" ? "Канал" : "Личный"}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <a href={chat.url} target="_blank" rel="noopener noreferrer" className="text-blue-600 hover:underline">
                            {chat.url}
                          </a>
                        </TableCell>
                        <TableCell>
                          {chat.createdAt ? new Date(chat.createdAt).toLocaleDateString('ru-RU') : '-'}
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            <Button variant="outline" size="sm">
                              <Edit className="w-3 h-3" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => deleteChat(chat.id)}
                            >
                              <Trash2 className="w-3 h-3" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="campaigns" className="space-y-6">
            <Card>
              <CardHeader>
                <CardTitle>Рассылки</CardTitle>
                <CardDescription>
                  Создавайте и управляйте кампаниями рассылки сообщений
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <Card className="p-4 bg-slate-50">
                  <h3 className="font-semibold mb-4">Создать новую рассылку</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label htmlFor="campaignName">Название рассылки</Label>
                      <Input
                        id="campaignName"
                        placeholder="Моя рассылка"
                        value={newCampaign.name}
                        onChange={(e) => setNewCampaign({ ...newCampaign, name: e.target.value })}
                      />
                    </div>
                    <div>
                      <Label htmlFor="parseMode">Форматирование</Label>
                      <Select
                        value={newCampaign.parseMode}
                        onValueChange={(value: 'none' | 'markdown' | 'html') => setNewCampaign({ ...newCampaign, parseMode: value})}
                      >
                        <SelectTrigger id="parseMode">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="none">Нет</SelectItem>
                          <SelectItem value="markdown">Markdown</SelectItem>
                          <SelectItem value="html">HTML</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                    <div>
                      <Label htmlFor="interval">Интервал (секунды)</Label>
                      <Input
                        id="interval"
                        type="number"
                        placeholder="60"
                        min="10"
                        value={newCampaign.interval}
                        onChange={(e) => setNewCampaign({ ...newCampaign, interval: parseInt(e.target.value) || 60 })}
                      />
                    </div>
                  </div>
                  <div className="mb-4">
                    <Label htmlFor="message">Сообщение</Label>
                    <Textarea
                      id="message"
                      placeholder="Введите текст сообщения..."
                      value={newCampaign.message}
                      onChange={(e) => setNewCampaign({ ...newCampaign, message: e.target.value })}
                      rows={3}
                    />
                  </div>
                  <div className="mb-4">
                    <Label htmlFor="imageUrl">URL изображения (опционально)</Label>
                    <Input
                      id="imageUrl"
                      placeholder="https://example.com/image.jpg"
                      value={newCampaign.imageUrl}
                      onChange={(e) => setNewCampaign({ ...newCampaign, imageUrl: e.target.value })}
                    />
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                    <div>
                      <Label>Выбрать аккаунты ({newCampaign.accounts.length} из {accounts.length})</Label>
                      <div className="space-y-2 mt-2 max-h-32 overflow-y-auto border rounded p-2">
                        {accounts.map((account) => (
                          <div key={account.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`account-${account.id}`}
                              checked={newCampaign.accounts.includes(account.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setNewCampaign({
                                    ...newCampaign,
                                    accounts: [...newCampaign.accounts, account.id]
                                  });
                                } else {
                                  setNewCampaign({
                                    ...newCampaign,
                                    accounts: newCampaign.accounts.filter(id => id !== account.id)
                                  });
                                }
                              }}
                            />
                            <Label htmlFor={`account-${account.id}`} className="text-sm">
                              {account.username} ({account.phone})
                            </Label>
                          </div>
                        ))}
                        {accounts.length === 0 && (
                          <p className="text-sm text-gray-500">Нет доступных аккаунтов</p>
                        )}
                      </div>
                    </div>
                    <div>
                      <Label>Выбрать чаты ({newCampaign.chats.length} из {chats.length})</Label>
                      <div className="space-y-2 mt-2 max-h-32 overflow-y-auto border rounded p-2">
                        {chats.map((chat) => (
                          <div key={chat.id} className="flex items-center space-x-2">
                            <Checkbox
                              id={`chat-${chat.id}`}
                              checked={newCampaign.chats.includes(chat.id)}
                              onCheckedChange={(checked) => {
                                if (checked) {
                                  setNewCampaign({
                                    ...newCampaign,
                                    chats: [...newCampaign.chats, chat.id]
                                  });
                                } else {
                                  setNewCampaign({
                                    ...newCampaign,
                                    chats: newCampaign.chats.filter(id => id !== chat.id)
                                  });
                                }
                              }}
                            />
                            <Label htmlFor={`chat-${chat.id}`} className="text-sm">
                              {chat.name}
                            </Label>
                          </div>
                        ))}
                        {chats.length === 0 && (
                          <p className="text-sm text-gray-500">Нет доступных чатов</p>
                        )}
                      </div>
                    </div>
                  </div>
                  <Button onClick={addCampaign} className="w-full" disabled={loading}>
                    {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Plus className="w-4 h-4 mr-2" />}
                    Создать рассылку
                  </Button>
                </Card>

                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Название</TableHead>
                      <TableHead>Прогресс</TableHead>
                      <TableHead>Аккаунты</TableHead>
                      <TableHead>Чаты</TableHead>
                      <TableHead>Интервал</TableHead>
                      <TableHead>Статус</TableHead>
                      <TableHead>Действия</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {campaigns.map((campaign) => (
                      <TableRow key={campaign.id}>
                        <TableCell>
                          <div>
                            <div className="font-medium">{campaign.name}</div>
                            <div className="text-sm text-gray-500 truncate max-w-[200px]">
                              {campaign.message}
                            </div>
                          </div>
                        </TableCell>
                        <TableCell>
                          {campaign.messagesTotal && campaign.messagesTotal > 0 ? (
                            <div className="space-y-1">
                              <Progress
                                value={(campaign.messagesSent || 0) / campaign.messagesTotal * 100}
                                className="w-[60px]"
                              />
                              <div className="text-xs text-gray-500">
                                {campaign.messagesSent || 0} / {campaign.messagesTotal}
                              </div>
                            </div>
                          ) : (
                            <span className="text-gray-400">-</span>
                          )}
                        </TableCell>
                        <TableCell>{campaign.accounts.length}</TableCell>
                        <TableCell>{campaign.chats.length}</TableCell>
                        <TableCell>{campaign.interval}с</TableCell>
                        <TableCell>
                          <Badge variant={getStatusBadgeVariant(campaign.status)}>
                            {getStatusText(campaign.status)}
                          </Badge>
                        </TableCell>
                        <TableCell>
                          <div className="flex space-x-2">
                            {campaign.status === "draft" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => startCampaign(campaign.id)}
                              >
                                <Play className="w-3 h-3" />
                              </Button>
                            )}
                            {campaign.status !== "active" && (
                              <Button variant="outline" size="sm">
                                <Edit className="w-3 h-3" />
                              </Button>
                            )}
                            {campaign.status !== "active" && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => deleteCampaign(campaign.id)}
                              >
                                <Trash2 className="w-3 h-3" />
                              </Button>
                            )}
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="settings" className="space-y-6">
            <SettingsTab
              accounts={accounts}
              chats={chats}
              campaigns={campaigns}
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
