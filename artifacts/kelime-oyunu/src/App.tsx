import { type ReactNode, useEffect, useState } from "react";
import {
  ArrowLeft, Check, Clock3, Copy, DoorOpen, Flag, Gamepad2,
  GraduationCap, LayoutDashboard, ListPlus, LogOut, Pause, Play, Plus,
  Presentation, RotateCcw, Settings2, Sparkles, Trash2, Trophy, Users,
  X, Zap,
} from "lucide-react";

type Role = "teacher" | "group";
type View = "home" | "words" | "groups" | "round";
type RoundStatus = "setup" | "live" | "paused" | "ended";
type Word = { id: string; tr: string; so: string; letter: string };
type Team = { id: string; name: string; code: string; color: string; score: number };
type Submission = { score: number; elapsed: number; answers: Record<string, string>; correct: number; submittedAt: number };
type Round = {
  id: string; status: RoundStatus; letters: string[]; timeLimit: number; remaining: number;
  startedAt?: number; teamLetters: Record<string, string[]>; submissions: Record<string, Submission>;
};
type AppState = { words: Word[]; teams: Team[]; round: Round | null; completedRounds: number };
type Session = { role: Role; name?: string; teamId?: string };

const alphabet = ["A", "B", "C", "Ç", "D", "E", "F", "G", "Ğ", "H", "I", "İ", "J", "K", "L", "M", "N", "O", "Ö", "P", "R", "S", "Ş", "T", "U", "Ü", "V", "Y", "Z"];
const teamColors = ["#e76f51", "#2a9d8f", "#e9b949", "#6f6bd9", "#cf6b9b", "#5386b5"];
const starterWords: Word[] = [
  { id: "w1", tr: "kitap", so: "buug", letter: "K" },
  { id: "w2", tr: "kalem", so: "qalin", letter: "K" },
  { id: "w3", tr: "ev", so: "guri", letter: "E" },
  { id: "w4", tr: "su", so: "biyo", letter: "S" },
  { id: "w5", tr: "güneş", so: "qorrax", letter: "G" },
  { id: "w6", tr: "arkadaş", so: "saaxiib", letter: "A" },
  { id: "w7", tr: "öğretmen", so: "macallin", letter: "Ö" },
  { id: "w8", tr: "masa", so: "miis", letter: "M" },
];

const initialState: AppState = { words: starterWords, teams: [], round: null, completedRounds: 0 };
const normalize = (value: string) => value.trim().normalize("NFC").toLocaleLowerCase("tr-TR");
const uid = (prefix: string) => `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
const readState = (): AppState => {
  try {
    const raw = localStorage.getItem("kelime-oyunu-state");
    if (!raw) return initialState;
    const saved = JSON.parse(raw) as AppState;
    return { ...initialState, ...saved, words: saved.words?.length ? saved.words : starterWords, teams: saved.teams || [] };
  } catch { return initialState; }
};
const readSession = (): Session | null => {
  try { return JSON.parse(localStorage.getItem("kelime-oyunu-session") || "null") as Session | null; } catch { return null; }
};
const save = (state: AppState) => localStorage.setItem("kelime-oyunu-state", JSON.stringify(state));
const initials = (name: string) => name.split(" ").map((part) => part[0]).join("").slice(0, 2).toUpperCase();
const formatTime = (seconds: number) => `${Math.floor(seconds / 60).toString().padStart(2, "0")}:${Math.max(0, seconds % 60).toString().padStart(2, "0")}`;
const shuffle = <T,>(items: T[]) => [...items].sort(() => Math.random() - .5);

function App() {
  const [state, setState] = useState<AppState>(readState);
  const [session, setSession] = useState<Session | null>(readSession);
  const [teacherView, setTeacherView] = useState<View>("home");
  const [presentation, setPresentation] = useState(false);
  const [toast, setToast] = useState("");
  const [dark, setDark] = useState(() => localStorage.getItem("ko-theme") === "dark");

  const update = (next: AppState | ((current: AppState) => AppState)) => {
    setState((current) => {
      const result = typeof next === "function" ? next(current) : next;
      save(result);
      return result;
    });
  };
  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };
  const login = (next: Session) => { setSession(next); localStorage.setItem("kelime-oyunu-session", JSON.stringify(next)); };
  const logout = () => { setSession(null); setPresentation(false); localStorage.removeItem("kelime-oyunu-session"); };
  const reset = () => {
    if (window.confirm("Yeni oyun başlatılsın mı? Kelimeler ve gruplar da temizlenecek.")) {
      update({ ...initialState, words: starterWords.map((word) => ({ ...word })) });
      logout();
      notify("Yeni oyun hazır.");
    }
  };

  useEffect(() => {
    document.documentElement.classList.toggle("dark", dark);
    localStorage.setItem("ko-theme", dark ? "dark" : "light");
  }, [dark]);
  useEffect(() => {
    const sync = () => setState(readState());
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  useEffect(() => {
    if (!state.round || state.round.status !== "live") return;
    const timer = window.setInterval(() => {
      update((current) => {
        if (!current.round || current.round.status !== "live" || !current.round.startedAt) return current;
        const now = Date.now();
        const passed = Math.floor((now - current.round.startedAt) / 1000);
        const remaining = Math.max(0, current.round.remaining - passed);
        if (remaining <= 0) return { ...current, round: { ...current.round, remaining: 0, status: "ended", startedAt: undefined } };
        return { ...current, round: { ...current.round, remaining, startedAt: now } };
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [state.round?.status, state.round?.startedAt, state.round?.remaining]);

  if (!session) return <LoginScreen teams={state.teams} onLogin={login} />;
  if (session.role === "group" && session.teamId) {
    const team = state.teams.find((item) => item.id === session.teamId);
    if (!team) { logout(); return null; }
    return <GroupExperience state={state} team={team} update={update} logout={logout} notify={notify} />;
  }
  if (presentation) return <PresentationView state={state} exit={() => setPresentation(false)} />;
  return (
    <TeacherShell view={teacherView} setView={setTeacherView} state={state} update={update} logout={logout} reset={reset}
      dark={dark} setDark={setDark} notify={notify} startPresentation={() => setPresentation(true)} />
  );
}

function LoginScreen({ teams, onLogin }: { teams: Team[]; onLogin: (session: Session) => void }) {
  const [role, setRole] = useState<Role | null>(null);
  const [teacherName, setTeacherName] = useState("");
  const [className, setClassName] = useState("");
  const [teamCode, setTeamCode] = useState("");
  const [error, setError] = useState("");
  const join = () => {
    const team = teams.find((item) => item.code.toLowerCase() === teamCode.trim().toLowerCase());
    if (!team) { setError("Bu katılım koduyla eşleşen bir grup yok."); return; }
    onLogin({ role: "group", teamId: team.id });
  };
  return (
    <div className="login-wrap">
      <section className="login-aside">
        <a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-brand">
          <span className="brand-mark">K</span><span className="brand-copy">kelime oyunu<small>Türkçe × Somali</small></span>
        </a>
        <div>
          <div className="eyebrow">Sınıfın ritmi burada</div>
          <h1>Bir kelime.<br />Bir takım.<br /><em>Biraz hız.</em></h1>
          <p>Türkçe kelimeleri Somali karşılıklarıyla eşleştir. Süre akar, takımlar yarışır, sınıf birlikte öğrenir.</p>
        </div>
        <div className="login-footer">ÖĞRENMEK İÇİN OYNA · OYNAMAK İÇİN HATIRLA</div>
      </section>
      <section className="login-form-side">
        <div className="login-card fade-in">
          <div className="eyebrow">Oturum aç</div>
          <h2>Kim oynuyor?</h2>
          <p>Rolünü seç, sınıfına katıl veya kendi oyun geceni kur.</p>
          <div className="role-grid">
            <button className={`role-card ${role === "teacher" ? "active" : ""}`} onClick={() => { setRole("teacher"); setError(""); }} data-testid="button-role-teacher">
              <GraduationCap size={20} /><strong>Öğretmen</strong><span>Oyunu kur, turları yönet, skoru takip et.</span>
            </button>
            <button className={`role-card ${role === "group" ? "active" : ""}`} onClick={() => { setRole("group"); setError(""); }} data-testid="button-role-group">
              <Users size={20} /><strong>Grup oyuncusu</strong><span>Takım kodunla katıl, kelimeleri yakala.</span>
            </button>
          </div>
          {role === "teacher" && <div className="fade-in">
            <div className="field"><label htmlFor="teacher-name">Adın</label><input id="teacher-name" className="input" value={teacherName} onChange={(event) => setTeacherName(event.target.value)} placeholder="Örn. Ayaan öğretmen" data-testid="input-teacher-name" /></div>
            <div className="field"><label htmlFor="class-name">Sınıf adı</label><input id="class-name" className="input" value={className} onChange={(event) => setClassName(event.target.value)} placeholder="Örn. 7-B Türkçe" data-testid="input-class-name" /></div>
            <button className="button button-coral" style={{ width: "100%", marginTop: 20 }} disabled={!teacherName.trim() || !className.trim()} onClick={() => onLogin({ role: "teacher", name: teacherName.trim() })} data-testid="button-enter-teacher"><Zap size={16} /> Oyun masasını aç</button>
          </div>}
          {role === "group" && <div className="fade-in">
            <div className="field"><label htmlFor="team-code">Takım kodu</label><input id="team-code" className="input" value={teamCode} onChange={(event) => setTeamCode(event.target.value.toUpperCase())} placeholder="Örn. MAVİ7" maxLength={8} data-testid="input-team-code" /></div>
            {error && <p style={{ color: "hsl(var(--destructive))", fontSize: 12, margin: "10px 0 0" }} data-testid="status-login-error">{error}</p>}
            <button className="button button-primary" style={{ width: "100%", marginTop: 20 }} disabled={!teamCode.trim()} onClick={join} data-testid="button-join-team"><DoorOpen size={16} /> Takıma katıl</button>
            {!teams.length && <div className="empty" style={{ marginTop: 16 }}><Users size={22} /><p>Henüz takım açılmadı. Öğretmeninden bir katılım kodu iste.</p></div>}
          </div>}
        </div>
      </section>
    </div>
  );
}

function TeacherShell({ view, setView, state, update, logout, reset, dark, setDark, notify, startPresentation }: {
  view: View; setView: (view: View) => void; state: AppState; update: (next: AppState | ((current: AppState) => AppState)) => void;
  logout: () => void; reset: () => void; dark: boolean; setDark: (value: boolean) => void; notify: (message: string) => void; startPresentation: () => void;
}) {
  const nav = [
    { id: "home" as View, label: "Genel bakış", icon: LayoutDashboard },
    { id: "words" as View, label: "Kelime bankası", icon: ListPlus },
    { id: "groups" as View, label: "Gruplar", icon: Users },
    { id: "round" as View, label: "Oyun masası", icon: Gamepad2 },
  ];
  const roundLabel = state.round?.status === "live" ? "Tur canlı" : state.round?.status === "paused" ? "Tur duraklatıldı" : "Hazır";
  return (
    <div className="app-shell">
      <div className="mobile-bar"><a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-mobile-brand"><span className="brand-mark">K</span><span className="brand-copy">kelime oyunu</span></a><span className="badge badge-live">{roundLabel}</span></div>
      <div className="app-grid">
        <aside className="sidebar">
          <a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-sidebar-brand"><span className="brand-mark">K</span><span className="brand-copy">kelime oyunu<small>Türkçe × Somali</small></span></a>
          <nav className="side-nav">
            <div className="side-label">Öğretmen masası</div>
            {nav.map(({ id, label, icon: Icon }) => <button key={id} className={`nav-item ${view === id ? "active" : ""}`} onClick={() => setView(id)} data-testid={`button-nav-${id}`}><Icon size={17} /><span>{label}</span></button>)}
          </nav>
          <div className="side-foot"><strong>{state.teams.length.toString().padStart(2, "0")}</strong> aktif grup<br /><strong>{state.words.length.toString().padStart(2, "0")}</strong> hazır kelime</div>
          <button className="nav-item" style={{ marginTop: 17 }} onClick={logout} data-testid="button-logout"><LogOut size={17} /><span>Oturumu kapat</span></button>
        </aside>
        <main className="main">
          <header className="topbar"><div><span className="eyebrow">Öğretmen modu</span></div><div className="top-actions"><button className="button button-ghost button-small" onClick={() => setDark(!dark)} data-testid="button-theme">{dark ? "Açık görünüm" : "Koyu görünüm"}</button><button className="button button-ghost button-small" onClick={startPresentation} disabled={!state.round} data-testid="button-presentation"><Presentation size={14} /> Sunum</button><button className="icon-button" onClick={reset} title="Yeni oyun" data-testid="button-reset"><RotateCcw size={15} /></button></div></header>
          {view === "home" && <TeacherOverview state={state} setView={setView} />}
          {view === "words" && <WordsView state={state} update={update} notify={notify} />}
          {view === "groups" && <GroupsView state={state} update={update} notify={notify} />}
          {view === "round" && <RoundControl state={state} update={update} notify={notify} setView={setView} />}
        </main>
      </div>
    </div>
  );
}

function TeacherOverview({ state, setView }: { state: AppState; setView: (view: View) => void }) {
  const leader = [...state.teams].sort((a, b) => b.score - a.score);
  return <div className="content fade-in">
    <div className="page-heading"><div><div className="eyebrow">Oyun odası / genel bakış</div><h1>Tahta hazır.</h1><p>Bugün sınıfta küçük bir yarış, bolca tekrar var. Kelime bankasını hazırla, takımları kur ve ilk turu başlat.</p></div><button className="button button-coral" onClick={() => setView("round")} data-testid="button-start-from-home"><Gamepad2 size={16} /> Turu hazırla</button></div>
    <div className="stat-grid">
      <div className="card stat-card"><span className="stat-label">Kelime bankası</span><strong className="stat-value">{state.words.length}</strong><span className="badge badge-yellow">Türkçe → Somali</span></div>
      <div className="card stat-card"><span className="stat-label">Takımlar</span><strong className="stat-value">{state.teams.length}</strong><span className="badge">{state.teams.filter((team) => team.score > 0).length} skor sahibi</span></div>
      <div className="card stat-card"><span className="stat-label">Tamamlanan tur</span><strong className="stat-value">{state.completedRounds}</strong><span className="badge badge-coral">{state.round?.status === "live" ? "Şimdi canlı" : "Yeni tura hazır"}</span></div>
    </div>
    <div className="split">
      <div className="card card-pad"><h3 className="section-title">Skor tahtası</h3><p>Bu oyundaki tüm turların toplamı.</p>{leader.length ? <div className="list">{leader.map((team, index) => <div className="list-row" key={team.id} data-testid={`row-leaderboard-${team.id}`}><div className="team-line"><span className="team-dot" style={{ background: team.color }}>{index + 1}</span><div className="row-main"><div className="row-title">{team.name}</div><div className="row-sub">Kod: {team.code}</div></div></div><span className="team-score">{team.score} puan</span></div>)}</div> : <div className="empty" style={{ marginTop: 18 }}><Trophy size={22} /><p>İlk takımı eklediğinde skor tahtası burada görünecek.</p></div>}</div>
      <div className="card card-pad"><h3 className="section-title">Hızlı başlangıç</h3><p>Üç adımda sınıfı oyuna al.</p><div className="list"><QuickStep number="01" title="Kelimeleri seç" text={`${state.words.length} kelime hazır`} onClick={() => setView("words")} testId="button-quick-words" /><QuickStep number="02" title="Takımları kur" text={`${state.teams.length} takım kayıtlı`} onClick={() => setView("groups")} testId="button-quick-groups" /><QuickStep number="03" title="Turu başlat" text={state.round ? "Mevcut turu yönet" : "Harf havuzunu seç"} onClick={() => setView("round")} testId="button-quick-round" /></div></div>
    </div>
  </div>;
}

function QuickStep({ number, title, text, onClick, testId }: { number: string; title: string; text: string; onClick: () => void; testId: string }) {
  return <button className="list-row" style={{ border: 0, width: "100%", background: "transparent", textAlign: "left", padding: "13px 0" }} onClick={onClick} data-testid={testId}><div className="team-line"><span className="badge badge-coral">{number}</span><div className="row-main"><div className="row-title">{title}</div><div className="row-sub">{text}</div></div></div><ArrowLeft size={15} style={{ transform: "rotate(180deg)", color: "hsl(var(--muted-foreground))" }} /></button>;
}

function WordsView({ state, update, notify }: { state: AppState; update: (next: AppState | ((current: AppState) => AppState)) => void; notify: (message: string) => void }) {
  const [tr, setTr] = useState(""); const [so, setSo] = useState("");
  const addWord = () => {
    const word = tr.trim(); const translation = so.trim();
    if (!word || !translation) return;
    const letter = word.charAt(0).toLocaleUpperCase("tr-TR");
    if (!alphabet.includes(letter)) { notify("Kelime Türkçe alfabesindeki bir harfle başlamalı."); return; }
    if (state.words.some((item) => normalize(item.tr) === normalize(word))) { notify("Bu kelime zaten bankada."); return; }
    update((current) => ({ ...current, words: [...current.words, { id: uid("word"), tr: word, so: translation, letter }] }));
    setTr(""); setSo(""); notify("Kelime bankaya eklendi.");
  };
  const remove = (id: string) => { if (window.confirm("Bu kelime silinsin mi?")) update((current) => ({ ...current, words: current.words.filter((word) => word.id !== id) })); };
  return <div className="content fade-in"><div className="page-heading"><div><div className="eyebrow">Hazırlık / kelime bankası</div><h1>Kelimeler.</h1><p>Türkçe kelimeleri Somali karşılıklarıyla eşleştir. Tur başladığında harf havuzu bu bankadan beslenir.</p></div><span className="badge badge-yellow"><ListPlus size={13} /> {state.words.length} kelime</span></div>
    <div className="split"><div className="card card-pad"><h3 className="section-title">Yeni kelime ekle</h3><p>İlk harf, turdaki harf havuzuna eklenir.</p><div className="field"><label htmlFor="word-tr">Türkçe</label><input id="word-tr" className="input" value={tr} onChange={(event) => setTr(event.target.value)} placeholder="Örn. pencere" data-testid="input-word-turkish" /></div><div className="field"><label htmlFor="word-so">Somalice karşılığı</label><input id="word-so" className="input" value={so} onChange={(event) => setSo(event.target.value)} placeholder="Örn. daaqad" data-testid="input-word-somali" /></div><button className="button button-coral" style={{ marginTop: 18 }} disabled={!tr.trim() || !so.trim()} onClick={addWord} data-testid="button-add-word"><Plus size={15} /> Kelime ekle</button></div>
      <div className="card card-pad"><h3 className="section-title">Türkçe harf haritası</h3><p>Kelime havuzunun dağılımını gör.</p><div className="letters">{alphabet.map((letter) => { const count = state.words.filter((word) => word.letter === letter).length; return <span className={`letter-chip ${count ? "selected" : ""}`} title={`${letter}: ${count} kelime`} key={letter} data-testid={`text-letter-${letter}`}>{letter}</span>; })}</div><div className="empty" style={{ marginTop: 24, padding: 17 }}><Sparkles size={18} /><p>En iyi tur için farklı harflerden en az 8 kelime öneriyoruz.</p></div></div></div>
    <div className="card card-pad" style={{ marginTop: 18 }}><h3 className="section-title">Kelime listesi</h3><p>Oyunda kullanılacak tüm eşleşmeler.</p>{state.words.length ? <table className="word-table"><thead><tr><th>Harf</th><th>Türkçe</th><th>Somalice</th><th></th></tr></thead><tbody>{state.words.map((word) => <tr key={word.id} data-testid={`row-word-${word.id}`}><td><span className="badge badge-coral">{word.letter}</span></td><td><strong>{word.tr}</strong></td><td>{word.so}</td><td style={{ textAlign: "right" }}><button className="icon-button" onClick={() => remove(word.id)} title="Kelimeyi sil" data-testid={`button-delete-word-${word.id}`}><Trash2 size={14} /></button></td></tr>)}</tbody></table> : <div className="empty"><X size={22} /><p>Henüz kelime yok.</p></div>}</div>
  </div>;
}

function GroupsView({ state, update, notify }: { state: AppState; update: (next: AppState | ((current: AppState) => AppState)) => void; notify: (message: string) => void }) {
  const [name, setName] = useState("");
  const addTeam = () => { if (!name.trim()) return; const team: Team = { id: uid("team"), name: name.trim(), code: Math.random().toString(36).slice(2, 6).toUpperCase(), color: teamColors[state.teams.length % teamColors.length], score: 0 }; update((current) => ({ ...current, teams: [...current.teams, team] })); setName(""); notify("Yeni takım oluşturuldu."); };
  const remove = (id: string) => { if (window.confirm("Bu takım ve puanı silinsin mi?")) update((current) => ({ ...current, teams: current.teams.filter((team) => team.id !== id) })); };
  const copy = async (code: string) => { try { await navigator.clipboard.writeText(code); notify("Katılım kodu kopyalandı."); } catch { notify(`Katılım kodu: ${code}`); } };
  return <div className="content fade-in"><div className="page-heading"><div><div className="eyebrow">Hazırlık / grup yönetimi</div><h1>Takımlar.</h1><p>Her takım kendi koduyla katılır. Kodları tahtaya yansıt veya sınıfla paylaş.</p></div><span className="badge badge-live"><Users size={13} /> {state.teams.length} kayıtlı</span></div>
    <div className="card card-pad"><h3 className="section-title">Yeni takım oluştur</h3><p>İsim kısa olsun; skor tahtasında büyük görünür.</p><div className="form-row"><div className="field"><label htmlFor="team-name">Takım adı</label><input id="team-name" className="input" value={name} onChange={(event) => setName(event.target.value)} onKeyDown={(event) => event.key === "Enter" && addTeam()} placeholder="Örn. Hızlı Kalemler" data-testid="input-team-name" /></div><button className="button button-primary" disabled={!name.trim()} onClick={addTeam} data-testid="button-add-team"><Plus size={15} /> Takım ekle</button></div></div>
    <div className="card card-pad" style={{ marginTop: 18 }}><h3 className="section-title">Takım listesi</h3><p>Katılım kodunu takım kaptanına ilet.</p>{state.teams.length ? <div className="list">{state.teams.map((team) => <div className="list-row" key={team.id} data-testid={`row-team-${team.id}`}><div className="team-line"><span className="team-dot" style={{ background: team.color }}>{initials(team.name)}</span><div className="row-main"><div className="row-title">{team.name}</div><div className="row-sub">{team.score} toplam puan · {state.round?.submissions[team.id] ? "Bu tur gönderdi" : "Bu tur bekliyor"}</div></div></div><div className="row-actions"><button className="badge badge-yellow" onClick={() => copy(team.code)} title="Kodu kopyala" data-testid={`button-copy-team-code-${team.id}`}><Copy size={12} /> {team.code}</button><button className="icon-button" onClick={() => remove(team.id)} title="Takımı sil" data-testid={`button-delete-team-${team.id}`}><Trash2 size={14} /></button></div></div>)}</div> : <div className="empty" style={{ marginTop: 18 }}><Users size={22} /><p>İlk takımı oluşturduğunda katılım kodu burada görünür.</p></div>}</div>
  </div>;
}

function RoundControl({ state, update, notify, setView }: { state: AppState; update: (next: AppState | ((current: AppState) => AppState)) => void; notify: (message: string) => void; setView: (view: View) => void }) {
  const [letters, setLetters] = useState<string[]>(() => alphabet.filter((letter) => ["A", "E", "K", "M", "S", "G"].includes(letter)));
  const [minutes, setMinutes] = useState("2");
  const round = state.round;
  const createRound = () => {
    if (!state.teams.length) { notify("Önce en az bir takım oluştur."); setView("groups"); return; }
    if (!letters.length) { notify("En az bir harf seç."); return; }
    update((current) => ({ ...current, round: { id: uid("round"), status: "setup", letters, timeLimit: Math.max(1, Number(minutes) || 2) * 60, remaining: Math.max(1, Number(minutes) || 2) * 60, teamLetters: {}, submissions: {} } }));
    notify("Yeni tur ayarlandı.");
  };
  const startRound = () => update((current) => {
    if (!current.round) return current;
    const teamLetters = Object.fromEntries(current.teams.map((team) => [team.id, shuffle(current.round!.letters).slice(0, Math.min(5, current.round!.letters.length))]));
    return { ...current, round: { ...current.round, status: "live", startedAt: Date.now(), remaining: current.round.remaining || current.round.timeLimit, teamLetters } };
  });
  const pauseRound = () => update((current) => { if (!current.round || current.round.status !== "live" || !current.round.startedAt) return current; const remaining = Math.max(0, current.round.remaining - Math.floor((Date.now() - current.round.startedAt) / 1000)); return { ...current, round: { ...current.round, status: "paused", remaining, startedAt: undefined } }; });
  const resumeRound = () => update((current) => current.round ? { ...current, round: { ...current.round, status: "live", startedAt: Date.now() } } : current);
  const endRound = () => update((current) => current.round ? { ...current, completedRounds: current.completedRounds + (current.round.status === "ended" ? 0 : 1), round: { ...current.round, status: "ended", startedAt: undefined } } : current);
  const toggleLetter = (letter: string) => setLetters((current) => current.includes(letter) ? current.filter((item) => item !== letter) : [...current, letter]);
  return <div className="content fade-in"><div className="page-heading"><div><div className="eyebrow">Oyun masası / tur yönetimi</div><h1>Harfleri dağıt.</h1><p>Takımlar kendi harflerini görür. Aynı kelime, farklı hız; sonuçlar otomatik hesaplanır.</p></div>{round && <span className={`badge ${round.status === "live" ? "badge-live" : round.status === "ended" ? "badge-coral" : "badge-yellow"}`}><span style={{ width: 6, height: 6, borderRadius: "50%", background: "currentColor" }} /> {round.status === "live" ? "Canlı tur" : round.status === "paused" ? "Duraklatıldı" : round.status === "ended" ? "Tur bitti" : "Başlamaya hazır"}</span>}</div>
    {!round || round.status === "ended" ? <div className="split"><div className="card card-pad"><h3 className="section-title">{round?.status === "ended" ? "Yeni tur kur" : "Tur ayarları"}</h3><p>Harf havuzunu seç, süreyi belirle ve sınıfı başlat.</p><div className="field"><label>Süre (dakika)</label><select className="select" value={minutes} onChange={(event) => setMinutes(event.target.value)} data-testid="select-round-duration"><option value="1">1 dakika</option><option value="2">2 dakika</option><option value="3">3 dakika</option><option value="5">5 dakika</option></select></div><div className="field"><label>Harf havuzu · {letters.length} seçili</label><div className="letters">{alphabet.map((letter) => <button className={`letter-chip ${letters.includes(letter) ? "selected" : ""}`} onClick={() => toggleLetter(letter)} key={letter} data-testid={`button-select-letter-${letter}`}>{letter}</button>)}</div></div><button className="button button-coral" style={{ marginTop: 23 }} onClick={createRound} data-testid="button-create-round"><Settings2 size={15} /> {round ? "Yeni tur oluştur" : "Turu oluştur"}</button></div><Leaderboard state={state} /></div> : <LiveControl state={state} update={update} startRound={startRound} pauseRound={pauseRound} resumeRound={resumeRound} endRound={endRound} />}
  </div>;
}

function LiveControl({ state, update, startRound, pauseRound, resumeRound, endRound }: { state: AppState; update: (next: AppState | ((current: AppState) => AppState)) => void; startRound: () => void; pauseRound: () => void; resumeRound: () => void; endRound: () => void }) {
  const round = state.round!;
  const calculatedRemaining = round.status === "live" && round.startedAt ? Math.max(0, round.remaining - Math.floor((Date.now() - round.startedAt) / 1000)) : round.remaining;
  const submissions = Object.keys(round.submissions).length;
  return <div className="stack"><div className="card game-header"><div><div className="round-rail">Tur yönetimi · {submissions}/{state.teams.length} gönderdi</div><div className="timer" style={{ marginTop: 11 }} data-testid="text-teacher-timer">{formatTime(calculatedRemaining)}</div><div className="row-sub">{round.letters.join(" · ")} harfleri · {round.timeLimit / 60} dakika</div></div><div className="top-actions">{round.status === "setup" && <button className="button button-coral" onClick={startRound} data-testid="button-start-round"><Play size={15} /> Turu başlat</button>}{round.status === "live" && <button className="button button-yellow" onClick={pauseRound} data-testid="button-pause-round"><Pause size={15} /> Duraklat</button>}{round.status === "paused" && <button className="button button-coral" onClick={resumeRound} data-testid="button-resume-round"><Play size={15} /> Devam et</button>}{round.status !== "ended" && <button className="button button-danger button-small" onClick={endRound} data-testid="button-end-round"><Flag size={14} /> Turu bitir</button>}</div></div><div className="split"><div className="card card-pad"><h3 className="section-title">Takımların durumu</h3><p>Tur canlıyken gönderimler burada görünür.</p><div className="list">{state.teams.map((team) => { const submission = round.submissions[team.id]; return <div className="list-row" key={team.id} data-testid={`row-round-team-${team.id}`}><div className="team-line"><span className="team-dot" style={{ background: team.color }}>{initials(team.name)}</span><div className="row-main"><div className="row-title">{team.name}</div><div className="row-sub">{submission ? `${submission.correct} doğru · ${submission.elapsed} sn` : "Cevap bekleniyor"}</div></div></div>{submission ? <span className="badge badge-live">{submission.score} puan</span> : <span className="badge">Bekliyor</span>}</div>; })}</div></div><Leaderboard state={state} /></div></div>;
}

function Leaderboard({ state }: { state: AppState }) {
  const teams = [...state.teams].sort((a, b) => b.score - a.score);
  return <div className="card card-pad"><h3 className="section-title">All-time liderlik</h3><p>Takımların toplam performansı.</p>{teams.length ? <div className="list">{teams.map((team, index) => <div className="list-row" key={team.id}><div className="team-line"><span className="badge">{String(index + 1).padStart(2, "0")}</span><span className="row-title">{team.name}</span></div><span className="team-score">{team.score}</span></div>)}</div> : <div className="empty" style={{ marginTop: 18 }}><Trophy size={20} /><p>Skorlar ilk turdan sonra oluşur.</p></div>}</div>;
}

function GroupExperience({ state, team, update, logout, notify }: { state: AppState; team: Team; update: (next: AppState | ((current: AppState) => AppState)) => void; logout: () => void; notify: (message: string) => void }) {
  const round = state.round;
  if (!round) return <GroupWaiting team={team} logout={logout} message="Öğretmen henüz tur oluşturmadı." />;
  if (round.status === "setup") return <GroupWaiting team={team} logout={logout} message="Öğretmen harfleri hazırlıyor. Birazdan başlıyoruz." />;
  if (round.status === "live" || round.status === "paused") return <GroupPlay state={state} team={team} update={update} logout={logout} notify={notify} />;
  return <GroupResults state={state} team={team} logout={logout} />;
}

function GroupFrame({ team, children, logout }: { team: Team; children: ReactNode; logout: () => void }) {
  return <div className="app-shell"><div className="mobile-bar"><a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-group-brand"><span className="brand-mark">K</span><span className="brand-copy">kelime oyunu</span></a><button className="button button-ghost button-small" style={{ color: "hsl(var(--sidebar-foreground))", borderColor: "hsl(var(--sidebar-border))" }} onClick={logout} data-testid="button-group-logout-mobile">Çıkış</button></div><div className="app-grid"><aside className="sidebar"><a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-group-sidebar-brand"><span className="brand-mark">K</span><span className="brand-copy">kelime oyunu<small>oyuncu modu</small></span></a><div style={{ marginTop: "auto" }}><div className="team-line"><span className="team-dot" style={{ background: team.color }}>{initials(team.name)}</span><div><div style={{ fontWeight: 700, fontSize: 13 }}>{team.name}</div><div style={{ color: "hsl(var(--sidebar-foreground) / .55)", font: "10px var(--app-font-mono)", marginTop: 3 }}>KOD {team.code}</div></div></div><button className="nav-item" style={{ marginTop: 26 }} onClick={logout} data-testid="button-group-logout"><LogOut size={17} /><span>Oturumu kapat</span></button></div></aside><main className="main">{children}</main></div></div>;
}

function GroupWaiting({ team, logout, message }: { team: Team; logout: () => void; message: string }) {
  return <GroupFrame team={team} logout={logout}><div className="content" style={{ maxWidth: 780, margin: "0 auto" }}><div className="card card-pad fade-in" style={{ textAlign: "center", padding: "clamp(35px, 10vw, 90px) 25px" }}><span className="brand-mark" style={{ margin: "0 auto 28px", display: "grid" }}>K</span><div className="eyebrow">Takım hazır</div><h1 className="display" style={{ fontSize: "clamp(38px, 7vw, 68px)", margin: "12px 0" }}>{team.name}</h1><p style={{ color: "hsl(var(--muted-foreground))", fontSize: 14, lineHeight: 1.6 }}>{message}</p><div className="badge badge-yellow" style={{ marginTop: 22 }}><Clock3 size={13} /> Öğretmen ekranını bekliyoruz</div></div></div></GroupFrame>;
}

function GroupPlay({ state, team, update, logout, notify }: { state: AppState; team: Team; update: (next: AppState | ((current: AppState) => AppState)) => void; logout: () => void; notify: (message: string) => void }) {
  const round = state.round!;
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitted, setSubmitted] = useState(false);
  const letters = round.teamLetters[team.id] || round.letters;
  const words = state.words.filter((word) => letters.includes(word.letter));
  const remaining = round.status === "live" && round.startedAt ? Math.max(0, round.remaining - Math.floor((Date.now() - round.startedAt) / 1000)) : round.remaining;
  useEffect(() => { if (round.submissions[team.id]) { setAnswers(round.submissions[team.id].answers); setSubmitted(true); } }, [round.submissions, team.id]);
  const submit = () => {
    if (submitted) return;
    const elapsed = Math.max(1, round.timeLimit - remaining);
    const correct = words.filter((word) => normalize(answers[word.id] || "") === normalize(word.so)).length;
    const score = correct * 10 + Math.max(0, Math.round((round.timeLimit - elapsed) / 6));
    const submission: Submission = { score, elapsed, answers, correct, submittedAt: Date.now() };
    update((current) => current.round ? { ...current, teams: current.teams.map((item) => item.id === team.id ? { ...item, score: item.score + score } : item), round: { ...current.round, submissions: { ...current.round.submissions, [team.id]: submission } } } : current);
    setSubmitted(true); notify(`${score} puan aldınız.`); 
  };
  return <GroupFrame team={team} logout={logout}><header className="topbar"><div><span className="eyebrow">Canlı tur · takım oyunu</span><div style={{ fontSize: 14, fontWeight: 800, marginTop: 6 }}>{team.name}</div></div><div className={`timer ${remaining < 30 ? "warning" : ""}`} style={{ fontSize: 30 }} data-testid="text-group-timer">{formatTime(remaining)}</div></header><div className="content"><div className="page-heading"><div><div className="round-rail">Size gelen harfler</div><div className="letters" style={{ marginTop: 18 }}>{letters.map((letter) => <span className="letter-chip selected" key={letter} data-testid={`text-team-letter-${letter}`}>{letter}</span>)}</div><p>Türkçe kelimenin Somali karşılığını yaz. Hız bonusu için erken gönder.</p></div><span className={`badge ${submitted ? "badge-live" : round.status === "paused" ? "badge-yellow" : "badge-coral"}`}>{submitted ? "Gönderildi" : round.status === "paused" ? "Oyun duraklatıldı" : "Cevap zamanı"}</span></div>{submitted ? <div className="card card-pad fade-in" style={{ textAlign: "center", maxWidth: 620, margin: "30px auto" }}><Check size={32} style={{ color: "hsl(161 42% 42%)" }} /><h2 className="display" style={{ fontSize: 36, margin: "14px 0 7px" }}>Cevabınız alındı.</h2><p style={{ color: "hsl(var(--muted-foreground))", fontSize: 13 }}>Öğretmen turu bitirene kadar bekleyin. Sonuçlar tahtada açıklanacak.</p></div> : <><div className="answer-grid">{words.map((word) => <div className="answer-item" key={word.id}><div className="prompt">{word.tr}<span>{word.letter} harfi</span></div><input className="input" value={answers[word.id] || ""} disabled={round.status === "paused"} onChange={(event) => setAnswers((current) => ({ ...current, [word.id]: event.target.value }))} placeholder="Somalice karşılığı" data-testid={`input-answer-${word.id}`} /></div>)}</div>{!words.length && <div className="empty"><X size={22} /><p>Bu harfler için henüz kelime yok. Öğretmen yeni kelimeler ekleyebilir.</p></div>}<div style={{ display: "flex", justifyContent: "flex-end", marginTop: 22 }}><button className="button button-coral" disabled={round.status === "paused" || remaining <= 0} onClick={submit} data-testid="button-submit-answers"><Check size={15} /> Cevapları gönder</button></div></>}</div></GroupFrame>;
}

function GroupResults({ state, team, logout }: { state: AppState; team: Team; logout: () => void }) {
  const round = state.round!;
  const submission = round.submissions[team.id];
  const ranking = [...state.teams].sort((a, b) => b.score - a.score);
  const rank = ranking.findIndex((item) => item.id === team.id) + 1;
  return <GroupFrame team={team} logout={logout}><div className="content fade-in"><div className="page-heading"><div><div className="eyebrow">Tur tamamlandı</div><h1>Sonuçlar.</h1><p>Hızlı düşündünüz, takımca oynadınız. Öğretmen tahtasında genel sıralama hazır.</p></div><span className="badge badge-yellow"><Trophy size={13} /> {rank}. sıra</span></div><div className="split"><div className="card card-pad" style={{ textAlign: "center" }}><div className="eyebrow">Bu tur skorun</div><div className="display" style={{ fontSize: 78, lineHeight: 1, margin: "20px 0 8px" }} data-testid="text-group-score">{submission?.score || 0}</div><span className="badge badge-live">{submission?.correct || 0} doğru cevap · {submission?.elapsed || 0} saniye</span></div><div className="card card-pad"><h3 className="section-title">All-time liderlik</h3><p>Toplam puanlar.</p><div className="list">{ranking.map((item, index) => <div className="list-row" key={item.id} data-testid={`row-group-final-${item.id}`}><div className="team-line"><span className="badge">{index + 1}</span><span className="row-title">{item.name}</span></div><strong>{item.score}</strong></div>)}</div></div></div></div></GroupFrame>;
}

function PresentationView({ state, exit }: { state: AppState; exit: () => void }) {
  const round = state.round;
  const teams = [...state.teams].sort((a, b) => b.score - a.score);
  return <div className="presentation"><header className="topbar"><a className="brand" href="/" onClick={(event) => event.preventDefault()} data-testid="link-presentation-brand"><span className="brand-mark">K</span><span className="brand-copy">kelime oyunu<small>sunum modu</small></span></a><button className="button button-ghost button-small" style={{ color: "hsl(var(--sidebar-foreground))", borderColor: "hsl(var(--sidebar-border))" }} onClick={exit} data-testid="button-exit-presentation"><ArrowLeft size={14} /> Öğretmen masasına dön</button></header><div className="content fade-in">{round && round.status !== "ended" ? <><div className="page-heading"><div><div className="eyebrow">Sınıf canlı yayında</div><h1>Harfler havada.</h1><p className="muted-text">Takımlar cevaplarını gönderiyor. En hızlı doğru cevap, en yüksek tempo.</p></div><div className="timer" data-testid="text-presentation-timer">{formatTime(round.remaining)}</div></div><div className="split"><div className="card card-pad"><div className="round-rail">Bu turun harfleri</div><div className="letters">{round.letters.map((letter) => <span className="letter-chip selected" key={letter}>{letter}</span>)}</div></div><div className="card card-pad"><h3 className="section-title">Gönderimler</h3><div className="list">{state.teams.map((team) => <div className="list-row" key={team.id}><span className="row-title">{team.name}</span>{round.submissions[team.id] ? <span className="badge badge-live"><Check size={12} /> {round.submissions[team.id].score}</span> : <span className="badge">Bekliyor</span>}</div>)}</div></div></div></> : <><div style={{ textAlign: "center", padding: "5vh 0 1vh" }}><div className="eyebrow">Oyun tamamlandı</div><h1 className="display" style={{ fontSize: "clamp(54px, 10vw, 110px)", margin: "14px 0" }}>Alkışlar.</h1><p className="muted-text">Bugünün kelimeleri, yarının hatırası.</p></div><div className="podium">{teams.slice(0, 3).map((team, index) => <div className="podium-item" key={team.id}><div className="podium-block"><span className="rank">{index + 1}</span></div><div className="podium-name">{team.name}</div><div className="podium-score">{team.score} puan</div></div>)}</div></>}</div></div>;
}

export default App;