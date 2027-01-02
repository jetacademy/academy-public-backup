import Image from "next/image";
import { Chakra_Petch, JetBrains_Mono } from "next/font/google";
import Faq, { type FaqEntry } from "@/components/Faq";
import Navbar from "@/components/Navbar";
import RegisterForm from "@/components/RegisterForm";
import SiteFooter from "@/components/Footer";
import StickyCtaAutoHide from "@/components/StickyCtaAutoHide";
import WaFloat from "@/components/WaFloat";
import { rupiah } from "@/lib/format";
import type { ProgramData } from "@/lib/fallback";
import {
  BRANDS,
  CHAPTERS,
  GALLERY_BOTTOM,
  GALLERY_TOP,
  ebookDeliverables,
} from "@/lib/game3d";

const displayFont = Chakra_Petch({
  subsets: ["latin"],
  weight: ["600", "700"],
  variable: "--font-g3d-display",
});

const monoFont = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "700"],
  variable: "--font-g3d-mono",
});

export type Game3dEbook = {
  id: string;
  slug: string;
  title: string;
  price: number;
  priceOld: number | null;
};

const FAQ_ITEMS: FaqEntry[] = [
  {
    q: "Batch 1 kapan mulai dan berapa harganya?",
    a: "Jadwal dan harga batch 1 belum ditetapkan. Peserta waiting list dikabari lebih dulu lewat WhatsApp begitu kuota dan jadwalnya dibuka — kamu sempat menentukan sebelum diumumkan ke publik.",
  },
  {
    q: "Saya belum pernah ngoding sama sekali, bisa ikut?",
    a: "Bisa. Bukan kamu yang menulis kodenya — Claude yang menulis, kamu yang mengarahkan. Semua langkah di buku dan kelas disusun untuk orang yang baru pertama kali membuka Blender.",
  },
  {
    q: "Laptop biasa kuat?",
    a: "Untuk tahap peta, perakitan game, dan uji coba di browser, laptop standar sudah cukup. Yang berat cuma render sinematik — di buku ada bab khusus yang menyewakan GPU per jam untuk itu, jadi tidak wajib punya GPU sendiri.",
  },
  {
    q: "Ebook dan pelatihan beda apa?",
    a: "Ebook berisi seluruh alur 17 bab dan bisa kamu mulai hari ini tanpa menunggu batch. Pelatihan adalah sesi dampingan: praktik langsung, tanya jawab, dan berkas proyek — materinya sama, bedanya pendampingan.",
  },
  {
    q: "Apakah dapat sertifikat?",
    a: "Peserta pelatihan yang menyelesaikan batch mendapat e-sertifikat. Pembelian ebook tidak menerbitkan sertifikat.",
  },
  {
    q: "Bisa dipakai untuk kota selain Bekasi?",
    a: "Bisa. Alurnya tidak bergantung pada Bekasi — peta diambil dari OpenStreetMap, jadi kota mana pun yang datanya lengkap di sana bisa dijadikan game dengan cara yang sama.",
  },
];

const TRAILERS = [
  {
    id: "348f6701-abaf-4a55-aff7-5d8aef8b4434",
    badge: "REC · GAMEPLAY 90S",
    title: "Trailer Jelajah Bekasi — 90 detik",
    caption: "Jelajah Bekasi — In-Game Capture",
    desc: "Jalan, lari, dan kamera bebas menjelajahi kota yang ditarik langsung dari peta OpenStreetMap.",
  },
  {
    id: "e72e814f-0a48-4c8e-a651-b0038d55cc2d",
    badge: "CINEMATIC · BLENDER",
    title: "Trailer rilis Jelajah Bekasi",
    caption: "Trailer Rilis Sinematik",
    desc: "Render kamera sinematik dari proyek dunia terbuka yang sama, dibuat di Blender.",
  },
];

const CHAPTER_PHASE = (idx: number): string => {
  if (idx < 4) return "LOADOUT";
  if (idx < 7) return "3D ASSETS";
  if (idx < 11) return "WORLD BUILD";
  if (idx < 14) return "GAMEPLAY";
  return "SHIP & LAUNCH";
};

export default function Game3dLanding({
  program,
  ebook,
}: {
  program: ProgramData;
  ebook: Game3dEbook | null;
}) {
  const bookPrice = ebook?.price ?? 0;

  return (
    <div className={`g3d ${displayFont.variable} ${monoFont.variable}`}>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Course",
            name: program.title,
            description: program.description,
            provider: { "@type": "Organization", name: "Jetschool Academy" },
            offers: {
              "@type": "Offer",
              price: program.price,
              priceCurrency: "IDR",
              category: program.price === 0 ? "Free" : "Paid",
              availability: "https://schema.org/InStock",
            },
          }),
        }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ_ITEMS.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />

      <Navbar minimal ctaHref="#daftar" ctaLabel="Join Waiting List" ctaLabelMobile="Join" hideLogin />

      {/* ===== HERO: AAA GAME KEY ART ===== */}
      <section className="g3d-hero">
        <div className="g3d-hero-bg">
          <Image src="/game3d/stadion.webp" alt="" fill priority sizes="100vw" />
        </div>
        <div className="g3d-grid-overlay" aria-hidden="true" />

        <div className="g3d-wrap">
          <div className="g3d-hero-in">
            <div className="g3d-hero-copy">
              <div className="g3d-hud-top">
                <span className="g3d-kicker">
                  <i className="g3d-pulse" />
                  OPEN-WORLD 3D · BATCH 1 SOON
                </span>
                <span className="g3d-hud-code">MAP // BEKASI_ID</span>
              </div>

              <h1>
                BIKIN <em>GAME 3D</em> DARI PETA KOTA ASLI.
              </h1>

              <p className="g3d-hero-sub">
                Tarik peta OpenStreetMap Bekasi jadi dunia terbuka, poles aset 3D di Blender,
                lalu mainkan langsung di browser pakai Three.js. <strong>Claude</strong> yang
                menulis kodenya — <strong>kamu</strong> yang pegang kontrol penuh.
              </p>

              <div className="g3d-cta-row">
                <a href="#daftar" className="g3d-btn g3d-btn-primary">
                  <span>Masuk Waiting List Batch 1</span>
                  <span className="g3d-btn-arr" aria-hidden="true">▸</span>
                </a>
                {ebook && (
                  <a href="#ebook" className="g3d-btn g3d-btn-cyber">
                    <span>Ebook — {rupiah(bookPrice)}</span>
                  </a>
                )}
                <a href="#trailer" className="g3d-btn g3d-btn-ghost">
                  <span>▶ Trailer</span>
                </a>
              </div>

              <div className="g3d-stack-bar">
                <span className="g3d-stack-label">ENGINE STACK //</span>
                <ul className="g3d-brands">
                  {BRANDS.map((b) => (
                    <li key={b.name} className="g3d-brand">
                      <svg viewBox="0 0 24 24" role="img" aria-label={b.name}>
                        <path d={b.path} />
                      </svg>
                      {b.name}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="g3d-hero-stage">
              <div className="g3d-hud-frame">
                <span className="g3d-corner tl" aria-hidden="true" />
                <span className="g3d-corner tr" aria-hidden="true" />
                <span className="g3d-corner bl" aria-hidden="true" />
                <span className="g3d-corner br" aria-hidden="true" />
                <div className="g3d-hud-tag top">EDITION // 17 STAGES · 98 HAL</div>
                <div className="g3d-hero-cover">
                  <Image
                    src="/game3d/cover.png"
                    alt="Cover ebook Membangun Game 3D dengan Claude, Blender, dan Three.js"
                    width={641}
                    height={910}
                    priority
                  />
                </div>
                <div className="g3d-hud-tag bot">
                  <span>▶ PLAYABLE IN BROWSER</span>
                  <span>THREE.JS + BLENDER</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ===== TELEMETRY / SPEC BAR ===== */}
      <div className="g3d-stats">
        <div className="g3d-stat">
          <span className="g3d-stat-code">01 // ROADMAP</span>
          <b>17</b>
          <span>Mission stages, satu alur utuh</span>
        </div>
        <div className="g3d-stat">
          <span className="g3d-stat-code">02 // PLAYBOOK</span>
          <b>98</b>
          <span>Halaman panduan + prompt siap pakai</span>
        </div>
        <div className="g3d-stat">
          <span className="g3d-stat-code">03 // ENGINE</span>
          <b>6</b>
          <span>Render asli dari proyek game</span>
        </div>
        <div className="g3d-stat">
          <span className="g3d-stat-code">04 // MAP</span>
          <b>1</b>
          <span>Kota nyata: Open-World Bekasi</span>
        </div>
      </div>

      {/* ===== TRAILER: IN-GAME FOOTAGE ===== */}
      <section className="g3d-sec g3d-sec-alt" id="trailer">
        <div className="g3d-wrap">
          <div className="g3d-sec-head">
            <span className="g3d-kicker">
              <i className="g3d-pulse" />
              IN-GAME FOOTAGE · TRAILER
            </span>
            <h2>
              LIHAT DULU <em>GAMENYA JALAN</em>.
            </h2>
            <p className="g3d-lead">
              Rekaman langsung dari <strong>Jelajah Bekasi</strong> — game open-world 3D yang
              dibangun dengan alur persis seperti di pelatihan dan ebook.
            </p>
          </div>
          <div className="g3d-vid-grid">
            {TRAILERS.map((v) => (
              <figure key={v.id} className="g3d-vid">
                <div className="g3d-vid-bar">
                  <span className="g3d-rec">
                    <i />
                    {v.badge}
                  </span>
                  <span className="g3d-vid-res">HD · 16:9</span>
                </div>
                <div className="g3d-vid-frame">
                  <iframe
                    loading="lazy"
                    title={v.title}
                    src={`https://iframe.mediadelivery.net/embed/707807/${v.id}?autoplay=false&loop=false&muted=false&preload=true&responsive=true`}
                    allow="accelerometer; gyroscope; autoplay; encrypted-media; picture-in-picture"
                    allowFullScreen
                  />
                </div>
                <figcaption>
                  <b>{v.caption}</b>
                  <span>{v.desc}</span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* ===== GALERI: WORLD SHOWCASE ===== */}
      <section className="g3d-sec" id="galeri">
        <div className="g3d-wrap">
          <div className="g3d-sec-head">
            <span className="g3d-kicker">WORLD SHOWCASE · PHOTO MODE</span>
            <h2>
              BUKAN MOCKUP. INI <em>HASIL RENDER</em> PROYEKNYA.
            </h2>
            <p className="g3d-lead">
              Seluruh tangkapan layar berikut keluar langsung dari proyek Jelajah Bekasi — dari
              peta OpenStreetMap sampai pencahayaan golden hour.
            </p>
          </div>

          <div className="g3d-gal">
            {GALLERY_TOP.map((g, idx) => (
              <figure key={g.src} className="g3d-shot">
                <Image src={g.src} alt={g.alt} fill sizes="(max-width: 900px) 100vw, 60vw" />
                <span className="g3d-shot-hud">CAM 0{idx + 1} // IN-ENGINE</span>
                <figcaption>{g.caption}</figcaption>
              </figure>
            ))}
          </div>
          <div className="g3d-gal-row">
            {GALLERY_BOTTOM.map((g, idx) => (
              <figure key={g.src} className="g3d-shot">
                <Image src={g.src} alt={g.alt} fill sizes="(max-width: 520px) 100vw, 25vw" />
                <span className="g3d-shot-hud">CAM 0{idx + 3}</span>
                <figcaption>{g.caption}</figcaption>
              </figure>
            ))}
          </div>
          <p className="g3d-shot-note">
            Data peta © OpenStreetMap contributors. Model 3D, tekstur, dan render dibuat sendiri
            dari data peta tersebut.
          </p>
        </div>
      </section>

      {/* ===== KURIKULUM: 17 MISSION STAGES ===== */}
      <section className="g3d-sec g3d-sec-alt" id="kurikulum">
        <div className="g3d-wrap">
          <div className="g3d-sec-head">
            <span className="g3d-kicker">MISSION ROADMAP · 17 STAGES</span>
            <h2>
              DARI PETA KE GAME, <em>17 STAGE</em> BERURUTAN.
            </h2>
            <p className="g3d-lead">
              Tidak ada langkah yang dilompati. Urutan build-nya sama persis dengan yang dipakai
              saat merakit Jelajah Bekasi dari nol sampai playable di browser.
            </p>
          </div>
          <ol className="g3d-chapters">
            {CHAPTERS.map((c, idx) => (
              <li key={c.no}>
                <div className="g3d-stage-no">
                  <span>STG</span>
                  <i>{c.no}</i>
                </div>
                <div className="g3d-stage-body">
                  <span className="g3d-stage-phase">{CHAPTER_PHASE(idx)}</span>
                  <b>{c.title}</b>
                  <p>{c.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== EBOOK: START SOLO TODAY ===== */}
      {ebook && (
        <section className="g3d-sec" id="ebook">
          <div className="g3d-wrap">
            <div className="g3d-panel-shell">
              <div className="g3d-book">
                <div className="g3d-book-cover">
                  <div className="g3d-book-frame">
                    <Image
                      src="/game3d/cover.png"
                      alt="Cover ebook Membangun Game 3D"
                      width={641}
                      height={910}
                    />
                  </div>
                  <div className="g3d-book-meta">
                    <span>PDF · 98 HALAMAN</span>
                    <span>INSTANT ACCESS</span>
                  </div>
                </div>
                <div>
                  <span className="g3d-kicker">SOLO MODE · BISA MULAI HARI INI</span>
                  <h2>
                    MEMBANGUN <em>GAME 3D</em> DENGAN CLAUDE, BLENDER &amp; THREE.JS
                  </h2>
                  <p className="g3d-lead">
                    Ditulis langsung dari dokumen kerja Jelajah Bekasi: lengkap dengan prompt yang
                    bisa kamu salin dan jalankan hari ini juga.
                  </p>
                  <ul className="g3d-checks">
                    {ebookDeliverables.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                  <div className="g3d-price">
                    <b>{rupiah(bookPrice)}</b>
                    {ebook.priceOld ? <s>{rupiah(ebook.priceOld)}</s> : null}
                    <span>Sekali Bayar · Akses Instan</span>
                  </div>
                  <div className="g3d-formbox">
                    <RegisterForm
                      programId={ebook.id}
                      programSlug={ebook.slug}
                      programTitle={ebook.title}
                      jadwal="Akses dikirim otomatis setelah pembayaran"
                      price={ebook.price}
                      priceLabel={rupiah(ebook.price)}
                    />
                  </div>
                  <p className="g3d-note" style={{ marginTop: "1rem" }}>
                    Setelah lunas, link unduhan PDF langsung dikirim ke WhatsApp &amp; email dan
                    tersimpan permanen di dashboard member.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== BATCH / WAITING LIST: CO-OP LIVE ===== */}
      <section className="g3d-sec g3d-sec-alt" id="daftar" data-sticky-hide>
        <div className="g3d-wrap">
          <div className="g3d-batch">
            <div>
              <span className="g3d-kicker">
                <i className="g3d-pulse" />
                CO-OP LIVE CLASS · BATCH 1 SOON
              </span>
              <h2>
                BATCH 1 SEDANG <em>DISIAPKAN</em>.
              </h2>
              <p className="g3d-lead">
                Kelas berjalan live dengan pendampingan langsung — bukan sekadar nonton rekaman.
                Jadwal &amp; harga dibuka lebih dulu untuk peserta waiting list.
              </p>
              <ul className="g3d-batch-list">
                <li>Sesi live bareng instruktur — tanya jawab &amp; debug langsung saat praktik</li>
                <li>Full project files Jelajah Bekasi: peta, model 3D, dan kode yang sudah jalan</li>
                <li>Grup WhatsApp squad peserta untuk diskusi &amp; showcase progres</li>
                <li>Rekaman sesi selamanya + e-sertifikat resmi setelah batch selesai</li>
              </ul>
              <p className="g3d-note">
                Waiting list 100% gratis dan tidak mengikat. Kamu dikabari duluan via WhatsApp
                sebelum kuota dibuka ke publik.
              </p>
            </div>
            <div className="g3d-formbox">
              <RegisterForm
                programId={program.id}
                programSlug={program.slug}
                programTitle={program.title}
                jadwal="Batch 1 — jadwal menyusul"
                price={0}
                priceLabel="Waiting List Gratis"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="g3d-sec g3d-faq" id="faq">
        <div className="g3d-wrap">
          <div className="g3d-faq-panel">
            <div className="g3d-sec-head center">
              <span className="g3d-kicker">INTEL // FAQ</span>
              <h2>
                PERTANYAAN <em>UMUM</em>.
              </h2>
            </div>
            <Faq items={FAQ_ITEMS} />
          </div>
        </div>
      </section>

      <SiteFooter />

      <div className="sticky-spacer" />
      <div className="sticky-cta g3d-sticky">
        <div>
          <b>Waiting List Gratis</b>
          <small>Batch 1 — jadwal menyusul</small>
        </div>
        <a href="#daftar" className="g3d-btn g3d-btn-primary g3d-sticky-btn">
          Join ▸
        </a>
      </div>
      <StickyCtaAutoHide />

      <WaFloat text={`Halo, saya ingin bertanya tentang ${program.title}`} />
    </div>
  );
}
