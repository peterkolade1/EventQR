// Regenerates every app icon from one glyph: node scripts/make-icons.mjs
import { writeFileSync } from "node:fs";
import sharp from "sharp";

const ORANGE = "#f05537";
const DEEP = "#d1410c";

// White QR-style glyph, drawn inside a 512 grid and kept inside the maskable safe zone.
const glyph = `
  <g fill="none" stroke="#fff" stroke-width="22">
    <rect x="131" y="131" width="88" height="88" rx="16"/>
    <rect x="293" y="131" width="88" height="88" rx="16"/>
    <rect x="131" y="293" width="88" height="88" rx="16"/>
  </g>
  <g fill="#fff">
    <rect x="157" y="157" width="36" height="36" rx="6"/>
    <rect x="319" y="157" width="36" height="36" rx="6"/>
    <rect x="157" y="319" width="36" height="36" rx="6"/>
    <rect x="293" y="293" width="40" height="40" rx="7"/>
    <rect x="341" y="341" width="40" height="40" rx="7"/>
    <rect x="341" y="293" width="40" height="40" rx="7"/>
  </g>`;

const defs = `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${ORANGE}"/><stop offset="1" stop-color="${DEEP}"/></linearGradient></defs>`;
const svg = (round) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}<rect width="512" height="512" ${round ? 'rx="116"' : ""} fill="url(#g)"/>${glyph}</svg>`;

const png = (round, size, out) => sharp(Buffer.from(svg(round))).resize(size, size).png().toFile(out);

writeFileSync("app/icon.svg", svg(true));
writeFileSync("public/logo-mark.svg", svg(true));
await Promise.all([
  png(true, 192, "public/icon-192.png"),
  png(true, 512, "public/icon-512.png"),
  png(false, 512, "public/icon-maskable-512.png"), // full-bleed: the OS applies its own mask
  png(false, 180, "app/apple-icon.png"), // iOS rounds it itself
  png(false, 32, "app/icon.png"),
  // Apple Wallet pass icon
  png(false, 29, "wallet-assets/icon.png"),
  png(false, 58, "wallet-assets/icon@2x.png"),
  png(false, 87, "wallet-assets/icon@3x.png"),
  png(false, 160, "wallet-assets/logo.png"),
  png(false, 320, "wallet-assets/logo@2x.png"),
]);
console.log("icons written");
