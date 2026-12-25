import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { Bot, MessageCircle, Mic, MicOff, Plus, Send, X } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { cn } from '@project/components/lib/utils';
import { apiFetch } from '../../api/client';
import { pickLang } from '../../i18n';
import { startVoiceRecognition } from '../../lib/native';
import { useApp } from '../../store/AppStore';

type Msg = { id: string; from: 'bot' | 'me'; text: string };

const SUGGESTIONS = [
  { en: 'How should I prepare my land?', ta: 'நிலத்தை எப்படித் தயார் செய்வது?', hi: 'ज़मीन की तैयारी कैसे करें?', th: 'Nilathai eppadi thayar seivathu?' },
  { en: 'How should I treat seeds?', ta: 'விதைக் கிழங்கு நேர்த்தி எப்படி?', hi: 'बीज उपचार कैसे करें?', th: 'Vidhai kizhangu eppadi treatment pannanum?' },
  { en: 'When should I irrigate?', ta: 'எப்போது நீர்ப்பாசனம் செய்ய வேண்டும்?', hi: 'सिंचाई कब करनी चाहिए?', th: 'Eppo thanni paaichanum?' },
  { en: 'Why are my turmeric leaves turning yellow?', ta: 'மஞ்சள் இலை ஏன் மஞ்சளாகிறது?', hi: 'हल्दी के पत्ते पीले क्यों हो रहे हैं?', th: 'Manjal ilai yen manjal aaguthu?' },
  { en: "What is today's turmeric market price?", ta: 'இன்றைய மஞ்சள் சந்தை விலை என்ன?', hi: 'आज हल्दी का बाज़ार भाव क्या है?', th: 'Innikku manjal market vilai enna?' },
];

export default function Assistant() {
  const { t, user, prefs } = useApp();
  const [open, setOpen] = useState(false);
  const [conversationId, setConversationId] = useState<string | null>(null);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [text, setText] = useState('');
  const [typing, setTyping] = useState(false);
  const [listening, setListening] = useState(false);
  const stopVoiceRef = useRef<(() => void) | null>(null);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [msgs, typing, open]);

  // Load most recent conversation from MySQL when opened
  useEffect(() => {
    if (!open || !user || msgs.length > 0) return;
    apiFetch<{ conversations: { id: string }[] }>('/api/ai/conversations')
      .then(async (res) => {
        const latestConv = res.conversations?.[0];
        if (!latestConv) return;
        setConversationId(latestConv.id);
        const msgRes = await apiFetch<{ messages: { id: string; sender: 'user' | 'assistant'; message_text: string }[] }>(
          `/api/ai/conversations/${latestConv.id}/messages`,
        );
        if (msgRes.messages?.length) {
          setMsgs(
            msgRes.messages.map((m) => ({
              id: m.id,
              from: m.sender === 'user' ? 'me' : 'bot',
              text: m.message_text,
            })),
          );
        }
      })
      .catch(() => {});
  }, [open, user, msgs.length]);

  const ask = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || typing) return;
    const tempId = `u-${Date.now()}`;
    setMsgs((m) => [...m, { id: tempId, from: 'me', text: trimmed }]);
    setText('');
    setTyping(true);
    try {
      const res = await apiFetch<{ conversationId: string; reply: string }>('/api/ai/chat', {
        method: 'POST',
        body: JSON.stringify({ message: trimmed, conversationId, lang: prefs.lang }),
      });
      setConversationId(res.conversationId);
      setMsgs((m) => [...m, { id: `b-${Date.now()}`, from: 'bot', text: res.reply }]);
    } catch (err: any) {
      const msg = err?.data?.error || err?.message || 'AI chat unavailable right now.';
      setMsgs((m) => [...m, { id: `e-${Date.now()}`, from: 'bot', text: msg }]);
    } finally {
      setTyping(false);
    }
  };

  const toggleVoice = () => {
    if (listening) {
      stopVoiceRef.current?.();
      setListening(false);
      return;
    }
    setListening(true);
    const stop = startVoiceRecognition(
      prefs.lang,
      (transcript) => {
        setListening(false);
        setText(transcript);
      },
      (errMsg) => {
        setListening(false);
        toast.info(errMsg);
      },
    );
    stopVoiceRef.current = stop;
    if (!stop) setListening(false);
  };

  const startNewChat = () => {
    setConversationId(null);
    setMsgs([]);
  };

  return (
    <div className="no-print">
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: 20, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.96 }}
            transition={{ type: 'spring', stiffness: 380, damping: 32 }}
            style={{ transformOrigin: 'bottom right' }}
            className="glass-strong fixed bottom-36 right-3 z-40 flex h-[min(560px,calc(100vh-11rem))] w-[min(390px,calc(100vw-1.5rem))] flex-col overflow-hidden rounded-3xl md:right-8 lg:bottom-24"
          >
            <div className="flex items-center gap-3 border-b border-border/60 p-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground"><Bot className="h-5 w-5" /></div>
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-semibold">{t('ai.title')}</div>
                <div className="truncate text-[11px] text-muted-foreground">{t('ai.demo')}</div>
              </div>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={startNewChat} title="New chat"><Plus className="h-4 w-4" /></Button>
              <Button variant="ghost" size="icon" className="h-8 w-8 rounded-full" onClick={() => setOpen(false)} aria-label={t('c.close')}><X className="h-4 w-4" /></Button>
            </div>
            <div className="flex-1 space-y-3 overflow-y-auto p-4 text-sm">
              <div className="max-w-[85%] rounded-2xl rounded-tl-sm bg-muted px-3 py-2">{t('ai.greeting')}</div>
              {msgs.map((m) => (
                <motion.div
                  key={m.id}
                  initial={{ opacity: 0, y: 6 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={cn(
                    'max-w-[85%] whitespace-pre-wrap rounded-2xl px-3.5 py-2.5 leading-relaxed',
                    m.from === 'me' ? 'ml-auto rounded-tr-sm bg-primary text-primary-foreground' : 'rounded-tl-sm bg-muted',
                  )}
                >
                  {m.text}
                </motion.div>
              ))}
              {typing && (
                <div className="flex w-14 gap-1 rounded-2xl bg-muted px-3 py-3">
                  {[0, 1, 2].map((i) => <motion.span key={i} className="h-1.5 w-1.5 rounded-full bg-muted-foreground" animate={{ y: [0, -3, 0] }} transition={{ duration: 0.6, repeat: Infinity, delay: i * 0.12 }} />)}
                </div>
              )}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {SUGGESTIONS.map((s, idx) => {
                  const label = pickLang(prefs.lang, s);
                  return (
                    <button key={idx} onClick={() => ask(label)} className="rounded-full border border-border bg-background/60 px-3 py-1 text-left text-xs transition-colors hover:border-secondary hover:bg-background">
                      {label}
                    </button>
                  );
                })}
              </div>
              <div ref={endRef} />
            </div>
            <form onSubmit={(e) => { e.preventDefault(); ask(text); }} className="flex items-center gap-2 border-t border-border/60 p-3">
              <Button
                type="button"
                variant={listening ? 'destructive' : 'outline'}
                size="icon"
                className="h-10 w-10 shrink-0 rounded-full"
                onClick={toggleVoice}
                aria-label={t('ai.voice')}
              >
                {listening ? <MicOff className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
              <Input value={text} onChange={(e) => setText(e.target.value)} placeholder={t('ai.placeholder')} className="h-10 rounded-full bg-background/70" />
              <Button type="submit" size="icon" className="h-10 w-10 shrink-0 rounded-full" disabled={!text.trim() || typing} aria-label={t('ai.send')}><Send className="h-4 w-4" /></Button>
            </form>
            <p className="px-4 pb-2 text-center text-[10px] text-muted-foreground">{t('ai.disclaimer')}</p>
          </motion.div>
        )}
      </AnimatePresence>
      <motion.button
        whileHover={{ scale: 1.06 }}
        whileTap={{ scale: 0.94 }}
        onClick={() => setOpen((o) => !o)}
        aria-label={t('ai.open')}
        className="fixed bottom-20 right-4 z-40 flex h-14 w-14 items-center justify-center rounded-full text-white shadow-xl md:right-8 lg:bottom-6"
        style={{ background: 'linear-gradient(135deg, hsl(var(--gold)), hsl(var(--clay)))' }}
      >
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={String(open)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} exit={{ rotate: 90, opacity: 0 }} transition={{ duration: 0.15 }}>
            {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
          </motion.span>
        </AnimatePresence>
      </motion.button>
    </div>
  );
}
