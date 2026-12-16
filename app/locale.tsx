'use client'
import {createContext,useContext,useEffect,useState} from 'react'
import {Globe} from 'lucide-react'
const words:Record<string,string>={
'AI illustration':'تصوّر بالذكاء الاصطناعي',
'Property assistant':'مساعد العقارات','Exploring':'أستكشف الخيارات','Within 90 days':'خلال ٩٠ يومًا','Within a year':'خلال سنة',
'3D tower':'برج ثلاثي الأبعاد','3D concept':'نموذج تصوّري','Close':'إغلاق','Drag to rotate · Tap a floor':'اسحب للتدوير · اضغط لاختيار طابق','Floor down':'طابق أدنى','Floor up':'طابق أعلى','Rotate left':'تدوير لليسار','Rotate right':'تدوير لليمين','Pause':'إيقاف مؤقت','Auto rotate':'تدوير تلقائي','Full tower':'البرج بالكامل','Floor close-up':'تقريب الطابق','Previous room':'الغرفة السابقة','Next room':'الغرفة التالية','Guided tour':'جولة تلقائية',
'Investment planner':'حاسبة الاستثمار','Price':'السعر','Mortgage':'التمويل العقاري','Payment plan':'خطة السداد','Rental yield':'العائد الإيجاري',
'Down payment (%)':'الدفعة الأولى (%)','Annual interest (%)':'الفائدة السنوية (%)','Loan term (years)':'مدة القرض بالسنوات','Monthly payment':'الدفعة الشهرية','Down payment':'الدفعة الأولى','Loan amount':'مبلغ القرض','Total interest':'إجمالي الفائدة',
'At booking (%)':'عند الحجز (%)','During construction (%)':'أثناء الإنشاء (%)','Monthly instalments':'عدد الأقساط الشهرية','Monthly instalment':'القسط الشهري','At booking':'عند الحجز','During construction':'أثناء الإنشاء','At handover':'عند التسليم',
'Annual rent (AED)':'الإيجار السنوي بالدرهم','Annual expenses (AED)':'المصاريف السنوية بالدرهم','Vacancy (%)':'الشغور (%)','Gross yield':'العائد الإجمالي','Net yield':'صافي العائد','Annual net income':'صافي الدخل السنوي','Annual cash flow':'التدفق النقدي السنوي',
'Minimum bedrooms':'الحد الأدنى لغرف النوم','Budget (AED)':'الميزانية بالدرهم','Matches':'وحدات مناسبة','Report':'تقرير','Reset assumptions':'إعادة ضبط القيم','Illustrative estimates only.':'تقديرات توضيحية فقط.',
'Available homes within budget, sorted by favourites, area and lowest price.':'وحدات متاحة ضمن الميزانية مرتبة حسب المفضلة ثم المساحة ثم أقل سعر.',
'Fixed rate, principal and interest only. Fees, insurance and taxes excluded.':'فائدة ثابتة تشمل الدفعات أصل الدين والفائدة فقط دون رسوم أو تأمين أو ضرائب.',
'Separate example with equal monthly instalments and no interest. No developer offer.':'مثال مستقل بأقساط شهرية متساوية دون فوائد وليس عرضًا من المطور.',
'Yield uses purchase price. Net income deducts vacancy and expenses before finance. Cash flow also deducts mortgage payments.':'يُحسب العائد على سعر الشراء. يُخصم الشغور والمصروفات من الدخل، وتُخصم أقساط القرض أيضًا لحساب التدفق النقدي.',
'Combined payments cannot exceed 100%.':'لا يمكن أن يتجاوز مجموع الدفعات ١٠٠٪.','Check mortgage inputs.':'راجع بيانات التمويل العقاري.','Check the input ranges.':'راجع نطاق القيم المدخلة.',
'Add to calendar':'إضافة إلى التقويم','Reschedule':'تغيير الموعد','Request new time':'طلب موعد جديد','Refresh bookings':'تحديث الحجوزات',
'A new time replaces this slot and needs staff confirmation.':'الموعد الجديد يحل محل الموعد الحالي ويتطلب تأكيد الفريق.',
'The visit or slot has changed. Check availability or refresh your bookings.':'تغيّر الحجز أو الوقت المتاح. تحقق من المواعيد أو حدّث حجوزاتك.',
'Residences':'الوحدات','Amenities':'المرافق','Location':'الموقع','Gallery':'الصور','Saved':'المحفوظات','Save':'حفظ','Sign in':'دخول','Account':'حسابي','Book a tour':'احجز زيارة','Dubai Marina, UAE':'دبي مارينا، الإمارات','Dubai Marina':'دبي مارينا','Explore floors':'استكشف الطوابق','Front view':'الواجهة الأمامية','Floor':'الطابق','View residence':'عرض الوحدة','Reserved':'محجوزة','Available':'متاحة','Studio':'استوديو','1 bedroom':'غرفة نوم','2 bedrooms':'غرفتا نوم','3 bedrooms':'٣ غرف نوم','4 bedrooms':'٤ غرف نوم','bath':'حمام','baths':'حمامات','sq ft':'قدم²','Penthouse':'بنتهاوس','Cove Studio':'استوديو كوف','Marina Suite':'جناح مارينا','Bay Residence':'شقة الخليج','Sky Residence':'شقة سكاي','Back to tower':'العودة للبرج','Back to floor plan':'العودة للمخطط','Compare saved':'مقارنة المحفوظات','Brochure PDF':'كتيب PDF','Room tours':'جولات الغرف','Request floor plan':'طلب المخطط','Floor plan':'مخطط الوحدة','Private tour':'زيارة خاصة','Request private tour':'طلب زيارة خاصة','360° view':'جولة ٣٦٠°','Primary bath':'الحمام الرئيسي','Primary bedroom':'غرفة النوم الرئيسية','Living & kitchen':'المعيشة والمطبخ','Living & dining':'المعيشة والطعام','Grand salon':'الصالة الكبرى','Sleeping area':'ركن النوم','Bathroom':'الحمام','Bedroom':'غرفة النوم','Day':'نهار','Sunset':'الغروب','Night':'ليل','Corner view':'من الزاوية','Menu':'القائمة','Saved residences':'الوحدات المحفوظة','All residences':'كل الوحدات','Any budget':'أي ميزانية','Reset filters':'إعادة ضبط','Available only':'المتاح فقط','Up to':'حتى','Sample pricing and availability':'أسعار وتوافر تجريبيان','of':'من','floors':'طابقًا','No matching floors. Try a higher budget or reset the filters.':'لا توجد نتائج. جرّب ميزانية أعلى أو أعد ضبط الفلاتر.',
'Browse residences':'تصفح الوحدات','View floor':'عرض الطابق','Use the heart beside a residence to save it here.':'اضغط على القلب بجانب الوحدة لحفظها هنا.','Select a saved floor to see its details.':'اختر طابقًا محفوظًا لعرض تفاصيله.','Saved in this browser.':'محفوظة في هذا المتصفح.','Synced with your account.':'تمت المزامنة مع حسابك.','Choose up to three floors to compare.':'اختر حتى ثلاثة طوابق للمقارنة.','Browser storage unavailable. Saved for this visit only.':'الحفظ متاح لهذه الزيارة فقط.',
'Infinity pool':'المسبح اللامتناهي','Fitness studio':'النادي الرياضي','Spa':'المنتجع الصحي','Residents’ lounge':'صالة السكان','Private cinema':'السينما الخاصة','Watch the sun set over the marina from the rooftop pool.':'شاهد غروب الشمس من مسبح السطح.','Cardio machines and free weights overlook the waterfront.':'تمارين اللياقة والأوزان بإطلالة على الواجهة البحرية.','A quiet plunge pool framed by limestone arches.':'مسبح هادئ بين أقواس الحجر الجيري.','Read by the windows or meet friends above the marina.':'اقرأ قرب النوافذ أو التقِ بأصدقائك فوق المرسى.','Settle into a reclining seat for a private screening.':'استمتع بعرض خاص في مقعد مريح.',
'Starting point':'نقطة البداية','Open pin in Google Maps':'عرض الموقع على خرائط جوجل','Travel distance & directions to':'المسافة والاتجاهات إلى','Union Tower is a concept. Distances are straight-line estimates from the illustrative pin.':'برج يونيون مشروع تصوري. المسافات تقديرية بخط مستقيم من الموقع الافتراضي.','Union Tower':'برج يونيون','Dubai Marina Mall':'دبي مارينا مول','DMCC Metro':'مترو مركز دبي للسلع المتعددة','Ain Dubai':'عين دبي','km':'كم',
'Full name':'الاسم الكامل','Email address':'البريد الإلكتروني','Password':'كلمة المرور','Create account':'إنشاء حساب','Sign out':'تسجيل الخروج','Signed in as':'تم تسجيل الدخول باسم','Already registered? Sign in':'لديك حساب؟ تسجيل الدخول','Create an account':'إنشاء حساب جديد','Checking session…':'جارٍ التحقق من الحساب…','Please wait…':'يرجى الانتظار…','Unable to reach Neon Auth. Please try again.':'تعذر الاتصال بالخدمة. حاول مرة أخرى.','My enquiries':'طلباتي','Updating…':'جارٍ التحديث…','Sync failed. Retry':'تعذرت المزامنة. أعد المحاولة','No account enquiries yet.':'لا توجد طلبات مسجلة في حسابك.','Viewing date':'تاريخ الزيارة','Dubai time':'توقيت دبي','Select time':'اختر الوقت','No slots':'لا توجد مواعيد','Confirm cancellation':'تأكيد الإلغاء','Keep':'الاحتفاظ','Cancel visit':'إلغاء الزيارة','Requested':'قيد الطلب','Confirmed':'مؤكد','Cancelled':'ملغى','Completed':'مكتمل','Viewing requests are subject to confirmation.':'طلبات الزيارة بانتظار التأكيد.','Availability will be checked on submission.':'سيتم التحقق من التوافر عند الإرسال.','Sending':'جارٍ الإرسال','Thank you. Your request has been received.':'شكرًا لك. استلمنا طلبك.','Unable to save. Please try again.':'تعذر الحفظ. حاول مرة أخرى.','Choose another time.':'اختر وقتًا آخر.','Preview only. Requests are disabled until the database is connected.':'وضع المعاينة. الطلبات غير متاحة حاليًا.','WhatsApp enquiry':'استفسر عبر واتساب','Drag to look around':'اسحب لاستكشاف الغرفة','Loading panorama…':'جارٍ تحميل الجولة…','Panorama unavailable':'الجولة غير متاحة','Preferences':'التفضيلات','Display currency':'عملة العرض','Illustrative rates only. Prices are based in AED.':'أسعار الصرف تقريبية فقط. الأسعار الأصلية بالدرهم الإماراتي.','Language':'اللغة','Sign in to track new requests.':'سجّل الدخول لمتابعة طلباتك الجديدة.'
}
const rates={AED:1,USD:.2723,EUR:.25,INR:23}
type Currency=keyof typeof rates
const Locale=createContext({ar:false,t:(s:string)=>s,money:(n:number)=>String(n),currency:'AED',change:(ar:boolean,currency:string)=>{}})
export const useLocale=()=>useContext(Locale)
export function LocaleProvider({children}:{children:React.ReactNode}){
  const [ar,setAr]=useState(false)
  const [currency,setCurrency]=useState<Currency>('AED')
  function change(arabic:boolean,code:string){
    if(!Object.hasOwn(rates,code))return
    setCurrency(code as Currency);setAr(arabic)
    document.documentElement.lang=arabic?'ar':'en'
    try{localStorage.setItem('union.locale',JSON.stringify([arabic,code]))}catch{}
  }
  useEffect(()=>{try{const [lang,code]=JSON.parse(localStorage.getItem('union.locale')||'[]');if(code)change(lang===true,code)}catch{}},[])
  function t(s:string):string{
    if(!ar)return s
    const room=s.match(/^(Bedroom|Bathroom) (\d)$/)
    return words[s]||(room?words[room[1]]+' '+room[2]:s)
  }
  const money=(n:number)=>currency+' '+Math.round(n*rates[currency]).toLocaleString('en-US')
  return <Locale.Provider value={{ar,t,money,currency,change}}>{children}</Locale.Provider>
}
export function Preferences(){
  const {ar,t,currency,change}=useLocale()
  return <div className="prefs">
    <label>{t('Language')}<select value={ar?'ar':'en'} onChange={e=>change(e.target.value==='ar',currency)}><option value="en">English</option><option value="ar">العربية</option></select></label>
    <label>{t('Display currency')}<select value={currency} onChange={e=>change(ar,e.target.value)}>{Object.keys(rates).map(k=><option key={k}>{k}</option>)}</select></label>
    <p>{t('Illustrative rates only. Prices are based in AED.')}</p>
  </div>
}
export function LocaleButton({open}:{open:()=>void}){
  const {t,currency}=useLocale()
  return <button className="localeButton" aria-label={t('Preferences')} onClick={open} title={t('Preferences')}><Globe/><bdi>{currency}</bdi></button>
}
