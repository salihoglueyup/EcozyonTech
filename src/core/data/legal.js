// Legal page copy. Every sentence describes what the code does today, so when a
// form field, storage key, provider or measurement changes, change this too:
//   forms      api/_lib/handlers/forms.js, api/_lib/db/*.db.js
//   storage    AppProvider, CookieBanner, OnboardingTour, core/lib/{recents,saved}.js
//   measuring  core/lib/telemetry.js, core/lib/vitals.js
//   cookie     api/_lib/auth/session.js (admin only)
//   third-party images  features/home-extras/TechMarquee.jsx
export const LEGAL_UPDATED = { tr: 'Son güncelleme: Aralık 2026', en: 'Last updated: December 2026' };

export const LEGAL_SECTIONS = [
  {
    id: 'privacy',
    title: { tr: 'Gizlilik (KVKK)', en: 'Privacy' },
    items: {
      tr: [
        { h: 'Kim yürütüyor', p: 'Bu siteyi Ecozyon proje ekibi yürütüyor. Ecozyon kurulmuş bir şirket değil. Verilerinle ilgili her konuda hello@ecozyon.tech adresine yazabilirsin.' },
        { h: 'Hangi bilgileri alıyoruz', p: 'Adını ve e-postanı yalnızca bir forma yazarsan alırız. İletişim formunda ad, şirket, e-posta, konu ve mesaj; başvuru formunda ad, e-posta, ilan adı ve not; bültende yalnızca e-posta adresi. Telefon numarası ya da ödeme bilgisi istemiyoruz. Bunların dışında IP adresin ve aşağıda anlattığımız ölçüm kayıtları işlenir.' },
        { h: 'Ne için kullanıyoruz', p: 'Mesajına ya da başvuruna dönmek ve abone olduysan bülten göndermek için. Bu bilgileri satmıyoruz ve reklam için kullanmıyoruz.' },
        { h: 'IP adresin', p: 'Formlar art arda gönderilmesin diye IP adresin sunucunun belleğinde kısa süre tutulur. Veritabanına yazmıyoruz.' },
        { h: 'Nerede duruyor, kimlerden geçiyor', p: 'Site Vercel üzerinde çalışıyor. Form bilgileri Neon veritabanında, ekibin e-postasında ve sunucu kayıtlarında bulunabilir; e-postalar Resend ile gönderilir. Bu hizmetlerin sunucuları yurt dışında olabilir. Vercel de her sitede olduğu gibi IP adresini ve tarayıcı bilgini görebilir.' },
        { h: 'Ne kadar kalıyor', p: 'Veritabanındaki ve e-postadaki bilgilerin için otomatik bir silme süresi yok; ekip silene kadar kalır. Sunucu kayıtlarını Vercel kendi süresine göre siler. Silinmesini ya da bültenden çıkmayı istersen bize yazman yeterli.' },
        { h: 'Hakların', p: 'KVKK’nın 11. maddesine göre verinin işlenip işlenmediğini, ne için kullanıldığını ve kime aktarıldığını sorabilir, düzeltilmesini ya da silinmesini isteyebilirsin. Başvurunu hello@ecozyon.tech adresine gönder. Sonuçtan memnun kalmazsan Kişisel Verileri Koruma Kurulu’na şikâyette bulunabilirsin.' },
      ],
      en: [
        { h: 'Who runs the site', p: 'The Ecozyon project team runs this site. Ecozyon is not a registered company. For anything about your data, write to hello@ecozyon.tech.' },
        { h: 'What we collect', p: 'We get your name and email only if you type them into a form. The contact form takes your name, company, email, topic and message; the application form takes your name, email, the title of the job ad and a note; the newsletter takes only your email address. We do not ask for a phone number or payment details. Apart from that, your IP address and the measurement records described below are processed.' },
        { h: 'What we use it for', p: 'To reply to your message or application, and to send the newsletter if you subscribed. We do not sell this information or use it for advertising.' },
        { h: 'Your IP address', p: 'To stop forms from being sent over and over, your IP address is kept in the server’s memory for a short time. We do not write it to the database.' },
        { h: 'Where it is kept and who handles it', p: 'The site runs on Vercel. Form details may be held in a Neon database, in the team’s email and in server logs; emails are sent through Resend. These services may use servers outside Türkiye. As with any site, Vercel can also see your IP address and browser details.' },
        { h: 'How long it stays', p: 'Details in the database and in email have no automatic deletion period; they stay until the team deletes them. Vercel removes server logs on its own schedule. To have them deleted or to leave the newsletter, just write to us.' },
        { h: 'Your rights', p: 'Under Article 11 of the Turkish data protection law (KVKK) you can ask whether your data is processed, what it is used for and who it is passed to, and ask for it to be corrected or deleted. Send your request to hello@ecozyon.tech. If you are not satisfied with the outcome, you can complain to the Turkish Personal Data Protection Board.' },
      ],
    },
  },
  {
    id: 'cookies',
    title: { tr: 'Çerezler ve ölçüm', en: 'Cookies and measurement' },
    items: {
      tr: [
        { h: 'Çerezler', p: 'Ecozyon ziyaretçilere kendi çerezini bırakmaz. Tek çerezimiz, ekibin yönetim paneline giriş yapınca oluşan ve 8 saat süren oturum çerezidir.' },
        { h: 'Tarayıcında saklananlar', p: 'Dil, tema ve görünüm tercihlerin, karbon hesaplayıcıya girdiğin değerler, kaydettiğin ve son okuduğun yazılar, tanıtım turunu ve çerez bildirimini kapattığın bilgisi tarayıcının yerel deposunda durur. Site çevrimdışı da açılabilsin diye açtığın bazı sayfaların ve site dosyalarının kopyası da tarayıcının önbelleğinde tutulur. Tarayıcı ayarlarından site verilerini silerek hepsini kaldırabilirsin.' },
        { h: 'Ölçüm', p: 'Google Analytics gibi bir araç kullanmıyoruz. Site birkaç olayı kendi sunucusuna bildirir: aramanın açılması ve seçilen sonucun türü, iletişim düğmesine tıklama, tema ve dil değişikliği, bülten aboneliği, değerlendirme testinin puanı, profili ve sonucu paylaşman. Her bildirimde bulunduğun sayfanın adresi de yer alır; adın ya da e-postan yer almaz. Sunucu bu kayıtları ekibin kullandığı bir izleme hizmetine iletebilir. Tarayıcında “Do Not Track” ya da “Global Privacy Control” açıksa bu bildirimler gönderilmez.' },
        { h: 'Sayfa hızı', p: 'Sayfanın ne kadar hızlı açıldığını da ölçüyoruz. Bu ölçüm sayfanın adresini, süreleri ve her ölçüm için üretilen rastgele bir numarayı içerir; bu numara tarayıcında saklanmaz. Kayıtlar aynı izleme hizmetine iletilebilir. Bu ölçüm “Do Not Track” ya da “Global Privacy Control” açıkken de çalışır.' },
        { h: 'Başka sitelerden gelen görseller', p: 'Ana sayfadaki ve Hizmetler sayfasındaki teknoloji logoları jsDelivr ve Wikimedia’dan yüklenir. Bu sayfaları açtığında tarayıcın bu sitelere bağlanır; IP adresini görebilirler ve Wikimedia kendi çerezini bırakabilir.' },
      ],
      en: [
        { h: 'Cookies', p: 'Ecozyon does not set its own cookies for visitors. Our only cookie is the 8-hour session cookie created when the team signs in to the admin panel.' },
        { h: 'What is stored in your browser', p: 'Your language, theme and display preferences, the values you enter in the carbon calculator, the posts you saved and recently read, and the fact that you closed the tour and the cookie notice are kept in your browser’s local storage. So that the site can open offline, copies of some pages you open and of site files are also kept in your browser’s cache. You can remove all of it by clearing the site data in your browser settings.' },
        { h: 'Measurement', p: 'We do not use a tool such as Google Analytics. The site reports a few events to its own server: opening the search and the type of result chosen, clicking the contact button, changing the theme or language, subscribing to the newsletter, the score and profile from the assessment, and sharing that result. Each report also includes the address of the page you are on; it does not include your name or email. The server may pass these records on to a monitoring service the team uses. If “Do Not Track” or “Global Privacy Control” is on in your browser, these reports are not sent.' },
        { h: 'Page speed', p: 'We also measure how fast pages load. This includes the page address, timings and a random number generated for each measurement, which is not stored in your browser. These records may be passed on to the same monitoring service. This measurement runs even when “Do Not Track” or “Global Privacy Control” is on.' },
        { h: 'Images from other sites', p: 'The technology logos on the home and Services pages load from jsDelivr and Wikimedia. When you open either page your browser connects to those sites; they can see your IP address, and Wikimedia may set its own cookie.' },
      ],
    },
  },
  {
    id: 'terms',
    title: { tr: 'Kullanım şartları', en: 'Terms of use' },
    items: {
      tr: [
        { h: 'Bu site ne', p: 'Ecozyon ekibinin projesini tanıtan bir site. Satılan bir ürün ya da hizmet yok. Müşteri yorumları, vakalar, medya alıntıları, iş ilanları, planlar ve platform rakamları örnektir.' },
        { h: 'Hesaplamalar', p: 'Karbon, tasarruf ve değerlendirme sonuçları yaklaşık değerlerdir. Yalnızca bunlara bakarak ticari karar verme.' },
        { h: 'Sorumluluk', p: 'Site olduğu gibi sunulur; hatasız ya da kesintisiz çalışacağına söz vermiyoruz. Kanunun izin verdiği ölçüde, sitenin kullanımından doğan zararlardan ekip sorumlu değildir.' },
        { h: 'Kod ve adlar', p: 'Sitenin kodu MIT lisansıyla açıktır; lisans koşullarına uyarak kullanabilirsin. Sitede geçen kurum ve ürün adları sahiplerine aittir.' },
        { h: 'Beklediğimiz davranış', p: 'Siteye saldırmamanı, formları spam için kullanmamanı ve izinsiz erişmeye çalışmamanı bekliyoruz. Bunları yapan bağlantıları engelleyebiliriz.' },
        { h: 'Hukuk ve değişiklikler', p: 'Türkiye Cumhuriyeti kanunları geçerlidir; uyuşmazlıklarda İstanbul (Çağlayan) mahkemeleri ve icra daireleri yetkilidir. Bu metin değişirse sayfanın başındaki tarih de değişir.' },
      ],
      en: [
        { h: 'What this site is', p: 'A site that presents the Ecozyon team’s project. No product or service is sold here. Customer quotes, case studies, press mentions, job ads, plans and platform figures are samples.' },
        { h: 'Calculations', p: 'Carbon, savings and assessment results are approximate. Do not make business decisions based on them alone.' },
        { h: 'Liability', p: 'The site is provided as is; we do not promise that it will be free of errors or interruptions. To the extent the law allows, the team is not liable for damages arising from the use of the site.' },
        { h: 'Code and names', p: 'The site’s code is open under the MIT licence; you can use it under the terms of that licence. Organisation and product names on the site belong to their owners.' },
        { h: 'What we expect', p: 'Do not attack the site, use the forms for spam or try to gain unauthorised access. We may block connections that do.' },
        { h: 'Law and changes', p: 'The laws of the Republic of Türkiye apply, and the Istanbul (Çağlayan) courts and enforcement offices have jurisdiction over disputes. If this text changes, the date at the top of the page changes too.' },
      ],
    },
  },
];
