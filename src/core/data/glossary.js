import { fold } from '../lib/fold.js';

// Glossary / knowledge base — bilingual sustainability + wearable-tech terms.
// Shaped like the help data (id + category + bilingual fields) so it can be
// searched, filtered, deep-linked and indexed by the global search engine.
// Pure helpers are unit-tested.

export const GLOSSARY = [
  { id: 'co2e', term: { tr: 'CO₂e (CO₂ eşdeğeri)', en: 'CO₂e (CO₂ equivalent)' }, category: { tr: 'Karbon', en: 'Carbon' }, definition: { tr: 'Farklı sera gazlarının iklim etkisini tek bir ortak birimde — karbondioksit eşdeğeri olarak — ifade eden ölçü.', en: 'A unit expressing the climate impact of different greenhouse gases in one common measure: carbon-dioxide equivalent.' } },
  { id: 'carbon-footprint', term: { tr: 'Karbon ayak izi', en: 'Carbon footprint' }, category: { tr: 'Karbon', en: 'Carbon' }, definition: { tr: 'Bir birey, ürün veya kurumun faaliyetlerinden kaynaklanan toplam sera gazı salımı.', en: 'The total greenhouse-gas emissions caused by the activities of a person, product or organization.' } },
  { id: 'baseline', term: { tr: 'Baseline (Temel çizgi)', en: 'Baseline' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Değişimi ölçmek için referans alınan başlangıç durumu. Ecozyon, ilk hafta verisinden kişisel bir baseline çıkarır.', en: 'The starting point used as a reference to measure change. Ecozyon derives a personal baseline from your first week of data.' } },
  { id: 'carbon-budget', term: { tr: 'Karbon bütçesi', en: 'Carbon budget' }, category: { tr: 'Karbon', en: 'Carbon' }, definition: { tr: 'Belirli bir sıcaklık hedefi içinde kalmak için salınabilecek toplam karbon miktarı; kişisel ölçekte bir hedef olarak da kullanılır.', en: 'The total carbon that can be emitted while staying within a given temperature target; also used as a personal-scale goal.' } },
  { id: 'net-zero', term: { tr: 'Net sıfır', en: 'Net zero' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Atmosfere salınan sera gazlarının, uzaklaştırılan miktarla dengelenerek net etkinin sıfıra indirilmesi.', en: 'Balancing the greenhouse gases released into the atmosphere with an equivalent amount removed, bringing the net effect to zero.' }, related: ['carbon-neutral', 'decarbonization', 'sbti'] },
  { id: 'offset', term: { tr: 'Karbon dengeleme (offset)', en: 'Carbon offset' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Başka bir yerdeki salım azaltımı veya uzaklaştırma yoluyla kendi salımını telafi etme. Önce azalt, kalanı dengele ilkesi esastır.', en: 'Compensating for your emissions by funding reductions or removals elsewhere. The principle is reduce first, offset the remainder.' }, related: ['carbon-neutral', 'net-zero'] },
  { id: 'scope-1', term: { tr: 'Scope 1', en: 'Scope 1' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Bir kurumun doğrudan kontrol ettiği kaynaklardan (ör. şirket araçları, kazanlar) çıkan salımlar.', en: 'Direct emissions from sources an organization owns or controls (e.g. company vehicles, boilers).' } },
  { id: 'scope-2', term: { tr: 'Scope 2', en: 'Scope 2' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Satın alınan elektrik, ısıtma veya soğutmanın üretiminden kaynaklanan dolaylı salımlar.', en: 'Indirect emissions from the generation of purchased electricity, heating or cooling.' } },
  { id: 'scope-3', term: { tr: 'Scope 3', en: 'Scope 3' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Değer zincirindeki diğer tüm dolaylı salımlar (tedarik, çalışan ulaşımı, ürün kullanımı). Genelde en büyük paydır.', en: 'All other indirect emissions across the value chain (supply, employee commuting, product use). Usually the largest share.' }, related: ['scope-1', 'scope-2', 'ghg-protocol', 'esg'] },
  { id: 'ghg-protocol', term: { tr: 'GHG Protocol', en: 'GHG Protocol' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Sera gazı salımlarını ölçmek ve raporlamak için en yaygın kullanılan uluslararası standart.', en: 'The most widely used international standard for measuring and reporting greenhouse-gas emissions.' } },
  { id: 'carbon-intensity', term: { tr: 'Karbon yoğunluğu', en: 'Carbon intensity' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Birim çıktı veya enerji başına salınan karbon miktarı; ör. kWh elektrik başına gram CO₂.', en: 'The amount of carbon emitted per unit of output or energy; e.g. grams of CO₂ per kWh of electricity.' } },
  { id: 'renewable', term: { tr: 'Yenilenebilir enerji', en: 'Renewable energy' }, category: { tr: 'Teknoloji', en: 'Technology' }, definition: { tr: 'Güneş, rüzgâr, su gibi doğal olarak yenilenen kaynaklardan üretilen, düşük karbonlu enerji.', en: 'Low-carbon energy produced from naturally replenished sources such as sun, wind and water.' } },
  { id: 'embodied-carbon', term: { tr: 'Gömülü karbon', en: 'Embodied carbon' }, category: { tr: 'Karbon', en: 'Carbon' }, definition: { tr: 'Bir ürün veya cihazın üretim, taşıma ve bertaraf süreçlerinde ortaya çıkan, kullanım dışı salımlar.', en: 'The non-use-phase emissions from manufacturing, transporting and disposing of a product or device.' } },
  { id: 'met', term: { tr: 'MET (Metabolik eşdeğer)', en: 'MET (Metabolic equivalent)' }, category: { tr: 'Teknoloji', en: 'Technology' }, definition: { tr: 'Fiziksel aktivitenin enerji harcamasını ölçen birim; giyilebilir cihazlar aktiviteyi MET üzerinden tahmin eder.', en: 'A unit measuring the energy cost of physical activity; wearables estimate activity using METs.' } },
  { id: 'wearable', term: { tr: 'Giyilebilir cihaz', en: 'Wearable' }, category: { tr: 'Teknoloji', en: 'Technology' }, definition: { tr: 'Vücutta taşınan, sensörlerle aktivite ve sağlık verisi toplayan cihaz. Ecozyon bu veriyi karbon içgörüsüne çevirir.', en: 'A body-worn device that collects activity and health data via sensors. Ecozyon turns this data into carbon insight.' } },
  { id: 'on-device', term: { tr: 'Cihaz-içi işleme', en: 'On-device processing' }, category: { tr: 'Teknoloji', en: 'Technology' }, definition: { tr: 'Verinin buluta gönderilmeden doğrudan cihazda işlenmesi; gizliliği artırır ve gecikmeyi azaltır.', en: 'Processing data directly on the device instead of sending it to the cloud; improves privacy and reduces latency.' } },
  { id: 'lca', term: { tr: 'Yaşam döngüsü değerlendirmesi (LCA)', en: 'Life-cycle assessment (LCA)' }, category: { tr: 'Ölçüm', en: 'Measurement' }, definition: { tr: 'Bir ürünün hammaddeden bertarafa kadar tüm aşamalarındaki çevresel etkisini ölçen yöntem — "beşikten mezara" analizi.', en: 'A method that measures a product’s environmental impact across every stage from raw material to disposal — "cradle-to-grave" analysis.' }, related: ['embodied-carbon', 'carbon-footprint'] },
  { id: 'rec', term: { tr: 'Yenilenebilir enerji sertifikası (YEK-G / REC)', en: 'Renewable energy certificate (REC)' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Bir birim elektriğin yenilenebilir kaynaktan üretildiğini belgeleyen, alınıp satılabilen sertifika.', en: 'A tradable certificate proving that one unit of electricity was generated from a renewable source.' }, related: ['renewable', 'scope-2'] },
  { id: 'sbti', term: { tr: 'Bilim Temelli Hedefler (SBTi)', en: 'Science-based targets (SBTi)' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Şirket salım hedeflerini Paris Anlaşması’nın bilimsel sıcaklık sınırlarıyla hizalayan, bağımsız olarak onaylanan çerçeve.', en: 'An independently validated framework that aligns corporate emission targets with the Paris Agreement’s scientific temperature limits.' }, related: ['net-zero', 'ghg-protocol', 'paris-agreement'] },
  { id: 'circular-economy', term: { tr: 'Döngüsel ekonomi', en: 'Circular economy' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Ürün ve malzemelerin yeniden kullanım, onarım ve geri dönüşümle mümkün olduğunca uzun süre döngüde tutulduğu, atığı azaltan model.', en: 'A waste-reducing model where products and materials are kept in use as long as possible through reuse, repair and recycling.' }, related: ['embodied-carbon', 'lca'] },
  { id: 'decarbonization', term: { tr: 'Dekarbonizasyon', en: 'Decarbonization' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Bir ekonomi, sektör veya faaliyetin karbon yoğunluğunu zaman içinde sistematik olarak azaltma süreci.', en: 'The process of systematically reducing the carbon intensity of an economy, sector or activity over time.' }, related: ['net-zero', 'renewable', 'carbon-intensity'] },
  { id: 'rebound-effect', term: { tr: 'Geri tepme etkisi', en: 'Rebound effect' }, category: { tr: 'Davranış', en: 'Behavior' }, definition: { tr: 'Verimlilik kazanımının tasarrufu davranış değişikliğiyle yutması — ör. daha verimli aracı daha çok kullanmak. Ecozyon bunu sürekli geri bildirimle dengeler.', en: 'When an efficiency gain is offset by behavior change — e.g. driving a more efficient car more often. Ecozyon counters this with continuous feedback.' }, related: ['energy-efficiency'] },
  { id: 'paris-agreement', term: { tr: 'Paris Anlaşması', en: 'Paris Agreement' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Küresel ısınmayı sanayi öncesine kıyasla 1,5–2°C ile sınırlamayı hedefleyen 2015 uluslararası iklim anlaşması.', en: 'The 2015 international climate accord aiming to limit global warming to 1.5–2°C above pre-industrial levels.' }, related: ['carbon-budget', 'net-zero', 'sbti'] },
  { id: 'esg', term: { tr: 'ESG (Çevresel, Sosyal, Yönetişim)', en: 'ESG (Environmental, Social, Governance)' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Bir kurumun çevresel, sosyal ve yönetişim performansını ölçen raporlama çerçevesi; karbon verisi "E" ayağının çekirdeğidir.', en: 'A reporting framework measuring an organization’s environmental, social and governance performance; carbon data is the core of the "E" pillar.' }, related: ['ghg-protocol', 'scope-3'] },
  { id: 'carbon-neutral', term: { tr: 'Karbon nötr', en: 'Carbon neutral' }, category: { tr: 'Politika', en: 'Policy' }, definition: { tr: 'Bir faaliyetin salımlarının dengeleme ile sıfırlanması. Net sıfırdan farkı: değer zincirinin tamamını değil, belirli bir kapsamı hedefler.', en: 'Zeroing out an activity’s emissions via offsets. Unlike net zero, it targets a defined scope rather than the entire value chain.' }, related: ['net-zero', 'offset'] },
  { id: 'energy-efficiency', term: { tr: 'Enerji verimliliği', en: 'Energy efficiency' }, category: { tr: 'Teknoloji', en: 'Technology' }, definition: { tr: 'Aynı işi daha az enerjiyle yapmak; en hızlı ve en ucuz karbon azaltma yollarından biri.', en: 'Doing the same work with less energy; one of the fastest and cheapest ways to cut carbon.' }, related: ['carbon-intensity', 'rebound-effect'] },
  { id: 'behavioral-nudge', term: { tr: 'Davranışsal dürtme (nudge)', en: 'Behavioral nudge' }, category: { tr: 'Davranış', en: 'Behavior' }, definition: { tr: 'Seçimi kısıtlamadan, küçük ipuçlarıyla daha iyi kararları kolaylaştıran tasarım. Ecozyon’un günlük önerilerinin temelidir.', en: 'Design that makes better choices easier with small cues, without restricting options. The basis of Ecozyon’s daily suggestions.' }, related: ['gamification'] },
  { id: 'gamification', term: { tr: 'Oyunlaştırma', en: 'Gamification' }, category: { tr: 'Davranış', en: 'Behavior' }, definition: { tr: 'Hedef, puan ve liderlik tablosu gibi oyun öğeleriyle motivasyonu ve alışkanlık değişimini sürdürmek.', en: 'Using game elements like goals, points and leaderboards to sustain motivation and habit change.' }, related: ['behavioral-nudge'] },
];

// Categories present, each with a stable id (category.en) + bilingual label, in
// first-appearance order — mirrors helpCategories.
export function glossaryCategories(terms = GLOSSARY) {
  const seen = new Map();
  for (const t of terms) {
    if (!seen.has(t.category.en)) seen.set(t.category.en, { id: t.category.en, label: t.category });
  }
  return [...seen.values()];
}

// Filter by category id (category.en); null/undefined returns all.
export const filterByCategory = (terms, categoryId) =>
  categoryId ? terms.filter((t) => t.category.en === categoryId) : terms;

// Substring search across the term + definition for a language. Empty query
// returns the list unchanged (AND-composes with the category filter).
export function searchGlossary(terms, query, lang = 'tr') {
  const q = fold(String(query ?? '').trim());
  if (!q) return terms;
  return terms.filter((t) => fold(`${t.term[lang]} ${t.definition[lang]}`).includes(q));
}

// A term by id, or undefined.
export const termById = (id, terms = GLOSSARY) => terms.find((t) => t.id === id);

// Resolve an ordered list of term ids to glossary entries, dropping unknown
// ids. Used to render a post's curated "related glossary terms".
export const glossaryByIds = (ids = [], terms = GLOSSARY) =>
  ids.map((id) => termById(id, terms)).filter(Boolean);
