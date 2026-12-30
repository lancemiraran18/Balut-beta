// Makes the AI voice pack: one audio file per line in voice/, plus voice/voice.json for the game.
// From the game folder:  node tools/make-voice.mjs YOUR_GEMINI_KEY      (Node 18 or newer)
// Key: https://aistudio.google.com/apikey . Do not put it in the game files.
// Finished lines are skipped, so after a quota stop run it again later. Delete a file to redo that line.
// Your own recording saved as voice/<id>.mp3 wins; run this once (no key needed) to list it.
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import assert from 'node:assert';

// speaker (the id up to the first _) -> Gemini voice
const CAST = {
  nanay: 'Sulafat', isko: 'Puck', cust: 'Achird', tanod: 'Orus', engkanto: 'Algieba', multo: 'Enceladus', aswang: 'Algenib', rosa: 'Gacrux',
  radio: 'Fenrir', diwata: 'Vindemiatrix', nuno: 'Rasalgethi', duwende: 'Zephyr', kapre: 'Charon', tikbalang: 'Alnilam', puti: 'Achernar',
};
const RADIO = 'old Filipino AM radio horror drama announcer, theatrical and urgent, suspense building to a warning';
// id: [how to act it, what to say]. Most heard first, so a quota stop still leaves the common lines done.
const LINES = {
  isko_kampana: ['anxious, hearing the dawn bells', 'Kampana na. Kailangan ko nang umuwi.'],
  isko_dahon: ['confused and uneasy', 'Bakit tuyong dahon ang mga barya ko?'],
  isko_umaga: ['tired and defeated', 'Inabot ako ng umaga.'],
  nanay_umuwi: ['tender and worried, a mother sending her child into the night, soft and pleading', 'Anak, <short pause> umuwi ka bago sumikat ang araw.'],
  isko_call: ["a balut vendor's street cry, loud and sing-song, the first word stretched long into the quiet night", 'Baluuut! <short pause> Penoy!'],
  cust_pabili: ['relaxed and friendly, calling over a street vendor', 'Pabili nga ng balut.'],
  cust_magkano: ['curious and warm, about to haggle', 'Magkano ang penoy mo, iho?'],
  cust_mainit: ['eager and hungry, smiling', "Isa nga, 'yung mainit pa."],
  cust_salamat: ['cheerful and grateful', 'Salamat, Isko!'],
  nanay_balut: ['warm, loving and unhurried, handing her son a fresh batch', 'Heto ang bagong balut, anak.'],
  radio_manananggal: [RADIO, 'Kapag humina ang tik-tik, nariyan na ang manananggal! Asin at bawang ang pantaboy!'],
  rosa_mata: ['a low, serious warning from a caring neighbor, slow and a little afraid', 'Gabi na, Isko. Dito lang ako sa pinto buong gabi. <short pause> Kapag nakita mo ako sa iba, tingnan mo ang mata.'],
  cust_sungit: ['offended and indignant, scolding', '<pff> Ang sungit mo naman!'],
  isko_ubos: ['polite and apologetic, a bit tired', 'Ubos na po.'],
  isko_wala: ['disappointed, muttering to himself', '<sigh> Wala na akong balut.'],
  isko_takot: ['badly shaken, a terrified trembling whisper', '<gasp> Diyos ko...'],
  tanod_bukas: ['sheepish but cocky, sweet-talking his way out of paying', '<chuckle> Bukas na ang bayad, ha?'],
  engkanto_mabait: ['graceful, otherworldly and pleased, slow and smooth', 'Mabait kang bata.'],
  multo_salamat: ['faint, hollow, sorrowful whisper, fading away', 'Salamat...'],
  aswang_sariwa: ['low guttural hungry growl, savoring every word, terrifying', '<growl> Mas gusto ko ang sariwa.'],
  aswang_susunod: ['slow and sinister, disappointed but patient, a threat', 'Sige... <short pause> sa susunod. <hiss>'],
  engkanto_bastos: ['cold, insulted anger that grows, quiet menace', 'Binabastos mo ba ako?'],
  multo_gutom: ['starving and weak, a drawn-out ghostly moan', '<moan> Gutom na gutom ako...'],
  nanay_nangyari: ['panicked and close to tears, voice shaking, fussing over her hurt child', "<gasp> Anak! Ano'ng nangyari sa 'yo?"],
  rosa_halika: ['overly sweet and inviting, with something unsettling underneath', 'Isko! Ikaw pala. Halika, may ibibigay ako sa nanay mo.'],
  isko_sapat: ['overjoyed and emotional, full of hope, voice catching', "Sapat na 'to sa gamot ni Nanay."],
  isko_layo: ['out of breath, hugely relieved', '<pant> Nakalayo rin...'],
  isko_tabi: ['hushed and respectful, careful not to offend anything unseen', 'Tabi-tabi po.'],
  isko_tabako: ['uneasy, sniffing the air, half whispering', 'Amoy tabako...'],
  kapre_magalang: ["a giant's booming slow rumble, pleased and amused", 'Magalang na bata. <short pause> Ano ang tinda mo?'],
  kapre_salamat: ['generous, deep and satisfied', '<laughter> Heto ang bayad, may sobra pa.'],
  kapre_busog: ['lazy, heavy, contented rumble', 'Busog pa ako, iho.'],
  kapre_bastos: ['thunderous rage, bellowing', '<growl> Walang galang!'],
  isko_asin: ['fierce shout, scared but fighting back', 'Tamaan ka ng asin!'],
  isko_bawang: ['surprised, then triumphant', 'Ayaw niya ng bawang!'],
  nuno_babala: ['grumpy and creaky, muttering a slow warning', '<groan> Hoy... may nakatira rito.'],
  duwende_nakaw: ['mischievous, giggling, taunting in a high sing-song', '<cackle> Hihihi! Akin na ang itlog mo!'],
  diwata_bati: ['serene, gentle and ethereal, unhurried', 'Magandang gabi, <short pause> binata.'],
  diwata_basbas: ['warm, solemn and radiant, giving a blessing', 'Tapat ka sa iyong tinda. <short pause> Tanggapin mo ang basbas ko.'],
  diwata_malamig: ['disappointed and stern but calm', '<sigh> Nagbenta ka ng malamig na itlog. Wala kang basbas sa akin.'],
  isko_ligaw: ['confused, dread slowly creeping in', 'Parang nadaanan ko na ito...'],
  isko_baligtad: ['quick, determined whisper to himself', 'Binaligtad ko ang damit ko.'],
  isko_ayos: ['calmer now, matter of fact', 'Inayos ko ang damit ko.'],
  isko_tikbalang: ['sudden fright turning into amazed awe', '<gasp> Tikbalang! <short pause> Ang gintong buhok niya...'],
  isko_buhok_1: ['quietly thrilled, counting under his breath', 'Isa na.'],
  isko_buhok_2: ['excited, almost there', 'Dalawa na.'],
  tikbalang_sunod: ['proud and wild, giving in with reluctant respect', '<snort> Sa iyo na ako, bata.'],
  isko_iyak: ['worried and hushed, straining to listen', 'May umiiyak na sanggol...?'],
  isko_kawawa: ['soft, heartfelt pity', 'Kawawa naman...'],
  puti_pakiusap: ['soft, sorrowful and faraway, pleading', 'Pwede mo ba akong ihatid sa kabila ng tulay?'],
  puti_mauna: ['faint and grateful, with an eerie calm', 'Salamat. <short pause> Mauna ka.'],
  puti_sige: ['quiet, lonely resignation', '<sigh> Sige... maghihintay ako.'],
  puti_tawag: ['a haunting whisper from right behind, full of longing', '<whispers> Isko... nakalimutan mo na ba ako?'],
  puti_paalam: ['tearful, relieved gratitude, fading into the dark', 'Salamat... <short pause> hindi ka lumingon.'],
  isko_ilaw: ['dreamy and entranced, drifting toward something beautiful', 'May ilaw... <short pause> parang inaaya ako.'],
  isko_lunod: ['gasping for air after nearly drowning', '<cough> <heavy breath> Muntik na akong malunod...'],
  radio_tikbalang: [RADIO, 'Paikot-ikot ka ba sa kawayanan? Baligtarin mo ang damit mo! Tikbalang iyan!'],
  radio_buhok: [RADIO, 'Bunutin mo ang tatlong gintong buhok niya, at pasasakayin ka niya!'],
  radio_kapre: [RADIO, 'Amoy tabako sa akasya? Magsabi muna ng tabi-tabi po bago magbenta. Galante ang kapre sa magalang!'],
  radio_punso: [RADIO, 'May punso sa daan? Magsabi ng tabi-tabi po, kundi lalamig ang itlog mo!'],
  radio_diwata: [RADIO, 'May diwata sa talon. Binabasbasan niya ang tapat. Huwag ibenta ang malamig na itlog na parang mainit!'],
  radio_tiyanak: [RADIO, 'May umiiyak na sanggol sa talahib? Huwag mong pupulutin! Tiyanak iyan!'],
  radio_puti: [RADIO, 'May babaeng nakaputi sa tulay? Kung ihahatid mo siya, huwag na huwag kang lilingon!'],
  radio_santelmo: [RADIO, 'May bolang apoy na nag-aaya sa tabing-ilog? Huwag mong sundan! Santelmo iyan, lulunurin ka!'],
  radio_aswang: [RADIO, 'Ang aswang ay puwedeng magmukhang kapitbahay mo! Tingnan mo ang mata: kung baligtad ka, lumayo ka!'],
};

const root = new URL('../', import.meta.url), out = new URL('voice/', root);

// self-check: the audio must say what the subtitles say
const game = readdirSync(new URL('js/', root)).map(f => readFileSync(new URL(`js/${f}`, root), 'utf8')).join();
for (const [id, [, text]] of Object.entries(LINES)) {
  const said = text.replace(/<[^>]+>\s*/g, '').trim();
  assert([`'${said}'`, `"${said}"`, `'Radyo: ${said}'`].some(q => game.includes(q)), `${id}: no longer matches the game text`);
  assert(CAST[id.split('_')[0]], `${id}: speaker missing in CAST`);
}
for (const [, id] of game.matchAll(/'([a-z]+_[a-z0-9_]+)'/g)) assert(id in LINES, `${id}: missing in LINES`);

const key = process.argv[2] ?? process.env.GEMINI_API_KEY;
const file = id => [`${id}.mp3`, `${id}.wav`].find(f => existsSync(new URL(f, out)));
const models = ['gemini-3.8-flash-tts', 'gemini-3.8-flash-lite-tts']; // each has its own daily quota
const sleep = s => new Promise(r => setTimeout(r, s * 1000));

function wav(data) { // headerless 24 kHz mono 16-bit PCM gets a header
  if (data.subarray(0, 4).toString() === 'RIFF') return data;
  const h = Buffer.alloc(44);
  h.write('RIFF'); h.writeUInt32LE(36 + data.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16);
  h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22); h.writeUInt32LE(24000, 24); h.writeUInt32LE(48000, 28);
  h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(data.length, 40);
  return Buffer.concat([h, data]);
}

// audio bytes, '' if Gemini returned none for this line, null when no model has quota left
async function speak(voice, style, text) {
  let tries = 0;
  while (models.length) {
    const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${models[0]}:generateContent`, {
      method: 'POST',
      headers: { 'x-goog-api-key': key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text, speechMetadata: { style } }] }],
        generationConfig: { responseModalities: ['AUDIO'], speechConfig: { voiceConfig: { voice } } },
      }),
    });
    const body = await res.json().catch(() => ({}));
    if (res.ok) {
      const data = body.candidates?.[0]?.content?.parts?.find(p => p.inlineData)?.inlineData.data;
      return data ? wav(Buffer.from(data, 'base64')) : '';
    }
    const detail = JSON.stringify(body);
    const busy = res.status === 429 || res.status >= 500;
    if (res.status === 404 || /PerDay/.test(detail) || (busy && ++tries > 3)) {
      console.log(`${models.shift()} stopped: ${body.error?.message ?? res.status}`); tries = 0;
    } else if (busy) {
      const wait = Number(detail.match(/"retryDelay":"(\d+)/)?.[1] ?? 30) + 1;
      console.log(`rate limit, waiting ${wait} s`); await sleep(wait);
    } else throw new Error(`Gemini ${res.status}: ${body.error?.message}`);
  }
  return null;
}

mkdirSync(out, { recursive: true });
try {
  if (key) for (const [id, [style, text]] of Object.entries(LINES)) {
    if (file(id)) continue;
    const audio = await speak(CAST[id.split('_')[0]], style, text);
    if (audio === null) break;
    if (!audio) { console.log(`${id}: no audio returned, run again to retry`); continue; }
    writeFileSync(new URL(`${id}.wav`, out), audio); console.log(`${id} done`);
  }
} finally { // the hash in each address makes the game fetch a redone line again
  const list = {};
  for (const id in LINES) {
    const f = file(id);
    if (f) list[id] = `voice/${f}?v=${createHash('sha1').update(readFileSync(new URL(f, out))).digest('hex').slice(0, 8)}`;
  }
  const count = Object.keys(list).length;
  if (count) writeFileSync(new URL('voice.json', out), JSON.stringify(list, null, 1));
  console.log(`${count} of ${Object.keys(LINES).length} lines in the voice pack`);
  if (!key) console.log('To make the missing lines: node tools/make-voice.mjs YOUR_GEMINI_KEY');
}
