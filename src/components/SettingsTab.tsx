"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Save } from "lucide-react";
import { toast } from "sonner";

interface AppSettings {
  apiId?: string;
  apiHash?: string;
  defaultInterval?: number;
}

interface TelegramAccount {
  id: string;
  status: string;
}

interface Chat {
  id: string;
}

interface Campaign {
  id: string;
  status: string;
}

interface SettingsTabProps {
  accounts: TelegramAccount[];
  chats: Chat[];
  campaigns: Campaign[];
}

export function SettingsTab({ accounts, chats, campaigns }: SettingsTabProps) {
  const [settings, setSettings] = useState<AppSettings>({});
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    loadSettings();
  }, []);

  const loadSettings = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/settings');
      if (response.ok) {
        const data = await response.json();
        setSettings(data);
      }
    } catch (error) {
      toast.error("Ошибка загрузки настроек");
    }
    setLoading(false);
  };

  const saveSettings = async () => {
    setLoading(true);
    try {
      const response = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings)
      });

      if (response.ok) {
        toast.success("Настройки сохранены");
      } else {
        const error = await response.json();
        toast.error(error.error || "Ошибка при сохранении настроек");
      }
    } catch (error) {
      toast.error("Ошибка сети при сохранении");
    }
    setLoading(false);
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value, type } = e.target;
    setSettings(prev => ({
      ...prev,
      [id]: type === 'number' ? parseInt(value) || 0 : value
    }));
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Настройки приложения</CardTitle>
          <CardDescription>
            Основные настройки для работы с Telegram API и рассылками
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          <Alert variant="destructive">
            <AlertDescription>
              ⚠️ **Важно:** API ID и API Hash - это ваши ключи разработчика. Не передавайте их третьим лицам. Они используются для аутентификации вашего приложения в Telegram.
            </AlertDescription>
          </Alert>

          <div className="space-y-4 max-w-lg">
            <div>
              <Label htmlFor="apiId">API ID</Label>
              <Input
                id="apiId"
                placeholder="Получите на my.telegram.org"
                value={settings.apiId || ''}
                onChange={handleInputChange}
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="apiHash">API Hash</Label>
              <Input
                id="apiHash"
                placeholder="Получите на my.telegram.org"
                type="password"
                value={settings.apiHash || ''}
                onChange={handleInputChange}
                disabled={loading}
              />
            </div>
            <div>
              <Label htmlFor="defaultInterval">Интервал по умолчанию (сек)</Label>
              <Input
                id="defaultInterval"
                type="number"
                min="10"
                value={settings.defaultInterval || 60}
                onChange={handleInputChange}
                disabled={loading}
              />
            </div>
            <Button onClick={saveSettings} disabled={loading}>
              {loading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : <Save className="w-4 h-4 mr-2" />}
              Сохранить настройки
            </Button>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Статистика</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Card className="p-4">
              <div className="text-2xl font-bold">{accounts.length}</div>
              <div className="text-sm text-gray-500">Аккаунтов</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold">{chats.length}</div>
              <div className="text-sm text-gray-500">Чатов</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold">{campaigns.length}</div>
              <div className="text-sm text-gray-500">Рассылок</div>
            </Card>
            <Card className="p-4">
              <div className="text-2xl font-bold">
                {campaigns.filter((c) => c.status === 'active').length}
              </div>
              <div className="text-sm text-gray-500">Активных</div>
            </Card>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
