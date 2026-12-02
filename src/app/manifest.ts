import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "GSA Buzz — #TeamGoogle Thailand",
    short_name: "GSA Buzz",
    description: "ส่ง Buzz ช่วยเพื่อนและเติบโตไปด้วยกันในชุมชน GSA Thailand",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FAF8F3",
    theme_color: "#FAF8F3",
    icons: [
      { src: "/brand/gsa-buzz-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/gsa-buzz-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
  };
}
