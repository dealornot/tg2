"use client";

import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Loader2, Plus, Phone, MessageCircle, CheckCircle, Shield } from "lucide-react";
import { toast } from "sonner";

interface ProxySettings {
  type: 'http' | 'socks4' | 'socks5';
  ip: string;
  port: number;
  username?: string;
  password?: string;
}

interface TelegramAccount {
  id: string;
  phone: string;
  username: string;
  status: "active" | "inactive" | "banned";
  lastActivity?: string;
  proxy?: ProxySettings;
}

interface AccountAuthDialogProps {
  onAccountAdded: (account: TelegramAccount) => void;
  trigger?: React.ReactNode;
}

type AuthStep = 'phone' | 'code' | 'success';

export function AccountAuthDialog({ onAccountAdded, trigger }: AccountAuthDialogProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [currentStep, setCurrentStep] = useState<AuthStep>('phone');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string>("");

  const [phoneData, setPhoneData] = useState({
    phone: "",
  });

  const [proxyData, setProxyData] = useState<Partial<ProxySettings>>({
    type: 'socks5',
    ip: '',
    port: undefined,
    username: '',
    password: ''
  });

  const [codeData, setCodeData] = useState({
    code: "",
    sessionId: "",
    expiresAt: ""
  });

  const resetDialog = () => {
    setCurrentStep('phone');
    setPhoneData({ phone: "" });
    setProxyData({
      type: 'socks5',
      ip: '',
      port: undefined,
      username: '',
      password: ''
    });
    setCodeData({ code: "", sessionId: "", expiresAt: "" });
    setError("");
    setLoading(false);
  };

  const handleClose = () => {
    setIsOpen(false);
    setTimeout(resetDialog, 200); // Небольшая задержка для плавности
  };

  const sendCode = async () => {
    if (!phoneData.phone) {
      setError("Введите номер телефона");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch('/api/auth/send-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          phone: phoneData.phone,
          proxy: proxyData.ip && proxyData.port ? proxyData : undefined
        })
      });

      const data = await response.json();

      if (response.ok) {
        setCodeData({
          code: "",
          sessionId: data.sessionId,
          expiresAt: data.expiresAt
        });
        setCurrentStep('code');
        toast.success(data.message);
      } else {
        setError(data.error || "Ошибка при отправке кода");
      }
    } catch (error) {
      setError("Ошибка сети при отправке кода");
    }

    setLoading(false);
  };

  const verifyCode = async () => {
    if (!codeData.code || codeData.code.length !== 5) {
      setError("Введите 5-значный код подтверждения");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch('/api/auth/verify-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: codeData.sessionId,
          code: codeData.code
        })
      });

      const data = await response.json();

      if (response.ok) {
        setCurrentStep('success');
        onAccountAdded(data.account);
        toast.success(data.message);

        // Автоматически закрываем диалог через 2 секунды
        setTimeout(() => {
          handleClose();
        }, 2000);
      } else {
        setError(data.error || "Ошибка при проверке кода");
      }
    } catch (error) {
      setError("Ошибка сети при проверке кода");
    }

    setLoading(false);
  };

  const getTimeRemaining = () => {
    if (!codeData.expiresAt) return "";

    const now = new Date().getTime();
    const expiry = new Date(codeData.expiresAt).getTime();
    const remaining = Math.max(0, Math.floor((expiry - now) / 1000));

    if (remaining === 0) return "Код истек";

    const minutes = Math.floor(remaining / 60);
    const seconds = remaining % 60;

    return `${minutes}:${seconds.toString().padStart(2, '0')}`;
  };

  const renderPhoneStep = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-2 text-blue-600">
        <Phone className="w-5 h-5" />
        <span className="font-medium">Шаг 1: Введите номер телефона</span>
      </div>

      <div className="space-y-4">
        <div>
          <Label htmlFor="phone">Номер телефона *</Label>
          <Input
            id="phone"
            placeholder="+7XXXXXXXXXX"
            value={phoneData.phone}
            onChange={(e) => setPhoneData({ ...phoneData, phone: e.target.value })}
            disabled={loading}
          />
          <p className="text-sm text-gray-500 mt-1">
            Формат: +7XXXXXXXXXX (с кодом страны)
          </p>
        </div>
      </div>

      <div className="space-y-4 border-t pt-4 mt-4">
        <div className="flex items-center space-x-2 text-gray-600">
          <Shield className="w-5 h-5" />
          <span className="font-medium">Настройки прокси (рекомендуется)</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <div className="col-span-1">
            <Label htmlFor="proxyType">Тип</Label>
            <Select
              value={proxyData.type}
              onValueChange={(value: 'http' | 'socks4' | 'socks5') => setProxyData({ ...proxyData, type: value })}
              disabled={loading}
            >
              <SelectTrigger id="proxyType">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="socks5">SOCKS5</SelectItem>
                <SelectItem value="http">HTTP</SelectItem>
                <SelectItem value="socks4">SOCKS4</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="col-span-2">
            <Label htmlFor="proxyIp">IP адрес</Label>
            <Input
              id="proxyIp"
              placeholder="127.0.0.1"
              value={proxyData.ip || ''}
              onChange={(e) => setProxyData({ ...proxyData, ip: e.target.value })}
              disabled={loading}
            />
          </div>
        </div>
        <div>
          <Label htmlFor="proxyPort">Порт</Label>
          <Input
            id="proxyPort"
            type="number"
            placeholder="1080"
            value={proxyData.port || ''}
            onChange={(e) => setProxyData({ ...proxyData, port: parseInt(e.target.value) || undefined })}
            disabled={loading}
          />
        </div>
        <div>
          <Label htmlFor="proxyUser">Логин (опционально)</Label>
          <Input
            id="proxyUser"
            placeholder="proxy_user"
            value={proxyData.username || ''}
            onChange={(e) => setProxyData({ ...proxyData, username: e.target.value })}
            disabled={loading}
          />
        </div>
        <div>
          <Label htmlFor="proxyPass">Пароль (опционально)</Label>
          <Input
            id="proxyPass"
            type="password"
            placeholder="••••••••"
            value={proxyData.password || ''}
            onChange={(e) => setProxyData({ ...proxyData, password: e.target.value })}
            disabled={loading}
          />
        </div>
      </div>

      <Alert>
        <AlertDescription>
          Telegram отправит код подтверждения на указанный номер.
          Убедитесь, что номер введен правильно.
        </AlertDescription>
      </Alert>

      <Button onClick={sendCode} disabled={loading} className="w-full">
        {loading ? (
          <>
            <Loader2 className="w-4 h-4 mr-2 animate-spin" />
            Отправка кода...
          </>
        ) : (
          <>
            <MessageCircle className="w-4 h-4 mr-2" />
            Отправить код
          </>
        )}
      </Button>
    </div>
  );

  const renderCodeStep = () => (
    <div className="space-y-4">
      <div className="flex items-center space-x-2 text-blue-600">
        <MessageCircle className="w-5 h-5" />
        <span className="font-medium">Шаг 2: Введите код из SMS</span>
      </div>

      <div className="text-center">
        <p className="text-gray-600">
          Код отправлен на номер <strong>{phoneData.phone}</strong>
        </p>
        <p className="text-sm text-gray-500">
          Оставшееся время: <span className="font-mono">{getTimeRemaining()}</span>
        </p>
      </div>

      <div>
        <Label htmlFor="code">Код подтверждения</Label>
        <Input
          id="code"
          placeholder="12345"
          value={codeData.code}
          onChange={(e) => setCodeData({ ...codeData, code: e.target.value })}
          disabled={loading}
          maxLength={5}
          className="text-center text-lg tracking-widest"
        />
        <p className="text-sm text-gray-500 mt-1">
          Введите 5-значный код из SMS
        </p>
      </div>

      <div className="flex space-x-2">
        <Button
          variant="outline"
          onClick={() => setCurrentStep('phone')}
          disabled={loading}
          className="flex-1"
        >
          Назад
        </Button>
        <Button
          onClick={verifyCode}
          disabled={loading}
          className="flex-1"
        >
          {loading ? (
            <>
              <Loader2 className="w-4 h-4 mr-2 animate-spin" />
              Проверка...
            </>
          ) : (
            <>
              <CheckCircle className="w-4 h-4 mr-2" />
              Подтвердить
            </>
          )}
        </Button>
      </div>
    </div>
  );

  const renderSuccessStep = () => (
    <div className="space-y-4 text-center">
      <div className="flex items-center justify-center space-x-2 text-green-600">
        <CheckCircle className="w-8 h-8" />
        <span className="text-xl font-medium">Успешно!</span>
      </div>

      <div className="space-y-2">
        <p className="text-gray-600">
          Аккаунт <strong>{phoneData.phone}</strong> успешно добавлен
        </p>
        <p className="text-sm text-gray-500">
          Диалог закроется автоматически через несколько секунд
        </p>
      </div>

      <Button onClick={handleClose} variant="outline" className="w-full">
        Закрыть
      </Button>
    </div>
  );

  return (
    <Dialog open={isOpen} onOpenChange={setIsOpen}>
      <DialogTrigger asChild>
        {trigger || (
          <Button>
            <Plus className="w-4 h-4 mr-2" />
            Добавить аккаунт
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Добавление Telegram аккаунта</DialogTitle>
          <DialogDescription>
            Пройдите аутентификацию для добавления аккаунта в систему
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          {error && (
            <Alert variant="destructive">
              <AlertDescription>{error}</AlertDescription>
            </Alert>
          )}

          {currentStep === 'phone' && renderPhoneStep()}
          {currentStep === 'code' && renderCodeStep()}
          {currentStep === 'success' && renderSuccessStep()}
        </div>
      </DialogContent>
    </Dialog>
  );
}
