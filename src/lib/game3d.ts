/**
 * Konten + konstanta landing "Bikin Game 3D" (Jelajah Bekasi).
 * Dipakai halaman /program/game-3d (landing khusus) dan seed.
 */

export const GAME3D_SLUG = "game-3d";
export const EBOOK_GAME3D_SLUG = "ebook-membangun-game-3d";

/** Ebook = produk digital: akses dikirim setelah bayar, tanpa jadwal/batch. */
export const isDigitalProgram = (slug: string) => slug === EBOOK_GAME3D_SLUG;

const CHAPTERS_RAW: [string, string][] = [
  ["Sebelum mulai", "Apa yang kamu bangun dan kenapa alurnya berputar, bukan lurus."],
  ["Cara kerjanya", "Peta menentukan letak, model 3D menentukan rupa, Three.js menyatukannya di browser."],
  ["Menyiapkan alat", "Claude Desktop, Blender, Tripo, dan OpenStreetMap — semua bisa dicoba gratis."],
  ["Cara menulis prompt", "Struktur permintaan yang hasilnya bisa dipakai, bukan cuma keren di layar."],
  ["Peta dari OpenStreetMap", "Menarik jalan, sungai, dan bangunan Bekasi jadi data yang bisa dimainkan."],
  ["Membuat model dengan Tripo", "Dari gambar referensi ke model 3D dalam hitungan menit."],
  ["Merapikan model di Blender", "Skala, asal pivot, jumlah segitiga — tiga hal yang paling sering bikin game berat."],
  ["Menjadikannya game", "Kamera, karakter, kontrol, dan dunia yang benar-benar bisa dijelajahi."],
  ["Mengisi kota", "Menaruh puluhan bangunan tanpa membuat browser menyerah."],
  ["Detail lingkungan dan gedung asli", "Stadion, masjid, dan sungai yang dikenali warga setempat."],
  ["Suara dengan ElevenLabs", "Ambience, klakson, dan suara latar ala kota sungguhan."],
  ["Prompt game realistis yang sedang viral", "Pola prompt yang hasilnya terlihat mahal di klip pendek."],
  ["Gameplay dan gerakan olahraga yang natural", "Gerakan yang tidak kaku: jalan, lari, lompat, dan kamera."],
  ["Memeriksa dan memperbaiki", "Alur debug dari layar hitam, FPS drop, sampai model menembus aspal."],
  ["Ringan di HP dan online", "Kompresi tekstur, LOD, dan cara menaruhnya di hosting."],
  ["Video promosi dari Blender", "Render kamera sinematik untuk klip peluncuran."],
  ["Lisensi dan rencana belajar", "Atribusi data peta, copyright model, dan langkah lanjutan."],
];

export const CHAPTERS = CHAPTERS_RAW.map(([title, desc], i) => ({
  no: String(i + 1).padStart(2, "0"),
  title,
  desc,
}));

export type GalleryItem = {
  src: string;
  alt: string;
  caption: string;
  featured?: boolean;
};

export const GALLERY_TOP: GalleryItem[] = [
  {
    src: "/game3d/stadion.webp",
    alt: "Render 3D Stadion Patriot Candrabhaga Kota Bekasi beserta jalan dan jembatan penyeberangan oranye",
    caption: "Stadion Patriot Candrabhaga — golden hour, jalan, dan JPO oranye di bawahnya",
    featured: true,
  },
  {
    src: "/game3d/stadion-tegak.webp",
    alt: "Render tegak Stadion Patriot Candrabhaga dengan langit lapang",
    caption: "Rasio tegak, siap jadi poster",
  },
];

export const GALLERY_BOTTOM: GalleryItem[] = [
  {
    src: "/game3d/albarkah.webp",
    alt: "Render 3D Masjid Al-Barkah dikelilingi rumah warga dan stadion di kejauhan",
    caption: "Masjid Al-Barkah & kampung di sekitarnya",
  },
  {
    src: "/game3d/danau.webp",
    alt: "Render udara kawasan danau dikelilingi perumahan",
    caption: "Danau dan perumahan — hasil tarikan peta OSM",
  },
  {
    src: "/game3d/kalimalang.webp",
    alt: "Render 3D Wisata Air Kalimalang dengan jembatan penyeberangan merah dan gedung Metropolitan",
    caption: "Wisata Air Kalimalang",
  },
  {
    src: "/game3d/smb-hp.webp",
    alt: "Render 3D kawasan gedung bertingkat dengan kolam renang",
    caption: "Gedung dan kolam renang",
  },
];

/** Logo resmi (Simple Icons) — dipakai di strip "Dibangun dengan". */
export const BRANDS: { name: string; path: string }[] = [
  {
    name: "Blender",
    path: "M12.51 13.214c.046-.8.438-1.506 1.03-2.006a3.424 3.424 0 0 1 2.212-.79c.85 0 1.631.3 2.211.79.592.5.983 1.206 1.028 2.005.045.823-.285 1.586-.865 2.153a3.389 3.389 0 0 1-2.374.938 3.393 3.393 0 0 1-2.376-.938c-.58-.567-.91-1.33-.865-2.152M7.35 14.831c.006.314.106.922.256 1.398a7.372 7.372 0 0 0 1.593 2.757 8.227 8.227 0 0 0 2.787 2.001 8.947 8.947 0 0 0 3.66.76 8.964 8.964 0 0 0 3.657-.772 8.285 8.285 0 0 0 2.785-2.01 7.428 7.428 0 0 0 1.592-2.762 6.964 6.964 0 0 0 .25-3.074 7.123 7.123 0 0 0-1.016-2.779 7.764 7.764 0 0 0-1.852-2.043h.002L13.566 2.55l-.02-.015c-.492-.378-1.319-.376-1.86.002-.547.382-.609 1.015-.123 1.415l-.001.001 3.126 2.543-9.53.01h-.013c-.788.001-1.545.518-1.695 1.172-.154.665.38 1.217 1.2 1.22V8.9l4.83-.01-8.62 6.617-.034.025c-.813.622-1.075 1.658-.563 2.313.52.667 1.625.668 2.447.004L7.414 14s-.069.52-.063.831zm12.09 1.741c-.97.988-2.326 1.548-3.795 1.55-1.47.004-2.827-.552-3.797-1.538a4.51 4.51 0 0 1-1.036-1.622 4.282 4.282 0 0 1 .282-3.519 4.702 4.702 0 0 1 1.153-1.371c.942-.768 2.141-1.183 3.396-1.185 1.256-.002 2.455.41 3.398 1.175.48.391.87.854 1.152 1.367a4.28 4.28 0 0 1 .522 1.706 4.236 4.236 0 0 1-.239 1.811 4.54 4.54 0 0 1-1.035 1.626",
  },
  {
    name: "Three.js",
    path: "M.38 0a.268.268 0 0 0-.256.332l2.894 11.716a.268.268 0 0 0 .01.04l2.89 11.708a.268.268 0 0 0 .447.128L23.802 7.15a.268.268 0 0 0-.112-.45l-5.784-1.667a.268.268 0 0 0-.123-.035L6.38 1.715a.268.268 0 0 0-.144-.04L.456.01A.268.268 0 0 0 .38 0zm.374.654L5.71 2.08 1.99 5.664zM6.61 2.34l4.864 1.4-3.65 3.515zm-.522.12l1.217 4.926-4.877-1.4zm6.28 1.538l4.878 1.404-3.662 3.53zm-.52.13l1.208 4.9-4.853-1.392zm6.3 1.534l4.947 1.424-3.715 3.574zm-.524.12l1.215 4.926-4.876-1.398zm-15.432.696l4.964 1.424-3.726 3.586zM8.047 8.15l4.877 1.4-3.66 3.527zm-.518.137l1.236 5.017-4.963-1.432zm6.274 1.535l4.965 1.425-3.73 3.586zm-.52.127l1.235 5.012-4.958-1.43zm-9.63 2.438l4.873 1.406-3.656 3.523zm5.854 1.687l4.863 1.403-3.648 3.51zm-.54.04l1.214 4.927-4.875-1.4zm-3.896 4.02l5.037 1.442-3.782 3.638z",
  },
  {
    name: "Claude",
    path: "m4.7144 15.9555 4.7174-2.6471.079-.2307-.079-.1275h-.2307l-.7893-.0486-2.6956-.0729-2.3375-.0971-2.2646-.1214-.5707-.1215-.5343-.7042.0546-.3522.4797-.3218.686.0608 1.5179.1032 2.2767.1578 1.6514.0972 2.4468.255h.3886l.0546-.1579-.1336-.0971-.1032-.0972L6.973 9.8356l-2.55-1.6879-1.3356-.9714-.7225-.4918-.3643-.4614-.1578-1.0078.6557-.7225.8803.0607.2246.0607.8925.686 1.9064 1.4754 2.4893 1.8336.3643.3035.1457-.1032.0182-.0728-.164-.2733-1.3539-2.4467-1.445-2.4893-.6435-1.032-.17-.6194c-.0607-.255-.1032-.4674-.1032-.7285L6.287.1335 6.6997 0l.9957.1336.419.3642.6192 1.4147 1.0018 2.2282 1.5543 3.0296.4553.8985.2429.8318.091.255h.1579v-.1457l.1275-1.706.2368-2.0947.2307-2.6957.0789-.7589.3764-.9107.7468-.4918.5828.2793.4797.686-.0668.4433-.2853 1.8517-.5586 2.9021-.3643 1.9429h.2125l.2429-.2429.9835-1.3053 1.6514-2.0643.7286-.8196.85-.9046.5464-.4311h1.0321l.759 1.1293-.34 1.1657-1.0625 1.3478-.8804 1.1414-1.2628 1.7-.7893 1.36.0729.1093.1882-.0183 2.8535-.607 1.5421-.2794 1.8396-.3157.8318.3886.091.3946-.3278.8075-1.967.4857-2.3072.4614-3.4364.8136-.0425.0304.0486.0607 1.5482.1457.6618.0364h1.621l3.0175.2247.7892.522.4736.6376-.079.4857-1.2142.6193-1.6393-.3886-3.825-.9107-1.3113-.3279h-.1822v.1093l1.0929 1.0686 2.0035 1.8092 2.5075 2.3314.1275.5768-.3218.4554-.34-.0486-2.2039-1.6575-.85-.7468-1.9246-1.621h-.1275v.17l.4432.6496 2.3436 3.5214.1214 1.0807-.17.3521-.6071.2125-.6679-.1214-1.3721-1.9246L14.38 17.959l-1.1414-1.9428-.1397.079-.674 7.2552-.3156.3703-.7286.2793-.6071-.4614-.3218-.7468.3218-1.4753.3886-1.9246.3157-1.53.2853-1.9004.17-.6314-.0121-.0425-.1397.0182-1.4328 1.9672-2.1796 2.9446-1.7243 1.8456-.4128.164-.7164-.3704.0667-.6618.4008-.5889 2.386-3.0357 1.4389-1.882.929-1.0868-.0062-.1579h-.0546l-6.3385 4.1164-1.1293.1457-.4857-.4554.0608-.7467.2307-.2429 1.9064-1.3114Z",
  },
];

export const ebookDeliverables = [
  "PDF 98 halaman, 17 bab, edisi Januari 2027",
  "Prompt siap salin untuk Blender, Tripo, dan Three.js",
  "Galeri 6 render + daftar sumber dan lisensi",
  "Bisa dibaca di HP, tablet, atau laptop",
];
