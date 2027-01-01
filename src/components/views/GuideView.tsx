import React from 'react';
import { setActiveTab } from '../../utils/activeTab';
import {
  BookOpen,
  CalendarCheck,
  ChevronDown,
  CreditCard,
  Landmark,
  ListChecks,
  PiggyBank,
  Calculator,
  HelpCircle,
  Rocket,
  ArrowLeftRight
} from 'lucide-react';

// Kullanım kılavuzu: neyin nereye girileceği, hangi rakamın nasıl hesaplandığı, aylık rutin ve sık sorulanlar
const Section: React.FC<{ icon: React.ReactNode; title: string; open?: boolean; children: React.ReactNode }> = ({ icon, title, open, children }) => (
  <details open={open} className="group rounded-2xl border border-neutral-200 dark:border-neutral-800 bg-white dark:bg-neutral-900 shadow-xs">
    <summary className="list-none cursor-pointer flex items-center justify-between gap-3 p-4 sm:p-5">
      <span className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-neutral-900 dark:text-neutral-100">
        {icon}
        {title}
      </span>
      <ChevronDown className="w-4 h-4 text-neutral-400 transition-transform group-open:rotate-180" />
    </summary>
    <div className="px-4 sm:px-5 pb-5 text-sm text-neutral-700 dark:text-neutral-300 space-y-3 leading-relaxed">{children}</div>
  </details>
);

const Row: React.FC<{ what: string; where: string; effect: string }> = ({ what, where, effect }) => (
  <div className="rounded-xl border border-neutral-100 dark:border-neutral-800 p-3">
    <p className="font-semibold text-neutral-900 dark:text-neutral-100">{what}</p>
    <p className="text-xs mt-1">
      <span className="font-semibold text-sky-700 dark:text-sky-400">Nereye: </span>
      {where}
    </p>
    <p className="text-xs mt-0.5">
      <span className="font-semibold text-emerald-700 dark:text-emerald-400">Ne olur: </span>
      {effect}
    </p>
  </div>
);

const Formula: React.FC<{ name: string; children: React.ReactNode }> = ({ name, children }) => (
  <div className="rounded-xl bg-neutral-50 dark:bg-neutral-800/60 p-3">
    <p className="font-semibold text-neutral-900 dark:text-neutral-100">{name}</p>
    <p className="text-xs mt-1">{children}</p>
  </div>
);

const Go: React.FC<{ tab: Parameters<typeof setActiveTab>[0]; children: React.ReactNode }> = ({ tab, children }) => (
  <button type="button" onClick={() => setActiveTab(tab)} className="font-semibold text-sky-600 dark:text-sky-400 underline decoration-dotted">
    {children}
  </button>
);

export const GuideView: React.FC = () => (
  <div className="space-y-3 max-w-3xl">
    <div className="rounded-2xl p-5 text-white bg-sky-900 shadow-sm">
      <p className="flex items-center gap-2 text-lg font-extrabold">
        <BookOpen className="w-5 h-5" /> Cebim nasıl kullanılır?
      </p>
      <p className="text-sm text-white/85 mt-1">
        Altın kural: <b>her parayı bir kez gir.</b> Kartla yaptığın harcama karttan, kart borcunu ödemen "Borç Öde"den, taksit ödemen
        "Bu ayı öde"den girilir. Böylece hiçbir şey iki kez sayılmaz.
      </p>
    </div>

    <Section icon={<Rocket className="w-5 h-5 text-sky-600" />} title="Ana sayfa" open>
      <ul className="list-disc pl-5 space-y-1.5">
        <li><b>Ay sonuna kadar harcayabilirsin</b> = elindeki para + bu ay gelecek gelir − ödenecekler − bu ay kartla harcadığın. Market, yakıt, yemek hep bu paradan. Ödenecekler: kira, fatura, taksit ve kartların asgarisi (tamamını seçtiysen tamamı). Kartla alışverişin parası ekstreye hazır dursun diye hemen düşülür; taksitli alışverişte bir taksiti sayılır. Ayın son iki gününde sonraki ayın sonuna göre hesaplanır. Alttaki satıra dokununca hesabın tamamı açılır.</li>
        <li><b>Elindeki para:</b> hesaplarındaki ve cebindeki paranın toplamını bir kez yaz (kart limiti ve birikim hariç). Sonra gelirle artar; nakit/havale harcama, taksit, kart borcu ödemesi ve birikime ayırdığın para kadar azalır. Yazdığın günden önceki tarihli kayıtlar değiştirmez. Bankayla tutmazsa büyük rakamın altındaki satıra dokun → <b>Elindeki parayı düzelt</b>. Hiç yazmazsan rakam yalnızca bu ayın gelirine göre hesaplanır.</li>
        <li><b>Sıradaki ödemeler:</b> en yakın 3 ödeme. Ödeyince sağındaki yuvarlağa dokun. Geri almak için <b>Aylık plan</b> → “ödendi” satırı.</li>
        <li><b>Kutular:</b> her bölüm bir kutu, üstünde kendi rakamı. Sayfadan dönmek için soldaki oka ya da telefonun geri tuşuna bas. <b>Ayarlar</b> sağ üstteki çarkta. Alttaki <b>Ara / sor</b> bütün kayıtlarda arar.</li>
        <li><b>Harcamalar kutusu:</b> bu ay kartla ve nakit yaptığın alışveriş; kira, taksit ve kart borcu ödemesi hariç.</li>
      </ul>
    </Section>

    <Section icon={<CalendarCheck className="w-5 h-5 text-sky-600" />} title="Aylık plan">
      <ul className="list-disc pl-5 space-y-1.5">
        <li><b>Ay sonunda kalan</b> = gelir − o ayın ödemeleri (kartların <b>asgarisi</b>, tamamını seçtiğin kartta <b>ekstrenin tamamı</b>, kira, taksitler, krediler) − yaşam bütçesi − birikim. Yalnızca o ayın gelirine bakar; ana sayfadaki rakam ise gerçekten elinde olan paradan hesaplanır, o yüzden ikisi farklıdır. Eksiye düşerse o ay para yetmiyor demektir. Renkli <b>çubuk</b> gelirin nereye gittiğini gösterir; yeşil parça kalandır. Altındaki <b>Ödemeler</b>'e dokununca taksit, kart ve düzenli gider ayrı ayrı görünür. <b>12 ayı gör</b>'e dokununca açılan sütunlar 12 ayı gösterir: uzun sütun çok para, kırmızı sütun eksik demek. Dokununca o ay açılır.</li>
        <li><b>Yaşam bütçesi:</b> market, yakıt, fatura için ayda ayırdığın para. Kartla yaptığın alışveriş de bundan sayılır; parası ekstreye hazır kalır.</li>
        <li><b>Ödeme yapınca</b> satırın sağındaki yuvarlağa dokun; ödenenler alttaki "ödendi" satırında toplanır, oradan geri alabilirsin. Kartta ödediğin tutarı yazarsın; yanlış yazdıysan karta dokun, “Son ödemeler”den geri al. Kira ve maaş gibi düzenli kalemler günü gelince kendiliğinden işlenir.</li>
        <li><b>Ödemeler:</b> Önce sıradaki 3 ödeme görünür; <b>Tümünü göster</b> kalanları açar.</li>
        <li><b>Hangi maaştan ödenecek?</b> Ödemeler kutusunun altındaki düğme. Bütün ödemeler (kart, taksit, kira, düzenli gider) tarih sırasına dizilir ve önce ayın ilk gelen maaşından ödenir. O maaş bitince sıradaki ödemeler sonraki maaştan devam eder; araya denk gelen ödeme ikiye bölünür (“toplam … , bu kadarı bu maaştan”). “Son günü bu maaştan önce” yazıyorsa ödeme günü geldiğinde o maaş henüz yatmamış olur. Yaşam bütçesi ve birikim en altta, bütün maaşların toplamından düşülür; sonuç üstteki “ay sonunda kalan” ile aynıdır. Günü belli olmayan borçlar buraya girmez, ayrı kutudadır.</li>
        <li><b>Kendim planla:</b> Ödemeler başlığının yanındaki düğme. Üstten maaşı seç, o maaştan ödeyeceklerini işaretle; altta o maaştan ne kaldığını anında görürsün. Kartta asgari, tamamı ya da kendi tutarını yazabilirsin; günü belli olmayan borçları da ekleyebilirsin. <b>Otomatik doldur</b> tarih sırasıyla maaşlara dağıtır. Kaydedince ödemeler senin planına göre dizilir; seçmediklerin “Planına almadıkların” kutusunda kalır ve üstteki “ay sonunda kalan”dan yine düşülür. Plan yalnızca o ay içindir, ödeme yapmaz.</li>
        <li><b>Kartları nasıl ödeyeyim?</b> Bu ay için Kartlar sayfasında, sonraki aylar için burada ay seçince görünür. Dokununca açılır. Hepsine asgari, bir kart tam diğerleri asgari, iki kart tam… Her seçenekte ay sonunda ne kalacağını ve kalan borca yaklaşık ne kadar faiz işleyeceğini görürsün. Dokununca plan ve sonraki aylar ona göre değişir; <b>Kartları kendim seçeyim</b> ile hangi kartın tam ödeneceğini sen belirlersin. Seçim yalnızca o ay içindir ve ödeme yapmaz; ödeyince yine kartın yuvarlağına dokun. <b>Önerilen</b>, paran rahat yetiyorsa en çok kartı kapatan seçenektir.</li>
        <li><b>Ne yapmalısın?</b> Satıra dokununca nedenini görürsün. Önce kartların asgarisi, sonra küçük borçlar, kalanın dörtte üçü en küçük borçlu karta, dörtte biri birikime önerilir. Kartın tamamına rahatça yetiyorsa tamamı önerilir.</li>
        <li><b>Tahminler:</b> ekstresi kesilmemiş kartta asgari yaklaşıktır; kalan borca ayda yaklaşık %4 faiz varsayılır ve gelecek aylarda tamamını seçmediğin kartlarda asgari ödendiği kabul edilir. Ekstre gelince PDF'i yükle, rakamlar gerçeğe döner.</li>
        <li><b>Günü belli olmayan borç</b> (ör. ustaya): Fatura & taksit → Taksit Ekle → "Belirli günü yok". Aylık plandaki “Günü belli olmayan borçlar” kutusunda hangi maaştan düşeceğini seçersen o maaşın altına yazılır ve “ay sonunda kalan”dan düşer; “Bu aydan çıkar” ile vazgeçersin. Seçmeden ödersen ödediğin gün sıradaki maaştan düşer.</li>
        <li><b>Harcama:</b> Ortadaki + → tutarı yaz → hangi kartla (ya da nakit/banka) ödediğini seç → kategori → kaydet. Gelir için üstten "Gelir"i seç. Taksit sayısı ve tarih aynı ekranda.</li>
      </ul>
    </Section>

    <Section icon={<Rocket className="w-5 h-5 text-sky-600" />} title="1. İlk kurulum (bir kez)">
      <ol className="list-decimal pl-5 space-y-1.5">
        <li>
          <b>Kartlarını ekle</b> (<Go tab="cards">Kartlar</Go> → Kart Ekle): banka, limit, güncel borç, ekstre kesim ve son ödeme günü. Kalan
          limit tutmazsa düzenle → "Bankadaki kullanılabilir limit"e bankadaki rakamı yaz.
        </li>
        <li>
          <b>Maaş ve düzenli giderleri ekle</b> (<Go tab="installments">Fatura & taksit</Go> → Düzenli Gelir & Giderler): maaş, kira, aidat, fatura,
          abonelik. Günü gelince her ay kendiliğinden işlenir.
        </li>
        <li>
          <b>Kredileri ve taksitleri ekle</b> (<Go tab="installments">Fatura & taksit</Go> → Taksit Ekle): banka kredisi, arkadaş kartı taksiti,
          Eminevim. Aylık tutar, toplam taksit, ödenen taksit ve ödeme günü.
        </li>
        <li>
          <b>Birikimlerini ekle</b> (<Go tab="goals">Birikim</Go> → Varlık Ekle): altın, döviz, TL. Değeri <b>Harem alış</b> fiyatıyla hesaplanır. Harem fiyat vermiyorsa Truncgil alış fiyatı kullanılır, Harem gelince ona geçer; hangisi olduğu sağ üstte yazar. <b>Harem fiyatını elle yaz</b> ile yazdığın fiyat o gün geçerlidir.
        </li>
        <li>
          <b>Son ekstreleri yükle</b> (<Go tab="cards">Kartlar</Go> → Ekstre PDF'i yükle): harcamalar, kart borcu, asgari ve gelmemiş taksitler
          gelir.
        </li>
        <li>
          <b>Eşini bağla</b> (Ayarlar → Linki Paylaş): aynı bütçeyi iki telefondan görürsünüz.
        </li>
      </ol>
    </Section>

    <Section icon={<ArrowLeftRight className="w-5 h-5 text-sky-600" />} title="2. Hangi işlem nereye girilir?">
      <Row what="Nakit, banka kartı ya da havale ile harcama" where="+ (Yeni İşlem) → Gider → ödeme: Nakit / Havale/EFT" effect="Hemen Gider'e eklenir, Kalan Bakiye'den düşer." />
      <Row
        what="Kredi kartıyla harcama"
        where="+ → Gider → ödeme: Kredi Kartı → kartı seç"
        effect="Kartın borcu artar, kalan limiti azalır. Kalan Bakiye'den düşmez ('Kartla' olarak ayrı görünür); para kart borcunu ödediğin gün düşer."
      />
      <Row
        what="Kredi kartıyla taksitli alışveriş"
        where="+ → Gider → Kredi Kartı → kart → Taksit: 6 taksit. Tutara TOPLAM fiyatı yaz."
        effect="Banka gibi limitten tamamı düşer. Ekstrede gelen aylık taksitler bu kayıtla eşleşir, tekrar eklenmez."
      />
      <Row
        what="Kart ekstresi geldi"
        where="Kartlar → Ekstre PDF'i yükle (Garanti, İş Bankası, Denizbank okunur)"
        effect="Ekstredeki harcamalar eklenir (daha önce girdiklerin atlanır), kartın ekstre borcu, asgarisi ve gelmemiş taksitleri güncellenir."
      />
      <Row
        what="Kart borcunu ödedim"
        where="Kartlar → kartı öne getir → Öde (asgari / tamamı / başka tutar). Yeni İşlem ile GİRME"
        effect="Kartın borcu düşer, ödeme gider olarak kaydedilir ve Kalan Bakiye'den düşer. Harcama dağılımında ikinci kez sayılmaz."
      />
      <Row
        what="Kredi, arkadaş kartı taksiti, Eminevim ödedim"
        where="Fatura & taksit → ilgili taksit → Bu ayı öde"
        effect="Havale/EFT gideri oluşur, Kalan Bakiye'den ve 'Bu ay kalan' kutularından düşer, kalan taksit sayısı azalır. Yanlışsa 'Geri al'."
      />
      <Row
        what="Kira, fatura, abonelik (her ay aynı)"
        where="Fatura & taksit → Düzenli Gelir & Giderler → Ekle (kartla ödeniyorsa ödeme: Kredi Kartı + kart)"
        effect="Günü gelince kendiliğinden işlenir; elle girme. Kartla ödenen fatura kart borcuna eklenir."
      />
      <Row what="Maaş" where="Düzenli gelir olarak bir kez ekle" effect="Her ay günü gelince gelir olarak işlenir. Ay sonunda yatan maaş istersen sonraki aya sayılır." />
      <Row what="Ayın son iki gününde girilen kayıt" where="+ düğmesi" effect="Aylık plan artık sonraki ayı gösterdiği için kayıt da sonraki ayın bütçesine yazılır. Formdaki “Hangi ayın bütçesi?” satırından bu aya çevirebilirsin." />
      <Row
        what="Aldığımı iade ettim"
        where="+ → Harcama → tutar → paranın döndüğü kart (ya da Nakit/Banka) → İade. Kısa yol: Kartlar → karta dokun → Bu karta iade geldi"
        effect="Gelir sayılmaz. Kartın borcu ve seçtiğin kategorinin harcaması iade kadar azalır; nakit/banka iadesinde elindeki para artar. İade kart borcundan fazlaysa borç 0 olur, artan kısım takip edilmez. Ekstreyi sonra yüklersen borç bankadakine eşitlenir."
      />
      <Row
        what="Yılda bir gelen ödeme (kasko, MTV, okul kaydı)"
        where="Fatura & taksit → Yıllık ödemeler → Ekle (araç içinse Araçlarım'dan): ayı, günü ve tutarı yaz"
        effect="12 aylık görünümde o aya yazılır, hazır olması için ayda ne kadar ayırman gerektiği görünür ve bir ay kala haber verilir. Günü gelince kendiliğinden gider olur; erken ödersen “Ödedim”e dokunup gerçek tutarı yaz. Ayırma önerisi bilgidir, bütçenden para düşmez."
      />
      <Row
        what="Araç gideri (yakıt, bakım, tamir…)"
        where="Ana sayfa → Araçlarım → Yakıt, Tamir, Bakım ya da Başka. Ya da + → Harcama → araç kategorisi → aracı seç"
        effect="Normal harcama gibi bir kez kaydedilir (kartla ödediysen kart borcuna eklenir), ayrıca aracın toplamında görünür. İki yere girme."
      />
      <Row
        what="Bankadan nakit çektim"
        where="Ana sayfa → “Elinde … var” satırı → Nakit çektim (gider olarak GİRME)"
        effect="Para Bankada'dan Cebimde'ye geçer, elindeki toplam değişmez. Nakit harcamayı + → Harcama → Nakit ile girince Cebimde azalır. Tutmazsa Cebimde kutusuna dokunup yanındaki parayı yaz. Kutu ortaktır: bütçeyi paylaştığın kişinin nakit harcaması da buradan düşer."
      />
      <Row
        what="Euro, dolar ya da altın aldım"
        where="+ → Birikim → ne aldığını seç → miktar ve ödediğin TL (ör. 200 € · 11.000 ₺)"
        effect="Ödediğin TL Kalan Bakiye'den düşer, aldığın Birikim'deki varlıklarına eklenir; tek kayıt yeter. Kaydı düzeltir ya da silersen ikisi birden düzelir. Eskiden elinde olan ya da hediye geleni “Zaten vardı / hediye” ile gir; bütçenden düşmez."
      />
      <Row
        what="Birikime para ayırdım"
        where="Aylık plan → Birikim → Ayır ya da + → Birikim → TL ayır (istersen hedef seç)"
        effect="Kalan Bakiye'den düşer, Birikim sekmesinde “Ayırdığım para”ya eklenir (hedef seçtiysen hedefin dolar). Oradan silebilirsin. Daha önce ayırdığın bu parayla altın/döviz aldıysan “Bununla altın/döviz aldım”a dokunup aldığını yaz; iki kez sayılmaz."
      />
      <Row what="Banka SMS'i" where="SMS'i paylaş → Cebim (ya da + → 'Banka SMS'inden doldur')" effect="Tutar, işyeri ve kart otomatik dolar; kontrol edip kaydet." />
    </Section>

    <Section icon={<Calculator className="w-5 h-5 text-sky-600" />} title="3. Rakamlar ne anlama geliyor?">
      <Formula name="Gider (Harcamalar ve Raporlar üstü)">Bu ay hesabından çıkan para: nakit/havale harcamalar, ödenen taksitler, kart borcu ödemeleri.</Formula>
      <Formula name="Kartla">Bu ay kredi kartıyla yapılan alışveriş. Henüz hesabından çıkmadı; kart borcunu ödeyince Gider'e girer.</Formula>
      <Formula name="Kalan Bakiye">O ayın Gelir − Gider − Birikim farkı. Her ödemede düşer. Hesabındaki toplam para değildir; o, ana sayfadaki “Elinde … var” satırıdır.</Formula>
      <Formula name="Ay sonuna kadar harcayabilirsin">
        Elindeki para + gelecek gelir − ödenecekler (ödenmemiş taksit, sabit gider, kart asgarisi ya da seçtiysen tamamı) − bu ay kartla harcadığın. Planlı bir
        ödemeyi yapınca değişmez, çünkü o para zaten ayrılmıştı; harcama yapınca düşer.
      </Formula>
      <Formula name="Harcama dağılımı / kategoriler">Neye harcadığın: kartlı alışverişler dahil, kart borcu ödemesi hariç (yoksa iki kez sayılır).</Formula>
      <Formula name="Kart: Kalan limit">
        Limit − güncel borç − gelmemiş taksitler (± banka farkı). Bankadakiyle tutmazsa kartı düzenle → "Bankadaki kullanılabilir limit".
      </Formula>
      <Formula name="Kart: Ekstreden kalan / Kalan asgari">Son ekstrenin ödenmemiş kısmı ve son ödeme gününe kadar en az ödenmesi gereken.</Formula>
      <Formula name="Net durum (Raporlar)">
        Elindeki para + birikim + hedeflerde biriken − kart borçları (gelmemiş taksitler dahil) − kalan taksit ve krediler. Geçen ayın son kaydıyla
        karşılaştırılır, o yüzden ilk ay karşılaştırma görünmez. Hedefe yazdığın para aynı zamanda varlık olarak da kayıtlıysa iki kez sayılır.
      </Formula>
      <Formula name="Yıllık ödeme: ayda ayır">Sıradaki ödemenin tutarı ÷ o aya kalan ay sayısı.</Formula>
      <Formula name="Araçlarım: yıllık toplam">O yıl araca bağlanan bütün giderler, iadeler düşülmüş. Aylık ortalama, yılın geçen ay sayısına bölünür.</Formula>
      <Formula name="Fatura & taksit: bu ay kalan">Bu ay daha ödenecek taksit ve sabit giderler. "Bu ayı öde" dedikçe azalır.</Formula>
    </Section>

    <Section icon={<ListChecks className="w-5 h-5 text-sky-600" />} title="4. Aylık rutin">
      <ul className="space-y-1.5">
        <li>☐ Harcamaları gün içinde gir (ya da SMS'i paylaş).</li>
        <li>☐ Ekstre gelince (bildirim gelir) PDF'i yükle.</li>
        <li>☐ Kart borcunu ödeyince Kartlar → Borç Öde.</li>
        <li>☐ Taksit/kredi/arkadaş kartı ödeyince Fatura & taksit → Bu ayı öde.</li>
        <li>☐ Ay sonunda Raporlar'a bak: geçen aya göre neler arttı, kategori sınırları.</li>
        <li>☐ Kart limitleri bankadakiyle tutmuyorsa kartı düzenle → bankadaki kullanılabilir limit.</li>
      </ul>
    </Section>

    <Section icon={<ListChecks className="w-5 h-5 text-sky-600" />} title="Dokun ve git (kısayollar)">
      <ul className="space-y-1.5">
        <li>• <b>Raporlar'daki kutular (bilgisayarda):</b> Gelir / Gider / Birikim kutusuna dokun → o ayın ilgili işlemleri filtreli açılır.</li>
        <li>• <b>Harcama Dağılımı, Kim ne harcadı, Geçen aya göre:</b> bir kategoriye ya da kişiye dokun → o harcamalar listelenir.</li>
        <li>• <b>Yaklaşan Ödemeler:</b> taksitin yanındaki <b>Öde</b> → bu ay ödendi olarak işlenir; satıra dokun → Kartlar ya da Fatura & taksit açılır.</li>
        <li>• <b>Kredi kartı:</b> arkadaki karta dokun → öne gelir; öndeki karta dokun → detay: borç, limit, asgari, hızlı ödeme (asgari / ekstrenin tamamı / başka tutar), ekstre yükleme, düzenleme ve son harcamalar.</li>
        <li>• <b>Taksit, düzenli gider, işlem satırı:</b> dokun → düzenle.</li>
      </ul>
    </Section>

    <Section icon={<CreditCard className="w-5 h-5 text-sky-600" />} title="5. Kartlar hakkında">
      <p>
        Kredi kartı harcaması iki aşamalıdır: <b>alışveriş</b> (kart borcu artar) ve <b>ödeme</b> (hesaptan para çıkar). Cebim ikisini ayrı
        tutar; böylece “Elinde … var” bankadaki paranı, kart kutusu da kart borcunu gösterir.
      </p>
      <p>
        Ekstre kesim günü gelince güncel borç kendiliğinden "ekstre borcu" olur. Asgari, 100.000 ₺'ye kadar limitli kartlarda %20, üstünde %40'tır
        (ekstrede yazıyorsa ekstredeki kullanılır).
      </p>
    </Section>

    <Section icon={<Landmark className="w-5 h-5 text-sky-600" />} title="6. Fatura ve taksitler">
      <p>
        Arkadaş kartından yapılan taksitleri arkadaşına havaleyle ödüyorsan Fatura & taksit'e taksit olarak ekle (alacaklı: "Arkadaş Kartı").
        Her ay ödeyince "Bu ayı öde"ye bas. Kendi kartının taksitleri buraya değil, kart harcaması olarak girilir.
      </p>
      <p>"Borç kapatma planı" ile her ay fazladan ödersen ne zaman borçsuz kalacağını ve faiz kazancını görürsün.</p>
    </Section>

    <Section icon={<PiggyBank className="w-5 h-5 text-sky-600" />} title="7. Birikim">
      <p>Varlıklar (altın, döviz, TL) güncel alış fiyatıyla değerlenir. Hedefler için birikim işlemi girince hedefin dolar.</p>
    </Section>

    <Section icon={<HelpCircle className="w-5 h-5 text-sky-600" />} title="8. Sık sorulanlar">
      <Formula name="Ödeme yaptım ama 'harcayabileceğin' düşmedi">
        Planlı ödemeydi; para zaten ayrılmıştı. Yalnızca elindeki para düşer.
      </Formula>
      <Formula name="Kart kalan limiti bankadan farklı">Kartı düzenle → "Bankadaki kullanılabilir limit"e bankadaki rakamı yaz; birebir eşitlenir.</Formula>
      <Formula name="Aynı harcama iki kez görünüyor">
        Kart borcunu "Yeni İşlem" ile girdiysen sil ve Kartlar → Borç Öde kullan. Ekstreyi tekrar yüklemek tekrar eklemez.
      </Formula>
      <Formula name="Uygulama kilidi">
        Ayarlar → Uygulama kilidi (bilgisayarda sol menü): 4 haneli şifre koy, telefonun destekliyorsa parmak izi ya da yüzü de aç. Uygulama açılınca ve bir dakikadan uzun ayrılınca sorar.
        Yalnızca o cihazda geçerlidir; telefonu eline alanın bütçeni görmesini önler.
      </Formula>
      <Formula name="Rengi değiştirmek">Telefonda Ayarlar → Renk, bilgisayarda sol menünün altı: lacivert, yeşil ya da mor. Seçim yalnızca o cihazda geçerlidir.</Formula>
      <Formula name="Harcama yanlış karta yazıldı">Harcamalar'da kayda dokun → kartı değiştir; kart borçları kendiliğinden düzelir.</Formula>
      <Formula name="Yeni sürüm gelmedi">Sürüm numarasına dokun (telefonda ana sayfada “Cebim” yazısının yanında, bilgisayarda sol menünün altında): yeni sürüm varsa üstte çıkan şeritte “Güncelle”ye dokun. Kayıtların silinmez.</Formula>
    </Section>
  </div>
);
