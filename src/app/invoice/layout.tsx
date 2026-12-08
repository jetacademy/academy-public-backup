import { JetBrains_Mono, Plus_Jakarta_Sans } from "next/font/google";

const invSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-inv-sans",
});

const invMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["500", "600", "700"],
  variable: "--font-inv-mono",
});

export default function InvoiceLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`inv-scope ${invSans.variable} ${invMono.variable}`}>
      {children}
    </div>
  );
}
