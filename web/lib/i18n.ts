/** Every UI string in Mongolian and English. Mongolian is the default.
 *  AI-written texts (area notes, Ask answers) stay in Mongolian; in English mode the app says so. */
export type Lang = "mn" | "en";
export const LANGS: Lang[] = ["mn", "en"];

const D = {
  km2: { mn: "км²", en: "km²" },
  // Navigation and toggles
  navLabel: { mn: "Үндсэн цэс", en: "Main menu" },
  navHome: { mn: "ReLand, нүүр хуудас", en: "ReLand, home page" },
  navMap: { mn: "Газрын зураг", en: "Map" },
  navAreas: { mn: "Бүсүүд", en: "Areas" },
  navAsk: { mn: "Асуух", en: "Ask" },
  navMethod: { mn: "Арга зүй", en: "Method" },
  langNext: { mn: "EN", en: "МН" },
  langAria: { mn: "Англи хэл рүү шилжих", en: "Switch to Mongolian" },
  themeAriaLight: { mn: "Цайвар загвар руу шилжих", en: "Switch to the light theme" },
  themeAriaDark: { mn: "Бараан загвар руу шилжих", en: "Switch to the dark theme" },
  aiInMongolian: { mn: "", en: "AI text is in Mongolian." },

  // Landing page
  brandLine: { mn: "Өмнөговийн уурхайн хяналт", en: "Mine monitoring in Ömnögovi" },
  heroTitle: { mn: "Өмнөговийн уурхай хаана тэлж байна вэ?", en: "Where are the mines in Ömnögovi growing?" },
  heroLead: {
    mn: "ReLand хиймэл дагуулын зураг, AI ашиглан уурхайн тэлэлтийг илрүүлж, байгаль орчны байцаагчид хаанаас эхэлж шалгахыг санал болгоно.",
    en: "ReLand uses satellite images and AI to detect where mines have grown, and suggests where environmental inspectors should start checking.",
  },
  openMap: { mn: "Газрын зураг нээх", en: "Open map" },
  problemTitle: { mn: "Асуудал", en: "The problem" },
  problemText: {
    mn: "Өмнөговийн уурхайнууд том, бие биеэсээ хол тул бүгдийг нь жил бүр газар дээр нь шалгахад хэцүү. Уурхайн хилийн нээлттэй өгөгдөл 2019 оных бөгөөд түүнээс хойш хаана тэлснийг харуулдаггүй.",
    en: "The mines in Ömnögovi are large and far apart, so checking each one on the ground every year is hard. The open map of mine borders is from 2019, so it does not show where mines have grown since.",
  },
  doesTitle: { mn: "ReLand юу хийдэг вэ?", en: "What ReLand does" },
  step1Title: { mn: "Хиймэл дагуул", en: "Satellite" },
  step1Text: { mn: "Sentinel-2 уурхай бүрийг жил бүр дээрээс нь харна.", en: "Sentinel-2 images every mine from above, every year." },
  step2Title: { mn: "AI", en: "AI" },
  step2Text: { mn: "Сургасан загвар уурхайн газрыг таньж, тэлэлтийг тооцно.", en: "A trained model recognises mine land and estimates how much it grew." },
  step3Title: { mn: "Байцаагч", en: "Inspector" },
  step3Text: { mn: "Жагсаалтын эхнээс газар дээр нь очиж шалгана.", en: "Inspectors start at the top of the list and check on the ground." },
  resultsTitle: { mn: "Гол үр дүн", en: "Key results" },
  resultGrowth: { mn: "бүсэд тодорхой тэлэлт илэрсэн", en: "areas show clear growth" },
  resultGrowthTop: {
    mn: (name: string, v: string, lo: string, hi: string) => `Хамгийн их нь ${name}: +${v} км² (90%-ийн хязгаар ${lo}–${hi}).`,
    en: (name: string, v: string, lo: string, hi: string) => `The largest is ${name}: +${v} km² (90% range ${lo}–${hi}).`,
  },
  resultGrowthCaveat: { mn: "Хиймэл дагуулын зургаас тооцсон, газар дээр нь батлаагүй.", en: "Estimated from satellite images; not confirmed on the ground." },
  resultModel: { mn: "Загварын бүсийн дундаж F1", en: "Mean site F1 of the model" },
  resultModelText: {
    mn: (n: number) => `Сургалтад огт ороогүй ${n} бүс дээр шалгасан.`,
    en: (n: number) => `Tested on ${n} areas the model never saw in training.`,
  },
  resultModelCaveat: {
    mn: (worst: string, n: number) => `Хамгийн муу бүсийн оноо ${worst}: загвар бүх газарт адил сайн ажилладаггүй. Тиймээс ${n} бүсийг нүдээр шалгана.`,
    en: (worst: string, n: number) => `The worst area scores ${worst}: the model does not work equally well everywhere, so ${n} areas must be checked by eye.`,
  },
  resultExpert: { mn: "уурхайн нэрийг уул уурхайн инженер баталсан", en: "mine names confirmed by a mining engineer" },
  resultExpertText: {
    mn: (yes: number, all: number) => `Түүвэрлэсэн ${all} хилийн ${yes}-д нь уурхай тод харагдсан.`,
    en: (yes: number, all: number) => `${yes} of ${all} sampled borders clearly show a mine.`,
  },
  resultExpertCaveat: {
    mn: "Урьдчилсан: 10 м-ийн хиймэл дагуулын зургаар шалгасан, газар дээр нь биш. Зарим жижиг хил энэ зурагт харагдахгүй.",
    en: "Preliminary: checked on 10 m satellite images, not on site. Some small borders are too small to see on them.",
  },
  pairCaption: {
    mn: (name: string) => `${name}, 2019 ба 2025. Цагаан шугам: 2019 оны хил.`,
    en: (name: string) => `${name}, 2019 and 2025. White line: the 2019 border.`,
  },
  landingFoot: {
    mn: "Жагсаалт нь хаанаас эхлэхийг санал болгоно. Зөрчил гарсан гэсэн дүгнэлт биш. Эцсийн шийдвэрийг байцаагч гаргана.",
    en: "The list suggests where to start. It is not a finding of a violation. The inspector makes the final decision.",
  },

  // Map page
  listLabel: { mn: "Уурхайн бүсийн жагсаалт", en: "List of mine areas" },
  listTitle: { mn: "Хаана түрүүлж шалгах вэ?", en: "Where to inspect first?" },
  closeList: { mn: "Жагсаалтыг хаах", en: "Close the list" },
  search: { mn: "Бүс хайх", en: "Search areas" },
  empty: { mn: "Ийм нэртэй бүс алга.", en: "No area with this name." },
  about: { mn: "ReLand гэж юу вэ?", en: "What is ReLand?" },
  openList: { mn: "Жагсаалт", en: "List" },
  close: { mn: "Хаах", en: "Close" },
  expand: { mn: "Дэлгэрэнгүй харах", en: "Show details" },
  collapse: { mn: "Газрын зургийг харах", en: "Show the map" },
  zoomIn: { mn: "Томруулах", en: "Zoom in" },
  zoomOut: { mn: "Жижигрүүлэх", en: "Zoom out" },
  view3d: { mn: "3D харагдац", en: "3D view" },
  viewTop: { mn: "Дээрээс харах", en: "View from above" },
  north: { mn: "Хойд зүг рүү эргүүлэх", en: "Turn to face north" },
  home: { mn: "Өмнөговийг бүтнээр харах", en: "Show all of Ömnögovi" },
  mapLoading: { mn: "Газрын зургийг ачаалж байна", en: "Loading the map" },
  mapFailed: { mn: "Газрын зураг ачаалсангүй. Хуудсаа дахин ачаална уу.", en: "The map did not load. Please reload the page." },

  // Area card
  grew: { mn: "тэлсэн", en: "grew" },
  shrank: { mn: "багассан", en: "shrank" },
  inYears: { mn: (a: string, b: string, verb: string) => `${a}–${b} онд ${verb}`, en: (a: string, b: string, verb: string) => `${verb} in ${a}–${b}` },
  unconfirmed: { mn: "Батлаагүй", en: "Not confirmed" },
  unconfirmedTip: { mn: "Хиймэл дагуулын зургаас тооцсон. Газар дээр нь батлаагүй.", en: "Estimated from satellite images. Not confirmed on the ground." },
  areaIn: { mn: (y: string) => `${y} оны талбай`, en: (y: string) => `Area in ${y}` },
  rankNo: { mn: (n: number) => `Дугаар ${n}.`, en: (n: number) => `No. ${n}.` },
  foundOnly: {
    mn: (p: number) => ` 2019 оны уурхайн ${p}%-ийг л таньсан.`,
    en: (p: number) => ` It recognised only ${p}% of the 2019 mine.`,
  },
  trendTitle: { mn: "Уурхайн талбай", en: "Mine area" },
  trendNote: { mn: "км², 90%-ийн хязгаартай", en: "km², with 90% range" },
  trendAria: { mn: (yr: number, v: string) => `${yr} онд ${v}`, en: (yr: number, v: string) => `${v} in ${yr}` },
  stop: { mn: "Зогсоох", en: "Stop" },
  seePhotos: { mn: "2019–2025 оны зургийг харах", en: "View the 2019–2025 images" },
  seeChange: { mn: "Өөрчлөлтийг жил жилээр харах", en: "View the change year by year" },
  sheet: { mn: "Шалгалтын хуудас", en: "Inspection sheet" },
  expertConfirmed: { mn: "Шинжээч баталсан", en: "Expert-confirmed" },
  expertTip: {
    mn: "Нэрийг уул уурхайн геотехникийн инженер 2026-12-08-нд хиймэл дагуулын зургаар шалгаж баталсан.",
    en: "The name was checked on satellite images by a mining geotechnical engineer on 8 December 2026.",
  },
  expertNote: { mn: "Шинжээч", en: "Expert" },
  noteBorderGap: {
    mn: "2019 оны хөндөгдсөн газрын нэг хэсэг Maus-ийн хилд ороогүй. ReLand өсөлтийг загварын 2019 ба 2026 оны хэмжилтийг хооронд нь харьцуулж тооцдог тул тэр хэсэг 2019 оны суурь дүнд аль хэдийн орсон. Газар дээр нь хилийг шалгана уу.",
    en: "Part of the land disturbed by 2019 is missing from the Maus border. ReLand measures growth by comparing the model's own 2019 and 2026 results, so that land is already in the 2019 baseline. Check the border on the ground.",
  },
  noteExploration: {
    mn: "Тод ил уурхай харагдахгүй, зөвхөн бүдэг тор хэлбэрийн ул мөр бий. 2019 оны хил нь хайгуулын талбай байж болзошгүй.",
    en: "No clear pit is visible, only a faint grid pattern. The 2019 border may mark an exploration site.",
  },

  // Groups
  g_growth: { mn: "Тэлсэн", en: "Grew" },
  g_growth_why: { mn: "Тэлэлт нь тодорхой хэмжигдсэн тул эхэлж шалгах шаардлагатай.", en: "Clear growth was measured, so check these first." },
  g_growth_col: { mn: "тэлэлт, км²", en: "growth, km²" },
  g_decline: { mn: "Багассан", en: "Shrank" },
  g_decline_why: { mn: "Талбай нь тодорхой багассан.", en: "The area clearly shrank." },
  g_decline_col: { mn: "өөрчлөлт, км²", en: "change, km²" },
  g_unreliable: { mn: "Нүдээр шалгах", en: "Check by eye" },
  g_unreliable_why: {
    mn: "AI энд уурхайг сайн таниагүй тул хүн зургаар болон газар дээр нь шалгах шаардлагатай.",
    en: "The AI did not recognise the mine well here, so a person must check the images and the site.",
  },
  g_unreliable_col: { mn: "2019 он, км²", en: "2019, km²" },
  g_unclear: { mn: "Тодорхой өөрчлөлтгүй", en: "No clear change" },
  g_unclear_why: { mn: "Хэмжсэн, гэхдээ алдааны хязгаараас давсан өөрчлөлт илрээгүй.", en: "Measured, but no change larger than the error range was found." },
  g_unclear_col: { mn: "2019 он, км²", en: "2019, km²" },
  g_too_small: { mn: "Хэт жижиг", en: "Too small" },
  g_too_small_why: { mn: "0.5 км²-ээс жижиг тул өөрчлөлтийг найдвартай хэмжих боломжгүй.", en: "Smaller than 0.5 km², so the change cannot be measured reliably." },
  g_too_small_col: { mn: "2019 он, км²", en: "2019, km²" },

  // Change texts
  areaName: { mn: (n: string) => `Бүс ${n}`, en: (n: string) => `Area ${n}` },
  pending: { mn: "Тооцоолж байна", en: "Being calculated" },
  chGrowth: { mn: (v: string) => `${v} км² тэлсэн`, en: (v: string) => `grew by ${v} km²` },
  chDecline: { mn: (v: string) => `${v} км² багассан`, en: (v: string) => `shrank by ${v} km²` },
  chUnclear: { mn: "Тодорхой өөрчлөлтгүй", en: "No clear change" },
  chTooSmall: { mn: "Хэмжихэд хэт жижиг", en: "Too small to measure" },
  chUnreliable: { mn: "Автоматаар хэмжээгүй", en: "Not measured automatically" },

  // Timeline
  aiMeasured: { mn: "AI хэмжсэн талбай", en: "Area measured by AI" },
  replayNote: {
    mn: (s: number, m: number) => `Зураг ${s} оных, цэгүүд ${m} оны хэмжилт`,
    en: (s: number, m: number) => `Image from ${s}, points measured in ${m}`,
  },
  view: { mn: "Харагдац", en: "View" },
  vPhoto: { mn: "Зураг", en: "Image" },
  vAi: { mn: "AI харах", en: "AI view" },
  vChange: { mn: "Өөрчлөлт", en: "Change" },
  playYears: { mn: "Жил жилээр тоглуулах", en: "Play year by year" },
  year: { mn: "Он", en: "Year" },
  sharpest: { mn: "Тод зураг", en: "Sharpest" },
  sharpestShort: { mn: "Тод", en: "Best" },
  border2019: { mn: "2019 оны хил", en: "2019 border" },
  aiMine: { mn: "AI: уурхай", en: "AI: mine" },
  aiNotMine: { mn: "AI: уурхай биш", en: "AI: not mine" },
  tapPoint: { mn: "Цэг дээр дарж үзээрэй", en: "Tap a point for details" },
  kStay: { mn: "Хөндөгдсөн хэвээр", en: "Still disturbed" },
  kNew: { mn: "Шинээр хөндөгдсөн", en: "Newly disturbed" },
  kBack: { mn: "Сэргэсэн байж болзошгүй", en: "Possibly restored" },
  kOnce: { mn: "Зөвхөн 2026 онд илэрсэн", en: "Seen only in 2026" },
  kUnclear: { mn: "Тодорхойгүй", en: "Unclear" },
  photoDate: { mn: (d: string) => `Зураг: ${d}`, en: (d: string) => `Image: ${d}` },

  // Point card
  probMine: { mn: (y: number) => `Уурхай байх магадлал, ${y}`, en: (y: number) => `Probability of mine, ${y}` },
  noServer: { mn: "Загварын серверт холбогдсонгүй.", en: "Could not reach the model server." },
  whereIn: { mn: "2019 оны хил дотор", en: "Inside the 2019 border" },
  whereOut: { mn: "Хилээс гадна, 1 км дотор", en: "Outside the border, within 1 km" },
  whereRef: { mn: "Уурхайгаас хол, жишиг газар", en: "Far from mines, reference land" },
  unseenModel: {
    mn: (p: number) => `Энэ бүсийг огт үзээгүй загвар ${p}% гэж өгсөн. Цэг үүнийг харуулж байна.`,
    en: (p: number) => `A model that never saw this area gave ${p}%. The point shows that value.`,
  },

  // Land change
  landBackQ: { mn: "Газар сэргэсэн үү?", en: "Has the land recovered?" },
  landIn: { mn: "2019 оны хил дотор", en: "inside the 2019 border" },
  landNewQ: { mn: "Шинэ газар хөндсөн үү?", en: "Was new land disturbed?" },
  landOut: { mn: "хилийн гадна 1 км", en: "1 km outside the border" },
  landNone: { mn: "2023, 2026 онд хоёуланд нь шинэ гэж гарсан цэг алга.", en: "No point was new in both 2023 and 2026." },
  landRef: {
    mn: (r: string, more: boolean) => `Хэн ч хөндөөгүй газарт AI ${r}-ийг шинэ гэж андуурсан. Энд гарсан хувь ${more ? "үүнээс их" : "үүнтэй ойролцоо тул найдвартай биш"}.`,
    en: (r: string, more: boolean) => `On untouched land the AI wrongly marked ${r} as new. The share here is ${more ? "higher than that" : "close to that, so it is not reliable"}.`,
  },

  // AI explanation
  aiWrote: {
    mn: "AI бичсэн. Текст дэх тоо бүрийг хэмжилтийн өгөгдөлтэй автоматаар тулгасан.",
    en: "Written by AI. Every number in the text was checked automatically against the measurements.",
  },
  writing: { mn: "Бичиж байна…", en: "Writing…" },
  retry: { mn: "Дахин оролдох", en: "Try again" },
  getExplain: { mn: "AI тайлбар авах", en: "Get an AI explanation" },
  explainFailed: { mn: "AI тайлбар одоогоор бэлэн биш байна.", en: "The AI explanation is not available right now." },
  aiExplain: { mn: "AI тайлбар", en: "AI explanation" },

  // Ask
  askTitle: { mn: "ReLand-аас асуух", en: "Ask ReLand" },
  askLead: {
    mn: "AI зөвхөн манай хэмжилт, арга зүйд үндэслэж хариулна. Хариулт нь байхгүй бол байхгүй гэж хэлнэ.",
    en: "The AI answers only from our measurements and method. If the answer is not there, it says so.",
  },
  askPlaceholder: { mn: "Асуултаа бичнэ үү", en: "Type your question" },
  askQuestion: { mn: "Асуулт", en: "Question" },
  askSend: { mn: "Асуух", en: "Ask" },
  askThinking: { mn: "Өгөгдлөөс хайж байна…", en: "Searching the data…" },
  askError: { mn: "AI одоогоор хариулах боломжгүй байна. Дахин оролдоно уу.", en: "The AI cannot answer right now. Please try again." },
  askUnchecked: {
    mn: "Хариулт манай шалгалтад тэнцээгүй тул харуулсангүй. Асуултаа өөрөөр бичээд үзээрэй.",
    en: "The answer did not pass our checks, so it is not shown. Try asking in another way.",
  },
  askSources: { mn: "Эх сурвалж", en: "Sources" },
  askChecked: { mn: "Шалгасан эх сурвалж", en: "Sources checked" },
  askMongolian: { mn: "", en: "The AI works best with questions in Mongolian; its answers are in Mongolian." },
  askNote: {
    mn: "Хариулт дахь тоо бүрийг эх сурвалжтай нь автоматаар тулгадаг. Гэхдээ AI алдаж болно, шийдвэр гаргахын өмнө эх сурвалжийг шалгаарай. Асуултыг Google Gemini боловсруулдаг тул хувийн мэдээлэл бүү бичээрэй.",
    en: "Every number in an answer is checked automatically against its source. The AI can still make mistakes, so check the sources before you decide. Google Gemini processes the questions, so do not include personal information.",
  },

  // Areas page
  areasTitle: { mn: (n: number) => `Уурхайн ${n} бүс`, en: (n: number) => `${n} mine areas` },
  areasLead: {
    mn: "Шалгах дарааллаар нь бүлэглэсэн. Бие биеэсээ 2 км орчмын дотор байрлах талбайг нэг бүс гэж үзсэн.",
    en: "Grouped in inspection order. Mine sites within about 2 km of each other count as one area.",
  },
  thNo: { mn: "№", en: "No." },
  thArea: { mn: "Бүс", en: "Area" },
  thArea2019: { mn: (y: string) => `${y} оны талбай, км²`, en: (y: string) => `Area in ${y}, km²` },
  thGrowth: { mn: (y: string) => `${y} он хүртэлх тэлэлт, км²`, en: (y: string) => `Growth to ${y}, km²` },
  thRange: { mn: "90%-ийн хязгаар", en: "90% range" },
  thFound: { mn: "AI таньсан хувь", en: "Recognised by AI" },
  areasNote: {
    mn: "Бүх өөрчлөлтийг хиймэл дагуулын зургаас тооцсон, газар дээр нь батлаагүй. «Хөндөгдсөн хэвээр» ба «Сэргэсэн байж болзошгүй» нь 2019 оны хил доторх 150 цэгт эзлэх хувь.",
    en: "All changes are estimated from satellite images and not confirmed on the ground. “Still disturbed” and “Possibly restored” are shares of 150 points inside the 2019 border.",
  },

  // Method page
  methodTitle: { mn: "Арга зүй ба үр дүн", en: "Method and results" },
  methodLead: { mn: "ReLand хэрхэн ажилладаг, хэр зөв хэмждэг, юуг хийж чаддаггүй вэ.", en: "How ReLand works, how accurate it is, and what it cannot do." },
  mStep1: { mn: "Зураг", en: "Images" },
  mStep1Text: {
    mn: "Sentinel-2 хиймэл дагуулын 6–9-р сарын үүлгүй зургуудыг нэгтгэнэ. Нэг цэг нь 10 × 10 м.",
    en: "Cloud-free Sentinel-2 images from June to September are combined. One pixel is 10 × 10 m.",
  },
  mStep2: { mn: "Сургалт", en: "Training" },
  mStep2Text: {
    mn: "Говийн 54 бүсийн цэгээр загварт уурхай, уурхай биш газрыг ялгахыг заана. Хилийн эх сурвалж нь Maus et al. (2022).",
    en: "Points from 54 sites in the Gobi teach the model to tell mine land from other land. The borders come from Maus et al. (2022).",
  },
  mStep3: { mn: "Хэмжилт", en: "Measuring" },
  mStep3Text: {
    mn: "Ижил цэгүүдийг 2019, 2023, 2026 онд харьцуулна. Бүс бүрийг тухайн бүсийг огт үзээгүй загвараар хэмждэг.",
    en: "The same points are compared in 2019, 2023 and 2026. Each area is measured by a model that never saw that area.",
  },
  mStep4: { mn: "Эрэмбэ", en: "Ranking" },
  mStep4Text: {
    mn: "Эхэнд тэлсэн бүс, дараа нь AI хэмжиж чадаагүй бүс. Бүлэг дотроо тэлэлт эсвэл талбайгаар эрэмбэлнэ.",
    en: "Areas that grew come first, then areas the AI could not measure. Within each group, areas are ranked by growth or by size.",
  },
  scoresTitle: { mn: "Загварын оноо", en: "Model scores" },
  scoresText: {
    mn: (n: number, model: string, f1: string, base: string, worst: string) =>
      `Загварыг сургалтад огт ороогүй ${n} бүс дээр шалгасан. Сонгосон загвар: ${model}. Бүс тус бүрийн F1 онооны дундаж ${f1}. Нэг үзүүлэлтийн энгийн босго ${base} авсан. Хамгийн муу бүсийн оноо ${worst} тул загвар бүх газарт адил сайн ажиллахгүй.`,
    en: (n: number, model: string, f1: string, base: string, worst: string) =>
      `The model was tested on ${n} areas that were never used in training. Chosen model: ${model}. Its mean F1 score per area is ${f1}. A simple threshold on one index scored ${base}. The worst area scored ${worst}, so the model does not work equally well everywhere.`,
  },
  thFeatures: { mn: "Ашигласан мэдээлэл", en: "Inputs used" },
  thBestModel: { mn: "Шилдэг загвар", en: "Best model" },
  thSiteF1: { mn: "Бүсийн дундаж F1", en: "Mean site F1" },
  thPrecision: { mn: "Нарийвчлал", en: "Precision" },
  thRecall: { mn: "Бүрэн илрүүлэлт", en: "Recall" },
  thFalse: { mn: "Хуурамч дохио", en: "False alarms" },
  usedInApp: { mn: "Апп-д ашигласан", en: "Used in the app" },
  falseNote: {
    mn: "Хуурамч дохио: уурхайгаас 5 км-ээс хол байгаа энгийн говийг «уурхай» гэж андуурсан хувь. Embedding нь 2026 оныг хамрахгүй тул апп-д ашиглаагүй.",
    en: "False alarms: the share of ordinary Gobi land more than 5 km from any mine that was wrongly marked as mine. The embedding does not cover 2026, so the app does not use it.",
  },
  scoresPending: { mn: "Загварын үр дүн бэлтгэгдэж байна.", en: "The model results are being prepared." },
  fA: { mn: "Өнгөний сувгууд, зөвхөн Өмнөговь", en: "Colour bands, Ömnögovi only" },
  fB: { mn: "Өнгөний сувгууд, говийн бүх бүс", en: "Colour bands, all Gobi sites" },
  fC: { mn: "Өнгө + гадаргын жигд бус байдал", en: "Colour + surface texture" },
  fD: { mn: "Өнгө + гадарга + өндөр, налуу", en: "Colour + texture + elevation and slope" },
  fE: { mn: "Google-ийн хиймэл дагуулын embedding", en: "Google satellite embedding" },
  fF: { mn: "Өнгө + гадарга + embedding", en: "Colour + texture + embedding" },
  measuredTitle: { mn: "Бид хэдэн бүсийг хэмжиж чадсан бэ?", en: "How many areas could we measure?" },
  cGrowth: { mn: "Тодорхой тэлсэн", en: "Clearly grew" },
  cDecline: { mn: "Тодорхой багассан", en: "Clearly shrank" },
  cUnclear: { mn: "Тодорхой өөрчлөлт илрээгүй", en: "No clear change found" },
  cUnreliable: { mn: "Загвар найдвартай ажиллаагүй", en: "The model was not reliable" },
  cTooSmall: { mn: "Хэмжихэд хэт жижиг", en: "Too small to measure" },
  expertTitle: { mn: "Шинжээчийн үнэлгээ", en: "Expert review" },
  expertText: {
    mn: (names: string, yes: number, all: number) =>
      `Уул уурхайн геотехникийн инженер 2026-12-08-нд 2019, 2025 оны Sentinel-2 зургаар шалгасан. Баталсан нэрс: ${names}. Түүвэрлэсэн ${all} хилийн ${yes}-д нь уурхай тод харагдсан.`,
    en: (names: string, yes: number, all: number) =>
      `A mining geotechnical engineer checked the 2019 and 2025 Sentinel-2 images on 8 December 2026. Confirmed names: ${names}. ${yes} of ${all} sampled borders clearly show a mine.`,
  },
  expertLimit: {
    mn: "Урьдчилсан үнэлгээ: газар дээр нь биш, 10 м-ийн зургаар хийсэн. Нарийн сухайтад 2019 оны хөндөгдсөн газрын нэг хэсэг Maus-ийн хилд ороогүй ч загварын 2019 оны суурь дүнд орсон тул тэлэлтэд нөлөөлөхгүй. Бүс 06, 07-ийн хил нь хайгуулын талбай байж магадгүй.",
    en: "Preliminary review: done on 10 m images, not on site. At Nariin Sukhait, part of the land disturbed by 2019 is missing from the Maus border, but it is already in the model's 2019 baseline, so it does not count as growth. The borders of Areas 06 and 07 may be exploration sites.",
  },
  limitsTitle: { mn: "Хязгаарлалт", en: "Limitations" },
  lim1: { mn: "2019 оноос хойших бодит хилийн өгөгдөл байхгүй. Тиймээс бүх өөрчлөлт урьдчилсан.", en: "There is no ground-truth border data after 2019, so every change is preliminary." },
  lim2: {
    mn: "Загвар 2019 оны уурхайн талаас багыг таньсан бүсэд бид өөрчлөлт харуулдаггүй. Таван толгой ч үүнд багтсан.",
    en: "Where the model recognised less than half of the 2019 mine, we show no change. Tavan Tolgoi is one of these areas.",
  },
  lim3: { mn: "Өөрчлөлт хэмжигдээгүй бүс шалгах шаардлагагүй гэсэн үг биш.", en: "An area with no measured change may still need inspection." },
  lim4: { mn: "0.5 км²-ээс жижиг бүсийн өөрчлөлтийг найдвартай хэмжих боломжгүй.", en: "Changes in areas smaller than 0.5 km² cannot be measured reliably." },
  lim5: {
    mn: "Бид нөхөн сэргээлтийг шууд баталж чаддаггүй. «Сэргэсэн байж болзошгүй» гэдэг нь 2019 онд уурхай, 2023 ба 2026 онд уурхай биш гэж гарсан цэг. Тэгшилсэн нүцгэн газар ч ийм харагдаж болно.",
    en: "We cannot confirm restoration directly. “Possibly restored” means a point was mine in 2019 and not mine in both 2023 and 2026. Levelled bare ground can look the same.",
  },
  lim6: {
    mn: "Ургамлаар нөхөн сэргээлтийг дүгнэдэггүй. Говийн хөндөөгүй газарт ч ургамал маш сийрэг.",
    en: "We do not judge restoration by vegetation. Plants are very sparse even on untouched Gobi land.",
  },
  lim7: { mn: "Нэг бүсэд хэд хэдэн компанийн уурхай багтаж болно.", en: "One area may hold mines of several companies." },
  lim8: {
    mn: "Жагсаалт нь хаанаас эхлэхийг санал болгоно. Зөрчил гарсан гэсэн дүгнэлт биш. Эцсийн шийдвэрийг байцаагч гаргана.",
    en: "The list suggests where to start. It is not a finding of a violation. The inspector makes the final decision.",
  },
  sourcesTitle: { mn: "Өгөгдлийн эх сурвалж", en: "Data sources" },
  srcBorders: { mn: "Уурхайн хил", en: "Mine borders" },
  srcDem: { mn: "Өндөр, налуу", en: "Elevation and slope" },
  srcYearly: { mn: "Жил бүрийн зураг", en: "Yearly images" },
  srcSharp: { mn: "Тод зураг, газрын гадарга", en: "Sharp images and terrain" },

  // Inspection sheet
  sheetTitleMeta: { mn: (n: string) => `Шалгалтын хуудас, ${n}`, en: (n: string) => `Inspection sheet, ${n}` },
  directions: { mn: "Очих чиглэл", en: "Directions" },
  print: { mn: "Хэвлэх", en: "Print" },
  sheetBrand: { mn: "Уурхайн газрын өөрчлөлтийн хяналт", en: "Monitoring of mine land change" },
  sheetNo: { mn: "Дугаар", en: "No." },
  sheetDate: { mn: "Огноо", en: "Date" },
  sheetH1: { mn: "Газар дээрх шалгалтын хуудас", en: "Field inspection sheet" },
  sheetAimag: { mn: "Аймаг", en: "Province" },
  sheetCoords: { mn: "Солбицол", en: "Coordinates" },
  sheetOrder: { mn: "Шалгах дараалал", en: "Inspection order" },
  sheetS1: { mn: "1. Хиймэл дагуулын зураг", en: "1. Satellite images" },
  sheetS1Note: {
    mn: "Цагаан шугам: 2019 оны хил (Maus et al., 2022). Зураг: Sentinel-2, EOxCloudless by EOX (modified Copernicus Sentinel data 2019, 2025).",
    en: "White line: the 2019 border (Maus et al., 2022). Images: Sentinel-2, EOxCloudless by EOX (modified Copernicus Sentinel data 2019, 2025).",
  },
  sheetS2: { mn: "2. Хэмжилтийн дүн (газар дээр нь батлаагүй)", en: "2. Measurements (not confirmed on the ground)" },
  sheetS3: { mn: "3. Газар дээр нь шалгах", en: "3. Check on the ground" },
  sheetS4: { mn: "4. Дүгнэлт", en: "4. Conclusion" },
  sheetItem: { mn: "Шалгах зүйл", en: "Item to check" },
  sheetYes: { mn: "Тийм", en: "Yes" },
  sheetNoAns: { mn: "Үгүй", en: "No" },
  sheetNote: { mn: "Тайлбар", en: "Notes" },
  rArea2019: { mn: (y: string) => `${y} онд зурагласан талбай`, en: (y: string) => `Area mapped in ${y}` },
  rChange: { mn: (a: string, b: string) => `${a}–${b} оны өөрчлөлт`, en: (a: string, b: string) => `Change ${a}–${b}` },
  rRange: { mn: "Өөрчлөлтийн 90%-ийн хязгаар", en: "90% range of the change" },
  rRangeV: { mn: (a: string, b: string) => `${a}-аас ${b} км²`, en: (a: string, b: string) => `${a} to ${b} km²` },
  rStay: { mn: "Хил доторх газар: хөндөгдсөн хэвээр", en: "Inside the border: still disturbed" },
  rBack: { mn: "Хил доторх газар: сэргэсэн байж болзошгүй", en: "Inside the border: possibly restored" },
  rNew: { mn: "Хилээс гадна 1 км дотор: шинээр хөндөгдсөн", en: "Within 1 km outside the border: newly disturbed" },
  rRef: { mn: "Харьцуулах нь: хөндөөгүй газрыг AI шинэ гэж андуурсан", en: "For comparison: untouched land the AI wrongly marked as new" },
  rFound: { mn: (y: string) => `${y} оны уурхайгаас AI таньсан хувь`, en: (y: string) => `Share of the ${y} mine recognised by AI` },
  check1: { mn: "Уурхайн хил 2019 оны хилээс хэтэрсэн", en: "The mine extends beyond its 2019 border" },
  check2: { mn: "Хилээс гадна шинээр хөндсөн газар байгаа", en: "There is newly disturbed land outside the border" },
  check3: { mn: "Техникийн нөхөн сэргээлт хийсэн (тэгшилсэн, шимт хөрс хучсан)", en: "Technical restoration done (levelled, topsoil spread)" },
  check4: { mn: "Биологийн нөхөн сэргээлт хийсэн (тарьсан, ургасан ургамалтай)", en: "Biological restoration done (planted or growing vegetation)" },
  check5: { mn: "Овоолго, тоосжилт, усны цөөрөм хэвийн байдалтай", en: "Dumps, dust and water ponds are in normal condition" },
  signInspector: { mn: "Шалгалт хийсэн", en: "Inspected by" },
  signMine: { mn: "Уурхайн төлөөлөгч", en: "Mine representative" },
  signName: { mn: "Нэр, албан тушаал", en: "Name, position" },
  signSign: { mn: "Гарын үсэг, огноо", en: "Signature, date" },
  sheetFoot: {
    mn: "Туслах баримт. Төрийн байгууллагын албан ёсны маягт биш. Хэмжилтийг хиймэл дагуулын зургаас AI загвараар тооцсон тул зөрчлийн нотолгоо болохгүй, газар дээр нь баталгаажуулна.",
    en: "A supporting document, not an official government form. The measurements were estimated by an AI model from satellite images, so they are not evidence of a violation and must be confirmed on the ground.",
  },
  yearLabel: { mn: (y: number) => `${y} он`, en: (y: number) => `${y}` },
} as const;

export type Key = keyof typeof D;
type Value<K extends Key> = (typeof D)[K]["mn"];
export type Args<K extends Key> = Value<K> extends (...a: infer A) => string ? A : [];

export function t<K extends Key>(lang: Lang, key: K, ...args: Args<K>): string {
  const v = D[key][lang] as string | ((...a: unknown[]) => string);
  return typeof v === "function" ? v(...args) : v;
}
