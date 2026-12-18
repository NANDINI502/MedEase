const STRINGS = {
  heroStart: ["Your report,", "आपकी रिपोर्ट,", "Aapki report,"],
  heroIn: ["in", "", ""],
  heroPlain: ["plain words", "आसान शब्दों", "aasaan shabdon"],
  heroEnd: [".", " में।", " mein."],
  heroLine: [
    "Tap any highlighted word on the report to see what it means. Every answer below comes only from what your report says.",
    "रिपोर्ट में रंगे हुए किसी भी शब्द को छूकर उसका मतलब देखें। नीचे का हर जवाब सिर्फ़ आपकी रिपोर्ट से आता है।",
    "Report mein highlight kiye kisi bhi word ko tap karke uska matlab dekhein. Neeche ka har jawab sirf aapki report se aata hai.",
  ],
  mode_ready: ["Live AI ready", "AI तैयार है", "Live AI taiyaar"],
  mode_sample: ["Sample report", "नमूना रिपोर्ट", "Sample report"],
  mode_live: ["Explained live", "AI ने अभी समझाया", "Abhi AI ne samjhaya"],
  lines: ["{n} lines", "{n} लाइनें", "{n} lines"],
  tapWord: ["tap a yellow word", "पीला शब्द छुएँ", "peele word par tap karein"],
  readingNote: ["reading...", "पढ़ रहे हैं...", "padh rahe hain..."],
  pasteNote: ["paste it here", "यहाँ चिपकाएँ", "yahan paste karein"],
  pastePlaceholder: ["Paste your report here", "अपनी रिपोर्ट यहाँ चिपकाएँ", "Apni report yahan paste karein"],
  useOwn: ["Use my own report", "अपनी रिपोर्ट डालें", "Apni report daalein"],
  upload: ["Upload a PDF, photo or .txt", "PDF, फ़ोटो या .txt अपलोड करें", "PDF, photo ya .txt upload karein"],
  useSample: ["Use sample:", "नमूना देखें:", "Sample dekhein:"],
  backToReport: ["Back to the report", "रिपोर्ट पर वापस जाएँ", "Report par wapas jaayein"],
  samplesUnavailable: [
    "Samples are unavailable right now. You can still paste a report above.",
    "अभी नमूने उपलब्ध नहीं हैं। आप ऊपर रिपोर्ट चिपका सकते हैं।",
    "Abhi samples available nahi hain. Upar report paste kar sakte hain.",
  ],
  notice: [
    "Demo only. Use a made-up report, not a real one. Report text is sent to an AI service.",
    "यह सिर्फ़ डेमो है। असली नहीं, बनाई हुई रिपोर्ट इस्तेमाल करें। रिपोर्ट का टेक्स्ट एक AI सेवा को भेजा जाता है।",
    "Sirf demo hai. Banayi hui report use karein, asli nahi. Report ka text ek AI service ko bheja jaata hai.",
  ],
  footer: [
    "MedEase explains, it doesn't diagnose. Always talk to your doctor about your results.",
    "MedEase समझाता है, बीमारी तय नहीं करता। अपने नतीजों के बारे में हमेशा डॉक्टर से बात करें।",
    "MedEase samjhata hai, diagnose nahi karta. Apne results ke baare mein hamesha doctor se baat karein.",
  ],

  inShort: ["the short version", "संक्षेप में", "short mein"],
  tallyLook: ["results need a look", "नतीजे देखने लायक", "results dekhne layak"],
  tallyIn: ["in range", "रेंज में", "range mein"],
  tallyWords: ["words decoded", "शब्द समझाए", "words samjhaye"],
  stoodOut: ["What stood out", "ध्यान देने वाली बातें", "Dhyan dene wali baatein"],
  filter_look: ["Needs a look", "देखने लायक", "Dekhne layak"],
  filter_all: ["All", "सभी", "Sabhi"],
  filter_in: ["In range", "रेंज में", "Range mein"],
  filterEmpty: ["No results here.", "यहाँ कोई नतीजा नहीं है।", "Yahan koi result nahi hai."],
  chip_low: ["Low", "कम", "Low"],
  chip_high: ["High", "ज़्यादा", "High"],
  chip_in: ["In range", "रेंज में", "Range mein"],
  chip_note: ["Note", "नोट", "Note"],
  seeOnReport: ["see it on the report →", "रिपोर्ट में देखें →", "report par dekhein →"],
  words: ["Words decoded", "शब्दों के मतलब", "Words ka matlab"],
  whatMeans: ["what does it mean?", "इसका मतलब?", "iska matlab?"],
  askDoctor: ["Take these to your doctor", "ये सवाल डॉक्टर के पास ले जाएँ", "Yeh sawaal doctor ke paas le jaayein"],
  copyList: ["Copy list", "सूची कॉपी करें", "List copy karein"],
  copied: ["Questions copied", "सवाल कॉपी हो गए", "Sawaal copy ho gaye"],
  copyFailed: [
    "Could not copy. Select the text instead.",
    "कॉपी नहीं हो सका। टेक्स्ट चुनकर कॉपी करें।",
    "Copy nahi ho saka. Text select karke copy karein.",
  ],

  askHeading: ["Ask your report anything.", "अपनी रिपोर्ट से कुछ भी पूछें।", "Apni report se kuch bhi poochein."],
  rule1: ["Only uses your report", "सिर्फ़ आपकी रिपोर्ट से जवाब", "Sirf aapki report se jawab"],
  rule2: ["Shows the exact line it used", "वही लाइन दिखाता है जिससे जवाब मिला", "Wahi line dikhata hai jisse jawab mila"],
  rule3: ["Never suggests medicines or doses", "दवा या खुराक कभी नहीं बताता", "Dawa ya dose kabhi nahi batata"],
  notInReport: ["your report doesn't say", "रिपोर्ट में नहीं लिखा", "report mein nahi likha"],
  fromLine: ["From line {n} of your report →", "रिपोर्ट की लाइन {n} से →", "Report ki line {n} se →"],

  language: ["Language", "भाषा", "Language"],
  sample_blood_test: ["Blood test", "खून की जाँच", "Blood test"],
  sample_chest_xray: ["Chest X-ray", "छाती का एक्स-रे", "Chest X-ray"],
  sample_metabolic_panel: ["Sugar, cholesterol and thyroid", "शुगर, कोलेस्ट्रॉल और थायरॉइड", "Sugar, cholesterol aur thyroid"],
  explain: ["Explain this report", "यह रिपोर्ट समझाएँ", "Yeh report samjhayein"],
  takePhoto: ["Take a photo", "फ़ोटो लें", "Photo lein"],

  checkHeading: ["Check the numbers before we explain them", "समझाने से पहले संख्याएँ जाँच लें", "Samjhane se pehle numbers check karein"],
  checkSubhead: [
    "Photos can be misread. Compare each number and decimal point with your report.",
    "फ़ोटो गलत पढ़ी जा सकती है। हर संख्या और दशमलव बिंदु को अपनी रिपोर्ट से मिलाएँ।",
    "Photo galat padhi ja sakti hai. Har number aur decimal point apni report se milayein.",
  ],
  preparingReader: ["Getting the reader ready", "रीडर तैयार हो रहा है", "Reader taiyaar ho raha hai"],
  readingPage: ["Reading page {page} of {pages}: {percent}%", "पेज {page}/{pages} पढ़ा जा रहा है: {percent}%", "Page {page}/{pages} padha ja raha hai: {percent}%"],
  morePages: [
    "This PDF has {pages} pages. Only the first 5 were read.",
    "इस PDF में {pages} पेज हैं। सिर्फ़ पहले 5 पढ़े गए।",
    "Is PDF mein {pages} pages hain. Sirf pehle 5 padhe gaye.",
  ],
  zoomIn: ["Zoom in", "बड़ा करें", "Zoom in"],
  zoomOut: ["Zoom out", "छोटा करें", "Zoom out"],
  yourImage: ["Your report image", "आपकी रिपोर्ट की तस्वीर", "Aapki report ki image"],
  lineN: ["Line {n}", "लाइन {n}", "Line {n}"],
  noMarks: ["No line looks wrong. Still compare every number.", "कोई लाइन गलत नहीं लग रही। फिर भी हर संख्या मिलाएँ।", "Koi line galat nahi lag rahi. Phir bhi har number milayein."],
  marks: ["Lines to check: {n}", "जाँचने वाली लाइनें: {n}", "Check karne wali lines: {n}"],
  mark_confidence: ["The reader was not sure about this line.", "रीडर को इस लाइन पर भरोसा नहीं है।", "Reader ko is line par bharosa nahi hai."],
  mark_far: ["This value is very far from its printed range.", "यह मान अपनी छपी रेंज से बहुत दूर है।", "Yeh value apni printed range se bahut door hai."],
  mark_order: ["The lower limit of this range is not below the upper limit.", "इस रेंज की निचली सीमा ऊपरी सीमा से कम नहीं है।", "Is range ki lower limit upper limit se kam nahi hai."],
  mark_unit: ["This does not look like a lab unit.", "यह लैब की इकाई जैसी नहीं लगती।", "Yeh lab unit jaisi nahi lagti."],
  confirmText: ["The text is correct, explain it", "टेक्स्ट सही है, इसे समझाएँ", "Text sahi hai, samjhayein"],

  partsHeading: ["Choose a part", "एक हिस्सा चुनें", "Ek hissa chunein"],
  partsSubhead: [
    "This report is too long to explain in one go.",
    "यह रिपोर्ट एक बार में समझाने के लिए बहुत लंबी है।",
    "Yeh report ek baar mein samjhane ke liye bahut lambi hai.",
  ],
  partN: ["Part {n}", "हिस्सा {n}", "Part {n}"],
  partCovers: ["This explains part {n} of {total}.", "यह {total} में से हिस्सा {n} की व्याख्या है।", "Yeh {total} mein se part {n} hai."],
  nextPart: ["Explain the next part", "अगला हिस्सा समझाएँ", "Agla part samjhayein"],
  allParts: ["Choose another part", "दूसरा हिस्सा चुनें", "Doosra part chunein"],

  reading: ["Reading your report", "आपकी रिपोर्ट पढ़ी जा रही है", "Aapki report padhi ja rahi hai"],
  readingFile: ["Opening your file", "आपकी फ़ाइल खोली जा रही है", "Aapki file kholi ja rahi hai"],
  yourReport: ["Your report", "आपकी रिपोर्ट", "Aapki report"],
  findings: ["What the report describes", "रिपोर्ट क्या बताती है", "Report kya batati hai"],
  unexplained: ["Lines we did not explain", "वे लाइनें जो हमने नहीं समझाईं", "Lines jo humne explain nahi ki"],
  unexplainedHelp: ["Read these yourself, or ask your doctor about them.", "इन्हें खुद पढ़ें, या डॉक्टर से पूछें।", "Inhe khud padhein, ya doctor se poochein."],
  printSheet: ["Print or save this sheet", "यह पर्ची प्रिंट या सेव करें", "Yeh sheet print ya save karein"],
  below: ["Below the printed range ({range})", "छपी रेंज से नीचे ({range})", "Printed range se neeche ({range})"],
  above: ["Above the printed range ({range})", "छपी रेंज से ऊपर ({range})", "Printed range se upar ({range})"],
  in_range: ["Inside the printed range ({range})", "छपी रेंज के अंदर ({range})", "Printed range ke andar ({range})"],
  no_range: ["The report prints no range for this.", "रिपोर्ट में इसके लिए कोई रेंज नहीं छपी है।", "Report mein iske liye koi range nahi chhapi hai."],
  text_result: ["Written result", "शब्दों में लिखा नतीजा", "Likha hua result"],
  text_reference: ["Written result. The report's reference: {range}", "शब्दों में लिखा नतीजा। रिपोर्ट का संदर्भ: {range}", "Likha hua result. Report ka reference: {range}"],
  unreadRange: ["The printed range could not be compared: {range}", "छपी रेंज से तुलना नहीं हो सकी: {range}", "Printed range compare nahi ho saki: {range}"],
  flagMismatch: [
    "The lab's mark and the printed range do not match. Ask the lab about this.",
    "लैब का निशान और छपी रेंज आपस में नहीं मिलते। इस बारे में लैब से पूछें।",
    "Lab ka mark aur printed range match nahi karte. Iske baare mein lab se poochein.",
  ],
  flagMissing: ["The lab did not mark this result.", "लैब ने इस नतीजे पर कोई निशान नहीं लगाया।", "Lab ne is result par koi mark nahi lagaya."],
  labMark: ["Lab's mark: {flag}", "लैब का निशान: {flag}", "Lab ka mark: {flag}"],
  alarm: [
    "The report marks this as needing quick attention. Contact your doctor or the lab now.",
    "रिपोर्ट के अनुसार इस पर जल्दी ध्यान देना ज़रूरी है। अभी अपने डॉक्टर या लैब से संपर्क करें।",
    "Report ke hisaab se is par jaldi dhyan dena zaroori hai. Abhi apne doctor ya lab se contact karein.",
  ],
  listen: ["Listen", "सुनें", "Sunein"],
  stop: ["Stop", "रोकें", "Rokein"],

  questionLabel: ["Type your question", "अपना सवाल लिखें", "Apna sawaal likhein"],
  ask: ["Ask", "पूछें", "Poochein"],
  checkingAnswer: ["Looking in your report", "आपकी रिपोर्ट में देखा जा रहा है", "Aapki report mein dekha ja raha hai"],
  word_meaning: [
    "General meaning of the word, not a finding from your report",
    "यह शब्द का सामान्य मतलब है, आपकी रिपोर्ट का नतीजा नहीं",
    "Yeh word ka general matlab hai, aapki report ki finding nahi",
  ],
  needs_doctor: ["Your doctor has to decide this.", "इसका फ़ैसला आपके डॉक्टर को करना है।", "Iska faisla aapke doctor ko karna hai."],
  urgent: [
    "If this is happening now, do not wait for this app. Call 112 in India, or your local emergency number.",
    "अगर यह अभी हो रहा है, तो इस ऐप का इंतज़ार न करें। भारत में 112 पर, या अपने इलाके के आपातकालीन नंबर पर कॉल करें।",
    "Agar yeh abhi ho raha hai, to is app ka wait mat karein. India mein 112 par, ya apne local emergency number par call karein.",
  ],

  codeHeading: ["Enter the demo code", "डेमो कोड डालें", "Demo code daalein"],
  codeHelp: [
    "Your own reports and questions need a code. The sample reports work without it.",
    "अपनी रिपोर्ट और सवालों के लिए कोड चाहिए। नमूना रिपोर्ट बिना कोड के चलती हैं।",
    "Apni report aur sawaalon ke liye code chahiye. Sample reports bina code ke chalti hain.",
  ],
  codeLabel: ["Demo code", "डेमो कोड", "Demo code"],
  codeWrong: ["That code is not right.", "यह कोड सही नहीं है।", "Yeh code sahi nahi hai."],
  continue: ["Continue", "आगे बढ़ें", "Continue"],
  cancel: ["Cancel", "रद्द करें", "Cancel"],

  retry: ["Try again", "फिर कोशिश करें", "Phir try karein"],
  editText: ["Edit the text", "टेक्स्ट बदलें", "Text edit karein"],
  error_empty: ["There is no text to explain. Paste a report or choose a file.", "समझाने के लिए कोई टेक्स्ट नहीं है। रिपोर्ट चिपकाएँ या फ़ाइल चुनें।", "Explain karne ke liye koi text nahi hai. Report paste karein ya file chunein."],
  error_hard_photo: ["This photo is hard to read. Try again in good light, with the page flat.", "यह फ़ोटो पढ़ना मुश्किल है। अच्छी रोशनी में, पेज सीधा रखकर दोबारा लें।", "Yeh photo padhna mushkil hai. Achhi roshni mein, page seedha rakh kar dobara lein."],
  error_reader_failed: ["The photo reader could not load. Check your internet and try again, or paste the text.", "फ़ोटो पढ़ने वाला रीडर लोड नहीं हो सका। इंटरनेट जाँचकर फिर कोशिश करें, या टेक्स्ट चिपकाएँ।", "Photo reader load nahi ho saka. Internet check karke phir try karein, ya text paste karein."],
  error_locked_pdf: ["This PDF is locked. Remove the password and try again, or paste the text.", "यह PDF लॉक है। पासवर्ड हटाकर फिर कोशिश करें, या टेक्स्ट चिपकाएँ।", "Yeh PDF locked hai. Password hata kar phir try karein, ya text paste karein."],
  error_wrong_type: ["This type of file cannot be read. Use a PDF, .txt, JPG or PNG file.", "इस तरह की फ़ाइल नहीं पढ़ी जा सकती। PDF, .txt, JPG या PNG फ़ाइल चुनें।", "Is type ki file nahi padhi ja sakti. PDF, .txt, JPG ya PNG use karein."],
  error_too_large: ["This file is over the 4 MB limit for PDF and text files. Use a smaller file, or paste the text.", "यह फ़ाइल PDF और टेक्स्ट की 4 MB सीमा से बड़ी है। छोटी फ़ाइल चुनें, या टेक्स्ट चिपकाएँ।", "Yeh file PDF aur text ki 4 MB limit se badi hai. Chhoti file chunein, ya text paste karein."],
  error_unreadable_file: ["This file could not be opened. It may be damaged. Try another file, or paste the text.", "यह फ़ाइल नहीं खुल सकी। शायद ख़राब है। दूसरी फ़ाइल चुनें, या टेक्स्ट चिपकाएँ।", "Yeh file nahi khul saki. Shayad kharab hai. Doosri file chunein, ya text paste karein."],
  error_not_medical: ["This does not look like a medical report. Check the text and try again.", "यह मेडिकल रिपोर्ट नहीं लगती। टेक्स्ट जाँचें और फिर कोशिश करें।", "Yeh medical report nahi lagti. Text check karein aur phir try karein."],
  error_rate_limit: ["Too many requests right now. Try again in {n} seconds.", "अभी बहुत ज़्यादा अनुरोध हैं। {n} सेकंड बाद फिर कोशिश करें।", "Abhi bahut zyada requests hain. {n} seconds mein phir try karein."],
  error_rate_over: ["You can try again now.", "अब आप फिर कोशिश कर सकते हैं।", "Ab aap phir try kar sakte hain."],
  error_daily_limit: ["Today's free limit is used up. The sample reports still work.", "आज की मुफ़्त सीमा खत्म हो गई है। नमूना रिपोर्ट अब भी चलती हैं।", "Aaj ki free limit khatam ho gayi hai. Sample reports ab bhi chalti hain."],
  error_failed: ["The report could not be explained just now. Your text is still here.", "अभी रिपोर्ट नहीं समझाई जा सकी। आपका टेक्स्ट सुरक्षित है।", "Abhi report explain nahi ho saki. Aapka text yahin hai."],
  error_ask_failed: ["The question could not be answered just now. It is still in the box.", "अभी सवाल का जवाब नहीं मिल सका। सवाल बॉक्स में ही है।", "Abhi jawab nahi mil saka. Sawaal box mein hi hai."],
  error_demo_code: ["A demo code is needed for this.", "इसके लिए डेमो कोड चाहिए।", "Iske liye demo code chahiye."],

  sheetOutside: ["Results outside the printed range", "छपी रेंज से बाहर के नतीजे", "Printed range se bahar ke results"],
  sheetQuestions: ["Questions for my doctor", "डॉक्टर के लिए मेरे सवाल", "Doctor ke liye mere sawaal"],
  sheetFoot: ["Prepared with AI from a report. Check it with your doctor.", "यह पर्ची रिपोर्ट से AI की मदद से बनी है। अपने डॉक्टर से जाँच लें।", "AI se report ke aadhar par bani hai. Apne doctor se check karein."],
};

const COLUMN = { en: 0, hi: 1, hinglish: 2 };

export const HTML_LANG = { en: "en", hi: "hi", hinglish: "hi-Latn" };

let current = "en";

export function language() {
  return current;
}

export function t(key, values = {}) {
  const text = STRINGS[key][COLUMN[current]];
  return text.replace(/\{(\w+)\}/g, (_, name) => values[name]);
}

export function setLanguage(next) {
  current = next;
  document.documentElement.lang = HTML_LANG[next];
  for (const node of document.querySelectorAll("[data-i18n]")) {
    node.textContent = t(node.dataset.i18n);
  }
  for (const node of document.querySelectorAll("[data-i18n-placeholder]")) {
    node.placeholder = t(node.dataset.i18nPlaceholder);
  }
  for (const node of document.querySelectorAll("[data-i18n-label]")) {
    node.setAttribute("aria-label", t(node.dataset.i18nLabel));
  }
  for (const button of document.querySelectorAll("[data-language]")) {
    button.setAttribute("aria-pressed", String(button.dataset.language === next));
  }
}
