# Old Game Studio

একটা ছোট desktop app। এটা দিয়ে browser-এ চলা পুরোনো arcade game **ad ছাড়া, full screen-এ** খেলা যায়, আর সব গেমের key একই রকম সহজ।

| # | Game | যেখান থেকে চলে |
|---|------|-----------------|
| 1 | Penguin Brothers | gam.onl |
| 2 | Cadillacs & Dinosaurs | retrogames.cc |

> গেমের কোনো file (ROM) এই repo-তে নেই। App শুধু ঐ site-গুলোর online player খোলে, তাই **internet লাগবে**।

## চালানোর নিয়ম

দরকার: [Node.js](https://nodejs.org) (v20 বা নতুন)

```powershell
git clone https://github.com/Shahriar-Fardows/old-game-studio.git
cd old-game-studio
npm install
npm start
```

## Controls

| Key | কাজ |
|---|---|
| `W A S D` / Arrow keys | নড়াচড়া |
| `J` | Button 1 (Cadillacs: মারা) |
| `K` | Button 2 (Cadillacs: লাফ) |
| `J + K` | Cadillacs: special attack |
| `L` `I` `U` `O` | বাড়তি বোতাম 3–6 |
| `C` / `5` / `Shift` | Coin |
| `Enter` / `Space` | Start |
| `Win + Shift` / `H` | Controls popup |
| `F11` | Full screen চালু/বন্ধ |
| `F5` | গেম আবার শুরু |
| `Esc` | গেম থেকে menu-তে ফেরা, menu থেকে বন্ধ |

খেলা শুরু: আগে `C` (coin), তারপর `Enter`।

## কীভাবে কাজ করে

```
 keyboard ──► focused game frame ──► main.js ──► emulator-এর নিজের key
   (WASD/J/K)    (key ধরে রিপোর্ট করে)   (remap)     (arrows / z / x / right shift)
```

- **Ad block:** প্রতিটা গেমের জন্য শুধু দরকারি host allow করা আছে (`GAMES[...].hosts`)। বাকি সব request বাতিল হয়, আর popup বা নতুন window খোলার অনুমতি নেই।
- **Key remap:** Player-এর key প্রতিটা frame-এ ধরা হয়। তারপর emulator যে key চেনে সেটা পাঠানো হয় (`RETROARCH_KEYS`, `EJS_KEYS`)।
- **Security:** Page-গুলো `sandbox` আর `contextIsolation` চালু রেখে চলে, Node.js-এ page-এর কোনো access নেই।

## নতুন গেম যোগ করা

`main.js`-এর `GAMES`-এ একটা entry যোগ করো: `url`, দরকারি `hosts`, emulator-এর key set, আর popup-এর `help` লেখা। তারপর `menu.html`-এ একটা card যোগ করো।
