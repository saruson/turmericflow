import { useEffect, useState } from 'react';
import { motion } from 'framer-motion';
import { Mic, MicOff, NotebookPen, Send, Sparkles, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@project/components/ui/button';
import { Input } from '@project/components/ui/input';
import { Switch } from '@project/components/ui/switch';
import { PageHeader } from '../../components/Motion';
import { Chip, Empty, Panel } from '../../components/Kit';
import { apiFetch } from '../../api/client';
import { pickLang } from '../../i18n';
import { startVoiceRecognition } from '../../lib/native';
import { enqueueOfflineItem } from '../../lib/offline';
import { fmtDate } from '../../lib/format';
import { read, todayISO, uid, write } from '../../lib/storage';
import { useApp } from '../../store/AppStore';

interface DiaryEntry {
  id: string;
  entry_date: string;
  activity_type: string;
  description: string;
  ai_parsed?: boolean;
}

const ACTIVITY_TYPES = ['general', 'irrigation', 'fertilizer', 'weeding', 'seed_treatment', 'planting', 'pest_control', 'harvest', 'processing'];

export default function DiaryPage() {
  const { user, prefs, locale, online, refreshPendingSync } = useApp();
  const [entries, setEntries] = useState<DiaryEntry[]>(() => read<DiaryEntry[]>(`diary.${user?.id}`, [], Array.isArray));
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayISO());
  const [activityType, setActivityType] = useState('general');
  const [useAi, setUseAi] = useState(true);
  const [busy, setBusy] = useState(false);
  const [listening, setListening] = useState(false);

  const L = (copy: { en: string; ta: string; hi: string; th: string }) => pickLang(prefs.lang, copy);

  useEffect(() => {
    if (!user || !online) return;
    apiFetch<{ diary: DiaryEntry[] }>('/api/farmer/diary')
      .then((res) => {
        setEntries(res.diary || []);
        write(`diary.${user.id}`, res.diary || []);
      })
      .catch(() => {});
  }, [user, online]);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const desc = text.trim();
    if (!desc || busy) return;
    setBusy(true);
    try {
      if (online) {
        const res = await apiFetch<DiaryEntry>('/api/farmer/diary', {
          method: 'POST',
          body: JSON.stringify({ description: desc, entryDate: date, activityType, useAiParse: useAi, lang: prefs.lang }),
        });
        const next = [res, ...entries];
        setEntries(next);
        write(`diary.${user?.id}`, next);
        toast.success(L({ en: 'Activity recorded', ta: 'செயல்பாடு பதிவானது', hi: 'कार्य दर्ज हो गया', th: 'Velai pathivu aayiduchu' }));
      } else {
        const item = enqueueOfflineItem('work_diary', { entryDate: date, activityType, description: desc });
        refreshPendingSync();
        const localEntry: DiaryEntry = { id: item.clientUid, entry_date: date, activity_type: activityType, description: desc };
        const next = [localEntry, ...entries];
        setEntries(next);
        write(`diary.${user?.id}`, next);
        toast.info(L({ en: 'Saved offline — will sync automatically', ta: 'ஆஃப்லைனில் சேமிக்கப்பட்டது', hi: 'ऑफ़लाइन सेव किया गया', th: 'Offline-la save aayiduchu' }));
      }
      setText('');
    } catch (err: any) {
      toast.error(err?.message || 'Could not save entry');
    } finally {
      setBusy(false);
    }
  };

  const removeEntry = async (id: string) => {
    const next = entries.filter((x) => x.id !== id);
    setEntries(next);
    write(`diary.${user?.id}`, next);
    if (online) apiFetch(`/api/farmer/diary/${id}`, { method: 'DELETE' }).catch(() => {});
  };

  const toggleVoice = () => {
    if (listening) { setListening(false); return; }
    setListening(true);
    const stop = startVoiceRecognition(
      prefs.lang,
      (transcript) => { setListening(false); setText((prev) => (prev ? `${prev} ${transcript}` : transcript)); },
      (err) => { setListening(false); toast.info(err); },
    );
    if (!stop) setListening(false);
  };

  return (
    <div>
      <PageHeader
        title={L({ en: 'Farmer Work Diary', ta: 'விவசாயி வேலை நாட்குறிப்பு', hi: 'किसान कार्य डायरी', th: 'Vivasayi Velai Diary' })}
        subtitle={L({
          en: 'Write or speak daily field activities like a chat message.',
          ta: 'தினசரி வயல் வேலைகளைச் செய்தி போலப் பதிவு செய்யுங்கள்.',
          hi: 'रोज़ के खेती काम चैट संदेश की तरह लिखें या बोलें।',
          th: 'Thinamum vayal velaigalai message maathiri pathivu pannunga.',
        })}
      />

      <div className="grid gap-4 lg:grid-cols-3">
        <Panel className="lg:col-span-2" title={L({ en: 'Log today’s work', ta: 'இன்றைய வேலைப் பதிவு', hi: 'आज का कार्य लिखें', th: 'Innikku velai pathivu' })}>
          <form onSubmit={submit} className="space-y-3">
            <div className="flex flex-wrap items-center gap-3">
              <Input type="date" value={date} onChange={(e) => setDate(e.target.value)} className="h-10 w-44 rounded-xl bg-background/60" />
              <select className="h-10 rounded-xl border border-input bg-background/60 px-3 text-sm" value={activityType} onChange={(e) => setActivityType(e.target.value)}>
                {ACTIVITY_TYPES.map((a) => <option key={a} value={a}>{a.replace('_', ' ')}</option>)}
              </select>
              <label className="ml-auto flex items-center gap-2 text-xs text-muted-foreground">
                <Sparkles className="h-3.5 w-3.5 text-clay" />
                {L({ en: 'AI Auto-Tag', ta: 'AI வகைப்படுத்துதல்', hi: 'AI वर्गीकरण', th: 'AI Auto-Tag' })}
                <Switch checked={useAi} onCheckedChange={setUseAi} />
              </label>
            </div>
            <div className="flex items-center gap-2">
              <Button type="button" variant={listening ? 'destructive' : 'outline'} size="icon" className="h-12 w-12 shrink-0 rounded-full" onClick={toggleVoice}>
                {listening ? <MicOff className="h-5 w-5" /> : <Mic className="h-5 w-5" />}
              </Button>
              <Input
                value={text}
                onChange={(e) => setText(e.target.value)}
                placeholder={L({
                  en: 'e.g. Today I watered my turmeric field and checked drainage…',
                  ta: 'எ.கா: இன்று மஞ்சள் வயலுக்குத் தண்ணீர் பாய்ச்சினேன்…',
                  hi: 'जैसे: आज मैंने हल्दी के खेत में सिंचाई की…',
                  th: 'udhaaranam: Innikku manjal vayalukku thanni paachinen…',
                })}
                className="h-12 rounded-full bg-background/70 text-base"
              />
              <Button type="submit" size="icon" className="h-12 w-12 shrink-0 rounded-full" disabled={!text.trim() || busy}>
                <Send className="h-5 w-5" />
              </Button>
            </div>
          </form>

          <div className="mt-6 space-y-2.5">
            {entries.length === 0 ? (
              <Empty icon={NotebookPen} text={L({ en: 'No diary entries yet.', ta: 'நாட்குறிப்பு பதிவுகள் இல்லை.', hi: 'अभी कोई डायरी प्रविष्टि नहीं है।', th: 'Innum diary pathivugal illai.' })} />
            ) : (
              entries.map((entry) => (
                <motion.div key={entry.id} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="flex items-start gap-3 rounded-2xl bg-background/60 p-3.5 text-sm">
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                    <NotebookPen className="h-4 w-4" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-medium text-muted-foreground">{fmtDate(entry.entry_date, locale)}</span>
                      <Chip tone="gold">{entry.activity_type.replace('_', ' ')}</Chip>
                      {entry.ai_parsed && <Chip tone="green">AI</Chip>}
                    </div>
                    <p className="mt-1 leading-relaxed">{entry.description}</p>
                  </div>
                  <Button size="icon" variant="ghost" className="h-8 w-8 text-destructive" onClick={() => removeEntry(entry.id)}>
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </motion.div>
              ))
            )}
          </div>
        </Panel>

        <Panel title={L({ en: 'Quick Activity Prompts', ta: 'விரைவு குறிப்புகள்', hi: 'त्वरित उदाहरण', th: 'Quick Examples' })}>
          <div className="space-y-2">
            {[
              L({ en: 'Today I watered my turmeric field.', ta: 'இன்று மஞ்சள் வயலுக்குத் தண்ணீர் பாய்ச்சினேன்.', hi: 'आज मैंने हल्दी के खेत में सिंचाई की।', th: 'Innikku manjal vayalukku thanni paachinen.' }),
              L({ en: 'Applied 50 kg neem cake and vermicompost.', ta: '50 கிலோ வேப்பம் புண்ணாக்கு & மண்புழு உரம் இட்டேன்.', hi: '50 किलो नीम खली और वर्मी कम्पोस्ट डाला।', th: '50 kg veppam punnaakku & manpuzhu uram potten.' }),
              L({ en: 'Completed hand weeding on raised beds.', ta: 'பாத்திகளில் கை களை எடுத்தோம்.', hi: 'क्यारियों में हाथ से निराई पूरी की।', th: 'Paaththigalil kai kalai eduthen.' }),
              L({ en: 'Treated 200 kg seed rhizomes before planting.', ta: '200 கிலோ விதைக் கிழங்கு நேர்த்தி செய்தேன்.', hi: 'बुवाई से पहले 200 किलो बीज कंद उपचारित किए।', th: '200 kg vidhai kizhangu treatment pannen.' }),
            ].map((sample, i) => (
              <button
                key={i}
                type="button"
                onClick={() => setText(sample)}
                className="w-full rounded-2xl border border-border/60 bg-background/50 p-3 text-left text-xs transition-colors hover:border-secondary hover:bg-background"
              >
                “{sample}”
              </button>
            ))}
          </div>
        </Panel>
      </div>
    </div>
  );
}
