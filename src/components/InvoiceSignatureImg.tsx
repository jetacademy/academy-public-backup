"use client";

import { useState } from "react";

export default function InvoiceSignatureImg({
  src,
  alt,
}: {
  src: string;
  alt: string;
}) {
  const [failed, setFailed] = useState(false);

  if (failed) return null;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={alt}
      className="inv-sig-img"
      onError={() => setFailed(true)}
    />
  );
}
