// Jira feedback: comment on one or more tickets from inside the prototype.
// Spec: hawkeye-prototypes docs/prototype-features/04-feedback-jira.md.
// Prototyping layer only: English, pink, never part of the POS flows.
import { dismissPrototypeToast } from './prototypeDescriptions';

/** Power Automate trigger URL. Empty = the Jira icon stays hidden. Set VITE_JIRA_WEBHOOK_URL in .env.local (gitignored). */
export const JIRA_WEBHOOK_URL: string = (import.meta.env.VITE_JIRA_WEBHOOK_URL as string | undefined) ?? 'https://5812909a2956e390bf470800bfce9a.51.environment.api.powerplatform.com:443/powerautomate/automations/direct/cu/24/workflows/ccaaf17d86ee48169e2cdd2061813258/triggers/manual/paths/invoke?api-version=1&sp=%2Ftriggers%2Fmanual%2Frun&sv=1.0&sig=ioH8-ppr8dmYduCLu8454i7RiHC6HJkzeg6IVe8iK6Q';

/** Comments can only land in this project. The flow has the same guard; change both, knowingly. */
export const TICKET_RE = /^EBS-\d{1,6}$/;

const LAST_TICKETS_KEY = 'jiraFeedback.lastTickets';

/** Split on comma, space or semicolon; uppercase; keep project tickets only; de-duplicate. */
export function cleanTickets(raw: string): string {
  const seen: Record<string, true> = {};
  const out: string[] = [];
  String(raw || '')
    .toUpperCase()
    .split(/[,\s;]+/)
    .forEach(t => {
      if (TICKET_RE.test(t) && !seen[t]) {
        seen[t] = true;
        out.push(t);
      }
    });
  return out.join(',');
}

/** Prefill: ?ticket=EBS-123 in the link wins, otherwise the last tickets used. */
export function initialTickets(): string {
  try {
    const fromUrl = cleanTickets(new URLSearchParams(window.location.search).get('ticket') ?? '');
    if (fromUrl) return fromUrl;
  } catch { /* ignore */ }
  try {
    return cleanTickets(localStorage.getItem(LAST_TICKETS_KEY) ?? '');
  } catch {
    return '';
  }
}

export function rememberTickets(tickets: string): void {
  try { localStorage.setItem(LAST_TICKETS_KEY, tickets); } catch { /* storage blocked: fine */ }
}

/**
 * A unique name per picture. Jira shows the NEWEST attachment with a given name in
 * every comment, so a fixed name would make old comments show the newest picture.
 */
export function jiraFileName(): string {
  const d = new Date();
  const p2 = (n: number) => (n < 10 ? '0' : '') + n;
  return (
    `feedback-${d.getFullYear()}${p2(d.getMonth() + 1)}${p2(d.getDate())}-` +
    `${p2(d.getHours())}${p2(d.getMinutes())}${p2(d.getSeconds())}-` +
    `${Math.random().toString(36).slice(2, 6)}.jpg`
  );
}

/** Capture the current tab as a canvas. Chrome/Edge only (capture picker). Throws if cancelled or unsupported. */
export async function captureTab(): Promise<HTMLCanvasElement> {
  if (!navigator.mediaDevices?.getDisplayMedia) throw new Error('Screen capture is not supported in this browser');
  // Hide the prototype's own controls (see index.css) BEFORE the picker opens, so even a
  // stale first video frame is already clean. Restored in the finally below.
  dismissPrototypeToast();
  document.documentElement.setAttribute('data-capturing', '');
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getDisplayMedia({
      video: true,
      preferCurrentTab: true,
    } as DisplayMediaStreamOptions);
  } catch (e) {
    document.documentElement.removeAttribute('data-capturing');
    throw e;
  }
  try {
    const video = document.createElement('video');
    video.muted = true;
    video.srcObject = stream;
    await video.play();
    // Let the picker close and the page repaint.
    await new Promise<void>(resolve => setTimeout(resolve, 300));
    // Tab capture only emits a frame when the page changes, so the video can still hold a
    // frame from before the controls were hidden. Wait for two fresh frames (with a timeout
    // fallback for static pages) so the grab below is guaranteed to postdate the hide.
    const v = video as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number };
    if (v.requestVideoFrameCallback) {
      const nextFrame = () => new Promise<void>(resolve => {
        const t = setTimeout(resolve, 600);
        v.requestVideoFrameCallback!(() => { clearTimeout(t); resolve(); });
      });
      await nextFrame();
      await nextFrame();
    }
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d')!.drawImage(video, 0, 0);
    return canvas;
  } finally {
    document.documentElement.removeAttribute('data-capturing');
    stream.getTracks().forEach(t => t.stop());
  }
}

/** Scale to ~1600px wide, JPEG q0.8, plain base64 without the data: prefix. */
export function canvasToJpegBase64(canvas: HTMLCanvasElement): string {
  const w = Math.min(1600, canvas.width);
  const h = Math.round((canvas.height * w) / canvas.width);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, w, h);
  ctx.drawImage(canvas, 0, 0, w, h);
  return c.toDataURL('image/jpeg', 0.8).split(',')[1];
}

/** POST to the webhook. Success is any 2xx; this only proves the webhook accepted it, not that Jira did. */
export async function sendToJira(args: {
  text: string;
  name: string;
  link: string;
  canvas: HTMLCanvasElement;
  tickets: string;
}): Promise<void> {
  const r = await fetch(JIRA_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      tickets: args.tickets,
      text: args.text,
      name: args.name,
      link: args.link,
      imageBase64: canvasToJpegBase64(args.canvas),
      filename: jiraFileName(),
    }),
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
}
