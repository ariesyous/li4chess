const DIRECT_STUN: RTCIceServer = { urls: "stun:stun.l.google.com:19302" };
const REFRESH_MS = 30 * 60_000;
const RETRY_MS = 30_000;

function validIceUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = /^(stun|turn|turns):(?:[a-z0-9.-]+|\[[a-f0-9:]+\])(?::(\d{1,5}))?(\?transport=(?:tcp|udp))?$/i.exec(value);
  return !!match && (!match[2] || Number(match[2]) > 0 && Number(match[2]) <= 65535) &&
    !(match[1].toLowerCase() === "stun" && match[3]);
}

function readIceServers(response: unknown): RTCIceServer[] {
  if (!Array.isArray(response)) return [];
  const servers: RTCIceServer[] = [];
  let hasTurn = false;
  for (const entry of response) {
    if (!entry || typeof entry !== "object") continue;
    const urls = (Array.isArray(entry.urls) ? entry.urls : [entry.urls]).filter(validIceUrl);
    if (!urls.length) continue;
    if (urls.some((url: string) => /^turns?:/i.test(url))) {
      if (typeof entry.username !== "string" || !entry.username || typeof entry.credential !== "string" || !entry.credential) continue;
      servers.push({ urls, username: entry.username, credential: entry.credential });
      hasTurn = true;
    } else {
      servers.push({ urls });
    }
  }
  return hasTurn ? servers : [];
}

/** PeerJS reads this config for each new data channel. Updating it leaves live games connected. */
export class FriendIce {
  readonly config: RTCConfiguration = { iceServers: [DIRECT_STUN] };
  private nextRefresh = 0;
  private pending?: Promise<void>;
  private closed = false;
  private request?: AbortController;
  constructor(private endpoint: string) {}

  refreshIfDue(): Promise<void> | undefined {
    if (this.pending) return this.pending;
    if (!this.endpoint || this.closed || Date.now() < this.nextRefresh) return;
    this.pending = this.refresh().finally(() => { this.pending = undefined; });
    return this.pending;
  }

  private async refresh() {
    const request = new AbortController();
    this.request = request;
    const timer = setTimeout(() => request.abort(), 3500);
    this.nextRefresh = Date.now() + RETRY_MS;
    try {
      const response = await fetch(this.endpoint, {
        signal: request.signal, credentials: "omit", referrerPolicy: "no-referrer", redirect: "error", cache: "no-store",
      });
      if (!response.ok) return;
      const servers = readIceServers(await response.json());
      if (!servers.length || this.closed) return;
      this.config.iceServers = [DIRECT_STUN, ...servers];
      this.nextRefresh = Date.now() + REFRESH_MS;
    } catch {
      // A provider outage must still allow direct play and already-established channels.
    } finally {
      clearTimeout(timer);
      this.request = undefined;
    }
  }

  get joinFailure() {
    if (!this.endpoint) return "Could not reach the host directly. This site has no relay configured. Retry or try another network.";
    if (this.config.iceServers?.length === 1) return "The relay settings are unavailable. Check that the host is online and retry.";
    return "Could not reach the host directly or through the relay. Check that the host is online and retry.";
  }

  close() { this.closed = true; this.request?.abort(); }
}
