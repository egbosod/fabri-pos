import React, { useState } from 'react';
import { MessageSquareText, Loader2 } from 'lucide-react';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from './ui/dialog';
import { useCopyShareLink } from '../hooks/useCopyShareLink';
import { prototypeToast } from '../utils/prototypeDescriptions';
import {
  JIRA_WEBHOOK_URL,
  captureTab,
  cleanTickets,
  initialTickets,
  rememberTickets,
  sendToJira,
} from '../utils/jiraFeedback';

const NAME_KEY = 'jiraFeedback.name';
const readName = () => { try { return localStorage.getItem(NAME_KEY) ?? ''; } catch { return ''; } };

const FIELD =
  "w-full rounded-[6px] border border-[#FF00FF] bg-white px-2 py-1.5 text-[13px] font-['Montserrat'] text-[#22222c] outline-none focus:ring-2 focus:ring-[#FF00FF]/40";

/**
 * Prototyping-layer control: capture this tab, then comment on Jira tickets with
 * the text, a link that reopens this exact view and the screenshot.
 * Hidden when no webhook is configured. English-only, pink, like the other prototype controls.
 */
export function JiraFeedbackButton() {
  const { getShareLink } = useCopyShareLink();
  const [open, setOpen] = useState(false);
  const [capturing, setCapturing] = useState(false);
  const [sending, setSending] = useState(false);
  const [canvas, setCanvas] = useState<HTMLCanvasElement | null>(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [link, setLink] = useState('');
  const [tickets, setTickets] = useState('');
  const [name, setName] = useState('');
  const [text, setText] = useState('');
  const [error, setError] = useState('');

  if (!JIRA_WEBHOOK_URL) return null;

  const start = async () => {
    if (capturing) return;
    setCapturing(true);
    // Snapshot the link first so it matches the picture.
    const snapshot = getShareLink();
    try {
      const shot = await captureTab();
      setCanvas(shot);
      setPreviewUrl(shot.toDataURL('image/jpeg', 0.6));
      setLink(snapshot);
      setTickets(initialTickets());
      setName(readName());
      setText('');
      setError('');
      setOpen(true);
    } catch (e) {
      const cancelled = e instanceof DOMException && e.name === 'NotAllowedError';
      prototypeToast(
        cancelled ? 'Capture cancelled' : 'Capture failed',
        cancelled ? 'Pick this tab to attach a screenshot' : 'Use Chrome or Edge to send Jira feedback',
        { duration: 3000 },
      );
    } finally {
      setCapturing(false);
    }
  };

  const send = async () => {
    const clean = cleanTickets(tickets);
    if (!clean) { setError('Enter a valid ticket number'); return; }
    if (!canvas) return;
    setError('');
    setSending(true);
    try {
      await sendToJira({ text: text.trim(), name: name.trim(), link, canvas, tickets: clean });
      rememberTickets(clean);
      try { localStorage.setItem(NAME_KEY, name.trim()); } catch { /* ignore */ }
      setOpen(false);
      prototypeToast('Sent to Jira', `Comment sent to ${clean.split(',').join(', ')}`);
    } catch {
      setError('Could not send. Check the webhook and try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <div className="relative group">
        <button
          type="button"
          onClick={start}
          disabled={capturing}
          className="bg-[#FF00FF] text-white w-[24px] h-[24px] rounded-full flex items-center justify-center cursor-pointer hover:opacity-80 transition-opacity disabled:opacity-50"
          aria-label="Send feedback to Jira"
          aria-describedby="jira-feedback-tooltip"
        >
          {capturing ? <Loader2 size={14} strokeWidth={3} className="animate-spin" /> : <MessageSquareText size={14} strokeWidth={3} />}
        </button>
        <div
          id="jira-feedback-tooltip"
          role="tooltip"
          className="pointer-events-none absolute left-1/2 top-[calc(100%+8px)] z-[9999] -translate-x-1/2 whitespace-nowrap rounded-[6px] bg-[#FF00FF] text-white px-3 py-2 shadow-lg font-['Montserrat'] text-[12px] leading-[1.4] opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-within:opacity-100"
        >
          <div className="absolute -top-[5px] left-1/2 -translate-x-1/2 w-[10px] h-[10px] bg-[#FF00FF] rotate-45" />
          Comment on Jira tickets with a screenshot
        </div>
      </div>

      <Dialog open={open} onOpenChange={v => { if (!sending) setOpen(v); }}>
        <DialogContent className="font-['Montserrat'] sm:max-w-[560px]">
          <DialogHeader>
            <DialogTitle className="text-[#FF00FF]">Feedback to Jira</DialogTitle>
            <DialogDescription>
              Adds a comment with your text, a link to this exact view and the screenshot.
            </DialogDescription>
          </DialogHeader>
          {previewUrl && (
            <img src={previewUrl} alt="Screenshot preview" className="max-h-[200px] w-full rounded-[6px] border border-[#e5e5e5] object-contain bg-[#f2f2f2]" />
          )}
          <label className="grid gap-1 text-[12px] font-semibold text-[#22222c]">
            Ticket(s)
            <input
              className={FIELD}
              value={tickets}
              onChange={e => { setTickets(e.target.value); setError(''); }}
              placeholder="EBS-123, EBS-456"
              autoComplete="off"
            />
          </label>
          <label className="grid gap-1 text-[12px] font-semibold text-[#22222c]">
            Your name (optional)
            <input className={FIELD} value={name} onChange={e => setName(e.target.value)} autoComplete="off" />
          </label>
          <label className="grid gap-1 text-[12px] font-semibold text-[#22222c]">
            Comment
            <textarea className={`${FIELD} min-h-[88px]`} value={text} onChange={e => setText(e.target.value)} />
          </label>
          {error && <p role="alert" className="text-[12px] font-semibold text-[#c00]">{error}</p>}
          <div className="flex justify-end gap-2">
            <button
              type="button"
              disabled={sending}
              onClick={() => setOpen(false)}
              className="rounded-full border border-[#FF00FF] bg-white px-4 py-1.5 text-[12px] font-semibold text-[#FF00FF] cursor-pointer disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="button"
              disabled={sending}
              onClick={send}
              className="rounded-full bg-[#FF00FF] px-4 py-1.5 text-[12px] font-semibold text-white cursor-pointer hover:opacity-80 disabled:opacity-50"
            >
              {sending ? 'Sending…' : 'Send to Jira'}
            </button>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
