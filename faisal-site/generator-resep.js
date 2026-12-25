
(() => {
'use strict';
const TEMPLATES = {
praktek: {
label: 'Praktek Mandiri',
clinicName: '',
doctorName: '',
sip: '',
unit: '',
address: 'Jalan A. Yani Km 2 No 5\nBanjarmasin',
phone: '0511-32000000',
city: 'Banjarmasin',
layout: 'private'
},
rs: {
label: 'RS. Premiere',
clinicName: 'RS. Premiere',
doctorName: '',
sip: '',
unit: '',
address: 'Jalan A. Yani Km 5 no. 2 Banjarmasin',
phone: '',
city: 'Banjarmasin',
layout: 'institution'
},
klinik: {
label: 'Klinik Perdana',
clinicName: 'Klinik Perdana',
doctorName: '',
sip: '',
unit: '',
address: 'Jalan A. Yani Km 5 no. 21 Banjarmasin',
phone: '',
city: 'Banjarmasin',
layout: 'institution'
},
puskesmas: {
label: 'Puskesmas Padang Rembulan',
clinicName: 'Puskesmas Padang Rembulan',
doctorName: '',
sip: '',
unit: '',
address: 'Jalan A. Yani Km 5 no. 2 Banjarmasin',
phone: '',
city: 'Banjarmasin',
layout: 'institution'
}
};
const ROMAN_CHIPS = ['I', 'II', 'III', 'V', 'VII', 'X', 'XII', 'XV', 'XX', 'XXX'];
const FORM_OPTIONS = [
{ value: '', label: 'Bebas / manual', pack: '' },
{ value: 'tab', label: 'Tablet (tab)', pack: '' },
{ value: 'caps', label: 'Kapsul (caps)', pack: '' },
{ value: 'gtt. ophth.', label: 'Tetes mata / Eye drops (gtt. ophth.)', pack: 'fls' },
{ value: 'ung. ophth.', label: 'Salep mata / Eye ointment (ung. ophth.)', pack: 'tube' },
{ value: 'gtt. auric.', label: 'Tetes telinga / Ear drops (gtt. auric.)', pack: 'fls' },
{ value: 'gtt. nas.', label: 'Tetes hidung / Nasal drops (gtt. nas.)', pack: 'fls' },
{ value: 'syr.', label: 'Sirup (syr.)', pack: 'fls' },
{ value: 'susp.', label: 'Suspensi (susp.)', pack: 'fls' },
{ value: 'cr.', label: 'Krim topikal (cr.)', pack: 'tube' },
{ value: 'ung.', label: 'Salep kulit (ung.)', pack: 'tube' },
{ value: 'gel', label: 'Gel topikal (gel)', pack: 'tube' },
{ value: 'lot.', label: 'Losion topikal (lot.)', pack: 'fls' }
];
const PACK_CHIPS = [
{ value: 'fls', label: 'fls (botol)' },
{ value: 'md', label: 'md (minidose)' },
{ value: 'tube', label: 'tube' }
];
const FREQ_CHIPS = [
{ label: 'sdd', freq: 'sdd' },
{ label: 'bdd', freq: 'bdd' },
{ label: 'tdd', freq: 'tdd' },
{ label: 'qdd', freq: 'qdd' },
{ label: '6dd', freq: '6dd' }
];
const UNIT_CHIPS = [
{ label: 'tab 1', unit: 'tab 1', title: '1 tablet' },
{ label: 'caps 1', unit: 'caps 1', title: '1 kapsul' },
{ label: 'gtt 1', unit: 'gtt 1', title: '1 tetes' },
{ label: 'gtt 1-2', unit: 'gtt 1-2', title: '1-2 tetes' },
{ label: 'cth 1', unit: 'cth 1', title: '1 sendok teh (5 mL)' },
{ label: 'C 1', unit: 'C 1', title: '1 sendok makan (15 mL)' },
{ label: 'u.e.', unit: 'u.e.', title: 'Usus externus (pemakaian luar)' },
{ label: 'applic.', unit: 'applic.', title: 'Applicandum (oleskan)' }
];
const EYE_CHIPS = [
{ value: 'OD', label: 'OD (kanan)' },
{ value: 'OS', label: 'OS (kiri)' },
{ value: 'ODS', label: 'ODS (kedua)' }
];
const EAR_CHIPS = [
{ value: 'AD', label: 'AD (telinga kanan)' },
{ value: 'AS', label: 'AS (telinga kiri)' },
{ value: 'ADS', label: 'ADS (kedua telinga)' }
];
const TIME_CHIPS = [
{ value: 'a.c.', label: 'a.c.' },
{ value: 'p.c.', label: 'p.c.' },
{ value: 'd.c.', label: 'd.c.' },
{ value: 'o.n.', label: 'o.n.' },
{ value: 'o.m.', label: 'o.m.' },
{ value: 'h.s.', label: 'h.s.' }
];
const ABX_CHIPS = [
{ label: '1x (o.24.h)', freq: '1dd', time: '(o.24.h)' },
{ label: '2x (o.12.h)', freq: '2dd', time: '(o.12.h)' },
{ label: '3x (o.8.h)', freq: '3dd', time: '(o.8.h)' },
{ label: '4x (o.6.h)', freq: '4dd', time: '(o.6.h)' }
];
const PRN_CTX_CHIPS = ['(febris)', '(dolor)', '(vomitus)', '(nausea)', '(siccus)', '(tussis)', '(pruritus)', '(diarrhoea)', '(vertigo)'];
const ID_WORD_MAP = [
[/\bsebelum\s+makan\b/i, 'a.c.'],
[/\bsesudah\s+makan\b|\bsetelah\s+makan\b/i, 'p.c.'],
[/\bsaat\s+makan\b|\bbersama\s+makan\b/i, 'd.c.'],
[/\bmata\s+kanan\b/i, 'OD'],
[/\bmata\s+kiri\b/i, 'OS'],
[/\bkedua\s+mata\b/i, 'ODS'],
[/\btelinga\s+kanan\b/i, 'AD'],
[/\btelinga\s+kiri\b/i, 'AS'],
[/\bkedua\s+telinga\b/i, 'ADS'],
[/\bsendok\s+teh\b/i, 'cth'],
[/\bsendok\s+makan\b/i, 'C'],
[/\bsetiap\s+malam\b|\btiap\s+malam\b|\bmalam\s+hari\b/i, 'o.n.'],
[/\bsetiap\s+pagi\b|\btiap\s+pagi\b|\bpagi\s+hari\b/i, 'o.m.'],
[/\bwaktu\s+tidur\b|\bsebelum\s+tidur\b/i, 'h.s.'],
[/\bsehari\b|\bkali\b/i, 'sdd / bdd / tdd'],
[/\btetes\b/i, 'gtt'],
[/\btablet\b/i, 'tab'],
[/\bkapsul\b/i, 'caps'],
[/\bsirup\b/i, 'syr.'],
[/\bsuspensi\b/i, 'susp.'],
[/\bkrim\b/i, 'cr.'],
[/\blosion\b/i, 'lot.'],
[/\bsalep\b|\boles\b/i, 'ung. / u.e.'],
[/\bdemam\b/i, '(febris)'],
[/\bnyeri\b|\bsakit\b/i, '(dolor)'],
[/\bmuntah\b/i, '(vomitus)'],
[/\bmual\b/i, '(nausea)'],
[/\bmata\s+kering\b|\bmengganjal\b|\bkering\b/i, '(siccus)'],
[/\bbatuk\b/i, '(tussis)'],
[/\bgatal\b/i, '(pruritus)'],
[/\bdiare\b/i, '(diarrhoea)'],
[/\bpusing\b|\bberputar\b/i, '(vertigo)'],
[/\bbila\b|\bkalau\b|\bjika\b|\bperlu\b/i, 'prn'],
[/\b(makan|sesudah|sebelum|pagi|siang|malam|tidur|minum|pakai|kanan|kiri|kedua|jam|setelah|tiap|setiap|untuk|dengan|atau|dan|telinga|hidung)\b/i, 'istilah Latin standar']
];
function toRoman(num) {
const n = Math.floor(Number(num));
if (!Number.isFinite(n) || n < 1 || n > 3999) return '';
const map = [[1000,'M'],[900,'CM'],[500,'D'],[400,'CD'],[100,'C'],[90,'XC'],[50,'L'],[40,'XL'],[10,'X'],[9,'IX'],[5,'V'],[4,'IV'],[1,'I']];
let v = n, out = '';
for (const [val, sym] of map) { while (v >= val) { out += sym; v -= val; } }
return out;
}
function fromRoman(str) {
const s = String(str || '').toUpperCase().replace(/^NO\.?\s*/i, '').trim();
if (/^\d+$/.test(s)) return Number(s);
const vals = { I:1, V:5, X:10, L:50, C:100, D:500, M:1000 };
if (!s || !/^[IVXLCDM]+$/.test(s)) return null;
let total = 0;
for (let i = 0; i < s.length; i++) {
const cur = vals[s[i]], next = vals[s[i + 1]] || 0;
total += cur < next ? -cur : cur;
}
return total > 0 ? total : null;
}
function formatQtyRoman(qtyRaw) {
const cleaned = String(qtyRaw || '').trim().replace(/^no\.?\s*/i, '').trim();
if (!cleaned) return '';
if (/^\d+$/.test(cleaned)) {
const rom = toRoman(Number(cleaned));
return rom ? `No. ${rom}` : `No. ${cleaned}`;
}
if (/^[ivxlcdm]+$/i.test(cleaned)) return `No. ${cleaned.toUpperCase()}`;
return `No. ${cleaned}`;
}
function detectNonLatin(sig) {
const hits = [];
ID_WORD_MAP.forEach(([re, sug]) => {
const m = String(sig || '').match(re);
if (m) hits.push(`"${m[0]}" → ${sug}`);
});
return [...new Set(hits)].slice(0, 3);
}
function isEyeForm(drug) {
const f = String(drug.form || '').toLowerCase();
const n = String(drug.name || '').toLowerCase();
const s = String(drug.signatura || '').toLowerCase();
return f === 'gtt. ophth.' || f === 'ung. ophth.' || /gtt\.?\s*ophth|ung\.?\s*ophth/.test(n) || /\b(od|os|ods)\b/.test(s);
}
function isEarForm(drug) {
const f = String(drug.form || '').toLowerCase();
const n = String(drug.name || '').toLowerCase();
const s = String(drug.signatura || '').toLowerCase();
return f === 'gtt. auric.' || /gtt\.?\s*auric/.test(n) || /\b(ad|as|ads)\b/.test(s);
}
function isTopicalForm(drug) {
const f = String(drug.form || '').toLowerCase();
return f === 'cr.' || f === 'ung.' || f === 'gel' || f === 'lot.';
}
function needsPack(drug) {
const f = String(drug.form || '').toLowerCase();
return isEyeForm(drug) || isEarForm(drug) || isTopicalForm(drug) || f === 'gtt. nas.' || f === 'syr.' || f === 'susp.' || Boolean(drug.pack);
}
function formatDrugTitle(drug) {
let base = String(drug.name || '').trim();
if (!base) return '';
const f = String(drug.form || '').trim();
const p = String(drug.pack || '').trim();
if (f && !base.toLowerCase().includes(f.toLowerCase())) base += ` ${f}`;
if (p && !new RegExp(`\\b${p}\\b`, 'i').test(base)) base += ` ${p}`;
return base;
}
function parseSignaParts(sig) {
const raw = String(sig || '').trim();
const prn = /\bprn\b/i.test(raw);
const freqM = raw.match(/\b(sdd|bdd|tdd|qdd|[1-6]dd)\b/i);
const unitM = raw.match(/\b(gtt\s*1-2|gtt\s*\d+|cth\s*[\d½¼¾.,-]+|C\s*[\d½¼¾.,-]+|tab\s*[\d½¼¾.,-]+|caps?\s*[\d½¼¾.,-]+|u\.e\.|applic\.)(?=\s|$)/i);
const organM = raw.match(/\b(ODS|OD|OS|ADS|AD|AS)\b/);
const timeM = raw.match(/(\(o\.\d+\.h\)|\b(?:a\.c\.|p\.c\.|d\.c\.|o\.n\.|o\.m\.|h\.s\.|ac|pc|dc)(?=\s|$|\())/i);
let ctx = '';
const tailM = raw.match(/\(([^)]+)\)\s*$/);
if (tailM && !/^o\.\d+\.h$/i.test(tailM[1].trim())) ctx = tailM[1].trim();
return {
prn,
freq: freqM ? freqM[1].toLowerCase() : '',
unit: unitM ? unitM[1].replace(/\s+/g, ' ').trim() : '',
eye: organM ? organM[1].toUpperCase() : '',
time: timeM ? timeM[1] : '',
ctx
};
}
function buildLatinSigna(parts) {
const out = ['S'];
if (parts.prn) out.push('prn');
if (parts.freq) out.push(parts.freq);
if (parts.unit) out.push(parts.unit);
if (parts.eye) out.push(parts.eye);
if (parts.time) out.push(parts.time);
if (parts.prn && parts.ctx) out.push(`(${parts.ctx.replace(/^\(|\)$/g, '').trim()})`);
return out.join(' ');
}
const FORM_LABEL_ID = {
'tab': 'tablet', 'caps': 'kapsul', 'gtt. ophth.': 'tetes mata', 'ung. ophth.': 'salep mata',
'gtt. auric.': 'tetes telinga', 'gtt. nas.': 'tetes hidung', 'syr.': 'sirup', 'susp.': 'suspensi',
'cr.': 'krim', 'ung.': 'salep kulit', 'gel': 'gel', 'lot.': 'losion'
};
const PACK_LABEL_ID = { fls: 'botol', md: 'minidose', tube: 'tube' };
const FREQ_LABEL_ID = { sdd: '1 kali sehari', '1dd': '1 kali sehari', bdd: '2 kali sehari', '2dd': '2 kali sehari', tdd: '3 kali sehari', '3dd': '3 kali sehari', qdd: '4 kali sehari', '4dd': '4 kali sehari', '5dd': '5 kali sehari', '6dd': '6 kali sehari' };
const ORGAN_LABEL_ID = { OD: 'pada mata kanan', OS: 'pada mata kiri', ODS: 'pada kedua mata', AD: 'pada telinga kanan', AS: 'pada telinga kiri', ADS: 'pada kedua telinga' };
const TIME_LABEL_ID = { 'a.c.': 'sebelum makan', ac: 'sebelum makan', 'p.c.': 'sesudah makan', pc: 'sesudah makan', 'd.c.': 'saat makan', dc: 'saat makan', 'o.n.': 'setiap malam', 'o.m.': 'setiap pagi', 'h.s.': 'sebelum tidur malam', 'a.n.': 'sebelum tidur malam', 'o.h.': 'setiap jam', 'm.': 'pagi hari', 'mane': 'pagi hari', 'v.': 'sore hari', 'vesp.': 'sore hari', 'noct.': 'malam hari', 'm. et v.': 'pagi dan sore', 'o.2.h.': 'setiap 2 jam', 'o.4.h.': 'setiap 4 jam', 'o.6.h.': 'setiap 6 jam', 'o.8.h.': 'setiap 8 jam', 'o.12.h.': 'setiap 12 jam', '(o.2.h)': 'setiap 2 jam', '(o.4.h)': 'setiap 4 jam', '(o.24.h)': 'setiap 24 jam', '(o.12.h)': 'setiap 12 jam', '(o.8.h)': 'setiap 8 jam', '(o.6.h)': 'setiap 6 jam' };
const CTX_LABEL_ID = { febris: 'demam', dolor: 'nyeri', vomitus: 'muntah', nausea: 'mual', siccus: 'mata kering/mengganjal', tussis: 'batuk', pruritus: 'gatal', diarrhoea: 'diare', vertigo: 'pusing berputar' };
function translateDrugID(drug) {
const rawName = String(drug.name || '').trim() || '(nama obat kosong)';
const qtyNum = fromRoman(drug.qty);
const qtyText = qtyNum ? String(qtyNum) : String(drug.qty || '').trim();
const f = String(drug.form || '').trim();
const p = String(drug.pack || '').trim();
const formId = FORM_LABEL_ID[f] || '';
const packId = PACK_LABEL_ID[p] || '';
const takeParts = ['Ambillah'];
if (qtyText) takeParts.push(qtyText);
if (packId) takeParts.push(packId);
if (formId && !rawName.toLowerCase().includes(formId)) takeParts.push(formId);
takeParts.push(rawName);
const sigParts = parseSignaParts(drug.signatura);
const sigBits = [];
if (sigParts.prn) sigBits.push('bila perlu,');
if (sigParts.unit) {
const u = sigParts.unit;
if (/^u\.e\.$/i.test(u)) sigBits.push('untuk pemakaian luar');
else if (/^applic\.$/i.test(u)) sigBits.push('oleskan/gunakan secukupnya');
else if (/^gtt\s+/i.test(u)) sigBits.push(u.replace(/^gtt\s+/i, '') + ' tetes');
else if (/^cth\s+/i.test(u)) sigBits.push(u.replace(/^cth\s+/i, '') + ' sendok teh (5 mL)');
else if (/^C\s+/.test(u)) sigBits.push(u.replace(/^C\s+/, '') + ' sendok makan (15 mL)');
else if (/^tab\s+/i.test(u)) sigBits.push(u.replace(/^tab\s+/i, '') + ' tablet');
else if (/^caps?\s+/i.test(u)) sigBits.push(u.replace(/^caps?\s+/i, '') + ' kapsul');
else sigBits.push(u);
}
if (sigParts.freq) sigBits.push(FREQ_LABEL_ID[sigParts.freq] || sigParts.freq);
if (sigParts.time) sigBits.push(TIME_LABEL_ID[sigParts.time.toLowerCase()] || TIME_LABEL_ID[sigParts.time] || sigParts.time);
if (sigParts.eye) sigBits.push(ORGAN_LABEL_ID[sigParts.eye] || sigParts.eye);
if (sigParts.prn && sigParts.ctx) {
const c = sigParts.ctx.toLowerCase();
sigBits.push(`(bila ${CTX_LABEL_ID[c] || sigParts.ctx})`);
}
const sigSentence = sigBits.length ? `Tandailah: ${sigBits.join(' ')}.` : (drug.signatura.trim() ? `Tandailah: ${drug.signatura.trim()}.` : 'Aturan pakai belum diisi.');
return `${takeParts.join(' ')}. ${sigSentence}`;
}
const STORAGE_CATALOG = 'resep_generator_fornas_custom_v1';
const BUILTIN_CATALOG = [
{ name: 'Omeprazole caps 20mg', qty: 'X', signatura: 'S sdd caps 1 ac', category: 'GI / PPI' },
{ name: 'Lansoprazole caps 30 mg', qty: 'X', signatura: 'S 1dd caps I ac', category: 'GI / PPI' },
{ name: 'Paracetamol tab 500 mg', qty: 'X', signatura: 'S prn 3dd tab I pc', category: 'Analgetik' },
{ name: 'Natrium Diklofenak tab 50 mg', qty: 'X', signatura: 'S 2dd tab I pc', category: 'NSAID' },
{ name: 'Ibuprofen tab 400 mg', qty: 'X', signatura: 'S 3dd tab I pc', category: 'NSAID' },
{ name: 'Amitriptilin tab 25 mg', qty: 'X', signatura: 'S 1dd tab I pc', category: 'Neurologi' },
{ name: 'Betahistin mesylate tab 12 mg', qty: 'X', signatura: 'S 3dd tab I pc', category: 'Vertigo' },
{ name: 'Domperidone tab 10 mg', qty: 'X', signatura: 'S prn 3dd tab I ac', category: 'Antiemetik' },
{ name: 'Sumatriptan caps 100 mg', qty: 'X', signatura: 'S 1dd cap ½', category: 'Migrain' },
{ name: 'Prednison tab 5 mg', qty: 'L', signatura: 'S 3dd tab IV pc', category: 'Kortikosteroid' },
{ name: 'Vitamin B12 tab 500 mcg', qty: 'X', signatura: 'S 3dd tab I pc', category: 'Vitamin' },
{ name: 'Zolpidem tab 10 mg', qty: 'VII', signatura: 'S sdd tab I hs', category: 'Psikiatri' },
{ name: 'Flurazepam tab 15 mg', qty: 'VII', signatura: 'S sdd tab I hs', category: 'Psikiatri' },
{ name: 'Fluoxetin tab 20 mg', qty: 'VII', signatura: 'S sdd tab I pc', category: 'Psikiatri' },
{ name: 'Sertraline tab 50 mg', qty: 'XIV', signatura: 'S 1dd tab I pc', category: 'Psikiatri' },
{ name: 'Haloperidol tab 2 mg', qty: 'LX', signatura: 'S 1dd tab I pc', category: 'Psikiatri' },
{ name: 'Diazepam tab 5 mg', qty: 'XXX', signatura: 'S 1dd tab I pc', category: 'Psikiatri' },
{ name: 'Amoksisilin tab 500 mg', qty: 'XV', signatura: 'S 3dd tab 1 pc (o.8.h)', category: 'Antibiotik' },
{ name: 'Asiklovir tab 800 mg', qty: 'XXXV', signatura: 'S 5dd tab I pc', category: 'Antivirus' },
{ name: 'Valasiklovir tab 1000 mg', qty: 'XXI', signatura: 'S 3dd tab I pc', category: 'Antivirus' },
{ name: 'Cetirizin tab 10 mg', qty: 'X', signatura: 'S 1dd tab I hs', category: 'Antihistamin' },
{ name: 'Loratadin tab 10 mg', qty: 'X', signatura: 'S 1dd tab I pc', category: 'Antihistamin' },
{ name: 'Ketokonazol krim 2%', qty: 'I tube', signatura: 'S 2dd ue', category: 'Kulit / Jamur' },
{ name: 'Mikonazol krim 2%', qty: 'I tube', signatura: 'S 2dd ue', category: 'Kulit / Jamur' },
{ name: 'Griseofulvin tab 500 mg', qty: 'XIV', signatura: 'S 1dd tab I pc', category: 'Antijamur' },
{ name: 'Terbinafin tab 250 mg', qty: 'XIV', signatura: 'S 1dd tab I pc', category: 'Antijamur' },
{ name: 'Mometason furoat krim 0,1%', qty: 'I tube', signatura: 'S 1dd ue', category: 'Kulit / Steroid' },
{ name: 'Betametason valerat krim 0,1%', qty: 'I tube', signatura: 'S 2dd ue', category: 'Kulit / Steroid' },
{ name: 'Kloramfenikol tetes mata 0,5%', qty: 'I botol', signatura: 'S 4dd gtt I ODS', category: 'Mata / Antibiotik' },
{ name: 'Kloramfenikol salep mata 1%', qty: 'I tube', signatura: 'S 3dd ue ODS', category: 'Mata / Antibiotik' },
{ name: 'Eritromisin salep mata 0,5%', qty: 'I tube', signatura: 'S 3dd ue OD', category: 'Mata / Antibiotik' },
{ name: 'Timolol maleat tetes mata 0,5%', qty: 'I botol', signatura: 'S 1dd gtt I OD', category: 'Mata' },
{ name: 'Asetazolamid tab 250 mg', qty: 'X', signatura: 'S 4dd tab I pc', category: 'Mata' },
{ name: 'Karbogliserin tetes telinga 10%', qty: 'I botol', signatura: 'S 3dd gtt III AD', category: 'THT' },
{ name: 'Flutikason furoat nasal spray', qty: 'I botol', signatura: 'S 1dd I semprot/lubang hidung', category: 'THT' },
...[{"name": "Abakavir", "intl": "abacavir", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Adenosin", "intl": "adenosine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Afatinib", "intl": "afatinib", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Air steril untuk injeksi", "intl": "sterile water for injection", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Air untuk irigasi", "intl": "water for irigation", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Akarbose", "intl": "acarbose", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Akuades", "intl": "aquadest", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Albendazol", "intl": "albendazole", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Albumin serum normal (human albumin)", "intl": "albumin serum normal (human albumin)", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Alektinib", "intl": "alectinib", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Alendronat", "intl": "alendronate", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Alopurinol", "intl": "allopurinol", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Alprazolam", "intl": "alprazolam", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Alteplase", "intl": "alteplase", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amfoterisin b", "intl": "amphotericin B", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amikasin", "intl": "amikacin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Aminofilin", "intl": "aminophylline", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amiodaron", "intl": "amiodarone", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amitriptilin", "intl": "amitriptyline", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amlodipin", "intl": "amlodipine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Amoksisilin", "intl": "amoxicillin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Ampisilin", "intl": "ampicillin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin basal: insulin detemir", "intl": "Analog Basal Insulin: insulin detemir", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin basal: insulin glargine", "intl": "Analog Basal Insulin: insulin glargine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin campuran: co-formulation 70% insulin degludec (ultra-long acting insulin) dan 30% insulin aspart", "intl": "Analog Mix Insulin: Co-formulation 70% insulin degludec (ultra-long acting insulin) and 30% insulin aspart", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin campuran: kombinasi 50% insulin protamine lispro dan 50% insulin lispro", "intl": "Analog Mix Insulin: combination of 50% insulin protamine lispro and 50% insulin lispro", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin campuran: kombinasi 70% insulin protamine aspart dan 30% insulin aspart", "intl": "Analog Mix Insulin: combination of 70% insulin protamine aspart and 30% insulin aspart", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin campuran: kombinasi 75% insulin protamine lispro dan 25% insulin lispro", "intl": "Analog Mix Insulin: combination of 75% insulin protamine lispro and 25% insulin lispro", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin prandial: insulin aspart", "intl": "Analog Prandial Insulin: insulin aspart", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin prandial: insulin glulisin", "intl": "Analog Prandial Insulin: insulin glulisin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Analog insulin prandial: insulin lispro", "intl": "Analog Prandial Insulin: insulin lispro", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Anastrozol", "intl": "anastrozole", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Anestetik lokal gigi, kombinasi kdt/fdc mengandung lidokain dan epinefrin", "intl": "dental local anesthetic, fixed dose combination (FDC) contains lidocaine and epinephrine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Antasida, kombinasi aluminium  hidroksida dan magnesium hidroksida", "intl": "antacid, combination of aluminum hydroxide and magnesium hydroxide", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Antibakteri, kombinasi kdt/fdc mengandung basitrasin dan polimiksin b", "intl": "antibacterial, fixed dose combination (FDC) contains bacitracin and polymyxin B", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Anti-d (rho(d)) imunoglobulin", "intl": "anti-D (Rho(D)) immunoglobulin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Antifungi, kombinasi kdt/fdc mengandung asam benzoat dan asam salisilat", "intl": "antibacterial, fixed dose combination (FDC) contains benzoic acid and salicylic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Antihemoroid, kombinasi kdt/fdc mengandung bismut subgalat, heksaklorofen, lidokain, dan seng oksida", "intl": "antihemorrhoids, fixed dose  combination (FDC) containing bismuth subgalate, hexachlorophene, lidocaine, and zinc oxide", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Aripiprazol", "intl": "aripiprazole", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Artesunat", "intl": "artesunate", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Articulating paper", "intl": "articulating paper", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam asetat", "intl": "acetic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam asetilsalisilat (asetosal)", "intl": "acetylsalicylic acid (acetosal)", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam askorbat (vitamin c)", "intl": "ascorbic acid (vit C)", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam folat", "intl": "folic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam fusidat", "intl": "fusidic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam ibandronat", "intl": "ibandronic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam mefenamat", "intl": "mefenamic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam pipemidat", "intl": "pipemidic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam retinoat", "intl": "retinoic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam salisilat", "intl": "salicylic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam traneksamat", "intl": "tranexamic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam ursodeoksikolat", "intl": "ursodeoxycholic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asam zoledronat", "intl": "zoledronic acid", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asetazolamid", "intl": "acetazolamide", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asiklovir", "intl": "aciclovir", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Asparaginase", "intl": "asparaginase", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Atapulgit", "intl": "attapulgite", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Atenolol", "intl": "atenolol", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Atorvastatin", "intl": "atorvastatin", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Atrakurium", "intl": "atracurium", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Atropin", "intl": "atropine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Azatioprin", "intl": "azathioprine", "qty": "", "signatura": "", "category": "e-Fornas A"}, {"name": "Azitromisin", "intl": "azithromycin", "qty": "", "signatura": "", "category": "e-Fornas A"}]
];
const FORNAS_PACKED = {"A":"Abakavir|abacavir;Adenosin|adenosine;Afatinib;Air steril untuk injeksi|sterile water for injection;Air untuk irigasi|water for irigation;Akarbose|acarbose;Akuades|aquadest;Albendazol|albendazole;Albumin serum normal (human albumin);Alektinib|alectinib;Alendronat|alendronate;Alopurinol|allopurinol;Alprazolam;Alteplase;Amfoterisin B|amphotericin B;Amikasin|amikacin;Aminofilin|aminophylline;Amiodaron|amiodarone;Amitriptilin|amitriptyline;Amlodipin|amlodipine;Amoksisilin|amoxicillin;Ampisilin|ampicillin;Analog Insulin Basal: insulin detemir|Analog Basal Insulin: insulin detemir;Analog Insulin Basal: insulin glargine|Analog Basal Insulin: insulin glargine;Analog Insulin Campuran: Co-formulation 70% insulin degludec (ultra-long acting insulin) dan 30% insulin aspart|Analog Mix Insulin: Co-formulation 70% insulin degludec (ultra-long acting insulin) and 30% insulin aspart;Analog Insulin Campuran: kombinasi 50% insulin protamine lispro dan 50% insulin lispro|Analog Mix Insulin: combination of 50% insulin protamine lispro and 50% insulin lispro;Analog Insulin Campuran: kombinasi 70% insulin protamine aspart dan 30% insulin aspart|Analog Mix Insulin: combination of 70% insulin protamine aspart and 30% insulin aspart;Analog Insulin Campuran: kombinasi 75% insulin protamine lispro dan 25% insulin lispro|Analog Mix Insulin: combination of 75% insulin protamine lispro and 25% insulin lispro;Analog Insulin Prandial: insulin aspart|Analog Prandial Insulin: insulin aspart;Analog Insulin Prandial: insulin glulisin|Analog Prandial Insulin: insulin glulisin;Analog Insulin Prandial: insulin lispro|Analog Prandial Insulin: insulin lispro;Anastrozol|anastrozole;Anestetik lokal gigi, kombinasi KDT/FDC mengandung lidokain dan epinefrin|dental local anesthetic, fixed dose combination (FDC) contains lidocaine and epinephrine;Antasida, kombinasi aluminium  hidroksida dan magnesium hidroksida|antacid, combination of aluminum hydroxide and magnesium hydroxide;Antibakteri, kombinasi KDT/FDC mengandung basitrasin dan polimiksin B|antibacterial, fixed dose combination (FDC) contains bacitracin and polymyxin B;Anti-D (Rho(D)) imunoglobulin|anti-D (Rho(D)) immunoglobulin;Antifungi, kombinasi KDT/FDC mengandung asam benzoat dan asam salisilat|antibacterial, fixed dose combination (FDC) contains benzoic acid and salicylic acid;Antihemoroid, kombinasi KDT/FDC mengandung bismut subgalat, heksaklorofen, lidokain, dan seng oksida|antihemorrhoids, fixed dose  combination (FDC) containing bismuth subgalate, hexachlorophene, lidocaine, and zinc oxide;Aripiprazol|aripiprazole;Artesunat|artesunate;Articulating paper;Asam asetat|acetic acid;Asam asetilsalisilat (asetosal)|acetylsalicylic acid (acetosal);Asam askorbat (vitamin C)|ascorbic acid (vit C);Asam folat|folic acid;Asam fusidat|fusidic acid;Asam ibandronat|ibandronic acid;Asam mefenamat|mefenamic acid;Asam pipemidat|pipemidic acid;Asam retinoat|retinoic acid;Asam salisilat|salicylic acid;Asam traneksamat|tranexamic acid;Asam ursodeoksikolat|ursodeoxycholic acid;Asam zoledronat|zoledronic acid;Asetazolamid|acetazolamide;Asiklovir|aciclovir;Asparaginase;Atapulgit|attapulgite;Atenolol;Atorvastatin;Atrakurium|atracurium;Atropin|atropine;Azatioprin|azathioprine;Azitromisin|azithromycin","B":"Bahan tumpatan sementara|temporary filling material;Barium sulfat|barium sulfate;Basiliksimab|basiliximab;Bedak salisil|salicyl powder;Bedakuilin fumarat|bedaquiline fumarate;Bendamustin|bendamustine;Benzatin benzilpenisilin|benzathine benzylpenicillin;Beraprost sodium;Betahistin|betahistine;Betaksolol|betaxolol;Betametason|betamethasone;Bikalutamid|bicalutamide;Bisakodil|bisacodyl;Bisoprolol;Bleomisin|bleomycin;Bortezomib;Brentuksimab vedotin|brentuximab vedotin;Brinzolamid|brinzolamide;Bromokriptin|bromocriptine;Budesonid|budesonide;Bupivakain|bupivacaine;Bupivakain heavy|bupivacaine heavy;Busulfan","C":"Cisaprid|cisapride","D":"Dabigatran eteksilat|dabigatran etexilate;Dakarbazin|dacarbazine;Daklatasvir|daclatasvir;Daktinomisin|dactinomycin;Dapson|dapsone;Daunorubisin|daunorubicin;Deferasiroks|deferasirox;Deferipron|deferiprone;Deferoksamin|deferoxamine;Deksametason|dexamethasone;Deksmedetomidin|dexmedetomidine;Delamanid;Desfluran|desflurane;Desmopresin|desmopressin;Desogestrel;Desoksimetason|desoximetasone;Dialisa peritoneal|peritoneal dialysis;Diazepam;Dienogest;Dietilkarbamazin|diethylcarbamazine;Difenhidramin|diphenhydramine;Diflukortolon valerat|diflucortolone valerate;Digoksin|digoxin;Diltiazem;Dimenhidrinat|dimenhydrinate;Dinatrium edetat|disodium edetate;Dinatrium klodronat|clodronate disodium;DMSA (dimercaptosuccinic acid);Dobutamin|dobutamine;Doksazosin|doxazosin;Doksisiklin|doxycycline;Doksorubisin|doxorubicin;Dolutegravir;Domperidon|domperidone;Donepezil;Dopamin|dopamine;Dosetaksel|docetaxel;DTPA (diethylenetriamine pentaacetic acid);Dutasterid|dutasteride","E":"Efavirenz;Efedrin|ephedrine;Eksemestan|exemestane;Eltrombopag;Enoksaparin sodium|enoxaparine sodium;Entekavir|entecavir;Epinefrin (adrenalin)|epinephrine (adrenaline);Epirubisin|epirubicin;Ergotamin|ergotamine;Eribulin;Eritromisin|erythromycin;Eritropoietin-alfa|erythropoietin-alfa;Eritropoietin-beta|erythropoietin-beta;Erlotinib;Esitalopram|escitalopram;Esomeprazol|esomeprazole;Estrogen terkonjugasi|conjugated estrogens;Etambutol|ethambutol;Etanercept;Etanol 70%|ethanol 70%;Ethylenediamine tetramethylene phosphonic acid (153-Sm-EDTMP);Etil klorida|ethyl chloride;Etonogestrel;Etoposid|etoposide;Eugenol;Everolimus","F":"Faktor IX|factor IX;Faktor koagulasi II, faktor koagulasi VII, faktor koagulasi IX, faktor koagulasi X|coagulation factor II, coagulation factor VII, coagulation factor IX, coagulation factor X;Faktor VIIa (rekombinan)|factor VIIa (recombinant);Faktor VIII (konsentrat)|faktor VIII (concentrate);FDG (fluoro deoxy glucose);Febuksostat|febuxostat;Fenilefrin HCl|phenylephrine HCl;Fenitoin|phenytoin;Fenobarbital|phenobarbital;Fenofibrat|fenofibrate;Fenoksimetil penisilin (penisilin V)|phenoxymethylpenicillin (penicillin V);Fenoterol HBr;Fentanil|fentanyl;Ferakrilum|feracrylum;Ferro sulfat|ferrous sulfate;Filgrastim;Finasterid|finasteride;Fitomenadion (vitamin K1)|phytomenadione (vitamin K1);Fludarabin|fludarabine;Fludrokortison|fludrocortisone;Flufenazin dekanoat|flufenazine decanoate;Flukonazol|fluconazole;Fluoksetin|fluoxetine;Fluor;Fluorometolon|fluorometholone;Fluorourasil|fluorouracil;Flusinolon asetonid|fluocinolone acetonide;Flutikason furoat|fluticasone furoate;Flutikason propionat|fluticasone propionate;Fluvoksamin|fluvoxamine;Fondaparinuks|fondaparinux;Formokresol|formocresol;Fosfomisin trometamol|fosfomycin trometamol;Fraksi protein plasma|plasma protein fraction;Framisetin sulfat|framycetin sulphate;Fulvestrant;Furosemid|furosemide","G":"Gabapentin;Gadobutrol;Gadoksetat disodium|gadoxetate disodium;Gadoteric acid;Galactose microparticle;Gansiklovir|ganciclovir;Garam oralit|oral rehydration salt;Gefitinib;Gemfibrozil;Gemsitabin|gemcitabine;Gentamisin|gentamicin;Glibenklamid|glibenclamide;Gliklazid|gliclazide;Glikopironium|glycopyrronium;Glikuidon|gliquidone;Glimepirid|glimepiride;Glipizid|glipizide;Gliseril trinitrat|glyceryl trinitrate;Gliserol|glycerol;Goserelin asetat|goserelin acetate;Green pit viper antivenin;Griseofulvin","H":"Haloperidol;Haloperidol dekanoat|haloperidol decanoate;Hemato polivalent snake antivenin;Hemodialisa|hemodialysis;Heparin, Na (non porcine);Hepatitis B imunoglobulin (human)|hepatitis B immunoglobulin (human);Hidrogen peroksida|hydrogen peroxide;Hidroklorotiazid|hydrochlorothiazide;Hidrokortison|hydrocortisone;Hidroksiklorokuin|hydroxychloroquine;Hidroksiurea|hydroxyurea;Hidromorfon|hydromorphone;Hiosin butilbromida|hyoscine butylbromide;Homatropin|homatropine;Human Insulin Basal: insulin NPH (Neutral Protamine Hagedorn)|Human Basal Insulin: NPH insulin (Neutral Protamine Hagedorn);Human Insulin Campuran: kombinasi 70% insulin NPH dan 30% insulin regular|Human Mix Insulin: combination of 70% NPH insulin and 30% regular insulin;Human Insulin Prandial: insulin regular|Human Insulin Prandial: regular insulin;Human tetanus imunoglobulin","I":"Ibuprofen;Idarubisin|idarubicin;Ifosfamid|ifosfamide;Iloprost;Imatinib mesilat|imatinib mesylate;Imidafenasin|imidaphenacin;Imidapril;Imunoglobulin intravena|intravenous immunoglobulin;Indakaterol|indacaterol;Iodiksanol|iodixanol;Iodium 131;Ioheksol|iohexol;Iopamidol;Iopromid|iopromide;Ipratropium bromida|ipratropium bromide;Irbesartan;Irinotekan|irinotecan;Isofluran|isoflurane;Isoniazid;Isosorbid dinitrat|isosorbide dinitrate;Itrakonazol|itraconazole;IUD levonorgestrel;Ivabradin|ivabradine;Ivermektin|ivermectin","K":"Kafein|caffeine;Kalamin|calamine;Kalium aspartat|potassium aspartate;Kalium klorida|potassium chloride;Kalsitriol|calcitriol;Kalsium folinat (leukovorin, Ca)|calcium folinate (leucovorin, Ca);Kalsium glukonat|calcium gluconate;Kalsium hidroksida|calcium hydroxide;Kalsium karbonat (setara dengan 500 mg Ca elemental)|calcium carbonate (equivalent to 500 mg elemental Ca);Kalsium laktat (kalk)|calcium lactate (calc);Kalsium polistiren sulfonat|calcium polystyrene sulfonate;Kandesartan|candesartan;Kapesitabin|capecitabine;Kaptopril|captopril;Karbamazepin|carbamazepine;Karbimazol|carbimazole;Karbogliserin|carboglycerin;Karboksimetilselulosa|carboxymethylcellulose;Karboplatin|carboplatin;Karvedilol|carvedilol;Ketamin|ketamine;Ketokonazol|ketoconazole;Ketoprofen;Ketorolak|ketorolac;King cobra antivenin;Klaritromisin|clarithromycin;Klindamisin|clindamycin;Klobazam|clobazam;Klobetasol propionat|clobetasol propionate;Klofazimin|clofazimine;Kloksasilin|cloxacillin;Klonazepam|clonazepam;Klonidin|clonidine;Klopidogrel|clopidogrel;Kloral hidrat|chloral hydrate;Klorambusil|chlorambucil;Kloramfenikol|chloramphenicol;Klorfeniramin|chlorphenamine;Klorfenol kamfer mentol (CHKM)|chlorophenol camphor menthol;Klorheksidin|chlorhexidine;Klorokuin|chloroquine;Klorpromazin|chlorpromazine;Klotrimazol|clotrimazole;Klozapin|clozapine;Kodein|codeine;Kolekalsiferol (vitamin D3)|colecalciferol;Kolestiramin|colestyramine;Kolkisin|colchicine;Kombinasi deksametason asetat, thymol, paraklorfenol, dan campor|combination of dexamethasone acetate, thymol, parachlorphenol, anf camphor;Kombinasi KDT/FDC (anak) mengandung zidovudin, lamivudin dan nevirapin|fixed dose combination (FDC) contains zidovudine, lamivudine, and nevirapine;Kombinasi KDT/FDC (LPV/r) mengandung lopinavir dan ritonavir|fixed dose combination (FDC) contains lopinavir and ritonavir;Kombinasi KDT/FDC mengandung abakavir dan lamivudin|Fixed Dose Combination (FDC) contains  abacavir and lamivudine;Kombinasi KDT/FDC mengandung amoksisilin dan asam klavulanat|Fixed Dose Combination (FDC) contains amoxicillin and clavulanic acid;Kombinasi KDT/FDC mengandung ampisilin dan sulbaktam|Fixed Dose Combination (FDC) contains ampicillin and sulbactam;Kombinasi KDT/FDC mengandung artemether dan lumefantrin|fixed dose combination (FDC) contains artemether and lumefantrine;Kombinasi KDT/FDC mengandung benserazid dan levodopa|fixed dose combination (FDC) contains benserazide dan levodopa;Kombinasi KDT/FDC mengandung desogestrel dan etinilestradiol|fixed dose combination (FDC) contains desogestrel and ethinylestradiol;Kombinasi KDT/FDC mengandung dihidroartemisinin dan piperakuin|fixed dose combination (FDC) contains dihydroartemisinin and piperaquin;Kombinasi KDT/FDC mengandung ergotamin dan kafein|fixed dose combination (FDC) contains ergotamine and caffeine;Kombinasi KDT/FDC mengandung Fe sulfat/Fe fumarat/Fe glukonat dan asam folat|fixed dose combination (FDC) contains Fe sulfate/Fe fumarate/Fe gluconate and folic acid;Kombinasi KDT/FDC mengandung indakaterol dan glikopironium|fixed dose combination (FDC) contains indacaterol and glycopyrronium;Kombinasi KDT/FDC mengandung ipratropium bromida dan fenoterol hidrobromida|fixed dose combination (FDC) contains ipratropium bromide and fenoterol hydrobromide;Kombinasi KDT/FDC mengandung ipratropium bromida dan salbutamol|fixed dose combination (FDC) contains ipratropium bromide and salbutamol;Kombinasi KDT/FDC mengandung isoniazid dan rifapentin|Fixed Dose Combination (FDC) contains isoniazid and rifapentine;Kombinasi KDT/FDC mengandung kaolin dan pektin|fixed dose  combination (FDC) contains kaolin and pectin;Kombinasi KDT/FDC mengandung levodopa, karbidopa, dan entekapon|fixed dose combination (FDC) contains levodopa,  carbidopa, dan entecapone;Kombinasi KDT/FDC mengandung levonorgestrel dan etinilestradiol|fixed dose combination (FDC) contains levonorgestrel and ethinylestradiol;Kombinasi KDT/FDC mengandung medroksi progesteron asetat dan estradiol sipionat|fixed dose combination (FDC) contains medroxyprogesterone acetate and estradiol cypionate;Kombinasi KDT/FDC mengandung meglumin amidotrizoat dan sodium amidotrizoat|fixed dose combination (FDC) contains meglumine amidotrizoate dan sodium amidotrizoate;Kombinasi KDT/FDC mengandung parafin, gliserin, dan fenolftalein|fixed dose combination (FDC) contains paraffin, glycerin, and phenolphthalein;Kombinasi KDT/FDC mengandung salmeterol dan flutikason propionat|fixed dose combination (FDC) contains salmeterol and fluticasone propionate;Kombinasi KDT/FDC mengandung sefoperazon dan sulbaktam|Fixed Dose Combination (FDC) contains cefoperazone and sulbactam;Kombinasi KDT/FDC mengandung sofosbuvir dan daklatasvir|Fixed Dose Combination (FDC) contains  sofosbuvir and daclatasvir;Kombinasi KDT/FDC mengandung sofosbuvir dan velpatasvir|Fixed Dose Combination (FDC) contains  sofosbuvir and velpatasvir;Kombinasi KDT/FDC mengandung tenofovir disoproksil fumarat dan emtrisitabin|fixed dose combination (FDC) contains tenofovir disoproxil fumarate and emtricitabine;Kombinasi KDT/FDC mengandung tenofovir disoproksil fumarat dan lamivudin|fixed dose combination (FDC) contains tenofovir disoproxil fumarate and lamivudine;Kombinasi KDT/FDC mengandung tenofovir disoproksil fumarat, lamivudin dan dolutegravir|fixed dose combination (FDC) contains tenofovir disoproxil fumarate, lamivudine, and dolutegravir;Kombinasi KDT/FDC mengandung tenofovir disoproksil fumarat, lamivudin dan efavirenz|fixed dose combination (FDC) contains tenofovir disoproxil fumarate, lamivudine, and efavirenz;Kombinasi KDT/FDC mengandung tiotropium dan olodaterol|fixed dose combination (FDC) contains tiotropium and olodaterol;Kombinasi KDT/FDC mengandung zidovudin dan lamivudin|fixed dose combination (FDC) contains zidovudine and lamivudine;Kombinasi KDT/FDC, setiap dosis mengandung budesonid dan formoterol|fixed dose combination (FDC), each dose contains budesonide and formoterol;Kombinasi KDT/FDC, setiap mL mengandung brinzolamid dan timolol|fixed dose combination (FDC), each mL contains brinzolamide and timolol;Kombinasi KDT/FDC, setiap mL mengandung latanoprost dan timolol|fixed dose combination (FDC), each mL contains latanoprost and timolol;Kombinasi KDT/FDC, setiap mL mengandung natrium klorida dan kalium klorida|fixed dose combination (FDC) contains sodium chloride and pottasium chloride;Kombinasi KDT/FDC, setiap mL mengandung travoprost dan timolol|fixed dose combination (FDC), each mL contains travoprost and timolol;Kombinasi lidokain, medicinal creosote phenol, eugenol, dan benzil alkohol|combination of lidocaine, medicinal creosote phenol, eugenol, and benzyl alcohol;Kombinasi triamsinolon asetonid dan dimetil-klortetrasiklin|combination of triamcinolone acetonide and dimethyl-chlortetracycline;Kombipak kusta tipe multibasiler (MB) untuk anak|combipack of leprosy type multibasiler (MB) for children;Kombipak kusta tipe multibasiler (MB) untuk dewasa|Combipack of leprosy type multibasiler (MB) for adult;Kombipak kusta tipe pausibasiler (PB) untuk anak|combipack of leprosy type pausibasiler (PB) for children;Kombipak kusta tipe pausibasiler (PB) untuk dewasa|Combipack of leprosy type pausibasiler (PB) for adult;Kombipak/paket azitromisin dan sefiksim|combipack/package of azithromycin and cefixime;Komposit resin|resin composite;Kotrimoksazol|cotrimoxazole;Kotrimoksazol (dewasa)|cotrimoxazole (adult);Kotrimoksazol forte (dewasa)|cotrimoxazole forte (adult);Kuinin|quinine","L":"Laktulosa|lactulose;Lamivudin|lamivudine;Lamotrigin|lamotrigine;Lansoprazol|lansoprazole;Lapatinib;Larutan kardioplegia|cardioplegia solutions;Larutan Mengandung Asam Amino|solutions containing amino acids;Larutan Mengandung Asam Amino+ Elektrolit+Karbohidrat+Lipid|solutions containing amino acid + electrolyte + carbohydrate + lipid;Larutan Mengandung Elektrolit|solutions containing electrolyte;Larutan Mengandung Fosfat dengan/tanpa vitamin yang larut dalam air|solutions containing phosphates with/without water-soluble vitamins;Larutan Mengandung Karbohidrat|solutions containing carbohydrate;Larutan Mengandung Karbohidrat+Elektrolit|solutions containing carbohydrate + electrolyte;Larutan Mengandung Lipid|solutions containing lipid;Larutan Mengandung Vitamin yang larut dalam lemak (Vitamin A, D, E, K)|solution contains fat-soluble vitamins (vitamins A, D, E, K);Latanoprost;Leflunomid|leflunomide;Lenalidomid|lenalidomide;Lenograstim;Lenvatinib;Letrozol|letrozole;Leuprorelin asetat|leuprorelin acetate;Levetirasetam|levetiracetam;Levofloksasin|levofloxacin;Levonorgestrel;Levotiroksin|levothyroxine;Lidokain|lidocaine;Linestrenol|lynestrenol;Liquor carbonis detergens;Lisinopril;Litium karbonat|lithium carbonate;Loperamid|loperamide;Loratadin|loratadine;Lorazepam;Low molecule ferri sucrose","M":"MAA (macro aggregate albumin);MAG3 (mercaptoacetyltriglysine);Magnesium sulfat|magnesium sulfate;Manitol|mannitol;Maprotilin|maprotiline;MDP (methylene diphosphonate);Mebendazol|mebendazole;Medroksi progesteron asetat|medroxyprogesterone acetate;Melfalan|melphalan;Merkaptopurin|mercaptopurine;Meropenem;Mesalazin|mesalazine;Mesna;Metadon|methadone;Meta-iodobenzylguanidine (131I-MIBG);Metamizol|metamizole sodium;Metenamin mandelat (heksamin mandelat)|methenamine mandelate (hexamine mandelate);Metformin;Metildopa|Methyldopa;Metilergometrin|methylergometrine;Metilfenidat|methylphenidate;Metilprednisolon|methylprednisolone;Metoklopramid|metoclopramide;Metoksi polietilen glikol-epoetin beta|methoxy polyethylene glycol-epoetin beta;Metoprolol;Metotreksat|methotrexate;Metronidazol|metronidazole;MIBI (methoxyisobutyl isonitrile);Midazolam;Mikafungin|micafungin;Mikofenolat mofetil|mycophenolate mofetil;Mikofenolat sodium|mycophenolate sodium;Mikonazol|miconazole;Milrinon|milrinone;Minosiklin|minocycline;Mitomisin|mitomycin;Moksifloksasin|moxifloxacin;Molnupiravir;Mometason furoat|mometasone furoate;Morfin|morphine;Mupirosin|mupirocin","N":"Nadroparin;Nalokson|naloxone;N-asetil sistein|n-acetyl cysteine;Natamisin|natamycin;Natrium bikarbonat|sodium bicarbonate;Natrium diklofenak|sodium diclofenac;Natrium fluoresein|fluorescein sodium;Natrium fosfat|sodium phosphate;Natrium fusidat|fusidic sodium;Natrium hialuronat|sodium hyaluronate;Natrium hipoklorit|sodium hypochlorite;Natrium klorida|sodium chloride;Natrium tiosulfat|thiosulfate;Neostigmin|neostigmine;Neuro polyvalent snake antivenin;Nevirapin|nevirapine;Nifedipin|nifedipine;Nikardipin|nicardipine;Nilotinib;Nimodipin|nimodipine;Nistatin|nystatin;Nitrogen oksida|nitrous oxide;Nomegestrol asetat|nomegestrol acetate;Norepinefrin|norepinephrine;Noretisteron|norethisterone","O":"OAT KDT Kategori 1|fixed dose combination (FDC) antituberculosis drug category 1;OAT KDT Kategori Anak|fixed dose combination (FDC) antituberculosis drug child category;OAT Kombipak Kategori 1|combipack antituberculosis drug category 1;OAT Kombipak Kategori Anak|combipack antituberculosis drug child category;Ofloksasin|ofloxacin;Oksaliplatin|oxaliplatin;Oksigen|oxygen;Oksikodon|oxycodone;Oksimetazolin|oxymetazoline;Oksitetrasiklin|oxytetracycline;Oksitosin|oxytocin;Okskarbazepin|oxcarbazepine;Oktreotid asetat|octreotide acetat;Oktreotid LAR|octreotid LAR;Olanzapin|olanzapine;Olodaterol;Olopatadin|olopatadine;Omeprazol|omeprazole;Ondansetron","P":"Paklitaksel|paclitaxel;Paliperidon palmitat|paliperidone palmitate;Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk bayi prematur|Food for Special Medical Purposes (FSMPs) for premature babies;Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pasien kelainan metabolik Galaktosemia|Food for Special Medical Purposes (FSMPs) for patients with inborn errors of metabolism - Galactosemia;Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pasien kelainan metabolik Isovaleric Acidemia (IVA)|Food for Special Medical Purposes (FSMPs) for patients with inborn errors of metabolism - Isovaleric Acidemia (IVA);Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pasien kelainan metabolik Maple Syrup Urine Disease (MSUD)|Food for Special Medical Purposes (FSMPs) for patients with inborn errors of metabolism - Maple Syrup Urine Disease (MSUD);Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pasien kelainan metabolik Phenylketonuria (PKU)|Food for Special Medical Purposes (FSMPs) for patients with inborn errors of metabolism - Phenylketonuria (PKU);Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pasien kelainan metabolik Tyrosinemia|Food for Special Medical Purposes (FSMPs) for patients with inborn errors of metabolism - Tyrosinemia;Pangan Olahan untuk Keperluan Medis Khusus (PKMK) untuk pelengkap gizi air susu ibu (human milk fortifier)|Food for Special Medical Purposes (FSMPs) for nutritional complementary of breast milk (human milk fortifier);Parasetamol|paracetamol;Pasta devitalisasi (non arsen)|devitalizing paste (non arsenic);Pasta pengisi saluran akar|root canal filling paste;Pazopanib;Pegaspargase;Pegylated interferon alfa-2a;Pemetreksed|pemetrexed;Pengganti plasma golongan gelatin|gelatin group plasma substitute;Perak nitrat|silver nitrate;Perak sulfadiazin|silver sulfadiazine;Perindopril arginin|perindopril arginine;Permetrin|permethrin;Petidin|pethidine;Pilokarpin|pilocarpine;Pioglitazon|pioglitazone;Pirantel pamoat|pyrantel pamoate;Pirazinamid|pyrazinamide;Piridoksin (vitamin B6)|pyridoxine (vit B6);Piridostigmin|pyridostigmine;Pirimetamin|pyrimethamine;Podofilin|podophyllin;Polietilen glikol|polyethylene glycol;Polikresulen|policresulen;Polyvalent snake antivenin (Australia-Papua New Guinea);Polyvalent snake antivenin (Indonesia);Ponatinib;Povidon iodin|povidone-iodine;Pramipeksol|pramipexole;Pravastatin;Prazikuantel|praziquantel;Prednisolon|prednisolone;Prednison|prednisone;Pregabalin;Primakuin|primaquine;Prokain benzilpenisilin|procaine benzylpenicillin;Prokaterol|procaterol;Propiltiourasil|propylthiouracil;Propofol;Propranolol;Prostaglandin (PGE 1);Protamin sulfat|protamine sulfate","Q":"Quetiapin|quetiapine","R":"Ramipril;Ranibizumab;Ranitidin|ranitidine;Remdesivir;Remifentanil;Retinol (vitamin A);Rifampisin|rifampicin;Rifapentin|rifapentine;Risedronat|risedronic acid;Risperidon|risperidone;Rituksimab|rituximab;Rivaroksaban|rivaroxaban;Rokuronium|rocuronium;Ropinirol|ropinirole;Ropivakain|ropivacaine;Rosuvastatin;Ruksolitinib|ruxolitinib;Russells viper antivenin","S":"Sacubitril valsartan;Salbutamol;Salep 2âˆ’4|ointment 2âˆ’4;Sea snake antivenin;Secukinumab;Sefadroksil|cefadroxil;Sefaleksin|cefalexin;Sefazolin|cefazolin;Sefepim|cefepime;Sefiksim|cefixime;Sefoperazon|cefoperazone;Sefotaksim|cefotaxime;Sefpirom|cefpirome;Seftazidim|ceftazidime;Seftriakson|ceftriaxone;Sefuroksim|cefuroxime;Selekoksib|celecoxib;Sertralin|sertraline;Serum antidifteri (A.D.S)|diphtheria antitoxin;Serum antirabies|rabies serum;Serum antitetanus (A.T.S)|tetanus antitoxin;Setirizin|cetirizine;Setuksimab|cetuximab;Sevelamer karbonat|sevelamer carbonate;Sevofluran|sevoflurane;Sianokobalamin (vitamin B12)|cyanocobalamin;Siklofosfamid|cyclophosphamide;Siklopentolat|cyclopentolate;Siklosporin|ciclosporin;Sildenafil;Silodosin;Silostazol|cilostazol;Simvastatin;Siprofloksasin|ciprofloxacin;Sisplatin|cisplatin;Sitagliptin;Sitarabin|cytarabine;Sodium hialuronat|sodium hyaluronate;Sofosbuvir;Solifenasin|solifenacin;Somatostatin;Somatropin;Spiramisin|spiramycin;Spironolakton|spironolactone;Stannous pyrophosphate;Streptokinase;Streptomisin|streptomycin;Sufentanil;Sugammadeks|sugammadex;Sukralfat|sucralfate;Suksinilkolin|succinylcholine;Sulfadiazin|sulfadiazine;Sulfasalazin|sulfasalazine;Sulfur colloid|colloidal sulfur;Surfaktan|surfactan;Surgical ginggival pack","T":"Takrolimus|tacrolimus;Tamoksifen|tamoxifen;Tamsulosin;Technetium 99m;Telbivudin|telbivudine;Telmisartan;Temozolomid|temozolomide;Tenofovir alafenamide fumarat|tenofovir alafenamide fumarate;Tenofovir disoproksil fumarat|tenofovir disoproxil fumarate;Teofilin|theophylline;Terazosin;Terbinafin|terbinafine;Terbutalin|terbutaline;Testosteron|testosterone;Tetanus toxoid;Tetrakain|tetracaine;Tetrasiklin|tetracycline;Tiamazol|thiamazole;Tiamin (vitamin B1)|thiamine (vit B1);Tikagrelor|ticagrelor;Timolol;Tiopental|thiopental;Tiotropium;Tobramisin|tobramycin;Topiramat|topiramate;Tosilizumab|tocilizumab;Tramadol;Trastuzumab;Travoprost;Triamsinolon asetonid|triamcinolone acetonide;Trifluoperazin|trifluoperazine;Triheksifenidil|trihexyphenidyl;Tropikamid|tropicamide;Tuberkulin protein purified derivative|tuberculin protein purified derivative","U":"Urea","V":"Vaksin BCG|BCG vaccine;Vaksin COVID-19 platform inactivated|COVID-19 vaccine - inactivated platform;Vaksin COVID-19 platform mRNA|COVID-19 vaccine - mRNA platform;Vaksin COVID-19 platform protein sub unit rekombinan|COVID-19 vaccine - recombinant protein subunit platform;Vaksin DPT-HB-Hib|DPT-HB-Hib vaccine;Vaksin hepatitis B rekombinan|recombinant hepatitis B vaccine;Vaksin human papilomavirus|human papillomavirus vaccine;Vaksin human rotavirus|human rotavirus vaccine;Vaksin Japanese encephalitis, live attenuated|live attenuated Japanese encephalitis vaccine;Vaksin jerap difteri tetanus (DT)|diphtheria tetanus (DT) vaccine;Vaksin jerap tetanus difteri (Td)|tetanus diphtheria (Td) vaccine;Vaksin measles rubella (MR)|measles rubella (MR) vaccine;Vaksin pneumokokus polisakarida konjugasi|conjugate polysaccharide pneumococcal vaccine;Vaksin polio IPV|IPV polio vaccine;Vaksin polio oral (b-OPV)|oral polio vaccine (b-OPV);Vaksin rabies, untuk manusia|rabies vaccine, for humans;Valasiklovir|valaciclovir;Valgansiklovir|valganciclovir;Valproat|valproate;Valsartan;Vankomisin|vancomycin;Vasopresin|vasopressin (argipressin);Verapamil;Vildagliptin;Vinblastin|vinblastine;Vinkristin|vincristine;Vinorelbin|vinorelbine;Vitamin B kompleks mengandung vitamin B1, vitamin B6, vitamin B12|vitamin complex B contains vitamin B1, vitamin B6, vitamin B12;Vorikonazol|voriconazole","W":"Warfarin","Z":"Zidovudin|zidovudine;Zinc;Zonisamid|zonisamide"};
Object.entries(FORNAS_PACKED).forEach(([ltr, raw]) => {
raw.split(';').forEach((tok) => {
const [name, intl = ''] = tok.split('|');
if (name) BUILTIN_CATALOG.push({ name, intl: intl || name.toLowerCase(), qty: '', signatura: '', category: 'e-Fornas ' + ltr });
});
});
function loadCustomCatalog() {
try {
const raw = localStorage.getItem(STORAGE_CATALOG);
const list = raw ? JSON.parse(raw) : [];
return Array.isArray(list) ? list : [];
} catch {
return [];
}
}
let customCatalog = loadCustomCatalog();
const STORAGE_THEME = 'osce_sl4_theme';
const STORAGE_DRAFT = 'resep_generator_draft_v1';
const STORAGE_SAVED = 'resep_generator_saved_v1';
function todayISO() {
const d = new Date();
const y = d.getFullYear();
const m = String(d.getMonth() + 1).padStart(2, '0');
const day = String(d.getDate()).padStart(2, '0');
return `${y}-${m}-${day}`;
}
function createId() {
return 'rx_' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36);
}
function defaultState() {
const t = TEMPLATES.praktek;
return {
template: 'praktek',
clinicName: t.clinicName,
doctorName: t.doctorName,
sip: t.sip,
unit: t.unit,
clinicAddress: t.address,
phone: t.phone,
paraf: '',
city: t.city,
date: todayISO(),
drugs: [
{
id: createId(),
name: 'Omeprazole caps 20mg',
form: 'caps',
pack: '',
qty: 'X',
signatura: 'S sdd caps 1 a.c.'
}
],
rxNote: '',
patientName: '',
patientAge: '',
patientAddress: '',
printMode: 'single',
snakeStyle: 'straight',
showSnake: true,
showVerticalSnake: true,
showParaf: true,
showBorder: true,
showDots: true
};
}
function loadState() {
try {
const raw = localStorage.getItem(STORAGE_DRAFT);
if (!raw) return defaultState();
const parsed = JSON.parse(raw);
if (!parsed || typeof parsed !== 'object') return defaultState();
const base = defaultState();
return {
...base,
...parsed,
drugs: Array.isArray(parsed.drugs) ? parsed.drugs : base.drugs
};
} catch {
return defaultState();
}
}
function updateSavedTimestamp(label) {
if (!el || !el.lastSavedText) return;
const t = new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' });
el.lastSavedText.textContent = label || `Tersimpan lokal pukul ${t}.`;
}
function saveState() {
try {
localStorage.setItem(STORAGE_DRAFT, JSON.stringify(state));
updateSavedTimestamp();
} catch {}
}
function loadSavedList() {
try {
const raw = localStorage.getItem(STORAGE_SAVED);
const list = raw ? JSON.parse(raw) : [];
return Array.isArray(list) ? list : [];
} catch {
return [];
}
}
function writeSavedList(list) {
try {
localStorage.setItem(STORAGE_SAVED, JSON.stringify(list));
updateSavedTimestamp();
} catch {}
scheduleCloudSync();
}
let syncTimer = null;
function getSyncAdapter() {
const a = window.RESEP_SYNC_ADAPTER;
return a && typeof a.saveDrafts === 'function' && typeof a.loadDrafts === 'function' ? a : null;
}
function refreshSyncStatus(mode, text) {
if (!el || !el.syncStatusChip || !el.syncStatusText) return;
el.syncStatusChip.classList.toggle('pending', mode === 'pending');
el.syncStatusText.textContent = text;
}
async function syncWithAdapter(pullFirst = false) {
const adapter = getSyncAdapter();
if (!adapter) {
refreshSyncStatus('local', 'Tersimpan lokal');
return false;
}
try {
refreshSyncStatus('pending', 'Menyinkronkan...');
if (pullFirst) {
const remote = await adapter.loadDrafts();
if (Array.isArray(remote) && remote.length > 0) {
const seen = new Set(savedDrafts.map((d) => d.id));
let added = 0;
remote.forEach((item) => {
if (item && item.id && !seen.has(item.id) && item.data) {
savedDrafts.push(item);
seen.add(item.id);
added++;
}
});
if (added > 0) {
try { localStorage.setItem(STORAGE_SAVED, JSON.stringify(savedDrafts)); } catch {}
renderSavedList();
renderCatalog();
}
}
}
await adapter.saveDrafts(savedDrafts);
refreshSyncStatus('local', `Tersinkron (${adapter.label || 'Akun'})`);
updateSavedTimestamp(`Sinkron terakhir pukul ${new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}.`);
return true;
} catch {
refreshSyncStatus('pending', 'Sync tertunda (lokal aktif)');
return false;
}
}
function scheduleCloudSync() {
if (!getSyncAdapter()) return;
clearTimeout(syncTimer);
syncTimer = setTimeout(() => { syncWithAdapter(false); }, 600);
}
function exportDraftsJson() {
const payload = {
app: 'generator-resep-abanggfaisal',
version: 1,
exportedAt: new Date().toISOString(),
currentDraft: state,
savedDrafts
};
const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
const url = URL.createObjectURL(blob);
const a = document.createElement('a');
a.href = url;
a.download = `resep-backup-${todayISO()}.json`;
document.body.appendChild(a);
a.click();
a.remove();
setTimeout(() => URL.revokeObjectURL(url), 1000);
showToast('Backup JSON berhasil diunduh.');
}
function handleImportJson(file) {
if (!file) return;
const reader = new FileReader();
reader.onload = () => {
try {
const parsed = JSON.parse(String(reader.result || '{}'));
let importedCount = 0;
const incomingList = Array.isArray(parsed)
? parsed
: (Array.isArray(parsed.savedDrafts) ? parsed.savedDrafts : []);
const seen = new Set(savedDrafts.map((d) => d.id));
incomingList.forEach((item) => {
if (!item || typeof item !== 'object' || !item.data) return;
const id = item.id && !seen.has(item.id) ? item.id : createId();
seen.add(id);
savedDrafts.unshift({
id,
title: String(item.title || 'Resep Impor'),
meta: String(item.meta || 'Diimpor dari JSON'),
data: item.data
});
importedCount++;
});
if (savedDrafts.length > 50) savedDrafts = savedDrafts.slice(0, 50);
if (importedCount > 0) {
writeSavedList(savedDrafts);
renderSavedList();
}
if (parsed && parsed.currentDraft && typeof parsed.currentDraft === 'object') {
state = {
...defaultState(),
...parsed.currentDraft,
drugs: Array.isArray(parsed.currentDraft.drugs)
? parsed.currentDraft.drugs.map((d) => ({ ...d, id: d.id || createId() }))
: []
};
saveState();
syncInputsFromState();
renderDrugsEditor();
renderPreview();
showToast(`Impor selesai (${importedCount} draft + resep aktif diperbarui).`);
} else if (importedCount > 0) {
showToast(`${importedCount} draft resep berhasil diimpor.`);
} else {
showToast('File JSON tidak berisi data resep yang valid.');
}
} catch {
showToast('File JSON tidak dapat dibaca. Pastikan formatnya benar.');
} finally {
el.importJsonInput.value = '';
}
};
reader.onerror = () => {
showToast('Gagal membaca file JSON.');
el.importJsonInput.value = '';
};
reader.readAsText(file);
}
let state = loadState();
let savedDrafts = loadSavedList();
let confirmCallback = null;
const el = {
themeToggleBtn: document.getElementById('themeToggleBtn'),
templateTabs: document.querySelectorAll('.template-tab'),
clinicNameWrap: document.getElementById('clinicNameWrap'),
clinicNameInput: document.getElementById('clinicNameInput'),
doctorNameInput: document.getElementById('doctorNameInput'),
sipWrap: document.getElementById('sipWrap'),
sipInput: document.getElementById('sipInput'),
unitWrap: document.getElementById('unitWrap'),
unitInput: document.getElementById('unitInput'),
clinicAddressInput: document.getElementById('clinicAddressInput'),
phoneWrap: document.getElementById('phoneWrap'),
phoneInput: document.getElementById('phoneInput'),
parafInput: document.getElementById('parafInput'),
cityInput: document.getElementById('cityInput'),
dateInput: document.getElementById('dateInput'),
useTodayBtn: document.getElementById('useTodayBtn'),
drugList: document.getElementById('drugList'),
drugCountTag: document.getElementById('drugCountTag'),
addDrugBtn: document.getElementById('addDrugBtn'),
clearDrugsBtn: document.getElementById('clearDrugsBtn'),
rxNoteInput: document.getElementById('rxNoteInput'),
patientNameInput: document.getElementById('patientNameInput'),
patientAgeInput: document.getElementById('patientAgeInput'),
patientAddressInput: document.getElementById('patientAddressInput'),
snakeStyleSelect: document.getElementById('snakeStyleSelect'),
showSnakeToggle: document.getElementById('showSnakeToggle'),
showVerticalSnakeToggle: document.getElementById('showVerticalSnakeToggle'),
catalogCountTag: document.getElementById('catalogCountTag'),
toggleCatalogBtn: document.getElementById('toggleCatalogBtn'),
catalogDrawer: document.getElementById('catalogDrawer'),
catalogSearchInput: document.getElementById('catalogSearchInput'),
catalogResults: document.getElementById('catalogResults'),
importFornasBtn: document.getElementById('importFornasBtn'),
importFornasInput: document.getElementById('importFornasInput'),
showParafToggle: document.getElementById('showParafToggle'),
showBorderToggle: document.getElementById('showBorderToggle'),
showDotsToggle: document.getElementById('showDotsToggle'),
modeSingleBtn: document.getElementById('modeSingleBtn'),
modeGridBtn: document.getElementById('modeGridBtn'),
copyRxBtn: document.getElementById('copyRxBtn'),
resetBtn: document.getElementById('resetBtn'),
printBtn: document.getElementById('printBtn'),
paperContainer: document.getElementById('paperContainer'),
saveDraftBtn: document.getElementById('saveDraftBtn'),
savedCountTag: document.getElementById('savedCountTag'),
savedList: document.getElementById('savedList'),
confirmModal: document.getElementById('confirmModal'),
confirmTitle: document.getElementById('confirmTitle'),
confirmMessage: document.getElementById('confirmMessage'),
confirmCancelBtn: document.getElementById('confirmCancelBtn'),
confirmOkBtn: document.getElementById('confirmOkBtn'),
syncStatusChip: document.getElementById('syncStatusChip'),
syncStatusText: document.getElementById('syncStatusText'),
lastSavedText: document.getElementById('lastSavedText'),
exportJsonBtn: document.getElementById('exportJsonBtn'),
importJsonBtn: document.getElementById('importJsonBtn'),
importJsonInput: document.getElementById('importJsonInput'),
openSyncModalBtn: document.getElementById('openSyncModalBtn'),
syncModal: document.getElementById('syncModal'),
syncModalDesc: document.getElementById('syncModalDesc'),
syncNowBtn: document.getElementById('syncNowBtn'),
closeSyncModalBtn: document.getElementById('closeSyncModalBtn'),
toast: document.getElementById('toast')
};
// Theme sync matching user's HTML
const systemDark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme(dark) {
const root = document.documentElement;
root.dataset.theme = dark ? 'dark' : 'light';
root.style.colorScheme = root.dataset.theme;
const label = dark ? 'Ganti ke mode terang' : 'Ganti ke mode gelap';
el.themeToggleBtn.setAttribute('aria-label', label);
el.themeToggleBtn.setAttribute('title', label);
el.themeToggleBtn.setAttribute('aria-pressed', String(dark));
}
function syncTheme() {
let saved = null;
try { saved = localStorage.getItem(STORAGE_THEME); } catch {}
applyTheme(saved === 'dark' || (saved !== 'light' && systemDark.matches));
}
syncTheme();
el.themeToggleBtn.addEventListener('click', () => {
const nextDark = document.documentElement.dataset.theme !== 'dark';
applyTheme(nextDark);
try { localStorage.setItem(STORAGE_THEME, nextDark ? 'dark' : 'light'); } catch {}
});
systemDark.addEventListener('change', syncTheme);
// Toast
let toastTimer = null;
function showToast(msg) {
el.toast.textContent = msg;
el.toast.classList.add('show');
clearTimeout(toastTimer);
toastTimer = setTimeout(() => el.toast.classList.remove('show'), 2600);
}
// Confirm modal
function openConfirm(title, message, okText, onConfirm) {
el.confirmTitle.textContent = title;
el.confirmMessage.textContent = message;
el.confirmOkBtn.textContent = okText;
confirmCallback = onConfirm;
el.confirmModal.classList.add('open');
el.confirmOkBtn.focus();
}
function closeConfirm() {
el.confirmModal.classList.remove('open');
confirmCallback = null;
}
el.confirmCancelBtn.addEventListener('click', closeConfirm);
el.confirmModal.addEventListener('click', (e) => {
if (e.target === el.confirmModal) closeConfirm();
});
el.confirmOkBtn.addEventListener('click', () => {
const cb = confirmCallback;
closeConfirm();
if (typeof cb === 'function') cb();
});
function closeSyncModal() {
el.syncModal.classList.remove('open');
}
document.addEventListener('keydown', (e) => {
if (e.key === 'Escape') {
if (el.confirmModal.classList.contains('open')) closeConfirm();
if (el.syncModal.classList.contains('open')) closeSyncModal();
}
});
function escapeHtml(str) {
return String(str ?? '')
.replace(/&/g, '&amp;')
.replace(/</g, '&lt;')
.replace(/>/g, '&gt;')
.replace(/"/g, '&quot;');
}
function formatDateID(isoDate) {
if (!isoDate) return '';
const parts = isoDate.split('-').map(Number);
if (parts.length !== 3 || parts.some(Number.isNaN)) return '';
const months = [
'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];
const [y, m, d] = parts;
if (!months[m - 1]) return '';
return `${d} ${months[m - 1]} ${y}`;
}
function snakeSvg(style) {
if (style === 'straight') {
return `<svg class="rx-snake-svg" viewBox="0 0 360 16" preserveAspectRatio="none" aria-hidden="true">
<line x1="2" y1="9" x2="358" y2="9" stroke="currentColor" stroke-width="1.35" stroke-linecap="round"/>
</svg>`;
}
if (style === 'tail') {
return `<svg class="rx-snake-svg" viewBox="0 0 360 16" preserveAspectRatio="none" aria-hidden="true">
<path d="M2 9 L318 9 C326 9, 329 3, 336 3 C343 3, 344 13, 351 12 C355 11, 356 7, 358 6" fill="none" stroke="currentColor" stroke-width="1.35" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
return `<svg class="rx-snake-svg" viewBox="0 0 360 16" preserveAspectRatio="none" aria-hidden="true">
<path d="M2 9 Q20 2, 38 9 T74 9 T110 9 T146 9 T182 9 T218 9 T254 9 T290 9 T326 9 Q342 3, 358 7" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
function verticalSnakeSvg() {
return `<svg class="rx-vertical-snake-svg" viewBox="0 0 280 180" preserveAspectRatio="none" aria-hidden="true">
<path d="M14 24 C68 12, 198 10, 256 20 C268 22, 268 31, 252 40 C196 72, 92 118, 28 150 C14 157, 18 166, 36 165 C96 162, 194 154, 266 158" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;
}
function syncFieldVisibility() {
const isPrivate = state.template === 'praktek';
const hasUnit = state.template === 'rs' || state.template === 'puskesmas';
el.clinicNameWrap.hidden = isPrivate;
el.sipWrap.hidden = !isPrivate;
el.phoneWrap.hidden = !isPrivate;
el.unitWrap.hidden = !hasUnit;
el.templateTabs.forEach((btn) => {
const active = btn.dataset.template === state.template;
btn.classList.toggle('active', active);
btn.setAttribute('aria-pressed', String(active));
});
el.modeSingleBtn.classList.toggle('active', state.printMode === 'single');
el.modeSingleBtn.setAttribute('aria-pressed', String(state.printMode === 'single'));
el.modeGridBtn.classList.toggle('active', state.printMode === 'grid');
el.modeGridBtn.setAttribute('aria-pressed', String(state.printMode === 'grid'));
}
function syncInputsFromState() {
el.clinicNameInput.value = state.clinicName;
el.doctorNameInput.value = state.doctorName;
el.sipInput.value = state.sip;
el.unitInput.value = state.unit;
el.clinicAddressInput.value = state.clinicAddress;
el.phoneInput.value = state.phone;
el.parafInput.value = state.paraf;
el.cityInput.value = state.city;
el.dateInput.value = state.date;
el.rxNoteInput.value = state.rxNote;
el.patientNameInput.value = state.patientName;
el.patientAgeInput.value = state.patientAge;
el.patientAddressInput.value = state.patientAddress;
el.snakeStyleSelect.value = state.snakeStyle;
el.showSnakeToggle.checked = state.showSnake;
el.showVerticalSnakeToggle.checked = state.showVerticalSnake;
el.showParafToggle.checked = state.showParaf;
el.showBorderToggle.checked = state.showBorder;
el.showDotsToggle.checked = state.showDots;
syncFieldVisibility();
}
function buildHeaderHtml() {
const dotsShort = state.showDots ? '<span class="rx-dots">........................</span>' : '';
const dotsMed = state.showDots ? '<span class="rx-dots">..............................</span>' : '';
if (state.template === 'praktek') {
const docLine = state.doctorName.trim()
? escapeHtml(state.doctorName.trim())
: `dr. ${dotsMed}`;
const sipLine = state.sip.trim()
? `SIP NIM ${escapeHtml(state.sip.trim())}`
: `SIP NIM ${dotsShort}`;
const addr = escapeHtml(state.clinicAddress.trim());
const tel = state.phone.trim() ? `\nTelpon: ${escapeHtml(state.phone.trim())}` : '';
return `
<div class="rx-header-private">
<div class="rx-private-top">
<div class="rx-doc-name">${docLine}</div>
<div class="rx-sip">${sipLine}</div>
</div>
<div class="rx-private-address">Praktek:\n${addr}${tel}</div>
</div>
`;
}
const clinic = escapeHtml(state.clinicName.trim() || TEMPLATES[state.template].clinicName);
const addr = escapeHtml(state.clinicAddress.trim());
const showUnit = state.template === 'rs' || state.template === 'puskesmas';
const unitVal = state.unit.trim() ? escapeHtml(state.unit.trim()) : dotsShort;
const docVal = state.doctorName.trim() ? escapeHtml(state.doctorName.trim()) : dotsMed;
return `
<div class="rx-header-center">
<div class="rx-clinic-name">${clinic}</div>
<div class="rx-clinic-addr">${addr}</div>
<div class="rx-clinic-meta">
${showUnit ? `<div>Unit: ${unitVal}</div>` : ''}
<div>Nama dokter: ${docVal}</div>
</div>
</div>
`;
}
function buildSinglePaperHtml() {
const cityText = state.city.trim();
const dateText = formatDateID(state.date);
const dotsCity = state.showDots ? '<span class="rx-dots">....................</span>' : '';
const dotsDate = state.showDots ? '<span class="rx-dots">........................</span>' : '';
let dateLine = '';
if (cityText && dateText) {
dateLine = `${escapeHtml(cityText)}, ${escapeHtml(dateText)}`;
} else if (cityText) {
dateLine = `${escapeHtml(cityText)}, ${dotsDate}`;
} else if (dateText) {
dateLine = `${dotsCity}, ${escapeHtml(dateText)}`;
} else {
dateLine = `${dotsCity}, ${dotsDate}`;
}
let bodyHtml = '';
if (state.drugs.length === 0) {
bodyHtml = `
<div class="rx-entry">
<div class="rx-entry-top">
<span class="rx-symbol">R/</span>
<span class="rx-empty-preview">Belum ada obat ditambahkan.</span>
</div>
</div>
`;
} else {
bodyHtml = state.drugs.map((drug) => {
const formattedTitle = formatDrugTitle(drug);
const name = formattedTitle ? escapeHtml(formattedTitle) : '<span class="rx-empty-preview">(nama obat kosong)</span>';
const qtyRaw = drug.qty.trim();
const qtyFormatted = formatQtyRoman(qtyRaw);
const qty = qtyFormatted ? escapeHtml(qtyFormatted) : '';
const sig = drug.signatura.trim() ? `<div class="rx-signatura">${escapeHtml(drug.signatura.trim())}</div>` : '';
const parafHtml = state.showParaf && state.paraf.trim()
? `<span class="rx-paraf-badge">${escapeHtml(state.paraf.trim())}</span>`
: '';
const snakeHtml = state.showSnake
? `<div class="rx-snake-wrap">${snakeSvg(state.snakeStyle)}${parafHtml}</div>`
: (parafHtml ? `<div class="rx-snake-wrap" style="justify-content:flex-end;">${parafHtml}</div>` : '');
return `
<div class="rx-entry">
<div class="rx-entry-top">
<span class="rx-symbol">R/</span>
<span class="rx-drug-text">${name}</span>
${qty ? `<span class="rx-drug-qty">${qty}</span>` : ''}
</div>
${sig}
${snakeHtml}
</div>
`;
}).join('');
}
const verticalSnakeHtml = state.showVerticalSnake && state.drugs.length > 0
? `<div class="rx-vertical-snake-wrap" aria-label="Tanda ular penutup akhir resep">${verticalSnakeSvg()}</div>`
: '';
const noteHtml = state.rxNote.trim()
? `<div class="rx-note-block">Catatan: ${escapeHtml(state.rxNote.trim())}</div>`
: '';
const pName = escapeHtml(state.patientName.trim());
const pAge = escapeHtml(state.patientAge.trim());
const pAddr = escapeHtml(state.patientAddress.trim());
return `
<article class="rx-paper ${state.showBorder ? '' : 'no-border'}">
<div>
${buildHeaderHtml()}
<div class="rx-double-rule" aria-hidden="true"></div>
<div class="rx-date-line">${dateLine}</div>
<div class="rx-body">
${bodyHtml}
${verticalSnakeHtml}
${noteHtml}
</div>
</div>
<div class="rx-patient-footer">
<div class="rx-patient-row">
<span>Nama</span><span>:</span>
<span class="rx-patient-val ${pName ? 'filled' : ''}">${pName}</span>
</div>
<div class="rx-patient-row">
<span>Umur/BB</span><span>:</span>
<span class="rx-patient-val ${pAge ? 'filled' : ''}">${pAge}</span>
</div>
<div class="rx-patient-row">
<span>Alamat</span><span>:</span>
<span class="rx-patient-val ${pAddr ? 'filled' : ''}">${pAddr}</span>
</div>
</div>
</article>
`;
}
function renderPreview() {
const paper = buildSinglePaperHtml();
if (state.printMode === 'grid') {
el.paperContainer.className = 'rx-sheet-grid';
el.paperContainer.innerHTML = paper + paper + paper + paper;
} else {
el.paperContainer.className = 'rx-sheet-single';
el.paperContainer.innerHTML = paper;
}
renderEtiket();
}
function renderEtiket() {
const list = document.getElementById('etiketList');
if (!list) return;
if (!state.drugs.length) {
list.innerHTML = '<li>Belum ada obat yang ditambahkan.</li>';
return;
}
list.innerHTML = state.drugs.map((d) => `<li>${escapeHtml(translateDrugID(d))}</li>`).join('');
}
function renderDrugsEditor() {
el.drugCountTag.textContent = `${state.drugs.length} Obat`;
el.clearDrugsBtn.disabled = state.drugs.length === 0;
if (state.drugs.length === 0) {
el.drugList.innerHTML = `
<div class="empty-drug-state">
<span>Daftar obat masih kosong. Tambahkan obat pertama atau cetak sebagai blangko resep kosong.</span>
<button type="button" id="emptyAddDrugBtn" class="btn-primary btn-sm">+ Tambah Obat</button>
</div>
`;
const btn = document.getElementById('emptyAddDrugBtn');
if (btn) btn.addEventListener('click', addDrug);
return;
}
el.drugList.innerHTML = state.drugs.map((drug, idx) => {
const parts = parseSignaParts(drug.signatura);
const eyeVisible = isEyeForm(drug);
const earVisible = isEarForm(drug);
const nonLatinHits = detectNonLatin(drug.signatura);
const packNeeded = needsPack(drug);
return `
<div class="drug-item-card" data-id="${escapeHtml(drug.id)}">
<div class="drug-item-top">
<span class="drug-index-badge">R/ #${idx + 1}</span>
<div class="drug-item-actions">
<button type="button" class="btn-icon" data-action="up" data-idx="${idx}" aria-label="Geser obat ${idx + 1} ke atas" ${idx === 0 ? 'disabled' : ''}>
<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m18 15-6-6-6 6"/></svg>
</button>
<button type="button" class="btn-icon" data-action="down" data-idx="${idx}" aria-label="Geser obat ${idx + 1} ke bawah" ${idx === state.drugs.length - 1 ? 'disabled' : ''}>
<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
</button>
<button type="button" class="btn-icon delete" data-action="remove" data-idx="${idx}" aria-label="Hapus obat ${idx + 1}">
<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
</button>
</div>
</div>
<div class="drug-fields-3">
<div class="field drug-name-cell">
<label for="drug-name-${drug.id}">Nama Obat &amp; Dosis</label>
<input id="drug-name-${drug.id}" class="field-input" type="text" data-field="name" data-idx="${idx}" value="${escapeHtml(drug.name)}" placeholder="Contoh: Kloramfenikol 0,5%" />
</div>
<div class="field">
<label for="drug-form-${drug.id}">Bentuk Sediaan</label>
<select id="drug-form-${drug.id}" class="field-select" data-field="form" data-idx="${idx}">
${FORM_OPTIONS.map((o) => `<option value="${escapeHtml(o.value)}" ${(drug.form || '') === o.value ? 'selected' : ''}>${escapeHtml(o.label)}</option>`).join('')}
</select>
</div>
<div class="field">
<label for="drug-qty-${drug.id}">Jumlah (No.)</label>
<input id="drug-qty-${drug.id}" class="field-input" type="text" data-field="qty" data-idx="${idx}" value="${escapeHtml(drug.qty)}" placeholder="10 atau X" />
</div>
</div>
<div class="chip-group" aria-label="Pilihan cepat jumlah Romawi">
<span class="chip-group-label">No.</span>
<div class="chip-group-items">
${ROMAN_CHIPS.map((r) => `<button type="button" class="quick-chip ${(drug.qty || '').toUpperCase() === r ? 'active' : ''}" data-chip-qty="${r}" data-idx="${idx}">${r}</button>`).join('')}
</div>
</div>
${packNeeded ? `<div class="chip-group" aria-label="Kemasan obat">
<span class="chip-group-label">Kemasan</span>
<div class="chip-group-items">
${PACK_CHIPS.map((p) => `<button type="button" class="quick-chip ${(drug.pack || '') === p.value ? 'active' : ''}" data-chip-pack="${p.value}" data-idx="${idx}">${escapeHtml(p.label)}</button>`).join('')}
</div>
</div>` : ''}
<div class="drug-divider" aria-hidden="true"></div>
<div class="field">
<label for="drug-sig-${drug.id}">Signatura (Full Bahasa Latin)</label>
<input id="drug-sig-${drug.id}" class="field-input" type="text" data-field="signatura" data-idx="${idx}" value="${escapeHtml(drug.signatura)}" placeholder="Contoh: S prn tdd tab 1 a.c. (nausea)" />
<div class="latin-warn" data-latin-warn="${idx}" ${nonLatinHits.length ? '' : 'hidden'} role="status">⚠ Gunakan bahasa Latin di baris Signa: <strong>${escapeHtml(nonLatinHits.join(', '))}</strong></div>
</div>
<div class="signa-builder" aria-label="Penyusun cepat Signatura">
<div class="chip-group" aria-label="Frekuensi pemakaian Latin">
<span class="chip-group-label">Frek.</span>
<div class="chip-group-items">
${FREQ_CHIPS.map((f) => `<button type="button" class="quick-chip ${parts.freq === f.freq ? 'active' : ''}" data-set-freq="${f.freq}" data-idx="${idx}">${f.label}</button>`).join('')}
</div>
</div>
<div class="chip-group" aria-label="Satuan dosis Latin">
<span class="chip-group-label">Satuan</span>
<div class="chip-group-items">
${UNIT_CHIPS.map((u) => `<button type="button" class="quick-chip ${parts.unit.toLowerCase() === u.unit.toLowerCase() ? 'active' : ''}" data-set-unit="${escapeHtml(u.unit)}" data-idx="${idx}" title="${escapeHtml(u.title || u.label)}">${escapeHtml(u.label)}</button>`).join('')}
</div>
</div>
${eyeVisible ? `<div class="chip-group is-organ" aria-label="Opsi khusus obat mata">
<span class="chip-group-label">Mata</span>
<div class="chip-group-items">
${EYE_CHIPS.map((e) => `<button type="button" class="quick-chip ${parts.eye === e.value ? 'active' : ''}" data-set-eye="${e.value}" data-idx="${idx}">${escapeHtml(e.label)}</button>`).join('')}
</div>
</div>` : ''}
${earVisible ? `<div class="chip-group is-organ" aria-label="Opsi khusus obat telinga">
<span class="chip-group-label">Telinga</span>
<div class="chip-group-items">
${EAR_CHIPS.map((e) => `<button type="button" class="quick-chip ${parts.eye === e.value ? 'active' : ''}" data-set-eye="${e.value}" data-idx="${idx}">${escapeHtml(e.label)}</button>`).join('')}
</div>
</div>` : ''}
<div class="chip-group" aria-label="Waktu pemakaian Latin">
<span class="chip-group-label">Waktu</span>
<div class="chip-group-items">
${TIME_CHIPS.map((t) => `<button type="button" class="quick-chip ${parts.time.toLowerCase() === t.value.toLowerCase() ? 'active' : ''}" data-set-time="${escapeHtml(t.value)}" data-idx="${idx}">${escapeHtml(t.label)}</button>`).join('')}
</div>
</div>
<div class="chip-group" aria-label="Interval antibiotik">
<span class="chip-group-label">Antibiotik</span>
<div class="chip-group-items">
${ABX_CHIPS.map((a) => `<button type="button" class="quick-chip ${parts.time === a.time ? 'active' : ''}" data-set-abx-freq="${a.freq}" data-set-abx-time="${a.time}" data-idx="${idx}">${escapeHtml(a.label)}</button>`).join('')}
</div>
</div>
<div class="chip-group" aria-label="Mode PRN dan konteks indikasi Latin">
<span class="chip-group-label">PRN</span>
<div class="chip-group-items">
<button type="button" class="quick-chip ${parts.prn ? 'active' : ''}" data-toggle-prn="1" data-idx="${idx}" aria-pressed="${parts.prn ? 'true' : 'false'}">S prn ...</button>
<span class="chip-group-items" data-prn-ctx-wrap="${idx}" ${parts.prn ? '' : 'hidden'}>
${PRN_CTX_CHIPS.map((ctx) => `<button type="button" class="quick-chip ${drug.signatura.toLowerCase().includes(ctx.toLowerCase()) ? 'active' : ''}" data-prn-ctx="${escapeHtml(ctx)}" data-idx="${idx}">${escapeHtml(ctx)}</button>`).join('')}
<input type="text" class="prn-custom-input" data-prn-custom="${idx}" value="${escapeHtml(parts.ctx)}" placeholder="Latin lain, mis. spasmus" aria-label="Konteks Latin PRN kustom" />
</span>
</div>
</div>
</div>
</div>
`;
}).join('');
el.drugList.querySelectorAll('input[data-field]').forEach((input) => {
input.addEventListener('input', (e) => {
const idx = Number(e.target.dataset.idx);
const field = e.target.dataset.field;
if (!state.drugs[idx]) return;
state.drugs[idx][field] = e.target.value;
if (field === 'signatura') {
const parts = parseSignaParts(e.target.value);
const wrap = el.drugList.querySelector(`[data-prn-ctx-wrap="${idx}"]`);
const prnBtn = el.drugList.querySelector(`button[data-toggle-prn][data-idx="${idx}"]`);
const warn = el.drugList.querySelector(`[data-latin-warn="${idx}"]`);
if (wrap) wrap.hidden = !parts.prn;
if (prnBtn) {
prnBtn.classList.toggle('active', parts.prn);
prnBtn.setAttribute('aria-pressed', String(parts.prn));
}
if (warn) {
const hits = detectNonLatin(e.target.value);
warn.hidden = hits.length === 0;
if (hits.length) warn.innerHTML = `⚠ Gunakan bahasa Latin di baris Signa: <strong>${escapeHtml(hits.join(', '))}</strong>`;
}
}
saveState();
renderPreview();
});
});
el.drugList.querySelectorAll('select[data-field="form"]').forEach((sel) => {
sel.addEventListener('change', (e) => {
const idx = Number(e.target.dataset.idx);
if (!state.drugs[idx]) return;
const val = e.target.value;
state.drugs[idx].form = val;
const opt = FORM_OPTIONS.find((o) => o.value === val);
if (opt && opt.pack) {
state.drugs[idx].pack = opt.pack;
if (!state.drugs[idx].qty || state.drugs[idx].qty === 'X') state.drugs[idx].qty = 'I';
const parts = parseSignaParts(state.drugs[idx].signatura);
if (val === 'gtt. ophth.') { parts.unit = parts.unit || 'gtt 1'; parts.freq = parts.freq || '6dd'; parts.eye = parts.eye || 'ODS'; }
else if (val === 'ung. ophth.') { parts.unit = 'u.e.'; parts.freq = parts.freq || 'sdd'; parts.time = parts.time || 'o.n.'; parts.eye = parts.eye || 'ODS'; }
else if (val === 'gtt. auric.') { parts.unit = 'gtt 1-2'; parts.freq = parts.freq || 'tdd'; parts.eye = 'ADS'; }
else if (val === 'gtt. nas.') { parts.unit = 'gtt 1-2'; parts.freq = parts.freq || 'tdd'; parts.eye = ''; }
else if (val === 'syr.' || val === 'susp.') { parts.unit = 'cth 1'; parts.freq = parts.freq || 'tdd'; parts.eye = ''; }
else if (val === 'cr.' || val === 'ung.' || val === 'gel' || val === 'lot.') { parts.unit = 'u.e.'; parts.freq = parts.freq || 'bdd'; parts.eye = ''; }
state.drugs[idx].signatura = buildLatinSigna(parts);
} else {
state.drugs[idx].pack = '';
const parts = parseSignaParts(state.drugs[idx].signatura);
if (val === 'tab') { parts.unit = 'tab 1'; parts.eye = ''; if (!parts.freq) parts.freq = 'tdd'; state.drugs[idx].signatura = buildLatinSigna(parts); }
if (val === 'caps') { parts.unit = 'caps 1'; parts.eye = ''; if (!parts.freq) parts.freq = 'sdd'; state.drugs[idx].signatura = buildLatinSigna(parts); }
}
saveState();
renderDrugsEditor();
renderPreview();
});
});
el.drugList.querySelectorAll('button[data-action]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
const action = btn.dataset.action;
if (action === 'up' && idx > 0) {
[state.drugs[idx - 1], state.drugs[idx]] = [state.drugs[idx], state.drugs[idx - 1]];
} else if (action === 'down' && idx < state.drugs.length - 1) {
[state.drugs[idx + 1], state.drugs[idx]] = [state.drugs[idx], state.drugs[idx + 1]];
} else if (action === 'remove') {
state.drugs.splice(idx, 1);
}
saveState();
renderDrugsEditor();
renderPreview();
});
});
el.drugList.querySelectorAll('button[data-chip-qty]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
state.drugs[idx].qty = btn.dataset.chipQty;
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-chip-pack]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
state.drugs[idx].pack = btn.dataset.chipPack;
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-set-freq]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.freq = btn.dataset.setFreq;
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-set-unit]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.unit = btn.dataset.setUnit;
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-set-eye]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.eye = parts.eye === btn.dataset.setEye ? '' : btn.dataset.setEye;
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-set-time]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.time = parts.time.toLowerCase() === btn.dataset.setTime.toLowerCase() ? '' : btn.dataset.setTime;
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-set-abx-freq]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.freq = btn.dataset.setAbxFreq;
if (!parts.unit) parts.unit = 'tab 1';
parts.time = btn.dataset.setAbxTime;
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-toggle-prn]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.prn = !parts.prn;
if (!parts.prn) parts.ctx = '';
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('button[data-prn-ctx]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.prn = true;
parts.ctx = btn.dataset.prnCtx.replace(/^\(|\)$/g, '').trim();
state.drugs[idx].signatura = buildLatinSigna(parts);
saveState(); renderDrugsEditor(); renderPreview();
});
});
el.drugList.querySelectorAll('input[data-prn-custom]').forEach((inp) => {
inp.addEventListener('input', (e) => {
const idx = Number(e.target.dataset.prnCustom);
if (!state.drugs[idx]) return;
const parts = parseSignaParts(state.drugs[idx].signatura);
parts.prn = true;
parts.ctx = e.target.value.replace(/[()]/g, '').trim();
state.drugs[idx].signatura = buildLatinSigna(parts);
const sigInput = document.getElementById(`drug-sig-${state.drugs[idx].id}`);
if (sigInput) sigInput.value = state.drugs[idx].signatura;
saveState(); renderPreview();
});
});
}
function addDrug() {
const newDrug = { id: createId(), name: '', form: '', pack: '', qty: 'X', signatura: '' };
state.drugs.push(newDrug);
saveState();
renderDrugsEditor();
renderPreview();
const target = document.getElementById(`drug-name-${newDrug.id}`);
if (target) target.focus();
}
function renderSavedList() {
el.savedCountTag.textContent = `${savedDrafts.length} Draft`;
if (savedDrafts.length === 0) {
el.savedList.innerHTML = `<p style="font-size:0.84rem;color:var(--text-muted);">Belum ada draft resep tersimpan. Klik "Simpan ke Daftar" untuk menyimpan kombinasi obat.</p>`;
return;
}
el.savedList.innerHTML = savedDrafts.map((item, idx) => `
<div class="saved-item">
<div class="saved-item-info">
<div class="saved-item-title">${escapeHtml(item.title)}</div>
<div class="saved-item-meta">${escapeHtml(item.meta)}</div>
</div>
<div class="saved-item-actions">
<button type="button" class="btn-ghost btn-sm" data-load-idx="${idx}">Muat</button>
<button type="button" class="btn-icon delete" data-del-saved="${idx}" aria-label="Hapus draft ${escapeHtml(item.title)}">
<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6"/></svg>
</button>
</div>
</div>
`).join('');
el.savedList.querySelectorAll('button[data-load-idx]').forEach((btn) => {
btn.addEventListener('click', () => {
const item = savedDrafts[Number(btn.dataset.loadIdx)];
if (!item || !item.data) return;
state = {
...defaultState(),
...item.data,
drugs: Array.isArray(item.data.drugs)
? item.data.drugs.map((d) => ({ ...d, id: createId() }))
: []
};
saveState();
syncInputsFromState();
renderDrugsEditor();
renderPreview();
showToast(`Draft "${item.title}" dimuat.`);
});
});
el.savedList.querySelectorAll('button[data-del-saved]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.delSaved);
savedDrafts.splice(idx, 1);
writeSavedList(savedDrafts);
renderSavedList();
showToast('Draft resep dihapus.');
});
});
}
function buildPlainTextRx() {
const lines = [];
if (state.template === 'praktek') {
lines.push(state.doctorName.trim() || 'dr. ....................');
lines.push(`SIP NIM ${state.sip.trim() || '....................'}`);
lines.push('Praktek:');
lines.push(state.clinicAddress.trim());
if (state.phone.trim()) lines.push(`Telpon: ${state.phone.trim()}`);
} else {
lines.push(state.clinicName.trim() || TEMPLATES[state.template].clinicName);
lines.push(state.clinicAddress.trim());
if (state.template === 'rs' || state.template === 'puskesmas') {
lines.push(`Unit: ${state.unit.trim() || '....................'}`);
}
lines.push(`Nama dokter: ${state.doctorName.trim() || '....................'}`);
}
lines.push('===================================');
lines.push(`${state.city.trim() || '..........'}, ${formatDateID(state.date) || '..........'}`);
lines.push('');
state.drugs.forEach((d) => {
const qty = formatQtyRoman(d.qty);
lines.push(`R/ ${formatDrugTitle(d)}${qty ? ' ' + qty : ''}`);
if (d.signatura.trim()) lines.push(`   ${d.signatura.trim()}`);
if (state.showSnake) {
const p = state.showParaf && state.paraf.trim() ? ` ${state.paraf.trim()}` : '';
lines.push(`~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~~${p}`);
}
lines.push('');
});
if (state.rxNote.trim()) {
lines.push(`Catatan: ${state.rxNote.trim()}`);
lines.push('');
}
lines.push(`Nama    : ${state.patientName.trim()}`);
lines.push(`Umur/BB : ${state.patientAge.trim()}`);
lines.push(`Alamat  : ${state.patientAddress.trim()}`);
return lines.join('\n');
}
async function copyText(text) {
try {
if (navigator.clipboard && window.isSecureContext) {
await navigator.clipboard.writeText(text);
} else {
const ta = document.createElement('textarea');
ta.value = text;
ta.style.position = 'fixed';
ta.style.left = '-9999px';
document.body.appendChild(ta);
ta.select();
document.execCommand('copy');
ta.remove();
}
showToast('Teks resep berhasil disalin.');
} catch {
showToast('Gagal menyalin teks. Coba salin manual.');
}
}
// Bind template tabs
el.templateTabs.forEach((tab) => {
tab.addEventListener('click', () => {
const key = tab.dataset.template;
const tpl = TEMPLATES[key];
if (!tpl) return;
state.template = key;
state.clinicName = tpl.clinicName;
state.clinicAddress = tpl.address;
state.phone = tpl.phone;
state.city = tpl.city;
saveState();
syncInputsFromState();
renderPreview();
});
});
// Bind general form inputs
const inputBindings = [
[el.clinicNameInput, 'clinicName'],
[el.doctorNameInput, 'doctorName'],
[el.sipInput, 'sip'],
[el.unitInput, 'unit'],
[el.clinicAddressInput, 'clinicAddress'],
[el.phoneInput, 'phone'],
[el.parafInput, 'paraf'],
[el.cityInput, 'city'],
[el.dateInput, 'date'],
[el.rxNoteInput, 'rxNote'],
[el.patientNameInput, 'patientName'],
[el.patientAgeInput, 'patientAge'],
[el.patientAddressInput, 'patientAddress']
];
inputBindings.forEach(([inputEl, key]) => {
inputEl.addEventListener('input', () => {
state[key] = inputEl.value;
saveState();
renderPreview();
});
});
el.useTodayBtn.addEventListener('click', () => {
state.date = todayISO();
el.dateInput.value = state.date;
saveState();
renderPreview();
showToast('Tanggal diatur ke hari ini.');
});
el.addDrugBtn.addEventListener('click', addDrug);
el.clearDrugsBtn.addEventListener('click', () => {
openConfirm(
'Kosongkan Daftar Obat?',
'Semua baris obat akan dihapus sehingga Anda bisa mulai dari awal atau mencetak blangko kosong.',
'Kosongkan',
() => {
state.drugs = [];
saveState();
renderDrugsEditor();
renderPreview();
showToast('Daftar obat dikosongkan.');
}
);
});
el.snakeStyleSelect.addEventListener('change', () => {
state.snakeStyle = el.snakeStyleSelect.value;
saveState();
renderPreview();
});
el.showSnakeToggle.addEventListener('change', () => {
state.showSnake = el.showSnakeToggle.checked;
saveState();
renderPreview();
});
el.showVerticalSnakeToggle.addEventListener('change', () => {
state.showVerticalSnake = el.showVerticalSnakeToggle.checked;
saveState();
renderPreview();
});
function getAllCatalog() {
return [...customCatalog, ...BUILTIN_CATALOG];
}
function renderCatalog() {
const all = getAllCatalog();
const q = (el.catalogSearchInput.value || '').trim().toLowerCase();
el.catalogCountTag.textContent = `${all.length} Obat`;
const filtered = !q
? all.slice(0, 40)
: all.filter((item) =>
(item.name || '').toLowerCase().includes(q) ||
(item.intl || '').toLowerCase().includes(q) ||
(item.category || '').toLowerCase().includes(q) ||
(item.signatura || '').toLowerCase().includes(q)
).slice(0, 80);
if (filtered.length === 0) {
el.catalogResults.innerHTML = `<p class="sync-note-text" style="padding:8px 2px;">Tidak ada obat cocok dengan pencarian "${escapeHtml(q)}".</p>`;
return;
}
el.catalogResults.innerHTML = filtered.map((item, idx) => `
<button type="button" class="catalog-item" data-cat-idx="${idx}">
<div class="catalog-item-main">
<div class="catalog-item-name">${escapeHtml(item.name)}</div>
<div class="catalog-item-sub">${item.intl && item.intl.toLowerCase() !== item.name.toLowerCase() ? escapeHtml(item.intl) + ' · ' : ''}${item.qty ? 'No. ' + escapeHtml(item.qty) : ''}${item.qty && item.signatura ? ' · ' : ''}${escapeHtml(item.signatura || 'Isi signatura manual')}</div>
</div>
<span class="catalog-cat-tag">${escapeHtml(item.category || 'Fornas')}</span>
</button>
`).join('');
el.catalogResults.querySelectorAll('button[data-cat-idx]').forEach((btn) => {
btn.addEventListener('click', () => {
const picked = filtered[Number(btn.dataset.catIdx)];
if (!picked) return;
const newDrug = {
id: createId(),
name: picked.name || '',
qty: picked.qty || 'X',
signatura: picked.signatura || ''
};
state.drugs.push(newDrug);
saveState();
renderDrugsEditor();
renderPreview();
showToast(`"${newDrug.name}" ditambahkan ke resep.`);
});
});
}
function parseCsvLine(line, delim) {
const out = [];
let cur = '';
let inQuotes = false;
for (let i = 0; i < line.length; i++) {
const ch = line[i];
if (ch === '"') {
if (inQuotes && line[i + 1] === '"') { cur += '"'; i++; }
else inQuotes = !inQuotes;
} else if (ch === delim && !inQuotes) {
out.push(cur.trim());
cur = '';
} else {
cur += ch;
}
}
out.push(cur.trim());
return out;
}
function handleImportFornas(file) {
if (!file) return;
const reader = new FileReader();
reader.onload = () => {
try {
const raw = String(reader.result || '').trim();
let parsedItems = [];
if (file.name.toLowerCase().endsWith('.json') || raw.startsWith('[') || raw.startsWith('{')) {
const obj = JSON.parse(raw);
const arr = Array.isArray(obj) ? obj : (Array.isArray(obj.data) ? obj.data : []);
arr.forEach((row) => {
if (!row || typeof row !== 'object') return;
const name = String(row.name || row.nama || row.nama_obat || row.obat || '').trim();
const sediaan = String(row.sediaan || row.bentuk_sediaan || row.kekuatan || '').trim();
if (!name) return;
parsedItems.push({
name: sediaan && !name.toLowerCase().includes(sediaan.toLowerCase()) ? `${name} ${sediaan}` : name,
qty: String(row.qty || row.jumlah || '').trim(),
signatura: String(row.signatura || row.aturan_pakai || '').trim(),
category: String(row.category || row.kelas_terapi || row.kategori || 'e-Fornas').trim()
});
});
} else {
const lines = raw.split(/\r?\n/).filter((l) => l.trim());
if (lines.length < 2) throw new Error('CSV kosong');
const delim = lines[0].includes(';') && !lines[0].includes(',') ? ';' : ',';
const headers = parseCsvLine(lines[0], delim).map((h) => h.toLowerCase());
const nameIdx = headers.findIndex((h) => /nama|obat|generik|item/.test(h));
const formIdx = headers.findIndex((h) => /sediaan|kekuatan|dosis|bentuk/.test(h));
const catIdx = headers.findIndex((h) => /kelas|terapi|kategori|sub/.test(h));
const sigIdx = headers.findIndex((h) => /signatura|aturan/.test(h));
for (let i = 1; i < lines.length; i++) {
const cols = parseCsvLine(lines[i], delim);
const baseName = (cols[nameIdx >= 0 ? nameIdx : 0] || '').trim();
if (!baseName) continue;
const form = formIdx >= 0 ? (cols[formIdx] || '').trim() : '';
parsedItems.push({
name: form && !baseName.toLowerCase().includes(form.toLowerCase()) ? `${baseName} ${form}` : baseName,
qty: '',
signatura: sigIdx >= 0 ? (cols[sigIdx] || '').trim() : '',
category: (catIdx >= 0 ? (cols[catIdx] || '').trim() : '') || 'e-Fornas'
});
}
}
if (parsedItems.length === 0) {
showToast('Tidak ditemukan kolom obat yang valid di file tersebut.');
return;
}
const seen = new Set(customCatalog.map((d) => d.name.toLowerCase()));
let added = 0;
parsedItems.forEach((it) => {
const key = it.name.toLowerCase();
if (!seen.has(key)) {
customCatalog.push(it);
seen.add(key);
added++;
}
});
try { localStorage.setItem(STORAGE_CATALOG, JSON.stringify(customCatalog)); } catch {}
el.catalogDrawer.hidden = false;
el.toggleCatalogBtn.textContent = 'Tutup Katalog';
el.toggleCatalogBtn.setAttribute('aria-expanded', 'true');
renderCatalog();
showToast(`${added} obat e-Fornas ditambahkan ke katalog lokal.`);
} catch {
showToast('Gagal membaca file CSV/JSON e-Fornas.');
} finally {
el.importFornasInput.value = '';
}
};
reader.onerror = () => {
showToast('Gagal membuka file.');
el.importFornasInput.value = '';
};
reader.readAsText(file);
}
el.toggleCatalogBtn.addEventListener('click', () => {
const nextOpen = el.catalogDrawer.hidden;
el.catalogDrawer.hidden = !nextOpen;
el.toggleCatalogBtn.textContent = nextOpen ? 'Tutup Katalog' : 'Buka Katalog';
el.toggleCatalogBtn.setAttribute('aria-expanded', String(nextOpen));
if (nextOpen) {
renderCatalog();
el.catalogSearchInput.focus();
}
});
el.catalogSearchInput.addEventListener('input', renderCatalog);
el.importFornasBtn.addEventListener('click', () => el.importFornasInput.click());
el.importFornasInput.addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
if (file) handleImportFornas(file);
});
el.showParafToggle.addEventListener('change', () => {
state.showParaf = el.showParafToggle.checked;
saveState();
renderPreview();
});
el.showBorderToggle.addEventListener('change', () => {
state.showBorder = el.showBorderToggle.checked;
saveState();
renderPreview();
});
el.showDotsToggle.addEventListener('change', () => {
state.showDots = el.showDotsToggle.checked;
saveState();
renderPreview();
});
el.modeSingleBtn.addEventListener('click', () => {
state.printMode = 'single';
saveState();
syncFieldVisibility();
renderPreview();
});
el.modeGridBtn.addEventListener('click', () => {
state.printMode = 'grid';
saveState();
syncFieldVisibility();
renderPreview();
});
el.copyRxBtn.addEventListener('click', () => {
copyText(buildPlainTextRx());
});
// Snapshot only the paper. Inline its layout so it survives outside the page CSS.
async function savePaperPng(button) {
  button.disabled = true;
  let downloadUrl;
  try {
    const paper = el.paperContainer;
    const { width, height } = paper.getBoundingClientRect();
    const copy = paper.cloneNode(true);
    const properties = [
      'display', 'box-sizing', 'font-family', 'font-size', 'font-style', 'font-weight',
      'line-height', 'letter-spacing', 'text-align', 'color', 'background-color',
      'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
      'margin', 'padding', 'border-top', 'border-right', 'border-bottom', 'border-left',
      'white-space', 'overflow-wrap', 'flex-direction', 'flex', 'justify-content',
      'align-items', 'grid-template-columns', 'grid-template-rows', 'gap',
    ];
    const originals = [paper, ...paper.querySelectorAll('*')];
    [copy, ...copy.querySelectorAll('*')].forEach((node, index) => {
      const style = getComputedStyle(originals[index]);
      for (const property of properties) {
        node.style.setProperty(property, style.getPropertyValue(property));
      }
    });
    Object.assign(copy.style, { width: width + 'px', height: height + 'px', margin: '0', backgroundColor: '#fff' });
    const markup = new XMLSerializer().serializeToString(copy);
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + Math.ceil(width) +
      '" height="' + Math.ceil(height) + '"><foreignObject width="100%" height="100%">' +
      markup + '</foreignObject></svg>';
    const image = new Image();
    image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await image.decode();
    const canvas = document.createElement('canvas');
    const scale = Math.min(3, 4096 / Math.max(width, height));
    canvas.width = Math.ceil(width * scale);
    canvas.height = Math.ceil(height * scale);
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/png'));
    if (!blob) throw new Error('PNG tidak tersedia');
    downloadUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = downloadUrl;
    link.download = 'resep-' + (state.printMode === 'grid' ? '4-a4-' : '') + todayISO() + '.png';
    document.body.appendChild(link);
    link.click();
    link.remove();
    showToast('Gambar resep berhasil diunduh.');
  } catch {
    showToast('Gagal menyimpan PNG di browser ini. Coba lagi atau gunakan Cetak / PDF.');
  } finally {
    if (downloadUrl) setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000);
    button.disabled = false;
  }
}
const savePngBtn = document.getElementById('savePngBtn');
savePngBtn.addEventListener('click', () => savePaperPng(savePngBtn));

el.printBtn.addEventListener('click', () => {
window.print();
});
el.resetBtn.addEventListener('click', () => {
openConfirm(
'Reset Formulir Resep?',
'Isi resep saat ini akan dikembalikan ke contoh awal.',
'Ya, Reset',
() => {
state = defaultState();
saveState();
syncInputsFromState();
renderDrugsEditor();
renderPreview();
showToast('Formulir direset ke contoh awal.');
}
);
});
el.saveDraftBtn.addEventListener('click', () => {
const firstDrug = state.drugs.find((d) => d.name.trim())?.name.trim() || 'Blangko kosong';
const pLabel = state.patientName.trim();
const title = pLabel ? `${pLabel} (${firstDrug})` : firstDrug;
const meta = `${TEMPLATES[state.template]?.label || 'Resep'} · ${state.drugs.length} obat · ${formatDateID(state.date) || 'tanpa tanggal'}`;
savedDrafts.unshift({
id: createId(),
title,
meta,
data: JSON.parse(JSON.stringify(state))
});
if (savedDrafts.length > 20) savedDrafts = savedDrafts.slice(0, 20);
writeSavedList(savedDrafts);
renderSavedList();
showToast('Resep disimpan ke daftar draft.');
});
el.exportJsonBtn.addEventListener('click', exportDraftsJson);
el.importJsonBtn.addEventListener('click', () => el.importJsonInput.click());
el.importJsonInput.addEventListener('change', (e) => {
const file = e.target.files && e.target.files[0];
if (file) handleImportJson(file);
});
el.openSyncModalBtn.addEventListener('click', () => {
const adapter = getSyncAdapter();
el.syncModalDesc.innerHTML = adapter
? `Adapter akun <strong>${escapeHtml(adapter.label || 'Akun')}</strong> terhubung. Draft akan otomatis disinkronkan saat Anda menyimpan atau mengubah daftar.`
: 'Saat ini seluruh draft tersimpan otomatis di penyimpanan lokal browser ini. Anda juga dapat memindahkan draft antar perangkat lewat tombol <strong>Export JSON</strong> dan <strong>Import JSON</strong>.';
el.syncModal.classList.add('open');
el.closeSyncModalBtn.focus();
});
el.closeSyncModalBtn.addEventListener('click', closeSyncModal);
el.syncModal.addEventListener('click', (e) => {
if (e.target === el.syncModal) closeSyncModal();
});
el.syncNowBtn.addEventListener('click', async () => {
if (!getSyncAdapter()) {
showToast('Belum ada akun login terhubung. Gunakan Export/Import JSON untuk pindah perangkat.');
return;
}
const ok = await syncWithAdapter(true);
showToast(ok ? 'Sinkronisasi akun berhasil.' : 'Sinkronisasi gagal, data tetap aman di lokal.');
});
// Init
syncInputsFromState();
renderDrugsEditor();
renderPreview();
renderSavedList();
if (getSyncAdapter()) {
syncWithAdapter(true);
} else {
refreshSyncStatus('local', 'Tersimpan lokal');
}
const notes=document.getElementById('releaseNotes');
const notesBtn=document.getElementById('showReleaseNotes');
const releaseKey='resep_generator_release_seen';
const releaseVer=notes?notes.querySelector('time').dateTime:'';
if(notes&&notesBtn){
notesBtn.addEventListener('click',()=>{if(notes.showModal)notes.showModal();});
notes.addEventListener('close',()=>{try{localStorage.setItem(releaseKey,releaseVer);}catch{}});
let seen=false;try{seen=localStorage.getItem(releaseKey)===releaseVer;}catch{}
if(!seen&&notes.showModal)notes.showModal();
}

(() => {
const btn = document.getElementById('toggleEtiketBtn');
const panel = document.getElementById('etiketPanel');
if (!btn || !panel) return;
btn.addEventListener('click', () => {
const open = panel.hidden;
panel.hidden = !open;
btn.setAttribute('aria-expanded', String(open));
btn.textContent = open ? 'Sembunyikan Arti Etiket (ID)' : 'Lihat Arti Etiket (ID)';
if (open) renderEtiket();
});
})();

(() => {
const LATIN_DICT = [["a.c.","ante coenam / ante cibos","Sebelum makan","Waktu"],["p.c.","post coenam","Sesudah makan","Waktu"],["d.c.","durante coenam","Pada waktu makan","Waktu"],["a.n. / h.s.","ante noctem / hora somni","Sebelum tidur malam","Waktu"],["p.r.n.","pro renata","Bila perlu: wajib untuk obat simptomatis","Aturan"],["d.t.d.","da tales doses","Berilah dalam dosis demikian (dosis per bungkus puyer)","Racikan"],["m.f. pulv","misce fac pulveres","Campur dan buatlah serbuk terbagi","Racikan"],["q.s.","quantum satis","Secukupnya, mis. S. lact q.s.","Racikan"],["s.u.e.","signa usus externus","Pemakaian luar (salep/krim/lotion)","Topikal"],["c.orig","cochlear originale","Sendok takar bawaan sirup, umumnya 5 mL","Takaran"],["C / Cth","cochlear / cochlear theae","Sendok makan 15 mL / sendok teh 5 mL","Takaran"],["gtt. ad aur.","guttae ad auriculares","Tetes telinga: sebutkan aur. dex. / sin.","Otologi"],["gtt. ophth.","guttae ophthalmicae","Tetes mata: sebutkan oc. dex. / sin.","Oftalmologi"],["ung. ophth. / oculenta","unguentum ophthalmicum / oculentum","Salep mata: kemasan tube dengan penanda u.e. dan sisi mata (oc. dex. / sin. / ODS)","Oftalmologi & Otologi"],["i.m.m.","in manum medici","Diserahkan ke tangan dokter (injeksi dan infus)","Parenteral"],["Cito / P.I.M.","periculum in mora","Segera: bahaya bila ditunda","Kedaruratan"],["add.","adde","Tambahkan","Aturan"],["pro inj.","pro injeksi","Untuk pemberian secara injeksi","Parenteral"],["p.o.","per oral","Secara oral","Aturan"],["o.h.","omni hora","Setiap jam","Waktu"],["o.m.","omni mane","Setiap pagi","Waktu"],["o.n.","omni nocte","Setiap malam","Waktu"],["garg.","gargarisma","Obat kumur","Aturan"],["m. / mane","mane","Pagi hari","Waktu"],["v. / vesp.","vespere","Sore atau petang hari","Waktu"],["m. et v.","mane et vespere","Pagi dan sore","Waktu"],["noct.","nocte","Malam hari","Waktu"],["o.2.h.","omni bihora","Setiap 2 jam","Waktu"],["o.4.h.","omni quarta hora","Setiap 4 jam","Waktu"],["o.6.h.","omni sexta hora","Setiap 6 jam","Waktu"],["o.8.h.","omni octava hora","Setiap 8 jam","Waktu"],["o.12.h.","omni duodecima hora","Setiap 12 jam","Waktu"],["dd","de die","Sehari (angka di depannya adalah frekuensi per hari, mis. 3 dd = 3 kali sehari)","Aturan"],["s.d.d.","semel de die","Sekali sehari (1 dd)","Aturan"],["b.d.d.","bis de die","Dua kali sehari (2 dd)","Aturan"],["t.d.d.","ter de die","Tiga kali sehari (3 dd)","Aturan"],["q.d.d.","quater de die","Empat kali sehari (4 dd)","Aturan"],["alt. dieb.","alternis diebus","Selang sehari (dua hari sekali)","Aturan"],["s.o.s.","si opus sit","Bila diperlukan (umumnya satu kali pakai atau darurat)","Aturan"],["s.n.s.","si necesse sit","Bila memang sangat diperlukan","Aturan"],["ad lib.","ad libitum","Secukupnya atau sesuka pasien (mis. oralit tiap BAB cair)","Aturan"],["s.u.c.","signa usus cognitus","Tandai: pemakaian sudah diketahui pasien (sebaiknya tetap tulis aturan lengkap)","Aturan"],["s.u.n.","signa usus notus","Tandai: aturan pakai sudah diketahui","Aturan"],["no.","numero","Sebanyak (diikuti angka Romawi jumlah obat)","Aturan"],["pro","pro","Untuk (pembuka identitas pasien di kaki resep)","Aturan"],["S","signa","Tandailah (pembuka instruksi pemakaian di etiket)","Aturan"],["c.p.","cochlear pultis / cochlear parvum","Sendok bubur (8 mL)","Takaran"],["gtt.","guttae","Tetes (untuk sediaan tetes mata, telinga, hidung, atau drops oral)","Takaran"],["UI / IU","unitates internationales","Satuan internasional aktivitas biologis (mis. insulin, vitamin A/D, penisilin)","Takaran"],["mg / mcg","milligramma / microgramma","Miligram (10^-3 g) / mikrogram (10^-6 g); hindari singkatan ug agar tidak salah baca","Takaran"],["tab.","tabuletta","Tablet","Bentuk sediaan"],["caps.","capsula","Kapsul","Bentuk sediaan"],["pulv.","pulveres","Serbuk terbagi (puyer)","Bentuk sediaan"],["pulv. adsp.","pulvis adspersorius","Serbuk tabur pemakaian luar (bedak obat)","Bentuk sediaan"],["syr.","syrupus","Sirup","Bentuk sediaan"],["susp.","suspensio","Suspensi (harus dikocok dahulu sebelum diminum)","Bentuk sediaan"],["sol.","solutio","Larutan","Bentuk sediaan"],["ung.","unguentum","Salep berbasis minyak atau lemak","Bentuk sediaan"],["cr.","cremor","Krim (emulsi topikal lebih ringan daripada salep)","Bentuk sediaan"],["lot.","lotio","Losio (sediaan cair untuk dioleskan ke kulit)","Bentuk sediaan"],["supp.","suppositorium","Supositoria (sediaan padat dimasukkan melalui dubur)","Bentuk sediaan"],["ovul.","ovula","Ovula (sediaan padat lonjong dimasukkan melalui vagina)","Bentuk sediaan"],["fls / flac.","flaconum","Botol kemasan sirup, cairan, atau infus","Bentuk sediaan"],["amp. / vial","ampulla / vial","Ampul kaca sekali pakai / botol kecil bertutup karet untuk obat suntik","Bentuk sediaan"],["R/","recipe","Ambillah (pembuka setiap permintaan obat pada resep)","Racikan"],["m.f. l.a.","misce fac lege artis","Campur dan buatlah menurut aturan seni kefarmasian","Racikan"],["m.f. ung","misce fac unguentum","Campur dan buatlah sediaan salep","Racikan"],["aa","ana","Masing-masing sama banyak","Racikan"],["ad","ad","Sampai dengan (berat atau volume total tertentu)","Racikan"],["da in caps","da in capsulas","Masukkan serbuk racikan yang sudah dibagi ke dalam kapsul","Racikan"],["r.p.","recenter paratus","Dibuat segar atau baru sebelum diserahkan kepada pasien","Racikan"],["u.i.","usus internus","Pemakaian dalam (diminum)","Rute & Topikal"],["s.l.","sublingualis","Diletakkan di bawah lidah","Rute & Topikal"],["per rect.","per rectum","Dimasukkan melalui dubur (rektal)","Rute & Topikal"],["per vag.","per vaginam","Dimasukkan melalui vagina (intravaginal)","Rute & Topikal"],["i.v. / i.m.","intravena / intramuskular","Disuntikkan ke pembuluh darah balik / ke dalam otot","Parenteral"],["s.c. / i.c.","subcutanea / intracutanea","Disuntikkan ke jaringan bawah kulit / ke lapisan dermis","Parenteral"],["oc. dex. / OD","oculus dexter","Mata kanan","Oftalmologi & Otologi"],["oc. sin. / OS","oculus sinister","Mata kiri","Oftalmologi & Otologi"],["ODS / o.u.","oculi dexter et sinister / oculus uterque","Kedua mata","Oftalmologi & Otologi"],["aur. dex.","auris dextra","Telinga kanan","Oftalmologi & Otologi"],["aur. sin.","auris sinistra","Telinga kiri","Oftalmologi & Otologi"],["aur. d. et s.","auris dextra et sinistra","Kedua telinga","Oftalmologi & Otologi"],["iter","iteretur","Resep boleh diulang sesuai jumlah yang ditulis (mis. iter 2x)","Perintah Apotek"],["n.i.","ne iteretur","Tidak boleh diulang tanpa resep baru dari dokter","Perintah Apotek"],["det.","detur","Sudah diserahkan seluruhnya (penanda pada salinan resep)","Perintah Apotek"],["nedet","ne detur","Belum diserahkan (penanda pada salinan resep)","Perintah Apotek"],["d.i.d.","da in dimidio","Berilah separuh dari jumlah obat yang diresepkan","Perintah Apotek"],["p.c.c.","pro copie conform","Disalin sesuai dengan resep aslinya (legalisasi salinan resep)","Perintah Apotek"],["stat","statim","Segera sekali, berikan saat ini juga tanpa penundaan","Kedaruratan"],["urg.","urgens","Mendesak, dahulukan penyiapan obat","Kedaruratan"]];
const modal = document.getElementById('latinDictModal');
const body = document.getElementById('latinDictBody');
const search = document.getElementById('latinDictSearch');
const filtersEl = document.getElementById('latinDictFilters');
const countEl = document.getElementById('latinDictCount');
const closeBtn = document.getElementById('closeDictModalBtn');
if (!modal || !body) return;
const cats = ['Semua', ...Array.from(new Set(LATIN_DICT.map((r) => r[3])))];
let activeCat = 'Semua';
function renderFilters() {
filtersEl.innerHTML = cats.map((c) => `<button type="button" class="quick-chip ${c === activeCat ? 'active' : ''}" data-dict-cat="${escapeHtml(c)}">${escapeHtml(c)}</button>`).join('');
filtersEl.querySelectorAll('button[data-dict-cat]').forEach((b) => {
b.addEventListener('click', () => {
activeCat = b.dataset.dictCat;
renderFilters();
renderRows();
});
});
}
function renderRows() {
const q = (search.value || '').trim().toLowerCase();
const rows = LATIN_DICT.filter(([abbr, lat, mean, cat]) => {
if (activeCat !== 'Semua' && cat !== activeCat) return false;
if (!q) return true;
return (abbr + ' ' + lat + ' ' + mean + ' ' + cat).toLowerCase().includes(q);
});
countEl.textContent = `${rows.length} dari ${LATIN_DICT.length} istilah · klik baris untuk salin singkatan`;
if (!rows.length) {
body.innerHTML = '<tr><td colspan="4" style="text-align:center;color:var(--text-muted);padding:16px;">Tidak ada istilah yang cocok.</td></tr>';
return;
}
body.innerHTML = rows.map(([abbr, lat, mean, cat]) => `<tr class="dict-row" data-copy-abbr="${escapeHtml(abbr)}"><td class="dict-abbr">${escapeHtml(abbr)}</td><td class="dict-lat">${escapeHtml(lat)}</td><td>${escapeHtml(mean)}</td><td><span class="dict-cat">${escapeHtml(cat)}</span></td></tr>`).join('');
body.querySelectorAll('tr[data-copy-abbr]').forEach((tr) => {
tr.addEventListener('click', () => {
const txt = tr.dataset.copyAbbr.split('/')[0].trim();
copyText(txt);
showToast(`Disalin: ${txt}`);
});
});
}
function openDict() {
modal.classList.add('open');
renderFilters();
renderRows();
setTimeout(() => search.focus(), 50);
}
function closeDict() {
modal.classList.remove('open');
}
['openDictBtn', 'openDictHeadBtn'].forEach((id) => {
const btn = document.getElementById(id);
if (btn) btn.addEventListener('click', openDict);
});
closeBtn.addEventListener('click', closeDict);
modal.addEventListener('click', (e) => { if (e.target === modal) closeDict(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && modal.classList.contains('open')) closeDict(); });
search.addEventListener('input', renderRows);
})();

})();
