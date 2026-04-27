'use client';

export default function HomePage() {
  return (
    <div dir="rtl" className="min-h-screen bg-white font-sans">
      {/* Sticky Header */}
      <header className="sticky top-0 z-50 bg-white border-b border-gray-200 shadow-sm">
        <div className="max-w-7xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="text-2xl font-bold tracking-tight text-gray-900">מתת ניסיון</div>
          <nav className="hidden md:flex gap-6 text-sm font-medium text-gray-700">
            <a href="#" className="hover:text-black transition-colors">דף הבית</a>
            <a href="#" className="hover:text-black transition-colors">קולקציות</a>
            <a href="#" className="hover:text-black transition-colors">מבצעים</a>
            <a href="#" className="hover:text-black transition-colors">אודות</a>
            <a href="#" className="hover:text-black transition-colors">צור קשר</a>
          </nav>
          <div className="flex items-center gap-3">
            <button aria-label="עגלת קניות" className="relative p-2 text-gray-700 hover:text-black transition-colors">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M3 3h2l.4 2M7 13h10l4-8H5.4M7 13L5.4 5M7 13l-2 9m12-9l2 9m-9-4h4" />
              </svg>
              <span className="absolute top-0 right-0 bg-rose-500 text-white text-xs rounded-full w-4 h-4 flex items-center justify-center">3</span>
            </button>
            <button className="md:hidden p-2 text-gray-700" aria-label="תפריט">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-6 h-6" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.8}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      <main>
        {/* SECTION: featured-collection */}
        <section className="py-14 bg-gray-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">קולקציה מומלצת</h2>
              <p className="text-gray-500 text-base max-w-xl mx-auto">בחרנו עבורכם את הפריטים הטרנדיים ביותר לעונה הקרובה. איכות ועיצוב בכל מוצר.</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 md:gap-6">
              {[
                { name: 'שמלת ערב אלגנטית', price: '₪299', badge: 'חדש' },
                { name: 'תיק עור איטלקי', price: '₪450', badge: 'בסטוק' },
                { name: 'צעיף משי מעוצב', price: '₪189', badge: 'מבצע' },
                { name: 'נעלי עקב קלאסיות', price: '₪379', badge: 'חדש' },
                { name: 'חליפת פנטי מודרנית', price: '₪520', badge: 'בסטוק' },
                { name: 'עגילי זהב עדינים', price: '₪220', badge: 'מבצע' },
                { name: 'קרדיגן בוהו שיק', price: '₪249', badge: 'חדש' },
                { name: 'חגורת עור שחורה', price: '₪160', badge: 'בסטוק' },
              ].map((item, i) => (
                <article key={i} className="bg-white rounded-2xl overflow-hidden shadow-sm hover:shadow-md transition-shadow group cursor-pointer">
                  <div className="relative overflow-hidden">
                    <img
                      src={`https://picsum.photos/seed/product${i + 10}/400/500`}
                      alt={item.name}
                      width={400}
                      height={500}
                      className="w-full h-48 md:h-64 object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                    <span className="absolute top-3 right-3 bg-rose-500 text-white text-xs font-semibold px-2 py-1 rounded-full">{item.badge}</span>
                  </div>
                  <div className="p-3 md:p-4">
                    <h3 className="text-sm md:text-base font-semibold text-gray-800 mb-1 truncate">{item.name}</h3>
                    <div className="flex items-center justify-between">
                      <span className="text-rose-600 font-bold text-sm md:text-base">{item.price}</span>
                      <button className="text-xs bg-gray-900 text-white px-3 py-1.5 rounded-full hover:bg-gray-700 transition-colors">הוסף</button>
                    </div>
                  </div>
                </article>
              ))}
            </div>
            <div className="text-center mt-10">
              <a href="#" className="inline-block bg-gray-900 text-white text-sm font-semibold px-8 py-3 rounded-full hover:bg-gray-700 transition-colors">לכל הקולקציה</a>
            </div>
          </div>
        </section>

        {/* SECTION: instagram grid */}
        <section className="py-14 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-2">עקבו אחרינו באינסטגרם</h2>
              <p className="text-gray-500 text-base">@matat_nision | השראה לסטייל יומיומי</p>
            </div>
            <div className="grid grid-cols-3 md:grid-cols-6 gap-2 md:gap-3">
              {Array.from({ length: 12 }).map((_, i) => (
                <a key={i} href="#" aria-label={`פוסט אינסטגרם ${i + 1}`} className="relative overflow-hidden rounded-xl group block aspect-square">
                  <img
                    src={`https://picsum.photos/seed/insta${i + 20}/300/300`}
                    alt={`תמונה מאינסטגרם ${i + 1}`}
                    width={300}
                    height={300}
                    className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                  />
                  <div className="absolute inset-0 bg-black/30 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                    <svg xmlns="http://www.w3.org/2000/svg" className="w-8 h-8 text-white" fill="currentColor" viewBox="0 0 24 24">
                      <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                    </svg>
                  </div>
                </a>
              ))}
            </div>
            <div className="text-center mt-8">
              <a href="#" className="inline-flex items-center gap-2 border border-gray-300 text-gray-700 text-sm font-medium px-6 py-2.5 rounded-full hover:bg-gray-50 transition-colors">
                לפרופיל האינסטגרם שלנו
              </a>
            </div>
          </div>
        </section>

        {/* SECTION: slideshow */}
        <section className="relative overflow-hidden bg-gray-900">
          <div className="relative w-full h-[60vh] md:h-[85vh]">
            <img
              src="https://picsum.photos/seed/hero1/1400/800"
              alt="קולקציית קיץ חדשה"
              width={1400}
              height={800}
              className="w-full h-full object-cover opacity-70"
            />
            <div className="absolute inset-0 flex flex-col items-center justify-center text-center text-white px-4">
              <span className="text-sm font-medium tracking-widest uppercase text-rose-300 mb-4">קולקציית קיץ 2024</span>
              <h1 className="text-4xl md:text-6xl font-bold leading-tight mb-4 drop-shadow-lg">סטייל שמדבר<br />בשבילך</h1>
              <p className="text-base md:text-xl text-gray-200 max-w-lg mb-8">גלי את הקולקציה החדשה שלנו — עיצובים בלעדיים שמשלבים אלגנטיות עם נוחות יומיומית.</p>
              <div className="flex flex-col sm:flex-row gap-3">
                <a href="#" className="bg-white text-gray-900 font-semibold text-sm px-8 py-3 rounded-full hover:bg-gray-100 transition-colors">לקנייה עכשיו</a>
                <a href="#" className="border border-white text-white font-semibold text-sm px-8 py-3 rounded-full hover:bg-white/10 transition-colors">גלי עוד</a>
              </div>
            </div>
            {/* Slide indicators */}
            <div className="absolute bottom-6 left-1/2 -translate-x-1/2 flex gap-2">
              {[0, 1, 2].map((i) => (
                <button key={i} aria-label={`שקופית ${i + 1}`} className={`w-2.5 h-2.5 rounded-full transition-all ${i === 0 ? 'bg-white scale-125' : 'bg-white/50'}`} />
              ))}
            </div>
            {/* Arrows */}
            <button aria-label="הקודם" className="absolute right-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 text-white rounded-full p-3 transition-colors backdrop-blur-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M9 5l7 7-7 7" />
              </svg>
            </button>
            <button aria-label="הבא" className="absolute left-4 top-1/2 -translate-y-1/2 bg-white/20 hover:bg-white/40 text-white rounded-full p-3 transition-colors backdrop-blur-sm">
              <svg xmlns="http://www.w3.org/2000/svg" className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                <path strokeLinecap="round" strokeLinejoin="round" d="M15 19l-7-7 7-7" />
              </svg>
            </button>
          </div>
        </section>

        {/* SECTION: image-banner */}
        <section className="py-14 bg-rose-50">
          <div className="max-w-7xl mx-auto px-4">
            <div className="flex flex-col md:flex-row gap-6 items-stretch">
              {/* Main large banner */}
              <div className="relative rounded-3xl overflow-hidden flex-1 min-h-[320px] md:min-h-[440px] group cursor-pointer">
                <img
                  src="https://picsum.photos/seed/banner1/800/600"
                  alt="מבצע שמלות קיץ"
                  width={800}
                  height={600}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/10 to-transparent" />
                <div className="absolute bottom-0 right-0 p-6 md:p-8 text-white">
                  <span className="text-rose-300 text-sm font-medium block mb-1">מבצע מיוחד</span>
                  <h2 className="text-2xl md:text-3xl font-bold mb-2">שמלות קיץ<br />עד 40% הנחה</h2>
                  <a href="#" className="inline-block bg-white text-gray-900 text-sm font-semibold px-6 py-2 rounded-full hover:bg-rose-100 transition-colors mt-2">לקנייה</a>
                </div>
              </div>
              {/* Two stacked smaller banners */}
              <div className="flex flex-col gap-6 flex-1">
                <div className="relative rounded-3xl overflow-hidden min-h-[200px] md:min-h-[210px] group cursor-pointer">
                  <img
                    src="https://picsum.photos/seed/banner2/600/400"
                    alt="אקססוריז חדשים"
                    width={600}
                    height={400}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                  <div className="absolute bottom-0 right-0 p-5 text-white">
                    <span className="text-yellow-300 text-xs font-medium block mb-1">חדש בחנות</span>
                    <h3 className="text-xl font-bold mb-1">אקססוריז מעוצבים</h3>
                    <a href="#" className="inline-block bg-white text-gray-900 text-xs font-semibold px-4 py-1.5 rounded-full hover:bg-yellow-100 transition-colors mt-1">גלי עכשיו</a>
                  </div>
                </div>
                <div className="relative rounded-3xl overflow-hidden min-h-[200px] md:min-h-[210px] group cursor-pointer">
                  <img
                    src="https://picsum.photos/seed/banner3/600/400"
                    alt="ניוזלטר הנחה"
                    width={600}
                    height={400}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/55 to-transparent" />
                  <div className="absolute bottom-0 right-0 p-5 text-white">
                    <span className="text-green-300 text-xs font-medium block mb-1">הצטרפי לניוזלטר</span>
                    <h3 className="text-xl font-bold mb-1">10% הנחה לרשומות חדשות</h3>
                    <a href="#" className="inline-block bg-white text-gray-900 text-xs font-semibold px-4 py-1.5 rounded-full hover:bg-green-100 transition-colors mt-1">הרשמי</a>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION: collection-list */}
        <section className="py-14 bg-white">
          <div className="max-w-7xl mx-auto px-4">
            <div className="text-center mb-10">
              <h2 className="text-3xl md:text-4xl font-bold text-gray-900 mb-3">קטגוריות הקניות</h2>
              <p className="text-gray-500 text-base max-w-md mx-auto">מצאי את הקולקציה שמתאימה לך — לכל סגנון ולכל אירוע</p>
            </div>
            <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4 md:gap-5">
              {[
                { label: 'שמלות', emoji: '👗', bg: 'bg-pink-50', border: 'border-pink-200' },
                { label: 'תיקים', emoji: '👜', bg: 'bg-amber-50', border: 'border-amber-200' },
                { label: 'נעליים', emoji: '👠', bg: 'bg-purple-50', border: 'border-purple-200' },
                { label: 'תכשיטים', emoji: '💍', bg: 'bg-yellow-50', border: 'border-yellow-200' },
                { label: 'אקססוריז', emoji: '🧣', bg: 'bg-rose-50', border: 'border-rose-200' },
              ].map((cat, i) => (
                <a key={i} href="#" className={`${cat.bg} border ${cat.border} rounded-2xl p-5 flex flex-col items-center gap-3 hover:shadow-md transition-all group`}>
                  <div className="text-4xl">{cat.emoji}</div>
                  <span className="font-semibold text-gray-800 text-sm md:text-base">{cat.label}</span>
                </a>
              ))}
            </div>
            <div className="mt-12 grid grid-cols-1 md:grid-cols-3 gap-6">
              {[
                { title: 'סטייל יומיומי', desc: 'לבושי נוחות לכל יום', count: '48 פריטים', seed: 'col1' },
                { title: 'ערב ואירועים', desc: 'להפוך כל ערב לבלתי נשכח', count: '32 פריטים', seed: 'col2' },
                { title: 'ספורט ופנאי', desc: 'לאקטיב לייף סטייל שלך', count: '27 פריטים', seed: 'col3' },
              ].map((col, i) => (
                <a key={i} href="#" className="relative rounded-2xl overflow-hidden group cursor-pointer block min-h-[260px]">
                  <img
                    src={`https://picsum.photos/seed/${col.seed}/600/400`}
                    alt={col.title}
                    width={600}
                    height={400}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-400 min-h-[260px]"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" />
                  <div className="absolute bottom-0 right-0 p-5 text-white">
                    <h3 className="text-xl font-bold">{col.title}</h3>
                    <p className="text-sm text-gray-300 mb-1">{col.desc}</p>
                    <span className="text-xs text-rose-300 font-medium">{col.count}</span>
                  </div>
                </a>
              ))}
            </div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="bg-gray-900 text-gray-300 pt-14 pb-6">
        <div className="max-w-7xl mx-auto px-4 grid grid-cols-1 md:grid-cols-4 gap-10 mb-10">
          <div>
            <div className="text-white text-2xl font-bold mb-3">מתת ניסיון</div>
            <p className="text-sm text-gray-400 leading-relaxed">חנות אופנה מובילה המתמחה בעיצובים בלעדיים ואיכות ללא פשרות. מאז 2018.</p>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">ניווט מהיר</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:text-white transition-colors">דף הבית</a></li>
              <li><a href="#" className="hover:text-white transition-colors">קולקציות</a></li>
              <li><a href="#" className="hover:text-white transition-colors">מבצעים</a></li>
              <li><a href="#" className="hover:text-white transition-colors">אודות</a></li>
              <li><a href="#" className="hover:text-white transition-colors">צור קשר</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">שירות לקוחות</h4>
            <ul className="space-y-2 text-sm">
              <li><a href="#" className="hover:text-white transition-colors">מדיניות החזרות</a></li>
              <li><a href="#" className="hover:text-white transition-colors">מדיניות משלוחים</a></li>
              <li><a href="#" className="hover:text-white transition-colors">שאלות נפוצות</a></li>
              <li><a href="#" className="hover:text-white transition-colors">מדיניות פרטיות</a></li>
            </ul>
          </div>
          <div>
            <h4 className="text-white font-semibold mb-4">צור קשר</h4>
            <ul className="space-y-2 text-sm text-gray-400">
              <li>📍 רחוב הבוטיק 14, תל אביב</li>
              <li>📞 03-1234567</li>
              <li>✉️ info@matat.co.il</li>
              <li>🕐 א׳–ה׳: 09:00–18:00</li>
            </ul>
            <div className="flex gap-3 mt-4">
              <a href="#" aria-label="אינסטגרם" className="bg-gray-700 hover:bg-rose-600 w-9 h-9 rounded-full flex items-center justify-center transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z"/>
                </svg>
              </a>
              <a href="#" aria-label="פייסבוק" className="bg-gray-700 hover:bg-blue-600 w-9 h-9 rounded-full flex items-center justify-center transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>
                </svg>
              </a>
              <a href="#" aria-label="טיקטוק" className="bg-gray-700 hover:bg-gray-500 w-9 h-9 rounded-full flex items-center justify-center transition-colors">
                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4 text-white" fill="currentColor" viewBox="0 0 24 24">
                  <path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.57-.26-1.1-.59-1.62-.93-.01 2.92.01 5.84-.02 8.75-.08 1.4-.54 2.79-1.35 3.94-1.31 1.92-3.58 3.17-5.91 3.21-1.43.08-2.86-.31-4.08-1.03-2.02-1.19-3.44-3.37-3.65-5.71-.02-.5-.03-1-.01-1.49.18-1.9 1.12-3.72 2.58-4.96 1.66-1.44 3.98-2.13 6.15-1.72.02 1.48-.04 2.96-.04 4.44-.99-.32-2.15-.23-3.02.37-.63.41-1.11 1.04-1.36 1.75-.21.51-.15 1.07-.14 1.61.24 1.64 1.82 3.02 3.5 2.87 1.12-.01 2.19-.66 2.77-1.61.19-.33.4-.67.41-1.06.1-1.79.06-3.57.07-5.36.01-4.03-.01-8.05.02-12.07z"/>
                </svg>
              </a>
            </div>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-4 pt-6 border-t border-gray-700 flex flex-col md:flex-row items-center justify-between gap-2 text-xs text-gray-500">
          <p>© 2024 מתת ניסיון. כל הזכויות שמורות.</p>
          <p>עוצב ופותח עם ❤️ בישראל</p>
        </div>
      </footer>
    </div>
  );
}