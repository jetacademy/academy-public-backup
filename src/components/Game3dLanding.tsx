import Image from "next/image";
import Link from "next/link";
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
    title: "Trailer Jelajah Bekasi — 90 detik",
    caption: "Jelajah Bekasi — 90 detik",
    desc: "Jalan, lari, dan kamera bebas: kota yang ditarik dari peta OpenStreetMap.",
  },
  {
    id: "e72e814f-0a48-4c8e-a651-b0038d55cc2d",
    title: "Trailer rilis Jelajah Bekasi",
    caption: "Trailer rilis",
    desc: "Render sinematik dari proyek yang sama, dibuat di Blender.",
  },
];

export default function Game3dLanding({
  program,
  ebook,
}: {
  program: ProgramData;
  ebook: Game3dEbook | null;
}) {
  const bookPrice = ebook?.price ?? 0;

  return (
    <div className="g3d">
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

      <Navbar minimal ctaHref="#daftar" ctaLabel="Daftar waiting list" ctaLabelMobile="Daftar" hideLogin />

      {/* ===== HERO ===== */}
      <section className="g3d-hero">
        <div className="g3d-hero-bg">
          <Image src="/game3d/stadion.webp" alt="" fill priority sizes="100vw" />
        </div>
        <div className="g3d-wrap">
          <div className="g3d-hero-in">
            <div>
              <span className="g3d-kicker">Pelatihan · Batch 1 segera dibuka</span>
              <h1>
                Bikin <em>game 3D</em> dari peta kota asli.
              </h1>
              <p className="g3d-hero-sub">
                Peta OpenStreetMap Bekasi ditarik jadi dunia, modelnya dirapikan di Blender, lalu
                dijalankan di browser dengan Three.js. Claude yang menulis kodenya — kamu yang
                memegang kemudi.
              </p>
              <div className="g3d-cta-row">
                <a href="#daftar" className="g3d-btn g3d-btn-gold">
                  Masuk waiting list batch 1
                </a>
                {ebook && (
                  <a href="#ebook" className="g3d-btn g3d-btn-ghost">
                    Baca ebooknya dulu — {rupiah(bookPrice)}
                  </a>
                )}
              </div>
              <ul className="g3d-brands">
                <li>
                  <b>Dipakai:</b>
                </li>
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
            <div className="g3d-hero-cover">
              <Image
                src="/game3d/cover.png"
                alt="Cover ebook Membangun Game 3D dengan Claude, Blender, dan Three.js"
                width={641}
                height={910}
                priority
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== TRAILER ===== */}
      <section className="g3d-sec g3d-sec-alt" id="trailer">
        <div className="g3d-wrap">
          <span className="g3d-kicker">Trailer · hasil proyek</span>
          <h2>
            Lihat dulu <em>gamenya jalan</em>.
          </h2>
          <p className="g3d-lead">
            Rekaman langsung dari Jelajah Bekasi — game dunia terbuka yang dibangun dengan
            langkah yang sama seperti yang diajarkan di pelatihan dan di ebook.
          </p>
          <div className="g3d-vid-grid">
            {TRAILERS.map((v) => (
              <figure key={v.id} className="g3d-vid">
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

      {/* ===== ANGKA ===== */}
      <div className="g3d-stats">
        <div className="g3d-stat">
          <b>17</b>
          <span>bab, satu alur</span>
        </div>
        <div className="g3d-stat">
          <b>98</b>
          <span>halaman panduan</span>
        </div>
        <div className="g3d-stat">
          <b>6</b>
          <span>render dari proyek</span>
        </div>
        <div className="g3d-stat">
          <b>1</b>
          <span>kota nyata: Bekasi</span>
        </div>
      </div>

      {/* ===== GALERI ===== */}
      <section className="g3d-sec" id="galeri">
        <div className="g3d-wrap">
          <h2>
            Bukan mockup. Ini <em>hasil render</em> proyeknya.
          </h2>
          <p className="g3d-lead">
            Semua gambar di halaman ini keluar dari Jelajah Bekasi — game dunia terbuka yang
            dibangun dengan langkah yang sama seperti yang diajarkan di pelatihan dan di ebook.
          </p>

          <div className="g3d-gal">
            {GALLERY_TOP.map((g) => (
              <figure key={g.src} className="g3d-shot">
                <Image src={g.src} alt={g.alt} fill sizes="(max-width: 900px) 100vw, 60vw" />
                <figcaption>{g.caption}</figcaption>
              </figure>
            ))}
          </div>
          <div className="g3d-gal-row">
            {GALLERY_BOTTOM.map((g) => (
              <figure key={g.src} className="g3d-shot">
                <Image src={g.src} alt={g.alt} fill sizes="(max-width: 520px) 100vw, 25vw" />
                <figcaption>{g.caption}</figcaption>
              </figure>
            ))}
          </div>
          <p className="g3d-shot-note">
            Data peta © OpenStreetMap contributors. Model, tekstur, dan render dibuat sendiri dari
            peta tersebut.
          </p>
        </div>
      </section>

      {/* ===== KURIKULUM ===== */}
      <section className="g3d-sec g3d-sec-alt" id="kurikulum">
        <div className="g3d-wrap">
          <h2>
            Dari peta ke game, <em>17 bab</em> berurutan.
          </h2>
          <p className="g3d-lead">
            Tidak ada langkah yang dilewati. Urutannya sama persis dengan yang dipakai saat
            membangun Jelajah Bekasi.
          </p>
          <ol className="g3d-chapters">
            {CHAPTERS.map((c) => (
              <li key={c.no}>
                <i>{c.no}</i>
                <div>
                  <b>{c.title}</b>
                  <p>{c.desc}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* ===== EBOOK ===== */}
      {ebook && (
        <section className="g3d-sec" id="ebook">
          <div className="g3d-wrap">
            <span className="g3d-kicker">Ebook · bisa dibaca hari ini</span>
            <div className="g3d-book">
              <div className="g3d-book-cover">
                <Image
                  src="/game3d/cover.png"
                  alt="Cover ebook Membangun Game 3D"
                  width={641}
                  height={910}
                />
              </div>
              <div>
                <h2>Membangun Game 3D dengan Claude, Blender, dan Three.js</h2>
                <p className="g3d-lead">
                  Ditulis dari dokumen kerja proyek Jelajah Bekasi: lengkap dengan prompt yang
                  bisa langsung disalin, bukan sekadar teori.
                </p>
                <ul className="g3d-checks">
                  {ebookDeliverables.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
                <div className="g3d-price">
                  <b>{rupiah(bookPrice)}</b>
                  {ebook.priceOld ? <s>{rupiah(ebook.priceOld)}</s> : null}
                  <span>Sekali bayar</span>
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
                  Setelah lunas, tautan unduhan PDF dikirim ke WhatsApp dan email — dan tersimpan
                  di dashboard member, jadi bisa dibaca ulang kapan pun.
                </p>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===== BATCH / WAITING LIST ===== */}
      <section className="g3d-sec g3d-sec-alt" id="daftar" data-sticky-hide>
        <div className="g3d-wrap">
          <span className="g3d-kicker">Pelatihan · batch menyusul</span>
          <div className="g3d-batch">
            <div>
              <h2>
                Batch 1 sedang <em>disiapkan</em>.
              </h2>
              <p className="g3d-lead">
                Kelas berjalan live dengan pendampingan, bukan tontonan rekaman. Bentuk sesi,
                jadwal, dan harga diumumkan begitu kuota batch dibuka.
              </p>
              <ul className="g3d-batch-list">
                <li>Sesi live bareng instruktur — tanya jawab langsung saat praktik</li>
                <li>Berkas proyek Jelajah Bekasi: peta, model, dan kode yang sudah jalan</li>
                <li>Grup WhatsApp peserta untuk tanya jawab di antara sesi</li>
                <li>Rekaman sesi + e-sertifikat setelah batch selesai</li>
              </ul>
              <p className="g3d-note">
                Waiting list gratis dan tidak mengikat. Kamu dihubungi lebih dulu saat batch 1
                dibuka — Kabari lewat WhatsApp sebelum diumumkan ke publik.
              </p>
            </div>
            <div className="g3d-formbox">
              <RegisterForm
                programId={program.id}
                programSlug={program.slug}
                programTitle={program.title}
                jadwal="Batch 1 — jadwal menyusul"
                price={0}
                priceLabel="Harga menyusul"
              />
            </div>
          </div>
        </div>
      </section>

      {/* ===== FAQ ===== */}
      <section className="g3d-sec" id="faq">
        <div className="g3d-wrap">
          <div className="bento reveal">
            <div className="section-head center">
              <h2>Pertanyaan umum.</h2>
            </div>
            <Faq items={FAQ_ITEMS} />
          </div>
        </div>
      </section>

      <SiteFooter />

      <div className="sticky-spacer" />
      <div className="sticky-cta">
        <div>
          <b>Waiting list gratis</b>
          <small>Batch 1 — jadwal menyusul</small>
        </div>
        <a href="#daftar" className="btn btn-lime">
          Daftar
        </a>
      </div>
      <StickyCtaAutoHide />

      <WaFloat text={`Halo, saya ingin bertanya tentang ${program.title}`} />
    </div>
  );
}
