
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
const ROMAN_CHIPS = ['V', 'VII', 'X', 'XII', 'XV', 'XX', 'XXX'];
const TAB_CHIPS = [
{ label: 'sdd tab', sig: 'S sdd tab 1 pc' },
{ label: 'bdd tab', sig: 'S bdd tab 1 pc' },
{ label: 'tdd tab', sig: 'S tdd tab 1 pc' }
];
const CAPS_CHIPS = [
{ label: 'sdd caps', sig: 'S sdd caps 1 ac' },
{ label: 'bdd caps', sig: 'S bdd caps 1 ac' },
{ label: 'tdd caps', sig: 'S tdd caps 1 ac' }
];
const ABX_CHIPS = [
{ label: '1x (o.24.h)', sig: 'S 1dd tab 1 pc (o.24.h)' },
{ label: '2x (o.12.h)', sig: 'S 2dd tab 1 pc (o.12.h)' },
{ label: '3x (o.8.h)', sig: 'S 3dd tab 1 pc (o.8.h)' },
{ label: '4x (o.6.h)', sig: 'S 4dd tab 1 pc (o.6.h)' }
];
const PRN_CTX_CHIPS = ['(febris)', '(dolor)', '(vomitus)', '(nausea)'];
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
qty: 'X',
signatura: 'S sdd caps 1 ac'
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
const name = drug.name.trim() ? escapeHtml(drug.name.trim()) : '<span class="rx-empty-preview">(nama obat kosong)</span>';
const qtyRaw = drug.qty.trim();
const qty = qtyRaw
? (qtyRaw.toLowerCase().startsWith('no') ? escapeHtml(qtyRaw) : `No. ${escapeHtml(qtyRaw)}`)
: '';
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
el.drugList.innerHTML = state.drugs.map((drug, idx) => `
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
<div class="drug-fields">
<div class="field">
<label for="drug-name-${drug.id}">Nama Obat, Sediaan &amp; Dosis</label>
<input id="drug-name-${drug.id}" class="field-input" type="text" data-field="name" data-idx="${idx}" value="${escapeHtml(drug.name)}" placeholder="Contoh: Omeprazole caps 20mg" />
</div>
<div class="field">
<label for="drug-qty-${drug.id}">Jumlah (No.)</label>
<input id="drug-qty-${drug.id}" class="field-input" type="text" data-field="qty" data-idx="${idx}" value="${escapeHtml(drug.qty)}" placeholder="X" />
</div>
<div class="field span-full">
<div class="chip-row" aria-label="Pilihan cepat jumlah Romawi">
<span class="chip-label">No.:</span>
${ROMAN_CHIPS.map((r) => `<button type="button" class="quick-chip" data-chip-qty="${r}" data-idx="${idx}">${r}</button>`).join('')}
</div>
</div>
<div class="field span-full">
<label for="drug-sig-${drug.id}">Signatura / Aturan Pakai</label>
<input id="drug-sig-${drug.id}" class="field-input" type="text" data-field="signatura" data-idx="${idx}" value="${escapeHtml(drug.signatura)}" placeholder="Contoh: S sdd caps 1 ac" />
</div>
<div class="field span-full">
<div class="chip-row" aria-label="Pilihan cepat tablet">
<span class="chip-label">Tab:</span>
${TAB_CHIPS.map((t) => `<button type="button" class="quick-chip" data-chip-sig="${escapeHtml(t.sig)}" data-idx="${idx}" title="${escapeHtml(t.sig)}">${escapeHtml(t.label)}</button>`).join('')}
<span class="chip-label" style="margin-left:8px;">Caps:</span>
${CAPS_CHIPS.map((c) => `<button type="button" class="quick-chip" data-chip-sig="${escapeHtml(c.sig)}" data-idx="${idx}" title="${escapeHtml(c.sig)}">${escapeHtml(c.label)}</button>`).join('')}
</div>
</div>
<div class="field span-full">
<div class="chip-row" aria-label="Pilihan cepat antibiotik berdasarkan interval jam">
<span class="chip-label">Antibiotik:</span>
${ABX_CHIPS.map((a) => `<button type="button" class="quick-chip" data-chip-sig="${escapeHtml(a.sig)}" data-idx="${idx}" title="${escapeHtml(a.sig)}">${escapeHtml(a.label)}</button>`).join('')}
</div>
</div>
<div class="field span-full">
<div class="chip-row" aria-label="Mode PRN dan konteks indikasi">
<span class="chip-label">PRN:</span>
<button type="button" class="quick-chip ${/\bprn\b/i.test(drug.signatura) ? 'active' : ''}" data-toggle-prn="1" data-idx="${idx}" aria-pressed="${/\bprn\b/i.test(drug.signatura) ? 'true' : 'false'}">S prn ...</button>
<span class="chip-row" data-prn-ctx-wrap="${idx}" ${/\bprn\b/i.test(drug.signatura) ? '' : 'hidden'}>
${PRN_CTX_CHIPS.map((ctx) => `<button type="button" class="quick-chip ${drug.signatura.toLowerCase().includes(ctx.toLowerCase()) ? 'active' : ''}" data-prn-ctx="${escapeHtml(ctx)}" data-idx="${idx}">${escapeHtml(ctx)}</button>`).join('')}
</span>
</div>
</div>
</div>
</div>
`).join('');
// Bind drug inputs
el.drugList.querySelectorAll('input[data-field]').forEach((input) => {
input.addEventListener('input', (e) => {
const idx = Number(e.target.dataset.idx);
const field = e.target.dataset.field;
if (!state.drugs[idx]) return;
state.drugs[idx][field] = e.target.value;
if (field === 'signatura') {
const hasPrn = /\bprn\b/i.test(e.target.value);
const wrap = el.drugList.querySelector(`[data-prn-ctx-wrap="${idx}"]`);
const prnBtn = el.drugList.querySelector(`button[data-toggle-prn][data-idx="${idx}"]`);
if (wrap) wrap.hidden = !hasPrn;
if (prnBtn) {
prnBtn.classList.toggle('active', hasPrn);
prnBtn.setAttribute('aria-pressed', String(hasPrn));
}
}
saveState();
renderPreview();
});
});
// Bind reorder / delete
el.drugList.querySelectorAll('button[data-action]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
const action = btn.dataset.action;
if (action === 'up' && idx > 0) {
const tmp = state.drugs[idx - 1];
state.drugs[idx - 1] = state.drugs[idx];
state.drugs[idx] = tmp;
} else if (action === 'down' && idx < state.drugs.length - 1) {
const tmp = state.drugs[idx + 1];
state.drugs[idx + 1] = state.drugs[idx];
state.drugs[idx] = tmp;
} else if (action === 'remove') {
state.drugs.splice(idx, 1);
}
saveState();
renderDrugsEditor();
renderPreview();
});
});
// Bind quick chips
el.drugList.querySelectorAll('button[data-chip-qty]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
state.drugs[idx].qty = btn.dataset.chipQty;
saveState();
renderDrugsEditor();
renderPreview();
});
});
el.drugList.querySelectorAll('button[data-chip-sig]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const cur = (state.drugs[idx].signatura || '').trim();
const hasPrn = /\bprn\b/i.test(cur);
const ctxMatch = cur.match(/\(([^)]+)\)\s*$/);
const ctx = ctxMatch ? ` (${ctxMatch[1]})` : '';
const base = btn.dataset.chipSig.replace(/^S\s+/i, '');
if (hasPrn) {
const abxCtx = /\(o\.\d+\.h\)/i.test(base);
state.drugs[idx].signatura = `S prn ${base}${abxCtx ? '' : ctx}`;
} else {
state.drugs[idx].signatura = btn.dataset.chipSig;
}
saveState();
renderDrugsEditor();
renderPreview();
});
});
el.drugList.querySelectorAll('button[data-toggle-prn]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const cur = (state.drugs[idx].signatura || '').trim();
if (/\bprn\b/i.test(cur)) {
const cleaned = cur
.replace(/\bprn\s*/i, '')
.replace(/\s*\((febris|dolor|vomitus|nausea)\)\s*$/i, '')
.replace(/\s+/g, ' ')
.trim();
state.drugs[idx].signatura = cleaned === 'S' ? '' : cleaned;
} else if (!cur) {
state.drugs[idx].signatura = 'S prn ';
} else if (/^S\s+/i.test(cur)) {
state.drugs[idx].signatura = cur.replace(/^S\s+/i, 'S prn ');
} else {
state.drugs[idx].signatura = `S prn ${cur}`;
}
saveState();
renderDrugsEditor();
renderPreview();
});
});
el.drugList.querySelectorAll('button[data-prn-ctx]').forEach((btn) => {
btn.addEventListener('click', () => {
const idx = Number(btn.dataset.idx);
if (!state.drugs[idx]) return;
const cur = (state.drugs[idx].signatura || '').trim();
const ctx = btn.dataset.prnCtx;
const stripped = cur.replace(/\s*\((febris|dolor|vomitus|nausea)\)\s*$/i, '').trim();
state.drugs[idx].signatura = `${stripped || 'S prn'} ${ctx}`;
saveState();
renderDrugsEditor();
renderPreview();
});
});
}
function addDrug() {
const newDrug = { id: createId(), name: '', qty: 'X', signatura: '' };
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
const qty = d.qty.trim()
? (d.qty.trim().toLowerCase().startsWith('no') ? d.qty.trim() : `No. ${d.qty.trim()}`)
: '';
lines.push(`R/ ${d.name.trim()}${qty ? ' ' + qty : ''}`);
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
})();
