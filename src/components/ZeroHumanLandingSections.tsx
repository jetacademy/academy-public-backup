import Image from "next/image";
import Icon, { type IconName } from "@/components/Icon";
import OfferTimer from "@/components/OfferTimer";
import ZhcTicketButton from "@/components/ZhcTicketButton";
import { rupiah } from "@/lib/format";
import { BRAND_ICONS, type BrandSlug } from "@/lib/brand-icons";

/* Landing khusus /program/zero-human-company. Harga, jadwal & kuota dihitung di
   page.tsx dari batch aktif (DB) lalu dioper ke sini — jangan hardcode angka. */

export type ZhcOffer = {
  onlinePrice: number;
  onlinePriceOld: number | null;
  isOnlineEb: boolean;
  offlinePrice: number;
  offlinePriceOld: number | null;
  isOfflineEb: boolean;
  isOfflineSoldOut: boolean;
  scheduleOnline: string;
  scheduleOffline: string;
  offlineVenue: string;
  sessionAt: string; // ISO jadwal sesi online terdekat
  mentorName: string;
};

const DASH_AGENTS: { icon: IconName; t: string; s: string }[] = [
  { icon: "chart", t: "Marketing", s: "Riset & strategi" },
  { icon: "file-text", t: "Content", s: "Gambar & posting IG" },
  { icon: "list", t: "Reporting", s: "Rekap & insight" },
  { icon: "monitor", t: "Developer", s: "Tools & website" },
  { icon: "chat", t: "CS", s: "Pertanyaan masuk" },
  { icon: "users", t: "Sales", s: "Prospek & follow-up" },
];

const AGENTS: { icon: IconName; image: string; title: string; subtitle: string; desc: string; example: string; tags: string[] }[] = [
  {
    icon: "chat",
    image: "/zhc-agents/cs-agent.webp",
    title: "Customer Service Agent",
    subtitle: "Melayani Customer 24 Jam",
    desc: "Melayani customer 24 jam nonstop — menjawab pertanyaan pelanggan dari knowledge base, menangani FAQ, dan memfilter chat masuk secara otomatis.",
    example: "“Jawab pertanyaan produk & jam operasional dari FAQ 24 jam, eskalasi komplain ke WA saya.”",
    tags: ["Layanan 24/7", "Customer Support", "Filter Chat"],
  },
  {
    icon: "users",
    image: "/zhc-agents/sales-agent.webp",
    title: "Sales Agent",
    subtitle: "Cari Prospek Email & WA Terus-Menerus",
    desc: "Mencari prospek potensial dan mengirim penawaran via Email maupun WhatsApp setiap hari secara terus-menerus hingga siap closing.",
    example: "“Cari prospek baru, kirim penawaran via email & WA, lalu laporkan yang siap closing.”",
    tags: ["Prospek Harian", "Email & WhatsApp", "Follow-up Otomatis"],
  },
  {
    icon: "file-text",
    image: "/zhc-agents/content-agent.webp",
    title: "Content Agent",
    subtitle: "Kelola IG, FB, TikTok & X Otomatis",
    desc: "Mengelola IG, FB, TikTok, dan X — membalas DM & komentar, serta memproduksi gambar dan video sosial media terus-menerus secara otomatis.",
    example: "“Buat & jadwalkan konten gambar/video untuk IG, TikTok, FB, dan X lalu balas DM & komentar masuk.”",
    tags: ["IG · FB · TikTok · X", "Balas DM & Komen", "Gambar & Video"],
  },
  {
    icon: "chart",
    image: "/zhc-agents/marketing-agent.webp",
    title: "Marketing Agent",
    subtitle: "Kelola Google Ads & Meta Ads",
    desc: "Mengelola Google Ads, Meta Ads, riset kompetitor, analisis tren pasar, dan berbagai tools marketing lain agar budget iklan lebih efisien.",
    example: "“Audit performa Google Ads & Meta Ads minggu ini, hentikan iklan boncos, dan usulkan strategi promo.”",
    tags: ["Google Ads", "Meta Ads", "Tools Marketing"],
  },
  {
    icon: "monitor",
    image: "/zhc-agents/developer-agent.webp",
    title: "Developer Agent",
    subtitle: "Seperti Punya Programmer Pribadi",
    desc: "Seperti punya programmer pribadi — ciptakan puluhan website, landing page, dan aplikasi bisnis sendiri lengkap dengan integrasi & maintenance.",
    example: "“Bangun website katalog & aplikasi pencatatan order internal yang langsung terhubung ke database.”",
    tags: ["Puluhan Web & App", "Programmer Pribadi", "Integrasi Sistem"],
  },
  {
    icon: "list",
    image: "/zhc-agents/report-agent.webp",
    title: "Report / Admin Agent",
    subtitle: "Dokumen, Proposal & Invoice Otomatis",
    desc: "Mengelola dokumen bisnis, surat penawaran, proposal kerja sama, rekap spreadsheet, hingga invoice secara cepat dan otomatis.",
    example: "“Buat draft penawaran, proposal kerja sama, dan invoice klien lalu kirim rekap mingguannya ke WA.”",
    tags: ["Penawaran & Proposal", "Invoice Otomatis", "Rekap Dokumen"],
  },
];

const PAINS = [
  { icon: "image" as IconName, b: "Konten media sosial tertunda", t: "karena kehabisan waktu untuk membuat materi dan caption setiap hari." },
  { icon: "chart" as IconName, b: "Evaluasi iklan & riset tertahan", t: "saat Anda harus mengurus operasional harian yang tidak ada habisnya." },
  { icon: "file-text" as IconName, b: "Administrasi & dokumen menumpuk", t: "seperti rekap data, pembuatan invoice, dan penawaran ke prospek." },
  { icon: "users" as IconName, b: "Follow-up leads sering terlewat", t: "padahal calon pelanggan butuh respons cepat sebelum berpaling ke kompetitor." },
];

const STEPS = [
  { hour: "JAM PERTAMA", title: "Build.", desc: "Membangun fondasi, identitas, dan instruksi kerja AI Agent pertama Anda.", items: ["Instalasi & konfigurasi dasar", "Penyusunan role, SOP, dan batas tugas", "Praktik membuat agent pertama"] },
  { hour: "JAM KEDUA", title: "Connect.", desc: "Menghubungkan agent ke aplikasi bisnis, data, dan tools sehari-hari.", items: ["Koneksi WhatsApp, IG, & Google Workspace", "Akses data bisnis & template dokumen", "Simulasi tugas bisnis nyata"] },
  { hour: "JAM KETIGA", title: "Run.", desc: "Mengaktifkan koordinasi 6 peran AI dan mengevaluasi hasil kerja langsung.", items: ["Konfigurasi 6 peran AI karyawan", "Uji coba eksekusi tugas langsung di laptop", "Evaluasi output & rencana operasional"] },
];

const TOOL_GROUPS: { icon: IconName; title: string; desc: string; tools: { slug?: BrandSlug; icon?: IconName; name: string }[] }[] = [
  {
    icon: "chat", title: "Chat & Customer Service", desc: "Balas pelanggan, kirim penawaran, dan follow-up.",
    tools: [{ slug: "whatsapp", name: "WhatsApp" }, { slug: "telegram", name: "Telegram" }, { slug: "messenger", name: "Messenger" }, { slug: "discord", name: "Discord" }, { slug: "gmail", name: "Gmail" }, { slug: "zoom", name: "Zoom" }],
  },
  {
    icon: "image", title: "Sosial Media", desc: "Buat konten, posting, dan pantau engagement.",
    tools: [{ slug: "instagram", name: "Instagram" }, { slug: "facebook", name: "Facebook" }, { slug: "tiktok", name: "TikTok" }, { slug: "youtube", name: "YouTube" }, { slug: "x", name: "X (Twitter)" }, { slug: "threads", name: "Threads" }],
  },
  {
    icon: "chart", title: "Marketing & Penjualan", desc: "Iklan, analitik, CRM, dan marketplace.",
    tools: [{ slug: "meta", name: "Meta Ads" }, { slug: "googleads", name: "Google Ads" }, { slug: "googleanalytics", name: "Analytics" }, { slug: "googlemaps", name: "Google Maps" }, { slug: "hubspot", name: "HubSpot CRM" }, { slug: "shopee", name: "Shopee" }],
  },
  {
    icon: "file-text", title: "Dokumen & Kolaborasi", desc: "Proposal, invoice, laporan, dan jadwal kerja.",
    tools: [{ slug: "googledocs", name: "Google Docs" }, { slug: "googlesheets", name: "Google Sheets" }, { slug: "googledrive", name: "Google Drive" }, { slug: "googlecalendar", name: "Calendar" }, { slug: "notion", name: "Notion" }, { slug: "trello", name: "Trello" }],
  },
  {
    icon: "monitor", title: "Web, Aplikasi & Otomasi", desc: "Browsing, website, pembayaran, dan workflow.",
    tools: [{ slug: "googlechrome", name: "Browser" }, { slug: "wordpress", name: "WordPress" }, { slug: "shopify", name: "Shopify" }, { slug: "github", name: "GitHub" }, { slug: "supabase", name: "Database" }, { slug: "xendit", name: "Xendit" }, { slug: "n8n", name: "n8n" }, { slug: "zapier", name: "Zapier" }, { slug: "airtable", name: "Airtable" }, { icon: "settings", name: "API & Webhook" }],
  },
];

const CHAT_COMMANDS = [
  { to: "@Content", msg: "Buat & posting 3 konten IG promo akhir bulan." },
  { to: "@Sales", msg: "Follow-up semua leads hari ini, kabari yang siap deal." },
  { to: "@Marketing", msg: "Cek harga kompetitor, usulkan promo minggu depan." },
  { to: "@Reporting", msg: "Kirim rekap penjualan bulan ini dalam Excel." },
];

const MORE_ROLES = ["HRD & Rekrutmen", "Finance & Pajak", "Admin Gudang", "Customer Success", "Riset Produk", "Legal & Kontrak", "Asisten Pribadi"];

function BrandLogo({ slug }: { slug: BrandSlug }) {
  const b = BRAND_ICONS[slug];
  return (
    <svg viewBox="0 0 24 24" width={22} height={22} role="img" aria-label={b.title} style={{ color: b.hex }}>
      <path d={b.path} fill="currentColor" />
    </svg>
  );
}

const FITS: { icon: IconName; t: string; d: string }[] = [
  { icon: "rocket", t: "Owner & UMKM", d: "Bantu operasional, follow-up pelanggan, konten, dan administrasi tanpa mengerjakan semuanya sendiri." },
  { icon: "zap", t: "Founder & Startup", d: "Percepat riset, pengembangan produk, pemasaran, dan dokumentasi dengan tim yang ramping." },
  { icon: "chart", t: "Marketer & Sales", d: "Eksplorasi analisis kampanye, prospek, strategi harga, dan persiapan penawaran." },
  { icon: "user", t: "Profesional & Freelancer", d: "Ringankan tugas dokumen, proposal, pembuatan konten, riset, dan pengelolaan proyek." },
];

const VALUE_SKILLS: { icon: IconName; title: string; desc: string }[] = [
  {
    icon: "monitor",
    title: "Membuat Website & Aplikasi Sendiri",
    desc: "Seperti punya programmer pribadi — ciptakan puluhan web, landing page, dan aplikasi bisnis tanpa wajib coding.",
  },
  {
    icon: "chat",
    title: "Membuat CS Bot 24 Jam",
    desc: "Bot Customer Service otomatis yang menjawab pelanggan nonstop dari knowledge base & memfilter chat masuk.",
  },
  {
    icon: "users",
    title: "Membuat Sales Agent Pencari Pelanggan",
    desc: "Agent sales yang mencari prospek sendiri & mengirim penawaran via Email dan WhatsApp setiap hari terus-menerus.",
  },
  {
    icon: "file-text",
    title: "Membuat Content Agent Sosmed Otomatis",
    desc: "Kelola IG, FB, TikTok & X otomatis — bikin gambar/video konten, auto-posting, hingga balas DM & komentar.",
  },
  {
    icon: "chart",
    title: "Membuat Marketing Agent Google & Meta Ads",
    desc: "Kelola Google Ads, Meta Ads, riset kompetitor, dan tools marketing lain agar performa iklan lebih tajam.",
  },
  {
    icon: "list",
    title: "Membuat Report & Admin Agent Otomatis",
    desc: "Otomatisasi pembuatan dokumen, penawaran, proposal kerja sama, rekap data, dan invoice dalam hitungan detik.",
  },
];

const PRACTICE_PHOTOS = [
  {
    src: "/zhc-gallery/agentic-ai-class.webp",
    tag: "Materi Agentic AI",
    title: "Bedah Arsitektur AI Agent secara Jelas & Terstruktur",
    desc: "Memahami bagaimana LLM, Memory, Skills, Gateway, Toolset, dan Workflow bekerja bersama menjalankan tugas bisnis.",
  },
  {
    src: "/zhc-gallery/orchestrate-20-ai.webp",
    tag: "Praktik Langsung",
    title: "1 Orang Mengorkestrasi Banyak AI di Laptop Sendiri",
    desc: "Peserta tidak sekadar menonton slide — langsung membuka laptop dan membangun sistem kerja AI langkah demi langkah.",
  },
];

const TRACK_RECORD_PHOTOS = [
  {
    src: "/zhc-gallery/ma-ballroom.webp",
    place: "Mahkamah Agung RI · Ayana Midplaza Jakarta",
    caption: "Pelatihan Badan Litbang Diklat Hukum & Peradilan",
    featured: true,
  },
  {
    src: "/zhc-gallery/ma-laptop-practice.webp",
    place: "Mahkamah Agung Corporate University",
    caption: "Rapat Kerja Widyaiswara — praktik langsung dengan laptop",
  },
  {
    src: "/zhc-gallery/bakrie-session.webp",
    place: "Universitas Bakrie · Jakarta",
    caption: "Sesi pemaparan & diskusi transformasi digital",
  },
  {
    src: "/zhc-gallery/stage-demo.webp",
    place: "Demo Sistem & Aplikasi Nasional",
    caption: "Presentasi arsitektur & implementasi sistem digital",
  },
  {
    src: "/zhc-gallery/ballroom-wide.webp",
    place: "Workshop Instansi & Korporasi",
    caption: "Pendampingan implementasi teknologi skala organisasi",
  },
];

/* ---------------- HERO ---------------- */
/* CTA kecil berulang di sela section — semua mengarah ke satu tujuan: #harga. */
function InlineCta({ text, offer }: { text: string; offer: ZhcOffer }) {
  return (
    <div className="zhc-inline-cta">
      <span>{text}</span>
      <a href="#harga" className="btn btn-purple">Daftar — {rupiah(Math.min(offer.onlinePrice, offer.offlinePrice))} <Icon name="arrowRight" size={16} /></a>
    </div>
  );
}

export function ZeroHumanHero({ offer, cover }: { offer: ZhcOffer; cover?: { src: string; alt: string } | null }) {
  const startPrice = Math.min(offer.onlinePrice, offer.offlinePrice);
  return (
    <section className="hero">
      <div className="container">
        <div className="prg-hero-wrap zhc-hero">
          <div className="prg-hero-content">
            <div className="zhc-availability"><i /> Pendaftaran workshop dibuka</div>
            <div className="zhc-hero-kicker">Zero Human Company — Hermes AI Agent</div>
            <h1 className="prg-hero-h1 zhc-hero-h1">
              Bangun sendiri <span className="zhc-accent">6 karyawan AI</span><br /> yang siap kerja 24 jam.
            </h1>
            <p className="prg-hero-desc zhc-hero-desc">
              Bayangkan AI yang <strong>membuat feed IG sampai mempostingnya, riset kompetitor, menganalisis iklan, mencari prospek, hingga menyiapkan invoice.</strong> Bukan sekadar menjawab chat — tapi mengerjakan tugas bisnis nyata.
            </p>
            <div className="zhc-hero-actions" data-sticky-hide>
              <a href="#harga" className="btn btn-lime">Daftar Workshop — Mulai {rupiah(startPrice)} <Icon name="arrowRight" size={18} /></a>
              <a href="#demo" className="btn zhc-btn-ghost"><Icon name="play" size={16} /> Lihat Demo Nyatanya</a>
            </div>
            <div className="zhc-hero-meta">
              <span><Icon name="check" size={14} /> Praktik 3 jam</span>
              <span><Icon name="check" size={14} /> Tanpa wajib bisa coding</span>
              <span><Icon name="check" size={14} /> Mulai {rupiah(startPrice)}</span>
              <span><Icon name="calendar" size={14} /> Online {offer.scheduleOnline}</span>
            </div>
          </div>

          {cover ? (
            <div className="prg-hero-visual">
              <div className="prg-hero-image-panel prg-hero-image-panel-dynamic">
                <Image src={cover.src} alt={cover.alt} width={600} height={400} className="prg-hero-image-dynamic" priority />
              </div>
            </div>
          ) : (
            <div className="prg-hero-visual zhc-hero-visual" aria-label="Visualisasi ilustratif dashboard enam AI Agent">
              <div className="zhc-dash">
                <div className="zhc-dash-bar">
                  <span className="zhc-lights"><i /><i /><i /></span>
                  <span>HERMES / BUSINESS CONTROL CENTER</span>
                  <span className="zhc-live-dot" />
                </div>
                <div className="zhc-dash-body">
                  <div className="zhc-dash-label">Perintah dari pemilik bisnis</div>
                  <div className="zhc-dash-task">
                    “Bantu susun strategi marketing minggu ini, buat & posting konten IG, analisis kompetitor dan siapkan laporannya.”
                  </div>
                  <div className="zhc-agent-pills">
                    {DASH_AGENTS.map((a) => (
                      <div key={a.t} className="zhc-agent-pill">
                        <span className="ic"><Icon name={a.icon} size={15} /></span>
                        <span>{a.t}<small>{a.s}</small></span>
                      </div>
                    ))}
                  </div>
                  <div className="zhc-dash-out"><Icon name="check" size={15} /> Satu pemilik bisnis → koordinasi 6 AI Agent</div>
                </div>
              </div>
              <div className="zhc-float-card"><Icon name="zap" size={14} /> AI WORKFORCE<span>Satu pemilik bisnis. Enam peran AI.</span></div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

/* ---------------- BODY ---------------- */
export default function ZeroHumanLandingSections({ offer }: { offer: ZhcOffer }) {
  return (
    <div className="zhc">
      {/* Strip kepercayaan */}
      <section className="section">
        <div className="container">
          <div className="zhc-strip">
            <div className="zhc-strip-item"><Icon name="user" size={18} /> Dipandu langkah demi langkah</div>
            <div className="zhc-strip-item"><Icon name="settings" size={18} /> Praktik dengan Hermes Agent</div>
            <div className="zhc-strip-item"><Icon name="video" size={18} /> Rekaman & modul lengkap</div>
            <div className="zhc-strip-item"><Icon name="award" size={18} /> E-sertifikat resmi</div>
          </div>
        </div>
      </section>

      {/* 1. Video Demo (Bukti Nyata Di Awal) */}
      <section className="section zhc-sec" id="demo">
        <div className="container">
          <div className="zhc-dark">
            <span className="kicker zhc-kicker-dark">Bukan hanya janji</span>
            <h2>Lihat bagaimana <span className="zhc-accent">AI bekerja.</span></h2>
            <p className="lead">Saksikan konsep operasional agent dan virtual office Jetschool — enam AI Agent berkoordinasi mengerjakan operasional bisnis nyata.</p>
            <p className="zhc-swipe-hint zhc-swipe-hint-dark">Geser untuk video berikutnya →</p>
            <div className="zhc-video-grid">
              <div className="zhc-video-card">
                <div className="zhc-video-frame">
                  <iframe
                    loading="lazy"
                    title="Video Zero Human Company: karyawan AI bekerja"
                    src="https://iframe.mediadelivery.net/embed/707807/cce98f15-2759-416f-b495-ae04a6d65c12?autoplay=false&loop=false&muted=false&preload=true&responsive=true"
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="zhc-video-cap">
                  <b>Zero Human Company — AI dalam operasional bisnis</b>
                  <p>Demo visual bagaimana pekerjaan bisnis didelegasikan dan dikerjakan AI Agent.</p>
                </div>
              </div>
              <div className="zhc-video-card">
                <div className="zhc-video-frame">
                  <iframe
                    loading="lazy"
                    title="Jetschool Headquarter — 6 AI Agent"
                    src="https://iframe.mediadelivery.net/embed/707807/b6008d09-5591-4c47-904c-33defcc75687?autoplay=false&loop=false&muted=false&preload=true&responsive=true"
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <div className="zhc-video-cap">
                  <b>Jetschool Headquarter — 6 AI Agent</b>
                  <p>Visualisasi enam peran dan koordinasi pekerjaan dalam kantor virtual.</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Masalah & Solusi Ringkas */}
      <section className="section zhc-sec" id="masalah">
        <div className="container">
          <div className="bento zhc-pain">
            <div>
              <span className="kicker o">Tantangan Pemilik Bisnis</span>
              <h2>Bisnis terus jalan. Tapi <span className="zhc-muted">semua masih Anda kerjakan sendiri?</span></h2>
              <p className="lead zhc-lead-gap">
                Bukan karena kekurangan ide, tapi waktu Anda habis terkuras untuk urusan operasional rutin yang berulang setiap hari.
              </p>
              <a href="#tim-ai" className="btn btn-purple">Kenali 6 Karyawan AI Anda <Icon name="arrowRight" size={16} /></a>
            </div>
            <div>
              <div className="zhc-pain-list">
                {PAINS.map((p) => (
                  <div key={p.b} className="zhc-pain-item">
                    <span className="ic"><Icon name={p.icon} size={17} /></span>
                    <p><b>{p.b}</b> {p.t}</p>
                  </div>
                ))}
              </div>
              <div className="zhc-pain-answer">
                Solusinya: Delegasikan tugas rutin ke tim AI dengan instruksi jelas dan kontrol penuh di tangan Anda. ↓
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. 6 Karyawan AI */}
      <section className="section zhc-sec" id="tim-ai">
        <div className="container">
          <div className="section-head center">
            <span className="kicker o">Satu owner. Enam peran AI.</span>
            <h2>Kenalan dengan <span className="hero-h1-accent">6 karyawan AI</span> Anda.</h2>
            <p className="lead">Setiap agent memiliki spesialisasi dan SOP sendiri. Anda memegang kemudi strategis, AI mengeksekusi tugasnya.</p>
          </div>
          <p className="zhc-swipe-hint">Geser untuk lihat ke-6 agent →</p>
          <div className="zhc-agent-grid">
            {AGENTS.map((a, i) => (
              <article key={a.title} className="zhc-agent-card">
                <div className="zhc-agent-media">
                  <Image
                    src={a.image}
                    alt={`${a.title} — ${a.subtitle}`}
                    width={800}
                    height={450}
                    sizes="(max-width: 768px) 85vw, (max-width: 1100px) 46vw, 32vw"
                  />
                  <span className="zhc-agent-badge">AGENT / 0{i + 1}</span>
                </div>
                <div className="zhc-agent-body">
                  <div className="zhc-agent-head">
                    <span className="zhc-agent-icon"><Icon name={a.icon} size={18} /></span>
                    <div>
                      <h3>{a.title}</h3>
                      <span className="zhc-agent-sub">{a.subtitle}</span>
                    </div>
                  </div>
                  <p>{a.desc}</p>
                  <div className="zhc-agent-example">
                    <span>Contoh Instruksi:</span>
                    {a.example}
                  </div>
                  <div className="zhc-tags">{a.tags.map((t) => <span key={t}>{t}</span>)}</div>
                </div>
              </article>
            ))}
          </div>

          <InlineCta offer={offer} text="Siap punya 6 karyawan AI ini? Kursi workshop terbatas." />
          <p className="zhc-note center">*Integrasi aplikasi menggunakan akun dan izin resmi masing-masing platform.</p>
        </div>
      </section>

      {/* 4. Kendali dari WhatsApp & Telegram */}
      <section className="section zhc-sec" id="kendali">
        <div className="container">
          <div className="bento zhc-control">
            <div>
              <span className="kicker o">Cukup dari HP Anda</span>
              <h2>Kendalikan seluruh AI lewat <span className="zhc-wa">WhatsApp</span> & <span className="zhc-tg">Telegram.</span></h2>
              <p className="lead zhc-lead-gap">Tidak perlu membuka software rumit. Kirim perintah lewat chat seperti ke asisten pribadi — agent memproses tugas dan melaporkan hasilnya langsung ke chat Anda.</p>
              <div className="zhc-cmds">
                {CHAT_COMMANDS.map((c) => (
                  <div key={c.to} className="zhc-cmd">
                    <span className="zhc-cmd-to">{c.to}</span>
                    <span className="zhc-cmd-msg">{c.msg}</span>
                  </div>
                ))}
              </div>
              <div className="zhc-control-apps">
                <span><BrandLogo slug="whatsapp" /> WhatsApp</span>
                <span><BrandLogo slug="telegram" /> Telegram</span>
              </div>
            </div>
            <div className="zhc-phone">
              <Image
                src="/zhc-whatsapp-demo.webp"
                alt="Contoh chat WhatsApp: owner memberi perintah, Sales Agent menjalankan follow-up leads dan mengirim laporan"
                width={864}
                height={1821}
                sizes="(max-width: 900px) 70vw, 340px"
              />
            </div>
          </div>
        </div>
      </section>

      {/* 5. Ekosistem tools */}
      <section className="section zhc-sec" id="integrasi">
        <div className="container">
          <div className="section-head center">
            <span className="kicker o">Terhubung ke tools Anda</span>
            <h2>Semua agent terhubung ke <span className="hero-h1-accent">aplikasi yang sudah Anda pakai.</span></h2>
            <p className="lead">WhatsApp, Instagram, Meta Ads, Google Workspace, hingga marketplace — berjalan selaras tanpa perlu pindah ekosistem.</p>
          </div>
          <div className="zhc-logo-row">
            {TOOL_GROUPS.flatMap((g) => g.tools).map((t) => (
              <span key={t.name} className="zhc-logo-chip">
                {t.slug ? <BrandLogo slug={t.slug} /> : <Icon name={t.icon ?? "settings"} size={16} />}
                {t.name}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* 6. Kurikulum Praktik 3 Jam */}
      <section className="section zhc-sec" id="kurikulum">
        <div className="container">
          <div className="section-head center">
            <span className="kicker">Workshop 3 jam • Langsung praktik</span>
            <h2>Bukan seminar teori.<br /><span className="hero-h1-accent">Anda membangunnya sendiri.</span></h2>
            <p className="lead">Struktur materi Build → Connect → Run agar Anda langsung membawa pulang sistem kerja AI siap pakai.</p>
          </div>
          <div className="zhc-steps">
            {STEPS.map((s, i) => (
              <div key={s.title} className={i === STEPS.length - 1 ? "zhc-step is-final" : "zhc-step"}>
                <div className="zhc-step-big">0{i + 1}</div>
                <div className="zhc-step-hour">{s.hour}</div>
                <h3>{s.title}</h3>
                <p>{s.desc}</p>
                <ul>{s.items.map((it) => <li key={it}>{it}</li>)}</ul>
              </div>
            ))}
          </div>
          <div className="zhc-practice-grid">
            {PRACTICE_PHOTOS.map((p) => (
              <figure key={p.src} className="zhc-practice-card">
                <div className="zhc-practice-img">
                  <Image
                    src={p.src}
                    alt={p.title}
                    width={1000}
                    height={668}
                    sizes="(max-width: 768px) 95vw, 48vw"
                  />
                  <span>{p.tag}</span>
                </div>
                <figcaption>
                  <b>{p.title}</b>
                  <p>{p.desc}</p>
                </figcaption>
              </figure>
            ))}
          </div>
          <div className="zhc-truth">
            <Icon name="alert-triangle" size={18} />
            <span><strong>Target praktik:</strong> Peserta memahami konfigurasi 6 peran AI dan menjajal alur kerjanya langsung pada perangkat masing-masing. Integrasi platform eksternal diajarkan langkah demi langkah.</span>
          </div>
          <InlineCta offer={offer} text="3 jam praktik, pulang bawa sistem AI sendiri." />
        </div>
      </section>

      {/* 7. Untuk siapa */}
      <section className="section zhc-sec" id="untuk-siapa">
        <div className="container">
          <div className="section-head center">
            <span className="kicker">Siapa yang paling terbantu?</span>
            <h2>Bukan hanya untuk <span className="acc-o">orang IT.</span></h2>
            <p className="lead">Siapa saja yang memiliki alur kerja bisnis repetitif dan ingin mempercepat eksekusi tanpa menambah beban kerja.</p>
          </div>
          <div className="zhc-fit-grid">
            {FITS.map((f, i) => (
              <div key={f.t} className="zhc-fit-card">
                <span className={`dot-btn ${i % 2 === 0 ? "dot-p" : "dot-o"}`}><Icon name={f.icon} size={18} /></span>
                <h3>{f.t}</h3>
                <p>{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 7b. Rekam Jejak & Dokumentasi Pelatihan */}
      <section className="section zhc-sec" id="dokumentasi">
        <div className="container">
          <div className="section-head center">
            <span className="kicker o">Rekam jejak nyata</span>
            <h2>Dipercaya melatih <span className="hero-h1-accent">instansi, kampus &amp; korporasi.</span></h2>
            <p className="lead">Bukan sekadar teori di media sosial — materi disampaikan oleh praktisi yang berpengalaman mengisi pelatihan langsung di berbagai lembaga nasional.</p>
          </div>
          <p className="zhc-swipe-hint">Geser untuk melihat dokumentasi lainnya →</p>
          <div className="zhc-gallery-bento">
            {TRACK_RECORD_PHOTOS.map((g) => (
              <figure key={g.src} className={`zhc-gal-item${g.featured ? " is-featured" : ""}`}>
                <Image
                  src={g.src}
                  alt={`${g.place} — ${g.caption}`}
                  width={1000}
                  height={680}
                  sizes={g.featured ? "(max-width: 900px) 85vw, 44vw" : "(max-width: 900px) 85vw, 28vw"}
                />
                <figcaption>
                  <b>{g.place}</b>
                  <span>{g.caption}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Pilihan Kelas & Investasi */}
      <section className="section zhc-sec" id="harga" data-sticky-hide>
        <div className="container">
          <div className="section-head center">
            <span className="kicker o">Langkah 1 · Pilih tiket</span>
            <h2>Mulai bangun tim AI<br />dari <span className="hero-h1-accent">{rupiah(Math.min(offer.onlinePrice, offer.offlinePrice))}.</span></h2>
            <p className="lead">Sekali bayar — ini kemampuan konkret yang langsung Anda bawa pulang sesuai 6 AI Agent.</p>
          </div>

          <div className="zhc-value-box">
            <div className="zhc-value-head">
              <span className="zhc-value-pill">YANG ANDA DAPATKAN</span>
              <h3>Dengan {rupiah(Math.min(offer.onlinePrice, offer.offlinePrice))}, Anda pulang membawa 6 kemampuan ini:</h3>
            </div>
            <div className="zhc-value-grid">
              {VALUE_SKILLS.map((s) => (
                <div key={s.title} className="zhc-value-item">
                  <span className="zhc-value-ic"><Icon name={s.icon} size={18} /></span>
                  <div>
                    <b>{s.title}</b>
                    <p>{s.desc}</p>
                  </div>
                </div>
              ))}
            </div>
            <div className="zhc-value-bonus">
              <span><Icon name="check" size={14} /> Rekaman sesi selamanya</span>
              <span><Icon name="check" size={14} /> Modul panduan step-by-step</span>
              <span><Icon name="check" size={14} /> Grup komunitas alumni</span>
              <span><Icon name="check" size={14} /> e-Sertifikat resmi</span>
            </div>
          </div>

          <div className="zhc-timer">
            <OfferTimer target={offer.sessionAt} note="Sesi online dimulai dalam" />
          </div>
          <div className="zhc-pricing">
            <article className="zhc-price featured">
              <div className="zhc-ribbon">{offer.isOnlineEb ? "EARLY BIRD" : "PALING POPULER"}</div>
              <div className="zhc-price-type">Live Zoom · Online</div>
              <h3>Zero Human Company — Online</h3>
              <p>Praktik bersama mentor dari mana saja menggunakan laptop sendiri.</p>
              <div className="zhc-price-fig">
                <strong>{rupiah(offer.onlinePrice)}</strong>
                {offer.onlinePriceOld && <del>{rupiah(offer.onlinePriceOld)}</del>}
              </div>
              {!offer.isOnlineEb && <div className="zhc-price-tag">Harga normal</div>}
              <div className="zhc-price-date"><Icon name="calendar" size={15} /> {offer.scheduleOnline}</div>
              <ul className="zhc-ticks">
                <li>Workshop live interaktif 3 jam</li>
                <li>Panduan konfigurasi 6 AI Agent siap pakai</li>
                <li>Rekaman video sesi & modul pembelajaran</li>
                <li>Akses grup komunitas alumni & e-sertifikat</li>
              </ul>
              <ZhcTicketButton ticket="ONLINE" className="btn btn-purple btn-block">Pilih Online — {rupiah(offer.onlinePrice)} <Icon name="arrowRight" size={16} /></ZhcTicketButton>
              <p className="zhc-price-note">Lanjut isi data &amp; bayar — sekitar 1 menit.</p>
            </article>

            <article className="zhc-price">
              <div className="zhc-offline-photo">
                <Image
                  src="/zhc-offline-workshop.webp"
                  alt="Suasana Workshop Offline Zero Human Company — Hermes AI Agent bersama mentor"
                  width={1024}
                  height={682}
                  sizes="(max-width: 900px) 95vw, 480px"
                />
                <span>Dokumentasi sesi tatap muka langsung</span>
              </div>
              <div className="zhc-price-type">Tatap muka · Offline (4 Jam)</div>
              <h3>Zero Human Company — Offline</h3>
              <p>Belajar tatap muka intensif dan bimbingan langsung di laptop Anda sampai agent siap jalan.</p>
              <div className="zhc-price-fig">
                <strong>{rupiah(offer.offlinePrice)}</strong>
                {offer.offlinePriceOld && <del>{rupiah(offer.offlinePriceOld)}</del>}
              </div>
              {offer.isOfflineSoldOut
                ? <div className="zhc-price-tag is-out">Kursi offline penuh</div>
                : !offer.isOfflineEb && <div className="zhc-price-tag">Harga normal</div>}
              <div className="zhc-price-date"><Icon name="calendar" size={15} /> {offer.scheduleOffline}</div>
              <ul className="zhc-ticks">
                <li>Workshop tatap muka intensif 4 jam &amp; praktik langsung</li>
                <li>Lokasi: {offer.offlineVenue}</li>
                <li>Bimbingan langsung konfigurasi 6 AI Agent di laptop Anda</li>
                <li>Networking pemilik bisnis, materi, rekaman, e-sertifikat &amp; grup alumni</li>
              </ul>
              <ZhcTicketButton ticket={offer.isOfflineSoldOut ? "ONLINE" : "OFFLINE"} className="btn btn-line btn-block">{offer.isOfflineSoldOut ? "Penuh — Pilih Online Saja" : `Pilih Tatap Muka — ${rupiah(offer.offlinePrice)}`} <Icon name="arrowRight" size={16} /></ZhcTicketButton>
              <p className="zhc-price-note">{offer.isOfflineSoldOut ? "Kursi tatap muka batch ini sudah habis." : "Lanjut isi data & bayar — sekitar 1 menit."}</p>
            </article>
          </div>

          <div className="zhc-inhouse-bar">
            <div>
              <span className="zhc-inhouse-pill">IN-HOUSE CORPORATE</span>
              <b>Ingin pelatihan khusus untuk tim perusahaan Anda?</b>
              <span>Tersedia program In-House Training (Online / Offline di kantor Anda) lengkap dengan invoice perusahaan &amp; e-sertifikat.</span>
            </div>
            <a
              href={`https://wa.me/${process.env.NEXT_PUBLIC_WA_ADMIN ?? "6287786264789"}?text=${encodeURIComponent("Halo Tim Jetschool Academy, saya tertarik dengan program In-House Training Zero Human Company untuk tim perusahaan kami.")}`}
              target="_blank"
              rel="noopener"
              className="btn btn-sm"
            >
              Konsultasi In-House →
            </a>
          </div>
          <div className="zhc-mentor">
            <span className="dot-btn dot-p"><Icon name="user" /></span>
            <div>
              <b>Diselenggarakan oleh Jetschool Academy</b>
              <span>PT Jetschool Academy Indonesia · Mentor: {offer.mentorName}</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
