interface ProxySettings {
  type: 'http' | 'socks4' | 'socks5';
  ip: string;
  port: number;
  username?: string;
  password?: string;
}

// Утилита для конвертации нашего формата прокси в формат gram.js
export const PROXY_CONVERTER = {
  toGramJS(proxy: ProxySettings) {
    const gramJSProxy = {
      ip: proxy.ip,
      port: proxy.port,
      username: proxy.username,
      password: proxy.password,
      socksType: proxy.type === 'socks5' ? 5 : proxy.type === 'socks4' ? 4 : undefined,
    };

    return gramJSProxy;
  }
};
