import type { Lang } from "./i18n";

/** Texts of the rehabilitation plot report. Kept apart from i18n.ts because only this page uses them. */
type Both = Record<Lang, string>;
export type Answer = "yes" | "no" | "unclear";
export type Row = { year: number; changed: number | null; plants: number | null; dry: boolean | null };
export type Plot = {
  id: string; name_mn: string; name_en: string; why_mn: string; why_en: string; ha: number; lat: number; lon: number;
  claim: { year: number; kind: "technical" | "biological"; test?: boolean } | null; since_claim: number | null; years: Row[];
  last_worked: number | null; last_change: number | null; quiet_summers: number; state: "quiet" | "worked" | "some" | "unknown";
  plants: "like" | "bare" | "unknown"; answer: Answer | null; outline: [number, number][]; on_map: [number, number][];
};
export type Report = {
  id: string; sample: boolean; made: string; shown: number[]; dry_years: number[]; dates: Record<string, string[]>;
  false_worked: number | null; patches: number; rules: { worked: number; some: number; plants: number; quiet: number }; plots: Plot[];
};

export const ANSWER: Record<Answer, Both> = {
  yes: { mn: "Нийцэж байна", en: "Agrees" },
  no: { mn: "Нийцэхгүй байна", en: "Does not agree" },
  unclear: { mn: "Хэлэх боломжгүй", en: "Can't tell" },
};
export const name = (p: Plot, l: Lang) => (l === "mn" ? p.name_mn : p.name_en);
export const why = (p: Plot, l: Lang) => (l === "mn" ? p.why_mn : p.why_en);
export const pct = (v: number) => `${Math.round(v * 100)}%`;

export function question(p: Plot, l: Lang) {
  const c = p.claim;
  if (!c) return l === "mn" ? "Мэдэгдэл өгөөгүй" : "No claim given";
  if (c.kind === "biological") return l === "mn" ? `${c.year} оноос хойш ургамал сэргэсэн` : `Plants have returned since ${c.year}`;
  return l === "mn" ? `${c.year} оноос хойш ухаж, овоолоогүй` : `No digging or dumping since ${c.year}`;
}

export function ground(p: Plot, l: Lang) {
  if (p.state === "unknown") return l === "mn" ? "Тодорхой зураг хүрэлцэхгүй" : "Not enough clear images";
  if (p.last_worked === null) return l === "mn" ? "2020–2026 онд ажил илрээгүй" : "No work seen in 2020–2026";
  return l === "mn" ? `Сүүлд ажилласан зун: ${p.last_worked}` : `Last summer with work: ${p.last_worked}`;
}

const seen = (p: Plot) => p.years.flatMap((y) => (y.plants === null ? [] : [y.plants]));
export function plants(p: Plot, l: Lang) {
  const v = seen(p).slice(-2);
  if (p.plants === "unknown" || !v.length) return l === "mn" ? "Хэлэх боломжгүй" : "Can't tell";
  if (p.plants === "like") return l === "mn" ? "Хөндөгдөөгүй газрын хэвийн хэмжээнд" : "In the normal range of untouched land";
  return l === "mn" ? "Хөндөгдөөгүй газраас нүцгэн" : "Barer than untouched land";
}

/** What the numbers say about one plot, in sentences. Built from the data, so text and table cannot disagree. */
export function findings(p: Plot, r: Report, l: Lang): string[] {
  const mn = l === "mn", out: string[] = [], c = p.claim;
  const worked = p.years.filter((y) => y.changed !== null && y.changed >= r.rules.worked);
  const last = p.years[p.years.length - 1].year;
  if (worked.length) {
    const list = worked.map((y) => `${y.year} (${pct(y.changed!)})`).join(", ");
    out.push(mn ? `Талбайн 20%-иас илүү нь өөрчлөгдсөн зун: ${list}.` : `Summers in which more than 20% of the plot changed: ${list}.`);
  } else out.push(mn ? `Аль ч зун талбайн 20%-иас илүү нь өөрчлөгдөөгүй.` : `In no summer did more than 20% of the plot change.`);
  if (p.quiet_summers >= r.rules.quiet) out.push(mn ? `Сүүлийн ${p.quiet_summers} зун өөрчлөлт 10%-иас бага байв.` : `In the last ${p.quiet_summers} summers the change stayed below 10%.`);
  if (c && p.since_claim !== null) out.push(mn ? `${c.year} оныг ${last} онтой шууд харьцуулахад талбайн ${pct(p.since_claim)} өөрчлөгдсөн.` : `Comparing ${c.year} directly with ${last}, ${pct(p.since_claim)} of the plot changed.`);
  const v = seen(p);
  if (v.length) {
    const lo = Math.min(...v.slice(-2)), hi = Math.max(...v.slice(-2)), range = lo === hi ? `${lo}` : `${lo}–${hi}`;
    out.push(mn ? `Ургамлын оноо сүүлийн хоёр чийглэг зунд 100-аас ${range}. Хөндөгдөөгүй газрын голч оноо 50.` : `Plant score in the last two wetter summers: ${range} out of 100. The middle of the untouched land scores 50.`);
  }
  return out;
}

export function reason(p: Plot, r: Report, l: Lang): string {
  const mn = l === "mn", c = p.claim;
  if (!c || !p.answer) return "";
  const again = p.years.filter((y) => y.year > c.year && y.changed !== null && y.changed >= r.rules.worked).map((y) => y.year).join(", ");
  if (p.answer === "no") return mn ? `Мэдэгдсэн оноос хойш газар дахин өөрчлөгдсөн: ${again}.` : `The land changed again after the claimed year: ${again}.`;
  if (p.answer === "yes") return c.kind === "technical"
    ? (mn ? "Мэдэгдсэн оноос хойш ухсан, овоолсон шинж илрээгүй. Энэ нь нөхөн сэргээлт хийснийг батлахгүй." : "No sign of digging or dumping after the claimed year. This does not prove that the land was rehabilitated.")
    : (mn ? "Газар тогтвортой, ургамал нь хөндөгдөөгүй газрын хэвийн хэмжээнд байна." : "The land is stable and its plants are in the normal range of untouched land.");
  if (c.kind === "biological" && p.plants === "bare") return mn
    ? "Газар тогтвортой боловч ургамал нэмэгдсэн нь зурагт харагдахгүй. Говийн сийрэг, залуу ургамал 10 м-ийн зурагт харагдахгүй байж болох тул үгүй гэж хэлэхгүй. Газар дээр нь үзнэ."
    : "The land is stable, but the images show no increase in plants. Young, sparse Gobi plants can be invisible at 10 m, so we do not say no. Check on site.";
  return mn ? "Тодорхой зураг хүрэлцэхгүй, эсвэл өөрчлөлт бага боловч анхаарал татаж байна. Газар дээр нь үзнэ." : "Too few clear images, or a small change that needs attention. Check on site.";
}

/** Site checks. Every row names its clause in the official method (order A-138, 2015). */
export const CHECKS: { what: Both; clause: string }[] = [
  { what: { mn: "Налуу 18°-аас ихгүй (бэлчээрт ашиглах бол), нурах эрсдэлгүй", en: "Slope of 18° or less (if used as pasture), no risk of collapse" }, clause: "4.3.2, хүснэгт 16" },
  { what: { mn: "Шимт хөрс хучсан, зузаан нь төсөлд заасантай тохирно", en: "Topsoil spread, with the thickness set in the plan" }, clause: "4.3.2" },
  { what: { mn: "Хөрсний шинжилгээ: ялзмаг, pH, давсжилт, шим тэжээл, чийг, нягтшил", en: "Soil test: humus, pH, salinity, nutrients, moisture, density" }, clause: "8.8.4" },
  { what: { mn: "Ургамлын бүрхэц хэдэн хувь вэ (дараа жилдээ 30%-д хүрээгүй бол дахин тариална)", en: "Plant cover in % (replant if it is below 30% in the year after the first check)" }, clause: "8.8.5" },
  { what: { mn: "Усанд угаагдсан, салхинд хийссэн, суусан, хагарсан газаргүй", en: "No water or wind erosion, sinking or cracks" }, clause: "8.8.1" },
  { what: { mn: "Хажуугийн хөндөгдөөгүй газартай харьцуулсан цэг тогтоосон", en: "Comparison points set on undisturbed land next to the plot" }, clause: "8.8.2" },
];

export const LAW: { ref: Both; text: Both }[] = [
  { ref: { mn: "Ашигт малтмалын тухай хууль, 35.13", en: "Minerals Law, 35.13" },
    text: { mn: "Хаалт, нөхөн сэргээлтийг хоёр яамны хамтарсан ажлын хэсэгт хүлээлгэн өгч, дүгнэлт гаргуулснаар 27.1.16-д заасан мөнгөн хөрөнгөө буцаан авах эрх үүснэ.", en: "A company may take back the money it deposited under 27.1.16 after a joint working group of the two ministries accepts the closure and rehabilitation." } },
  { ref: { mn: "Ашигт малтмалын тухай хууль, 39.7", en: "Minerals Law, 39.7" },
    text: { mn: "Тухайн жилийн нөхөн сэргээлт дутуу бол дараагийн жилийн олборлолтыг эхлүүлэхгүй байх эрхтэй.", en: "If the year's rehabilitation is incomplete, the authorities may stop the next year's mining from starting." } },
  { ref: { mn: "Байгаль орчинд нөлөөлөх байдлын үнэлгээний тухай хууль, 9.13", en: "Environmental Impact Assessment Law, 9.13" },
    text: { mn: "Шаардлагатай бол нөхөн сэргээлтийн гүйцэтгэлд хөндлөнгийн хяналт хийж, зардлыг төсөл хэрэгжүүлэгч хариуцна.", en: "Rehabilitation may be checked independently when needed, at the project owner's cost." } },
  { ref: { mn: "Нөхөн сэргээлтийн аргачлал (2015, А-138), 8.8.2", en: "Rehabilitation method (2015, A-138), 8.8.2" },
    text: { mn: "Нөхөн сэргээсэн талбайг зэргэлдээх эвдрээгүй газартай харьцуулж ажиглана. Энэ тайлан ч ингэж харьцуулсан.", en: "Rehabilitated land is monitored by comparing it with undisturbed land next to it. This report compares in the same way." } },
];

export const X = {
  open: { mn: "Талбайн тайлан (жишээ)", en: "Plot report (sample)" },
  back: { mn: "Үзлэгийн хуудас", en: "Inspection sheet" },
  brand: { mn: "Нөхөн сэргээлтийн хиймэл дагуулын тайлан", en: "Satellite report on rehabilitation" },
  no: { mn: "Дугаар", en: "No." },
  made: { mn: "Бэлтгэсэн", en: "Prepared" },
  h1: { mn: "Талбайн өөрчлөлт, ургамлын тайлан", en: "Report on land change and plants" },
  sampleTitle: { mn: "Жишээ тайлан", en: "Sample report" },
  sampleText: { mn: "Талбайг ReLand баг сонгосон. Эдгээр нь компанийн нөхөн сэргээлтийн талбай биш, шалгаж буй асуултыг ч компани мэдэгдээгүй. Хэмжилт бүр бодит хиймэл дагуулын зурагнаас гарсан.", en: "The ReLand team chose these plots. They are not a company's rehabilitation plots, and no company made the statements tested here. Every measurement comes from real satellite images." },
  s1: { mn: "1. Дүгнэлт", en: "1. Summary" },
  plot: { mn: "Талбай", en: "Plot" }, size: { mn: "Хэмжээ", en: "Size" }, ha: { mn: "га", en: "ha" },
  groundH: { mn: "Газрын өөрчлөлт", en: "Land change" }, plantsH: { mn: "Ургамал", en: "Plants" },
  tested: { mn: "Шалгасан мэдэгдэл", en: "Statement tested" }, result: { mn: "Зураг юу харуулж байна", en: "What images show" },
  mapNote: { mn: "Sentinel-2-ын 2026 оны зуны зураг. Цагаан хүрээ: шалгасан талбай.", en: "Sentinel-2 image, summer 2026. White outlines: the plots." },
  s2: { mn: "2. Талбай бүрийн үр дүн", en: "2. Results by plot" },
  summer: { mn: "Зун", en: "Summer" },
  changedRow: { mn: "Өөрчлөгдсөн хэсэг", en: "Changed land" },
  plantsRow: { mn: "Ургамлын оноо (0–100)", en: "Plant score (0–100)" },
  start: { mn: "эхлэл", en: "start" }, dry: { mn: "гантай", en: "dry" }, cloud: { mn: "үүлтэй", en: "cloudy" },
  centre: { mn: "Төв цэг", en: "Centre" },
  tableNote: { mn: "Өөрчлөгдсөн хэсэг: өмнөх зунаас гэрэлтэлт нь 20%-иас илүү өөрчлөгдсөн газрын хувь. Бүдүүн тоо: 20% ба түүнээс дээш, ажил явсан гэж үзнэ. Ургамлын оноо: ойролцоох хөндөгдөөгүй газрын хэдэн хувь нь энэ талбайгаас нүцгэн байгаа. Гантай зун оноо өгөхгүй.", en: "Changed land: share of the plot whose brightness changed by more than 20% since the summer before. Bold: 20% or more, counted as work. Plant score: the percentage of untouched land nearby that is barer than this plot. No score is given in a dry summer." },
  s3: { mn: "3. Газар дээр нь шалгах зүйл", en: "3. What to check on site" },
  s3Note: { mn: "Хиймэл дагуул эдгээрийг шалгаж чадахгүй. Тоо, тэмдэглэгээг газар дээр нь бөглөнө.", en: "A satellite cannot check these. Fill in numbers and marks on site." },
  item: { mn: "Шалгах зүйл", en: "Check" }, clause: { mn: "Аргачлалын заалт", en: "Clause" },
  s4: { mn: "4. Компанид ямар учиртай вэ", en: "4. Why it matters to a company" },
  s4Note: { mn: "Энэ тайлан албан ёсны дүгнэлт, аудитыг орлохгүй. Аль талбайг эхэлж шалгах, хүлээлгэн өгөхөд ямар нотолгоо дутууг харуулна. Хуулийн хүчинтэй эхийг legalinfo.mn-ээс, 2015 оны аргачлал хүчинтэй эсэхийг яамнаас лавлана.", en: "This report does not replace an official conclusion or an audit. It shows which plot to check first and what evidence is still missing for handover. Check the current law on legalinfo.mn, and ask the ministry whether the 2015 method is still in force." },
  s5: { mn: "5. Хэр найдвартай вэ", en: "5. How reliable it is" },
  s6: { mn: "6. Ашигласан зураг", en: "6. Images used" },
  source: { mn: "Contains modified Copernicus Sentinel data 2019–2026. Sentinel-2 L2A, 10 м; tile MGRS 48TWP. Зун бүрийн үүлгүй 8 зургийн голч утгыг авсан. Дулааны улирал: 6–9 дүгээр сар.", en: "Contains modified Copernicus Sentinel data 2019–2026. Sentinel-2 L2A, 10 m; tile MGRS 48TWP. Each summer is the median of the 8 clearest images, June to September." },
  signs: { mn: "Газар дээрх шалгалт", en: "Site check" },
  who: { mn: "Нэр, албан тушаал", en: "Name, position" }, sign: { mn: "Гарын үсэг, огноо", en: "Signature, date" },
  foot: { mn: "Туслах баримт бөгөөд төрийн байгууллагын албан ёсны баримт биш. Хөрсний чанар, гүний ус, ургамлын зүйл, бохирдлыг хиймэл дагуулын энэ зургаар тогтоох боломжгүй.", en: "A supporting document, not an official government document. These satellite images cannot show soil quality, groundwater, plant species or pollution." },
} satisfies Record<string, Both>;

export function limits(r: Report, l: Lang): string[] {
  const mn = l === "mn", wrong = r.false_worked === null ? "?" : `${(r.false_worked * 100).toFixed(0)}%`, dry = r.dry_years.join(", ");
  return mn ? [
    `AI загвар ашиглаагүй. Дүрмүүд нь тогтмол, ил тод тул ижил зургаар хэн ч дахин тооцож болно.`,
    `Алдааны шалгалт: хөндөгдөөгүй ${r.patches.toLocaleString("en")} хэсгийг (300 × 300 м) жил бүр шалгахад ${wrong}-ийг нь ажил явсан гэж буруу үзсэн. Үүнд газрын зурагт тэмдэглэгдээгүй жинхэнэ зам, ухмал орсон байж болно.`,
    `Гантай зун (${dry}) хөндөгдөөгүй газар хүртэл шинэ овоолго шиг нүцгэн болдог тул ургамлыг үнэлээгүй. Үгүй бол гангийг нөхөн сэргээлт гэж андуурах байсан.`,
    `Харагдахгүй зүйл: 10 м-ээс жижиг ажил, хоёр зуны хооронд хийгээд арилсан ул мөр, уурхайн өнгөтэй ижил өнгийн шороогоор хийсэн ажил.`,
    `Босго утгуудыг Таван толгойн зургаар тохируулсан. Газар дээр нь болон өөр уурхайд шалгаагүй байна.`,
    `Овоолгын өндөр, налууг хэмжээгүй. Үүнд дрон эсвэл маркшейдерийн хэмжилт хэрэгтэй.`,
  ] : [
    `No AI model is used. The rules are fixed and public, so anyone can repeat the result with the same images.`,
    `Error check: we tested ${r.patches.toLocaleString("en")} untouched patches (300 × 300 m) every year, and ${wrong} were wrongly counted as worked. Some of these may be real roads or pits missing from the mine map.`,
    `In dry summers (${dry}) even untouched land is as bare as a fresh dump, so plants are not scored. Otherwise a drought would look like rehabilitation.`,
    `What can be missed: work smaller than 10 m, traces that disappeared between two summers, and work done with soil of the same colour.`,
    `The limits were set on images of Tavan Tolgoi. They have not been checked on the ground or at another mine yet.`,
    `The height and slope of dumps were not measured. That needs a drone or a surveyor.`,
  ];
}
