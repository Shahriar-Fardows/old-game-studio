# Old Game Studio

<p align="center">
  <a href="https://github.com/Shahriar-Fardows/old-game-studio/releases/latest/download/Arcade-Games-Setup.exe">
    <img src="https://img.shields.io/badge/Download-Windows%20Setup%20(.exe)-ffc400?style=for-the-badge&logo=windows&logoColor=black" alt="Download for Windows">
  </a>
  <br>
  <sub>Windows 10/11 · 64-bit · ~120 MB · <a href="https://github.com/Shahriar-Fardows/old-game-studio/releases">সব version</a></sub>
</p>

একটা ছোট desktop app। এটা দিয়ে browser-এ চলা পুরোনো arcade game **ad ছাড়া, full screen-এ** খেলা যায়, আর সব গেমের key একই রকম সহজ।

| # | Game | যেখান থেকে চলে |
|---|------|-----------------|
| 1 | Penguin Brothers | gam.onl |
| 2 | Mustapha (Cadillacs & Dinosaurs) | retrogames.cc |
| 3 | The King of Fighters '98 | arcadespot.com |

> গেমের কোনো file (ROM) এই repo-তে নেই। App শুধু ঐ site-গুলোর online player খোলে, তাই **internet লাগবে**।

## Install (সাধারণ user)

1. উপরের **Download** বোতাম চেপে `Arcade-Games-Setup.exe` নামান
2. ফাইলটা চালান। Windows যদি "Windows protected your PC" দেখায়, তাহলে **More info → Run anyway** চাপুন (installer-এ code signing নেই, তাই এই সতর্কবার্তা আসে)
3. Install শেষ হলে **Desktop** আর **Start Menu**-তে `Arcade Games` shortcut বসে যাবে
4. Taskbar-এ রাখতে চাইলে: Start Menu-তে `Arcade Games` → right click → **Pin to taskbar**

Uninstall: Settings → Apps → `Arcade Games` → Uninstall

## Developer হিসেবে চালানো / build

দরকার: [Node.js](https://nodejs.org) (v20 বা নতুন)

```powershell
git clone https://github.com/Shahriar-Fardows/old-game-studio.git
cd old-game-studio
npm install
npm start          # সরাসরি চালানো
npm run dist       # dist\Arcade-Games-Setup.exe বানানো
```

নতুন version ছাড়তে: `package.json`-এ `version` বাড়ান → `npm run dist` → GitHub-এ নতুন Release বানিয়ে `dist\Arcade-Games-Setup.exe` upload করুন। ফাইলের নাম একই থাকে, তাই Download বোতাম সবসময় সর্বশেষ version দেয়।

| ফাইল | কাজ |
|---|---|
| `package.json` → `build` | installer-এর config (NSIS, shortcut, নাম) |
| `build/icon.png` | অ্যাপের icon |

## Controls

| Key | কাজ |
|---|---|
| `W A S D` / Arrow keys | নড়াচড়া |
| `J` | Button 1 · Mustapha: মারা · KOF: A (light punch) |
| `K` | Button 2 · Mustapha: লাফ · KOF: B (light kick) |
| `L` | Mustapha: special attack (`J + K`-ও চলে) · KOF: D |
| `U` | KOF: C (heavy punch) |
| `I` | KOF: D (heavy kick) |
| `L` `I` `U` `O` | Penguin Brothers: বাড়তি বোতাম 3–6 |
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
