var meds=JSON.parse(localStorage.getItem('pro2_dawai')||'[]');
var doseHistory=JSON.parse(localStorage.getItem('pro2_history')||'[]');
var doctor=JSON.parse(localStorage.getItem('pro2_doctor')||'null');
var patients=JSON.parse(localStorage.getItem('pro2_patients')||'[]');
var appointments=JSON.parse(localStorage.getItem('pro2_appointments')||'[]');
var healthHistory=JSON.parse(localStorage.getItem('pro2_health_history')||'[]');
var ringing=null;var ringTimeout=null;var wakeLock=null;var audioContext=null;var deferredPrompt=null;
var activeMedicine=null;
var activeAppointment=null;
var LOW_STOCK_THRESHOLD=5;
var medicineAlertQueue=[];

function medicineIdentity(m,index){
  if(m&&m.id)return m.id;
  if(m){
    m.id='medicine-'+(m.start||('legacy-'+encodeURIComponent(m.pnum||m.pn||'patient')+'-'+encodeURIComponent(m.med||'medicine')))+'-'+(typeof index==='number'?index:0);
  }
  return m&&m.id;
}
function localDateKey(date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,'0'),String(date.getDate()).padStart(2,'0')].join('-');
}
function doseOccurrenceKey(m,date,time){
  return 'dose:'+medicineIdentity(m)+':'+date+':'+time;
}
meds.forEach(function(m,index){medicineIdentity(m,index);m.alerted=m.alerted||{};});
try{localStorage.setItem('pro2_dawai',JSON.stringify(meds));}catch(_error){}

var texts={
  roman:{alert:'DAWAI KA TIME HO GAYA!',taken:'✅ KHA LI - BAND KARO',wa:'📱 WHATSAPP PE SMS BHEJO →',call:'📞 DOCTOR KO DIRECT CALL KARO',waDoc:'💬 DOCTOR KO WHATSAPP KARO',clear:'🗑️ Sab Saaf Karo'},
  en:{alert:"IT'S MEDICINE TIME!",taken:'✅ TAKEN - STOP ALARM',wa:'📱 SEND WHATSAPP SMS →',call:'📞 CALL DOCTOR DIRECTLY',waDoc:'💬 WHATSAPP DOCTOR',clear:'🗑️ Clear All'},
  ur:{alert:'دوائی کا ٹائم ہو گیا!',taken:'✅ کھا لی - الارم بند کرو',wa:'📱 واٹس ایپ پر ایس ایم ایس بھیجو →',call:'📞 ڈاکٹر کو ڈائریکٹ کال کرو',waDoc:'💬 ڈاکٹر کو واٹس ایپ کرو',clear:'🗑️ سب صاف کرو'},
  ar:{alert:'حان وقت الدواء!',taken:'✅ تم تناول الدواء - إيقاف المنبه',wa:'📱 إرسال عبر واتساب →',call:'📞 الاتصال بالطبيب مباشرة',waDoc:'💬 مراسلة الطبيب عبر واتساب',clear:'🗑️ مسح الكل'},
  zh:{alert:'该吃药了！',taken:'✅ 已服用 - 关闭提醒',wa:'📱 通过 WhatsApp 发送 →',call:'📞 直接致电医生',waDoc:'💬 在 WhatsApp 上联系医生',clear:'🗑️ 全部清除'},
  tr:{alert:'İLAÇ SAATİ GELDİ!',taken:'✅ İÇTİM - ALARMI KAPAT',wa:'📱 WHATSAPP İLE GÖNDER →',call:'📞 DOKTORU ARAMA',waDoc:'💬 DOKTORU WHATSAPP İLE YAZ',clear:'🗑️ TÜMÜNÜ TEMİZLE'},
  es:{alert:'¡ES HORA DE TOMAR EL MEDICAMENTO!',taken:'✅ TOMADO - DETENER ALARMA',wa:'📱 ENVIAR POR WHATSAPP →',call:'📞 LLAMAR AL DOCTOR',waDoc:'💬 ESCRIBIR AL DOCTOR POR WHATSAPP',clear:'🗑️ BORRAR TODO'},
  ms:{alert:'MASA UNTUK MAKAN UBAT!',taken:'✅ SUDAH MAKAN - MATIKAN ALARM',wa:'📱 HANTAR MELALUI WHATSAPP →',call:'📞 HUBUNGI DOKTOR',waDoc:'💬 WHATSAPP DOKTOR',clear:'🗑️ PADAM SEMUA'},
  hi:{alert:'दवा लेने का समय हो गया!',taken:'✅ दवा ले ली - अलार्म बंद करें',wa:'📱 व्हाट्सएप पर भेजें →',call:'📞 डॉक्टर को कॉल करें',waDoc:'💬 डॉक्टर को व्हाट्सएप करें',clear:'🗑️ सब साफ करें'},
  it:{alert:'È ORA DELLA MEDICINA!',taken:'✅ PRESA - FERMA ALLARME',wa:'📱 INVIA SU WHATSAPP →',call:'📞 CHIAMA IL MEDICO',waDoc:'💬 SCRIVI AL MEDICO SU WHATSAPP',clear:'🗑️ CANCELLA TUTTO'},
  ja:{alert:'お薬の時間です！',taken:'✅服用済み - アラーム停止',wa:'📱 WhatsAppで送信 →',call:'📞 医師に電話',waDoc:'💬 医師にWhatsAppで連絡',clear:'🗑️ すべて削除'},
  fr:{alert:'IL EST TEMPS DE PRENDRE LE MÉDICAMENT !',taken:'✅ PRIS - ARRÊTER L’ALARME',wa:'📱 ENVOYER PAR WHATSAPP →',call:'📞 APPELER LE MÉDECIN',waDoc:'💬 CONTACTER LE MÉDECIN SUR WHATSAPP',clear:'🗑️ TOUT EFFACER'}
};
var uiText={
  roman:{title:'💊 My Parents',sub:'Patient • Doctor • Dawai • Alarm - Sab Ek Jagah',h1:'1. Patient + Doctor',h2:'2. Dawai Ki Puri Detail',times:'Din Me Kitni Baar Khani Hai?',pname:'Parent Ka Naam - Misaal: Ami',pnum:'Parent WhatsApp No - 03001234567',dname:'Doctor Ka Naam - Dr. Ahmed',dnum:'Doctor Ka Number - 03009876543',saveDoc:'💾 Doctor Save Karo',med:'Dawai Ka Naam - Misaal: Insulin',qty:'Total Kitni Hai? - Misaal: 30',days:'Kitne Din Ki? - Misaal: 10',dose:'Kitni Khani? - 1 Goli / 1 Injection',pres:'📸 Prescription Ki Photo - Camera Se Lo',saveMed:'➕ Dawai Save Karo - Reminder Set Karo',note:'Number 03 se likho. Country upar se select karo, WhatsApp sahi number banayega.',notify:'🔔 Notification ON',test:'🔊 TEST ALARM',install:'⬇ INSTALL APP',none:'Abhi koi dawai nahi'},
  en:{title:'💊 My Parents',sub:'Patient • Doctor • Medicine • Alarm',h1:'1. Patient + Doctor',h2:'2. Medicine Details',times:'How Many Times A Day?',pname:'Parent Name - e.g. Mom',pnum:'Parent WhatsApp No - 03001234567',dname:'Doctor Name - Dr. Ahmed',dnum:'Doctor Number - 03009876543',saveDoc:'💾 Save Doctor',med:'Medicine Name - e.g. Insulin',qty:'Total Quantity - e.g. 30',days:'For How Many Days? - 10',dose:'How Much? - 1 Tablet / 1 Injection',pres:'📸 Prescription Photo - Take with Camera',saveMed:'➕ Save Medicine - Set Reminder',note:'Enter a local number. Select the country above for a correct WhatsApp number.',notify:'🔔 Turn ON Notifications',test:'🔊 TEST ALARM',install:'⬇ INSTALL APP',none:'No medicine added yet'},
  ur:{title:'💊 My Parents',sub:'والدین • ڈاکٹر • دوائی • الارم',h1:'1. والدین + ڈاکٹر',h2:'2. دوائی کی تفصیل',times:'دن میں کتنی بار کھانی ہے؟',pname:'والد/والدہ کا نام',pnum:'والدین کا واٹس ایپ نمبر',dname:'ڈاکٹر کا نام',dnum:'ڈاکٹر کا نمبر',saveDoc:'💾 ڈاکٹر محفوظ کریں',med:'دوائی کا نام - مثال: انسولین',qty:'کل کتنی ہے؟ - 30',days:'کتنے دن کی؟ - 10',dose:'کتنی کھانی؟ - 1 گولی / 1 انجیکشن',pres:'📸 نسخے کی تصویر',saveMed:'➕ دوائی محفوظ کریں - الارم آن',note:'نمبر لوکل فارمیٹ میں لکھیں اور اوپر ملک منتخب کریں۔',notify:'🔔 نوٹیفکیشن آن کریں',test:'🔊 ٹیسٹ الارم',install:'⬇ ایپ انسٹال کریں',none:'ابھی کوئی دوائی شامل نہیں'},
  ar:{title:'💊 My Parents',sub:'الوالدان • الطبيب • الدواء • المنبه',h1:'1. الوالدين والطبيب',h2:'2. تفاصيل الدواء',times:'كم مرة في اليوم؟',pname:'اسم الوالد أو الوالدة',pnum:'رقم واتساب الوالدين',dname:'اسم الطبيب',dnum:'رقم الطبيب',saveDoc:'💾 حفظ الطبيب',med:'اسم الدواء - مثال: إنسولين',qty:'الكمية الإجمالية - 30',days:'لمدة كم يوم؟ - 10',dose:'الجرعة؟ - قرص واحد / حقنة',pres:'📸 صورة الوصفة',saveMed:'➕ حفظ الدواء - تشغيل المنبه',note:'أدخل الرقم المحلي واختر الدولة أعلاه لتكوين رقم واتساب صحيح.',notify:'🔔 تشغيل الإشعارات',test:'🔊 اختبار المنبه',install:'⬇ تثبيت التطبيق',none:'لم تتم إضافة دواء بعد'},
  zh:{title:'💊 My Parents',sub:'父母 • 医生 • 药物 • 提醒',h1:'1. 父母与医生',h2:'2. 药物详情',times:'每天服用几次？',pname:'父母姓名',pnum:'父母 WhatsApp 号码',dname:'医生姓名',dnum:'医生号码',saveDoc:'💾 保存医生',med:'药物名称 - 例如：胰岛素',qty:'药物总量 - 例如：30',days:'服用几天？ - 10',dose:'剂量 - 1片 / 1针',pres:'📸 处方照片',saveMed:'➕ 保存药物 - 开启提醒',note:'请输入本地号码，并在上方选择国家以生成正确的 WhatsApp 号码。',notify:'🔔 开启通知',test:'🔊 测试提醒',install:'⬇ 安装应用',none:'尚未添加药物'},
  tr:{title:'💊 My Parents',sub:'Hasta • Doktor • İlaç • Alarm',h1:'1. Hasta ve Doktor',h2:'2. İlaç Detayları',times:'Günde kaç kez alınmalı?',pname:'Hasta adı',pnum:'Hasta WhatsApp numarası',dname:'Doktor adı',dnum:'Doktor numarası',saveDoc:'💾 Doktoru Kaydet',med:'İlaç adı - ör. İnsülin',qty:'Toplam miktar - ör. 30',days:'Kaç gün?',dose:'Doz - 1 hap / 1 enjeksiyon',pres:'📸 Reçete fotoğrafı',saveMed:'➕ İlacı Kaydet - Alarmı Aç',note:'Yerel numarayı girin ve doğru WhatsApp numarası için ülkeyi seçin.',notify:'🔔 Bildirimleri Aç',test:'🔊 ALARM TESTİ',install:'⬇ UYGULAMAYI YÜKLE',none:'Henüz ilaç eklenmedi'},
  es:{title:'💊 My Parents',sub:'Paciente • Doctor • Medicina • Alarma',h1:'1. Paciente y doctor',h2:'2. Detalles del medicamento',times:'¿Cuántas veces al día?',pname:'Nombre del paciente',pnum:'WhatsApp del paciente',dname:'Nombre del doctor',dnum:'Número del doctor',saveDoc:'💾 Guardar doctor',med:'Nombre del medicamento',qty:'Cantidad total - ej. 30',days:'¿Durante cuántos días?',dose:'Dosis - 1 pastilla / 1 inyección',pres:'📸 Foto de receta',saveMed:'➕ Guardar medicamento - Activar alarma',note:'Ingrese el número local y seleccione el país para crear el número correcto de WhatsApp.',notify:'🔔 Activar notificaciones',test:'🔊 PROBAR ALARMA',install:'⬇ INSTALAR APP',none:'No hay medicamentos añadidos'},
  ms:{title:'💊 My Parents',sub:'Pesakit • Doktor • Ubatan • Penggera',h1:'1. Pesakit dan Doktor',h2:'2. Butiran Ubatan',times:'Berapa Kali Sehari?',pname:'Nama pesakit',pnum:'WhatsApp pesakit',dname:'Nama doktor',dnum:'Nombor doktor',saveDoc:'💾 Simpan Doktor',med:'Nama ubat - cth. Insulin',qty:'Jumlah ubat - cth. 30',days:'Untuk berapa hari?',dose:'Dos - 1 pil / 1 suntikan',pres:'📸 Foto preskripsi',saveMed:'➕ Simpan Ubatan - Hidupkan Penggera',note:'Masukkan nombor tempatan dan pilih negara untuk nombor WhatsApp yang betul.',notify:'🔔 Hidupkan Pemberitahuan',test:'🔊 UJI PENGGERA',install:'⬇ PASANG APLIKASI',none:'Belum ada ubat ditambah'},
  hi:{title:'💊 My Parents',sub:'मरीज • डॉक्टर • दवा • अलार्म',h1:'1. मरीज और डॉक्टर',h2:'2. दवा की जानकारी',times:'दिन में कितनी बार?',pname:'मरीज का नाम',pnum:'मरीज का व्हाट्सएप नंबर',dname:'डॉक्टर का नाम',dnum:'डॉक्टर का नंबर',saveDoc:'💾 डॉक्टर सेव करें',med:'दवा का नाम - जैसे इंसुलिन',qty:'कुल मात्रा - जैसे 30',days:'कितने दिनों के लिए?',dose:'खुराक - 1 गोली / 1 इंजेक्शन',pres:'📸 प्रिस्क्रिप्शन फोटो',saveMed:'➕ दवा सेव करें - अलार्म चालू',note:'स्थानीय नंबर लिखें और सही व्हाट्सएप नंबर के लिए देश चुनें।',notify:'🔔 नोटिफिकेशन चालू करें',test:'🔊 अलार्म टेस्ट',install:'⬇ ऐप इंस्टॉल करें',none:'अभी कोई दवा नहीं'},
  it:{title:'💊 My Parents',sub:'Paziente • Medico • Farmaci • Allarme',h1:'1. Paziente e medico',h2:'2. Dettagli del farmaco',times:'Quante volte al giorno?',pname:'Nome del paziente',pnum:'WhatsApp del paziente',dname:'Nome del medico',dnum:'Numero del medico',saveDoc:'💾 Salva medico',med:'Nome del farmaco - es. Insulina',qty:'Quantità totale - es. 30',days:'Per quanti giorni?',dose:'Dose - 1 compressa / 1 iniezione',pres:'📸 Foto della prescrizione',saveMed:'➕ Salva farmaco - Attiva allarme',note:'Inserisci il numero locale e seleziona il paese per creare il numero WhatsApp corretto.',notify:'🔔 Attiva notifiche',test:'🔊 TEST ALLARME',install:'⬇ INSTALLA APP',none:'Nessun farmaco aggiunto'},
  ja:{title:'💊 My Parents',sub:'患者 • 医師 • 薬 • アラーム',h1:'1. 患者と医師',h2:'2. 薬の詳細',times:'1日に何回服用しますか？',pname:'患者名',pnum:'患者のWhatsApp番号',dname:'医師名',dnum:'医師の電話番号',saveDoc:'💾 医師を保存',med:'薬名 - 例：インスリン',qty:'総量 - 例：30',days:'何日間？',dose:'服用量 - 1錠 / 1回注射',pres:'📸 処方箋の写真',saveMed:'➕ 薬を保存 - アラームON',note:'国内番号を入力し、正しいWhatsApp番号用に国を選択してください。',notify:'🔔 通知をオン',test:'🔊 アラームテスト',install:'⬇ アプリをインストール',none:'薬はまだ追加されていません'},
  fr:{title:'💊 My Parents',sub:'Patient • Médecin • Médicament • Alarme',h1:'1. Patient et médecin',h2:'2. Détails du médicament',times:'Combien de fois par jour ?',pname:'Nom du patient',pnum:'WhatsApp du patient',dname:'Nom du médecin',dnum:'Numéro du médecin',saveDoc:'💾 Enregistrer le médecin',med:'Nom du médicament - ex. Insuline',qty:'Quantité totale - ex. 30',days:'Pendant combien de jours ?',dose:'Dose - 1 comprimé / 1 injection',pres:'📸 Photo de la prescription',saveMed:'➕ Enregistrer - Activer l’alarme',note:'Saisissez le numéro local et sélectionnez le pays pour obtenir le bon numéro WhatsApp.',notify:'🔔 Activer les notifications',test:'🔊 TESTER L’ALARME',install:'⬇ INSTALLER L’APP',none:'Aucun médicament ajouté'}
};
function el(id){return document.getElementById(id);}
function escapeHtml(value){return String(value||'').replace(/[&<>"']/g,function(ch){return {'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch];});}
function curLang(){return el('lang').value||'roman';}
function getCountry(){return el('country').value||'92';}
function syncRemainingDays(){
  var total=Number(el('days').value||30);
  var options='';
  var units={
    roman:'Din',en:'Days',ur:'دن',ar:'يومًا',zh:'天',tr:'Gün',es:'Días',ms:'Hari',
    hi:'दिन',it:'Giorni',ja:'日',fr:'Jours'
  };
  var unit=units[curLang()]||'Din';
  for(var i=total;i>=1;i--) options+="<option value='"+i+"'>"+i+" "+unit+"</option>";
  el('remainingDays').innerHTML=options;
  el('remainingDays').value=String(total);
}
function remainingForMedicine(m){
  var elapsed=m.start?Math.floor((Date.now()-m.start)/86400000):0;
  var initial=Number(m.remainingDays||m.days||0);
  return initial?Math.max(0,initial-elapsed):0;
}
function save(){
  try{localStorage.setItem('pro2_dawai',JSON.stringify(meds));}
  catch(error){alert('Data save nahi ho saka. Photo chhoti karein ya kuch purani dawaiyan delete karein.');return false;}
  show();
  return true;
}
function addHistory(m,status,when){
  var now=new Date();
  doseHistory.unshift({med:m.med,pn:m.pn,status:status,date:now.toLocaleString(),dateKey:[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-'),time:when||now.toLocaleTimeString()});
  doseHistory=doseHistory.slice(0,500);
  localStorage.setItem('pro2_history',JSON.stringify(doseHistory));
}
function showTab(tab){
  el('tab1').style.display=tab===1?'grid':'none';
  el('tab2').style.display=tab===2?'block':'none';
  el('tabBtn1').classList.toggle('active',tab===1);
  el('tabBtn2').classList.toggle('active',tab===2);
  if(tab===2)showHistory();
}
function showHistory(){
  var lang=curLang();
  var labels={
    roman:{empty:'Abhi koi history nahi.',taken:'✅ Kha Li',missed:'❌ Miss Ho Gayi'},
    en:{empty:'No history yet.',taken:'✅ Taken',missed:'❌ Missed'},
    ur:{empty:'ابھی کوئی ہسٹری نہیں۔',taken:'✅ کھا لی',missed:'❌ رہ گئی'},
    ar:{empty:'لا يوجد سجل بعد.',taken:'✅ تم تناوله',missed:'❌ فائت'},
    zh:{empty:'暂无记录。',taken:'✅ 已服用',missed:'❌ 已错过'},
    tr:{empty:'Henüz geçmiş yok.',taken:'✅ Alındı',missed:'❌ Kaçırıldı'},
    es:{empty:'Aún no hay historial.',taken:'✅ Tomado',missed:'❌ Omitido'},
    ms:{empty:'Belum ada sejarah.',taken:'✅ Diambil',missed:'❌ Tertinggal'},
    hi:{empty:'अभी कोई इतिहास नहीं।',taken:'✅ ली गई',missed:'❌ छूट गई'},
    it:{empty:'Nessuna cronologia.',taken:'✅ Assunto',missed:'❌ Saltato'},
    ja:{empty:'履歴はまだありません。',taken:'✅ 服用済み',missed:'❌ 飲み忘れ'},
    fr:{empty:'Aucun historique.',taken:'✅ Pris',missed:'❌ Oublié'}
  }[lang];
  if(!doseHistory.length){el('historyBox').innerHTML="<p style='color:#999;margin-top:12px'>"+labels.empty+"</p>";return;}
  el('historyBox').innerHTML=doseHistory.slice(0,100).map(function(item){
    var status=item.status==='taken'?labels.taken:labels.missed;
    return "<div class='history-item'><b>"+escapeHtml(item.med)+" - "+escapeHtml(item.pn)+"</b><br>"+status+" • "+escapeHtml(item.date||'')+"</div>";
  }).join('');
  renderPatientDirectory();
}
function updateDashboard(){
  var now=new Date();
  var today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  var planned=meds.reduce(function(total,m){
    return total+(!m.done&&(!m.days||remainingForMedicine(m)>0)?(m.times||[]).length:0);
  },0);
  var taken=doseHistory.filter(function(item){return item.dateKey===today&&item.status==='taken';}).length;
  var missed=doseHistory.filter(function(item){return item.dateKey===today&&item.status==='missed';}).length;
  el('t1').textContent=planned;
  el('t2').textContent=taken;
  el('t3').textContent=Math.max(0,planned-taken-missed);
  el('t4').textContent=missed;
}
function clearHistory(){
  if(!confirm('History saaf kar dun?'))return;
  doseHistory=[];
  localStorage.setItem('pro2_history',JSON.stringify(doseHistory));
  updateDashboard();
  showHistory();
}
function markAlertTaken(){
  if(activeAppointment){stopAlert();return;}
  if(activeMedicine){
    var index=meds.indexOf(activeMedicine);
    if(index!==-1)toggle(index);
    else stopAlert();
  }else stopAlert();
}
function saveCountry(){localStorage.setItem('pro2_country',getCountry());show();}
function setLang(){
  var lang=curLang();
  localStorage.setItem('pro2_lang',lang);
  document.body.style.direction=(lang==='ur'||lang==='ar')?'rtl':'ltr';
  updateClock(new Date());
  var ui=uiText[lang];
  var historyUI={
    roman:{tabAdd:'➕ Dawai Add Karo',tabHistory:'📜 History Dekho',title:'📜 Dawai Ki History',intro:'Dawai li ya miss hui - record yahan dekhein.',clear:'🗑️ History Saaf Karo',empty:'Abhi koi history nahi.',taken:'✅ Kha Li',missed:'❌ Miss Ho Gayi',times:['TOTAL','KHA LI','BAQI','MISS'],medPhoto:'📸 Dawai Ki Photo - Pehchan Ke Liye'},
    en:{tabAdd:'➕ Add Medicine',tabHistory:'📜 View History',title:'📜 Medicine History',intro:'View taken and missed medicine records here.',clear:'🗑️ Clear History',empty:'No history yet.',taken:'✅ Taken',missed:'❌ Missed',times:['TOTAL','TAKEN','LEFT','MISSED'],medPhoto:'📸 Medicine Photo - For Identification'},
    ur:{tabAdd:'➕ دوائی شامل کریں',tabHistory:'📜 ہسٹری دیکھیں',title:'📜 دوائی کی ہسٹری',intro:'لی گئی یا رہ گئی دوائی کا ریکارڈ یہاں دیکھیں۔',clear:'🗑️ ہسٹری صاف کریں',empty:'ابھی کوئی ہسٹری نہیں۔',taken:'✅ کھا لی',missed:'❌ رہ گئی',times:['کل','کھا لی','باقی','مس ہوئی'],medPhoto:'📸 دوائی کی تصویر - پہچان کے لیے'},
    ar:{tabAdd:'➕ إضافة دواء',tabHistory:'📜 عرض السجل',title:'📜 سجل الدواء',intro:'راجع هنا سجل الأدوية التي تم تناولها أو تفويتها.',clear:'🗑️ مسح السجل',empty:'لا يوجد سجل بعد.',taken:'✅ تم تناوله',missed:'❌ فائت',times:['الإجمالي','تم تناوله','متبقي','فائت'],medPhoto:'📸 صورة الدواء - للتعرّف عليه'},
    zh:{tabAdd:'➕ 添加药物',tabHistory:'📜 查看记录',title:'📜 用药记录',intro:'在此查看已服用和漏服记录。',clear:'🗑️ 清除记录',empty:'暂无记录。',taken:'✅ 已服用',missed:'❌ 已错过',times:['总数','已服','剩余','漏服'],medPhoto:'📸 药物照片 - 用于识别'},
    tr:{tabAdd:'➕ İlaç Ekle',tabHistory:'📜 Geçmişi Gör',title:'📜 İlaç Geçmişi',intro:'Alınan ve kaçırılan ilaç kayıtlarını burada görün.',clear:'🗑️ Geçmişi Temizle',empty:'Henüz geçmiş yok.',taken:'✅ Alındı',missed:'❌ Kaçırıldı',times:['TOPLAM','ALINDI','KALAN','KAÇIRILDI'],medPhoto:'📸 İlaç Fotoğrafı - Tanıma İçin'},
    es:{tabAdd:'➕ Añadir medicamento',tabHistory:'📜 Ver historial',title:'📜 Historial de medicamentos',intro:'Consulta aquí los medicamentos tomados y omitidos.',clear:'🗑️ Borrar historial',empty:'Aún no hay historial.',taken:'✅ Tomado',missed:'❌ Omitido',times:['TOTAL','TOMADO','PENDIENTE','OMITIDO'],medPhoto:'📸 Foto del medicamento - Para identificarlo'},
    ms:{tabAdd:'➕ Tambah Ubat',tabHistory:'📜 Lihat Sejarah',title:'📜 Sejarah Ubatan',intro:'Lihat rekod ubat yang telah diambil atau tertinggal.',clear:'🗑️ Padam Sejarah',empty:'Belum ada sejarah.',taken:'✅ Diambil',missed:'❌ Tertinggal',times:['JUMLAH','DIAMBIL','BAKI','TERLEPAS'],medPhoto:'📸 Foto Ubat - Untuk Pengecaman'},
    hi:{tabAdd:'➕ दवा जोड़ें',tabHistory:'📜 इतिहास देखें',title:'📜 दवा का इतिहास',intro:'ली गई और छूटी हुई दवाओं का रिकॉर्ड यहाँ देखें।',clear:'🗑️ इतिहास साफ़ करें',empty:'अभी कोई इतिहास नहीं।',taken:'✅ ली गई',missed:'❌ छूट गई',times:['कुल','ली गई','बाकी','छूटी'],medPhoto:'📸 दवा की फोटो - पहचान के लिए'},
    it:{tabAdd:'➕ Aggiungi farmaco',tabHistory:'📜 Vedi cronologia',title:'📜 Cronologia farmaci',intro:'Consulta qui i farmaci assunti e dimenticati.',clear:'🗑️ Cancella cronologia',empty:'Nessuna cronologia.',taken:'✅ Assunto',missed:'❌ Saltato',times:['TOTALE','ASSUNTO','RIMANENTI','SALTATO'],medPhoto:'📸 Foto del farmaco - Per identificarlo'},
    ja:{tabAdd:'➕ 薬を追加',tabHistory:'📜 履歴を見る',title:'📜 服薬履歴',intro:'服用済み・飲み忘れの記録を確認できます。',clear:'🗑️ 履歴を消去',empty:'履歴はまだありません。',taken:'✅ 服用済み',missed:'❌ 飲み忘れ',times:['合計','服用済み','残り','飲み忘れ'],medPhoto:'📸 薬の写真 - 識別用'},
    fr:{tabAdd:'➕ Ajouter un médicament',tabHistory:'📜 Voir l’historique',title:'📜 Historique des médicaments',intro:'Consultez les médicaments pris ou oubliés.',clear:'🗑️ Effacer l’historique',empty:'Aucun historique.',taken:'✅ Pris',missed:'❌ Oublié',times:['TOTAL','PRIS','RESTANT','OUBLIÉ'],medPhoto:'📸 Photo du médicament - Pour l’identifier'}
  }[lang];
  el('tabBtn1').innerHTML=historyUI.tabAdd;el('tabBtn2').innerHTML=historyUI.tabHistory;
  el('historyTitle').innerHTML=historyUI.title;el('historyIntro').innerHTML=historyUI.intro;
  el('clearHistoryBtn').innerHTML=historyUI.clear;el('medPhotoLabel').innerHTML=historyUI.medPhoto;
  Array.prototype.forEach.call(document.querySelectorAll('.dash small'),function(label,i){label.textContent=''+label.textContent.split(' ').slice(0,1)[0]+' '+historyUI.times[i];});
  el('tabBtn1').classList.toggle('active',el('tab1').style.display!=='none');
  el('tabBtn2').classList.toggle('active',el('tab2').style.display!=='none');
  el('appTitle').innerHTML=ui.title;el('appSub').innerHTML=ui.sub;
  el('h1').innerHTML=ui.h1;el('h2').innerHTML=ui.h2;
  var patientLabels={
    roman:{select:'Saved Patient',save:'💾 Patient Save/Update',remove:'🗑️ Patient Delete',empty:'Saved patient select karein'},
    en:{select:'Saved Patient',save:'💾 Save/Update Patient',remove:'🗑️ Delete Patient',empty:'Select saved patient'},
    ur:{select:'محفوظ مریض',save:'💾 مریض محفوظ/اپ ڈیٹ کریں',remove:'🗑️ مریض حذف کریں',empty:'محفوظ مریض منتخب کریں'},
    ar:{select:'المريض المحفوظ',save:'💾 حفظ/تحديث المريض',remove:'🗑️ حذف المريض',empty:'اختر مريضًا محفوظًا'},
    zh:{select:'已保存患者',save:'💾 保存/更新患者',remove:'🗑️ 删除患者',empty:'选择已保存的患者'},
    tr:{select:'Kayıtlı Hasta',save:'💾 Hastayı Kaydet/Güncelle',remove:'🗑️ Hastayı Sil',empty:'Kayıtlı hastayı seçin'},
    es:{select:'Paciente guardado',save:'💾 Guardar/actualizar paciente',remove:'🗑️ Eliminar paciente',empty:'Selecciona un paciente guardado'},
    ms:{select:'Pesakit Tersimpan',save:'💾 Simpan/Kemas Kini Pesakit',remove:'🗑️ Padam Pesakit',empty:'Pilih pesakit tersimpan'},
    hi:{select:'सहेजा हुआ मरीज',save:'💾 मरीज सेव/अपडेट करें',remove:'🗑️ मरीज हटाएँ',empty:'सहेजा हुआ मरीज चुनें'},
    it:{select:'Paziente salvato',save:'💾 Salva/aggiorna paziente',remove:'🗑️ Elimina paziente',empty:'Seleziona un paziente salvato'},
    ja:{select:'保存済み患者',save:'💾 患者を保存/更新',remove:'🗑️ 患者を削除',empty:'保存済みの患者を選択'},
    fr:{select:'Patient enregistré',save:'💾 Enregistrer/mettre à jour',remove:'🗑️ Supprimer le patient',empty:'Choisir un patient enregistré'}
  }[lang];
  el('patientSelectLabel').textContent=patientLabels.select;
  el('savePatientBtn').textContent=patientLabels.save;
  el('deletePatientBtn').textContent=patientLabels.remove;
  var healthUI={
    roman:{age:'Umar - optional',gender:'Jins - optional',female:'Female',male:'Male',other:'Other / prefer not to say',bp:'Blood pressure - misal 120/80',sugar:'Sugar reading - optional',heart:'Heart rate - optional',temp:'Temperature - optional',weight:'Weight - optional',careNotes:'Health conditions / care notes - optional',photo:'Patient photo - device par save hogi',record:'Patient health record',appointment:'📅 Doctor Appointment',appointmentNote:'Appointment se 2 ghante pehle reminder bajega. App khuli rakhein.',reason:'Appointment ki wajah - misal checkup',saveAppointment:'📅 Appointment Save Karo',doctorNotes:'🩺 Doctor notes',doctorNote:'Care instructions ya prescription notes - optional',nextDate:'Next checkup - optional',saveDoctorNotes:'💾 Doctor notes save karein',directory:'👥 Patient overview',search:'Naam, ID ya care note se dhoondein',patients:'patients',today:'aaj appointments',patientStat:'Kul Patients',appointmentStat:'Aaj Appointments'},
    en:{age:'Age - optional',gender:'Gender - optional',female:'Female',male:'Male',other:'Other / prefer not to say',bp:'Blood pressure - e.g. 120/80',sugar:'Blood sugar - optional',heart:'Heart rate - optional',temp:'Temperature - optional',weight:'Weight - optional',careNotes:'Health conditions / care notes - optional',photo:'Patient photo - stored on this device',record:'Patient health record',appointment:'📅 Doctor Appointment',appointmentNote:'Reminder rings 2 hours before. Keep the app open.',reason:'Appointment reason - e.g. checkup',saveAppointment:'📅 Save Appointment',doctorNotes:'🩺 Doctor notes',doctorNote:'Care instructions or prescription notes - optional',nextDate:'Next checkup - optional',saveDoctorNotes:'💾 Save Doctor Notes',directory:'👥 Patient overview',search:'Search by name, ID, or care note',patients:'patients',today:'appointments today',patientStat:'Total Patients',appointmentStat:'Today Appointments'},
    ur:{age:'عمر - اختیاری',gender:'جنس - اختیاری',female:'عورت',male:'مرد',other:'دیگر / بتانا ضروری نہیں',bp:'بلڈ پریشر - مثال 120/80',sugar:'بلڈ شوگر - اختیاری',heart:'دل کی دھڑکن - اختیاری',temp:'درجہ حرارت - اختیاری',weight:'وزن - اختیاری',careNotes:'صحت کی حالت / دیکھ بھال کے نوٹس',photo:'مریض کی تصویر - اسی ڈیوائس میں محفوظ',record:'مریض کی صحت کا ریکارڈ',appointment:'📅 ڈاکٹر سے ملاقات',appointmentNote:'ملاقات سے 2 گھنٹے پہلے یاددہانی بجے گی۔ ایپ کھلی رکھیں۔',reason:'ملاقات کی وجہ - مثال چیک اپ',saveAppointment:'📅 ملاقات محفوظ کریں',doctorNotes:'🩺 ڈاکٹر کے نوٹس',doctorNote:'دیکھ بھال یا نسخے کے نوٹس - اختیاری',nextDate:'اگلا چیک اپ - اختیاری',saveDoctorNotes:'💾 ڈاکٹر کے نوٹس محفوظ کریں',directory:'👥 مریضوں کا جائزہ',search:'نام، شناخت یا نوٹ سے تلاش کریں',patients:'مریض',today:'آج کی ملاقاتیں',patientStat:'کل مریض',appointmentStat:'آج کی ملاقاتیں'}
  };
  var health=healthUI[lang]||healthUI.en;
  el('pAge').placeholder=health.age;el('pBp').placeholder=health.bp;
  el('pGender').options[0].textContent=health.gender;
  el('pGender').options[1].textContent=health.female;
  el('pGender').options[2].textContent=health.male;
  el('pGender').options[3].textContent=health.other;
  el('pSugar').placeholder=health.sugar;el('pHeart').placeholder=health.heart;
  el('pTemp').placeholder=health.temp;el('pWeight').placeholder=health.weight;
  el('pCareNotes').placeholder=health.careNotes;
  el('patientPhotoLabel').textContent=health.photo;
  el('healthCheckTitle').textContent=lang==='ur'?'🩺 روزانہ صحت کا چیک':lang==='roman'?'🩺 Daily Health Check':'🩺 Daily Health Check';
  el('healthBp').placeholder=lang==='ur'?'بلڈ پریشر - 120/80':lang==='roman'?'BP - 120/80':'Blood pressure - 120/80';
  el('healthSugar').placeholder=lang==='ur'?'بلڈ شوگر':'Blood sugar';
  el('healthHeart').placeholder=lang==='ur'?'دل کی دھڑکن':'Heart rate';
  el('healthWeight').placeholder=lang==='ur'?'وزن':'Weight';
  el('healthTemp').placeholder=lang==='ur'?'درجہ حرارت':'Temperature';
  el('healthNote').placeholder=lang==='ur'?'ڈاکٹر کا نوٹ یا مریض کی کیفیت':lang==='roman'?'Doctor note / tabiyat kaisi hai':'Doctor note or how the patient feels';
  el('saveHealthCheckBtn').textContent=lang==='ur'?'✅ صحت کا چیک محفوظ کریں':lang==='roman'?'✅ Health Check Save Karo':'✅ Save Health Check';
  el('appointmentTitle').textContent=health.appointment;
  el('appointmentNote').textContent=health.appointmentNote;
  el('apptReason').placeholder=health.reason;
  el('saveAppointmentBtn').textContent=health.saveAppointment;
  el('doctorNotesTitle').textContent=health.doctorNotes;
  el('doctorNote').placeholder=health.doctorNote;
  el('doctorReviewLabel').textContent=health.nextDate;
  el('saveDoctorNotesBtn').textContent=health.saveDoctorNotes;
  el('patientDirectoryTitle').textContent=health.directory;
  el('patientSearch').placeholder=health.search;
  el('apptDate').setAttribute('aria-label',lang==='ur'?'ملاقات کی تاریخ':'Appointment date');
  el('apptTime').setAttribute('aria-label',lang==='ur'?'ملاقات کا وقت':'Appointment time');
  updatePatientOptions();
  showPatientRecord(patients.find(function(patient){return patient.key===el('patientSelect').value;}));
  el('timesLabel').innerHTML=ui.times;
  var timesNotes={roman:'Teeno waqt har roz aapki chuni hui muddat tak repeat honge.',en:'All three reminders repeat daily for the course duration you select.',ur:'تینوں یاددہانیاں منتخب مدت تک روزانہ دہرائی جائیں گی۔',ar:'تتكرر التذكيرات الثلاث يوميًا طوال المدة التي تختارها.',zh:'这三个提醒会在您选择的疗程期间每天重复。',tr:'Üç hatırlatma, seçtiğiniz süre boyunca her gün tekrarlanır.',es:'Los tres recordatorios se repiten a diario durante el tiempo que selecciones.',ms:'Ketiga-tiga peringatan berulang setiap hari sepanjang tempoh yang dipilih.',hi:'तीनों रिमाइंडर चुनी गई अवधि तक रोज़ दोहराए जाएँगे।',it:'I tre promemoria si ripetono ogni giorno per la durata selezionata.',ja:'選択した期間中、3つのリマインダーが毎日繰り返されます。',fr:'Les trois rappels se répètent chaque jour pendant la durée choisie.'};
  el('timesNote').textContent=timesNotes[lang];
  var stockNotes={
    en:'Low-stock information (5 pills or fewer): informational only. This does not change any dose instructions.',
    roman:'Low-stock information (5 ya kam): sirf jaankari hai. Is se dose instructions nahi badalte.',
    ur:'کم اسٹاک معلومات (5 یا کم): صرف معلوماتی ہے۔ یہ خوراک کی ہدایات نہیں بدلتی۔',
    ar:'معلومات انخفاض المخزون (5 حبات أو أقل): للمعلومات فقط ولا تغيّر تعليمات الجرعة.',
    zh:'低库存信息（5片或更少）：仅供参考，不会改变任何服药说明。',
    tr:'Düşük stok bilgisi (5 veya daha az): yalnızca bilgilendiricidir; doz talimatlarını değiştirmez.',
    es:'Información de poco stock (5 pastillas o menos): solo informativa. No modifica las instrucciones de dosis.',
    ms:'Maklumat stok rendah (5 pil atau kurang): hanya maklumat. Ia tidak mengubah arahan dos.',
    hi:'कम स्टॉक की जानकारी (5 या उससे कम): केवल सूचना है। यह खुराक संबंधी निर्देश नहीं बदलती।',
    it:'Informazioni su scorta bassa (5 compresse o meno): solo informative e non modificano le istruzioni di dose.',
    ja:'在庫不足のお知らせ（5錠以下）：情報提供のみで、服用方法を変更するものではありません。',
    fr:'Information de stock faible (5 comprimés ou moins) : informative uniquement, sans modification des instructions posologiques.'
  };
  el('stockNote').textContent=stockNotes[lang]||stockNotes.en;
  el('pname').placeholder=ui.pname;el('pnum').placeholder=ui.pnum;
  el('dname').placeholder=ui.dname;el('dnum').placeholder=ui.dnum;
  el('saveDoctorBtn').innerHTML=ui.saveDoc;
  el('medName').placeholder=ui.med;el('qty').placeholder=ui.qty;el('days').placeholder=ui.days;el('dose').placeholder=ui.dose;
  var qtyLabels={
    roman:'💊 Dawai Kitni Hai?',en:'💊 How Many Medicines?',ur:'💊 کتنی دوائی ہے؟',ar:'💊 كم عدد الأدوية؟',
    zh:'💊 药物数量？',tr:'💊 Kaç İlaç Var?',es:'💊 ¿Cuántos medicamentos?',ms:'💊 Berapa Banyak Ubatan?',
    hi:'💊 कितनी दवा है?',it:'💊 Quantità di medicina?',ja:'💊 薬は何個ありますか？',fr:'💊 Quelle quantité de médicament ?'
  };
  var daysLabels={
    roman:'📅 Kitne Din Ki Dawai?',en:'📅 For How Many Days?',ur:'📅 کتنے دن کی دوائی؟',ar:'📅 لمدة كم يوم؟',
    zh:'📅 服用几天？',tr:'📅 Kaç Gün Sürecek?',es:'📅 ¿Durante cuántos días?',ms:'📅 Untuk Berapa Hari?',
    hi:'📅 कितने दिनों की दवा?',it:'📅 Per quanti giorni?',ja:'📅 何日間服用しますか？',fr:'📅 Pendant combien de jours ?'
  };
  el('qtyLabel').innerHTML=qtyLabels[lang];
  el('daysLabel').innerHTML=daysLabels[lang];
  var remainingLabels={
    roman:'⏳ Kitne Din Baqi?',en:'⏳ How Many Days Left?',ur:'⏳ کتنے دن باقی؟',ar:'⏳ كم يومًا متبقّيًا؟',
    zh:'⏳ 还剩几天？',tr:'⏳ Kaç Gün Kaldı?',es:'⏳ ¿Cuántos días quedan?',ms:'⏳ Berapa Hari Tinggal?',
    hi:'⏳ कितने दिन बाकी?',it:'⏳ Quanti giorni restano?',ja:'⏳ 残り何日？',fr:'⏳ Combien de jours restants ?'
  };
  el('remainingLabel').innerHTML=remainingLabels[lang];
  el('notifyBtn').innerHTML=ui.notify;el('testBtn').innerHTML=ui.test;
  el('addMedBtn').innerHTML=ui.saveMed;
  el('presLabel').innerHTML=ui.pres;
  var smsLabels={roman:'📱 MOBILE SMS BHEJO →',en:'📱 SEND MOBILE SMS →',ur:'📱 موبائل ایس ایم ایس بھیجیں →',ar:'📱 إرسال رسالة SMS →',zh:'📱 发送短信 →',tr:'📱 SMS GÖNDER →',es:'📱 ENVIAR SMS →',ms:'📱 HANTAR SMS →',hi:'📱 SMS भेजें →',it:'📱 INVIA SMS →',ja:'📱 SMSを送信 →',fr:'📱 ENVOYER UN SMS →'};
  el('smsLink').querySelector('button').innerHTML=smsLabels[lang];
  var composerNote={roman:'Har scheduled dose par ek reminder aayega—minute-by-minute repeat nahi hoga. App khuli rakhein. WhatsApp/SMS mein Send dabana hoga.',en:'One reminder per scheduled dose occurrence—no minute-by-minute repeats. Keep the app open. Tap Send in WhatsApp/SMS to send a message.',ur:'یاددہانی کے لیے ایپ کھلی رکھیں۔ واٹس ایپ/ایس ایم ایس میں پیغام تیار ہوگا؛ بھیجنے کے لیے Send دبائیں۔',ar:'أبقِ التطبيق مفتوحًا للتذكيرات. يفتح واتساب أو SMS رسالة جاهزة؛ اضغط إرسال لإرسالها.',zh:'提醒需要保持应用打开。WhatsApp/SMS 会打开预填消息，需点击发送。',tr:'Hatırlatmalar için uygulamayı açık tutun. WhatsApp/SMS hazır mesajı açar; göndermek için Gönder’e dokunun.',es:'Mantén la app abierta para recibir recordatorios. WhatsApp/SMS abre un mensaje listo; pulsa Enviar para mandarlo.',ms:'Pastikan aplikasi terbuka untuk peringatan. WhatsApp/SMS membuka mesej siap; tekan Hantar untuk menghantarnya.',hi:'रिमाइंडर के लिए ऐप खुला रखें। WhatsApp/SMS में तैयार संदेश खुलेगा; भेजने के लिए Send दबाएँ।',it:'Tieni l’app aperta per i promemoria. WhatsApp/SMS apre un messaggio pronto; tocca Invia per spedirlo.',ja:'通知にはアプリを開いたままにしてください。WhatsApp/SMSの送信には送信ボタンを押す必要があります。',fr:'Gardez l’application ouverte pour les rappels. WhatsApp/SMS ouvre un message prérempli ; appuyez sur Envoyer pour l’envoyer.'};
  el('appNote').innerHTML=ui.note+'<br>'+composerNote[lang];
  el('appFooter').innerHTML=ui.none==='No medicine added yet'
    ? 'Made With Love For Ami ❤️ • Keep the app open so alarms ring'
    : ui.none==='Abhi koi dawai nahi'
      ? 'Made With Love For Ami ❤️ • ایپ کھلی رکھیں تاکہ الارم بجے'
      : ui.none==='لم تتم إضافة دواء بعد'
        ? 'صُنع بحب لأمي ❤️ • أبقِ التطبيق مفتوحًا ليعمل المنبه'
        : ui.none==='尚未添加药物'
          ? '用爱为阿米制作 ❤️ • 请保持应用开启以响铃'
          : 'Made With Love For Ami ❤️ • App ko khula rakho taake Alarm baje';
  el('btnClear').innerHTML=texts[lang].clear;
  Array.prototype.forEach.call(el('perDay').options,function(option){
    var translated=option.getAttribute('data-'+lang);
    if(translated)option.textContent=translated;
  });
  var alertLabels={
    roman:['1 Baar - Daily 1 Reminder','2 Baar - Daily 2 Reminders','3 Baar - Daily 3 Reminders'],
    en:['1 Time - 1 daily reminder','2 Times - 2 daily reminders','3 Times - 3 daily reminders'],
    ur:['1 بار - روزانہ 1 واٹس ایپ الرٹ','2 بار - روزانہ 2 واٹس ایپ الرٹس','3 بار - روزانہ 3 واٹس ایپ الرٹس'],
    ar:['مرة واحدة - تنبيه واتساب يوميًا','مرتان - تنبيهان واتساب يوميًا','ثلاث مرات - 3 تنبيهات واتساب يوميًا'],
    zh:['每天1次 - 每天1条WhatsApp提醒','每天2次 - 每天2条WhatsApp提醒','每天3次 - 每天3条WhatsApp提醒'],
    tr:['Günde 1 kez','Günde 2 kez','Günde 3 kez'],
    es:['1 vez al día','2 veces al día','3 veces al día'],
    ms:['1 kali sehari','2 kali sehari','3 kali sehari'],
    hi:['दिन में 1 बार','दिन में 2 बार','दिन में 3 बार'],
    it:['1 volta al giorno','2 volte al giorno','3 volte al giorno'],
    ja:['1日1回','1日2回','1日3回'],
    fr:['1 fois par jour','2 fois par jour','3 fois par jour']
  };
  Array.prototype.forEach.call(el('perDay').options,function(option,i){
    option.textContent=alertLabels[lang][i];
  });
  var dayLabels={
    roman:['3 Din','5 Din','7 Din','10 Din','15 Din','2 Week - 14 Din','3 Week - 21 Din','1 Month - 30 Din'],
    en:['3 Days','5 Days','7 Days','10 Days','15 Days','2 Weeks - 14 Days','3 Weeks - 21 Days','1 Month - 30 Days'],
    ur:['3 دن','5 دن','7 دن','10 دن','15 دن','2 ہفتے - 14 دن','3 ہفتے - 21 دن','1 ماہ - 30 دن'],
    ar:['3 أيام','5 أيام','7 أيام','10 أيام','15 يومًا','أسبوعان - 14 يومًا','3 أسابيع - 21 يومًا','شهر واحد - 30 يومًا'],
    zh:['3天','5天','7天','10天','15天','2周 - 14天','3周 - 21天','1个月 - 30天'],
    tr:['3 Gün','5 Gün','7 Gün','10 Gün','15 Gün','2 Hafta - 14 Gün','3 Hafta - 21 Gün','1 Ay - 30 Gün'],
    es:['3 Días','5 Días','7 Días','10 Días','15 Días','2 Semanas - 14 Días','3 Semanas - 21 Días','1 Mes - 30 Días'],
    ms:['3 Hari','5 Hari','7 Hari','10 Hari','15 Hari','2 Minggu - 14 Hari','3 Minggu - 21 Hari','1 Bulan - 30 Hari'],
    hi:['3 दिन','5 दिन','7 दिन','10 दिन','15 दिन','2 सप्ताह - 14 दिन','3 सप्ताह - 21 दिन','1 महीना - 30 दिन'],
    it:['3 Giorni','5 Giorni','7 Giorni','10 Giorni','15 Giorni','2 Settimane - 14 Giorni','3 Settimane - 21 Giorni','1 Mese - 30 Giorni'],
    ja:['3日','5日','7日','10日','15日','2週間 - 14日','3週間 - 21日','1か月 - 30日'],
    fr:['3 Jours','5 Jours','7 Jours','10 Jours','15 Jours','2 Semaines - 14 Jours','3 Semaines - 21 Jours','1 Mois - 30 Jours']
  };
  Array.prototype.forEach.call(el('days').options,function(option,i){
    option.textContent=dayLabels[lang][i];
  });
  syncRemainingDays();
  makeTimes();
  show();
  showHistory();
}
function toIntl(num, countryCode){
  var c=String(num||'').replace(/\D/g,'');
  var cc=countryCode||getCountry();
  if(c.startsWith('00'))c=c.substring(2);
  if(c.startsWith(cc))return c;
  if(c.startsWith('0'))c=c.substring(1);
  return cc+c;
}
function patientKey(num){return toIntl(num);}
function persistPatients(){
  try{localStorage.setItem('pro2_patients',JSON.stringify(patients));}
  catch(error){alert('Patient profile save nahi ho saka. Browser storage space check karein.');return false;}
  return true;
}
function updatePatientOptions(){
  var current=el('patientSelect').value;
  var placeholders={roman:'Saved patient select karein',en:'Select saved patient',ur:'محفوظ مریض منتخب کریں',ar:'اختر مريضًا محفوظًا',zh:'选择已保存的患者',tr:'Kayıtlı hastayı seçin',es:'Selecciona un paciente guardado',ms:'Pilih pesakit tersimpan',hi:'सहेजा हुआ मरीज चुनें',it:'Seleziona un paziente salvato',ja:'保存済みの患者を選択',fr:'Choisir un patient enregistré'};
  el('patientSelect').innerHTML="<option value=''>"+placeholders[curLang()]+"</option>"+patients.map(function(patient){
    return "<option value='"+escapeHtml(patient.key)+"'>"+escapeHtml(patient.name)+" - "+escapeHtml(patient.num)+"</option>";
  }).join('');
  if(patients.some(function(patient){return patient.key===current;}))el('patientSelect').value=current;
  updateMedicineFilters();
  renderPatientDirectory();
}
function updateMedicineFilters(){
  var language=curLang();
  var labels={
    roman:{search:'🔎 Dawai ya patient dhoondein',allPatients:'Sab patients',all:'Sab dawaiyan',active:'Chalu',completed:'Mukammal',low:'Kam stock',empty:'Is filter ke liye koi dawai nahi mili.'},
    en:{search:'🔎 Search medicine or patient',allPatients:'All patients',all:'All medicines',active:'Active',completed:'Completed',low:'Low stock',empty:'No medicines match these filters.'},
    ur:{search:'🔎 دوائی یا مریض تلاش کریں',allPatients:'تمام مریض',all:'تمام دوائیاں',active:'جاری',completed:'مکمل',low:'کم اسٹاک',empty:'اس فلٹر کے لیے کوئی دوائی نہیں ملی۔'},
    ar:{search:'🔎 ابحث عن دواء أو مريض',allPatients:'كل المرضى',all:'كل الأدوية',active:'نشط',completed:'مكتمل',low:'مخزون منخفض',empty:'لا توجد أدوية تطابق عوامل التصفية.'},
    zh:{search:'🔎 搜索药物或患者',allPatients:'所有患者',all:'所有药物',active:'进行中',completed:'已完成',low:'库存不足',empty:'没有符合筛选条件的药物。'},
    tr:{search:'🔎 İlaç veya hasta ara',allPatients:'Tüm hastalar',all:'Tüm ilaçlar',active:'Aktif',completed:'Tamamlandı',low:'Stok az',empty:'Bu filtrelerle eşleşen ilaç yok.'},
    es:{search:'🔎 Buscar medicamento o paciente',allPatients:'Todos los pacientes',all:'Todos los medicamentos',active:'Activos',completed:'Completados',low:'Pocas existencias',empty:'No hay medicamentos que coincidan.'},
    ms:{search:'🔎 Cari ubat atau pesakit',allPatients:'Semua pesakit',all:'Semua ubat',active:'Aktif',completed:'Selesai',low:'Stok rendah',empty:'Tiada ubat sepadan dengan penapis.'},
    hi:{search:'🔎 दवा या मरीज खोजें',allPatients:'सभी मरीज',all:'सभी दवाएँ',active:'जारी',completed:'पूरी हुई',low:'कम स्टॉक',empty:'इन फ़िल्टर से मेल खाती दवा नहीं मिली।'},
    it:{search:'🔎 Cerca farmaco o paziente',allPatients:'Tutti i pazienti',all:'Tutti i farmaci',active:'Attivi',completed:'Completati',low:'Scorte basse',empty:'Nessun farmaco corrisponde ai filtri.'},
    ja:{search:'🔎 薬または患者を検索',allPatients:'すべての患者',all:'すべての薬',active:'服用中',completed:'完了',low:'残量少',empty:'条件に一致する薬はありません。'},
    fr:{search:'🔎 Rechercher un médicament ou patient',allPatients:'Tous les patients',all:'Tous les médicaments',active:'En cours',completed:'Terminés',low:'Stock faible',empty:'Aucun médicament ne correspond aux filtres.'}
  }[language];
  var selectedPatient=el('medicinePatientFilter').value;
  el('medicinePatientFilter').innerHTML="<option value=''>"+labels.allPatients+"</option>"+patients.map(function(patient){
    return "<option value='"+escapeHtml(patient.key)+"'>"+escapeHtml(patient.name)+"</option>";
  }).join('');
  if(patients.some(function(patient){return patient.key===selectedPatient;}))el('medicinePatientFilter').value=selectedPatient;
  var status=el('medicineStatusFilter');
  status.options[0].textContent=labels.all;
  status.options[1].textContent=labels.active;
  status.options[2].textContent=labels.completed;
  status.options[3].textContent=labels.low;
  el('medicineSearch').placeholder=labels.search;
  el('medicineSearch').setAttribute('aria-label',labels.search);
  el('medicinePatientFilter').setAttribute('aria-label',labels.allPatients);
  el('medicineStatusFilter').setAttribute('aria-label',labels.all);
  return labels;
}
function migratePatients(){
  var changed=false;
  meds.forEach(function(medicine){
    if(!medicine.pn||!medicine.pnum)return;
    var key=patientKey(medicine.pnum);
    if(!patients.some(function(patient){return patient.key===key;})){
      patients.push({key:key,name:medicine.pn,num:medicine.pnum,code:createPatientCode()});
      changed=true;
    }
  });
  patients.forEach(function(patient){
    if(!patient.code){patient.code=createPatientCode();changed=true;}
  });
  if(changed)persistPatients();
}
function createPatientCode(){
  var code='';
  do{code='MP-'+Math.random().toString(36).slice(2,8).toUpperCase();}
  while(patients.some(function(patient){return patient.code===code;}));
  return code;
}
function patientQrDataUri(patientCode){
  var code=String(patientCode||'').trim();
  if(!code)return '';
  var qr=qrcode(0,'M');
  qr.addData(code);
  qr.make();
  var svg=qr.createSvgTag({cellSize:4,margin:12,alt:{text:'QR code containing patient ID only'}});
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(svg);
}
function showPatientRecord(patient){
  if(!patient){el('patientRecord').innerHTML='';return;}
  var labels={
    roman:{title:'Patient health record',age:'Age',gender:'Gender',female:'Female',male:'Male',other:'Other',bp:'BP',sugar:'Sugar',heart:'Heart rate',temp:'Temperature',weight:'Weight',notes:'Care notes',code:'Patient ID'},
    en:{title:'Patient health record',age:'Age',gender:'Gender',female:'Female',male:'Male',other:'Other',bp:'Blood pressure',sugar:'Blood sugar',heart:'Heart rate',temp:'Temperature',weight:'Weight',notes:'Care notes',code:'Patient ID'},
    ur:{title:'مریض کی صحت کا ریکارڈ',age:'عمر',gender:'جنس',female:'عورت',male:'مرد',other:'دیگر',bp:'بلڈ پریشر',sugar:'بلڈ شوگر',heart:'دل کی دھڑکن',temp:'درجہ حرارت',weight:'وزن',notes:'دیکھ بھال کے نوٹس',code:'مریض شناخت'}
  }[curLang()]||{title:'Patient health record',age:'Age',gender:'Gender',female:'Female',male:'Male',other:'Other',bp:'Blood pressure',sugar:'Blood sugar',heart:'Heart rate',temp:'Temperature',weight:'Weight',notes:'Care notes',code:'Patient ID'};
  var facts=[];
  if(patient.age)facts.push(labels.age+': '+escapeHtml(patient.age));
  if(patient.gender)facts.push(labels.gender+': '+(labels[patient.gender]||escapeHtml(patient.gender)));
  if(patient.bp)facts.push(labels.bp+': '+escapeHtml(patient.bp));
  if(patient.sugar)facts.push(labels.sugar+': '+escapeHtml(patient.sugar));
  if(patient.heart)facts.push(labels.heart+': '+escapeHtml(patient.heart));
  if(patient.temp)facts.push(labels.temp+': '+escapeHtml(patient.temp));
  if(patient.weight)facts.push(labels.weight+': '+escapeHtml(patient.weight));
  if(patient.careNotes)facts.push(labels.notes+': '+escapeHtml(patient.careNotes));
  var photo=typeof patient.photo==='string'&&patient.photo.indexOf('data:image/')===0?"<img class='patient-photo-preview' src='"+escapeHtml(patient.photo)+"' alt='Patient' style='float:right'>":'';
  el('patientRecord').innerHTML=photo+"<h3>"+labels.title+"</h3><p>"+labels.code+": <b>"+escapeHtml(patient.code||'')+"</b>"+(facts.length?'<br>'+facts.join(' • '):'')+"</p>";
}
function selectPatient(){
  var selected=patients.find(function(patient){return patient.key===el('patientSelect').value;});
  if(!selected){showPatientRecord(null);renderHealthHistory();return;}
  el('pname').value=selected.name;
  el('pnum').value=selected.num;
  el('pAge').value=selected.age||'';
  el('pBp').value=selected.bp||'';
  el('pSugar').value=selected.sugar||'';
  el('pHeart').value=selected.heart||'';
  el('pGender').value=selected.gender||'';
  el('pTemp').value=selected.temp||'';
  el('pWeight').value=selected.weight||'';
  el('pCareNotes').value=selected.careNotes||'';
  if(selected.photo&&selected.photo.indexOf('data:image/')===0){
    el('patientPhotoPreview').src=selected.photo;
    el('patientPhotoPreview').style.display='block';
  }else{
    el('patientPhotoPreview').removeAttribute('src');
    el('patientPhotoPreview').style.display='none';
  }
  showPatientRecord(selected);
  renderHealthHistory();
}
function upsertPatient(name,num,details){
  var key=patientKey(num);
  var previous=patients.map(function(patient){return Object.assign({},patient);});
  var existing=patients.find(function(patient){return patient.key===key;});
  var profile=details||{};
  if(existing){
    existing.name=name;existing.num=num;
    ['age','gender','bp','sugar','heart','temp','weight','careNotes','photo'].forEach(function(field){
      if(Object.prototype.hasOwnProperty.call(profile,field))existing[field]=profile[field];
    });
    if(!existing.code)existing.code=createPatientCode();
  }else{
    patients.push(Object.assign({key:key,name:name,num:num,age:'',gender:'',bp:'',sugar:'',heart:'',temp:'',weight:'',careNotes:'',photo:'',code:createPatientCode()},profile));
  }
  if(!persistPatients()){patients=previous;return false;}
  updatePatientOptions();
  el('patientSelect').value=key;
  showPatientRecord(patients.find(function(patient){return patient.key===key;}));
  return true;
}
function savePatient(){
  var name=el('pname').value.trim();
  var num=el('pnum').value.trim();
  if(!name||!num){alert('Patient ka naam aur phone number likhein.');return;}
  var age=el('pAge').value.trim();
  if(age&&(Number(age)<0||Number(age)>130)){alert('Age 0 se 130 ke darmiyan likhein.');return;}
  var photo=el('patientPhotoPreview').src.indexOf('data:image/')===0?el('patientPhotoPreview').src:'';
  var profile={
    age:age,gender:el('pGender').value,bp:el('pBp').value.trim(),
    sugar:el('pSugar').value.trim(),heart:el('pHeart').value.trim(),
    temp:el('pTemp').value.trim(),weight:el('pWeight').value.trim(),
    careNotes:el('pCareNotes').value.trim()
  };
  if(photo)profile.photo=photo;
  if(upsertPatient(name,num,profile))alert('Patient profile save ho gaya.');
}
function persistHealthHistory(){
  try{localStorage.setItem('pro2_health_history',JSON.stringify(healthHistory));}
  catch(error){alert('Health check save nahi ho saki. Browser storage space check karein.');return false;}
  return true;
}
function saveHealthCheck(){
  var patient=patients.find(function(item){return item.key===el('patientSelect').value;});
  if(!patient){alert('Pehle saved patient select karein.');return;}
  var dateValue=el('healthDate').value;
  var dateLabel=dateValue?new Date(dateValue).toLocaleString():new Date().toLocaleString();
  var check={
    id:window.crypto&&crypto.randomUUID?crypto.randomUUID():'health-'+Date.now()+'-'+Math.random().toString(36).slice(2,7),
    patientKey:patient.key,
    patientCode:patient.code,
    bp:el('healthBp').value.trim(),
    sugar:el('healthSugar').value.trim(),
    heart:el('healthHeart').value.trim(),
    weight:el('healthWeight').value.trim(),
    temp:el('healthTemp').value.trim(),
    date:dateLabel,
    dateValue:dateValue,
    note:el('healthNote').value.trim()
  };
  healthHistory.unshift(check);
  if(!persistHealthHistory()){healthHistory.shift();return;}
  ['bp','sugar','heart','weight','temp'].forEach(function(field){
    if(check[field])patient[field]=check[field];
  });
  persistPatients();
  ['healthBp','healthSugar','healthHeart','healthWeight','healthTemp','healthDate','healthNote'].forEach(function(id){el(id).value='';});
  showPatientRecord(patient);
  renderHealthHistory();
  renderPatientDirectory();
  alert('Health check save ho gaya.');
}
function deleteHealthCheck(id){
  var index=healthHistory.findIndex(function(check){return check.id===id;});
  if(index===-1||!confirm('Ye health check delete karein?'))return;
  healthHistory.splice(index,1);
  if(!persistHealthHistory())return;
  renderHealthHistory();
}
function renderHealthHistory(){
  var patientKey=el('patientSelect').value;
  var checks=healthHistory.filter(function(check){return check.patientKey===patientKey;});
  var lang=curLang();
  if(!checks.length){
    var empty=lang==='ur'?'ابھی کوئی صحت کا ریکارڈ نہیں۔':lang==='roman'?'Abhi koi health check nahi.':'No health checks yet.';
    el('healthHistory').innerHTML="<p class='section-note' style='margin-top:8px'>"+empty+"</p>";
    return;
  }
  var deleteLabel=lang==='ur'?'ریکارڈ حذف کریں':lang==='roman'?'Record Delete Karo':'Delete Record';
  el('healthHistory').innerHTML=checks.slice(0,100).map(function(check){
    var badges=[];
    if(check.bp)badges.push('🩸 BP: '+escapeHtml(check.bp));
    if(check.sugar)badges.push('🍬 Sugar: '+escapeHtml(check.sugar));
    if(check.heart)badges.push('❤️ Heart: '+escapeHtml(check.heart));
    if(check.weight)badges.push('⚖️ Weight: '+escapeHtml(check.weight));
    if(check.temp)badges.push('🌡️ Temp: '+escapeHtml(check.temp));
    return "<div class='health-check-item'><b>📅 "+escapeHtml(check.date)+"</b>"+
      "<div class='health-check-badges'>"+badges.map(function(badge){return '<span>'+badge+'</span>';}).join('')+"</div>"+
      (check.note?'📝 '+escapeHtml(check.note)+'<br>':'')+
      "<button class='red' type='button' onclick=\"deleteHealthCheck('"+escapeHtml(check.id)+"')\">"+deleteLabel+"</button></div>";
  }).join('');
}
function deletePatient(){
  var key=el('patientSelect').value;
  if(!key){alert('Pehle saved patient select karein.');return;}
  var previous=patients;
  if(!confirm('Is saved patient profile ko delete karein? Is se medicines delete nahi hongi.'))return;
  patients=patients.filter(function(patient){return patient.key!==key;});
  if(!persistPatients()){patients=previous;return;}
  healthHistory=healthHistory.filter(function(check){return check.patientKey!==key;});
  persistHealthHistory();
  el('pname').value='';
  el('pnum').value='';
  el('pAge').value='';el('pGender').value='';el('pBp').value='';el('pSugar').value='';el('pHeart').value='';
  el('pTemp').value='';el('pWeight').value='';el('pCareNotes').value='';
  el('patientPhotoPreview').removeAttribute('src');el('patientPhotoPreview').style.display='none';el('patientPhoto').value='';
  showPatientRecord(null);
  updatePatientOptions();
}
async function enableNoti(){
  if(!('Notification' in window)){alert('Is browser mein notification support nahi');return;}
  var permission=await Notification.requestPermission();
  if(permission==='granted'){
    alert('Notification ON!');
    try{if(navigator.wakeLock)wakeLock=await navigator.wakeLock.request('screen');}catch(e){}
  }else alert('Notification Allow dabao');
}
function saveDoctor(){
  var name=el('dname').value.trim();
  var num=el('dnum').value.trim();
  if(!name||!num){alert('Doctor naam + number likho!');return;}
  doctor=Object.assign({},doctor||{},{name:name,num:num,country:el('doctorCountry').value||getCountry()});
  try{localStorage.setItem('pro2_doctor',JSON.stringify(doctor));}
  catch(error){alert('Doctor profile save nahi ho saka. Browser storage space check karein.');return;}
  show();alert('Doctor save!');
}
function saveDoctorNotes(){
  var previous=doctor;
  doctor=Object.assign({},doctor||{},{
    name:el('dname').value.trim(),
    num:el('dnum').value.trim(),
    country:el('doctorCountry').value||getCountry(),
    note:el('doctorNote').value.trim(),
    nextDate:el('doctorNextDate').value
  });
  try{localStorage.setItem('pro2_doctor',JSON.stringify(doctor));}
  catch(error){doctor=previous;alert('Doctor notes save nahi ho sake. Browser storage space check karein.');return;}
  var savedText=curLang()==='ur'?'✅ نوٹس اسی ڈیوائس میں محفوظ ہیں۔':curLang()==='roman'?'✅ Notes is device par save ho gaye.':'✅ Notes saved on this device.';
  el('doctorNotesSaved').textContent=savedText;
  show();
}
function renderPatientDirectory(){
  var health=curLang()==='ur'
    ?{patients:'مریض',today:'آج کی ملاقاتیں',empty:'ابھی کوئی مریض محفوظ نہیں۔',age:'عمر',bp:'بلڈ پریشر',sugar:'شوگر',heart:'دل کی دھڑکن',temp:'درجہ حرارت',weight:'وزن',notes:'نوٹس',select:'منتخب کریں',qr:'صرف مریض شناخت کا QR کوڈ'}
    :{patients:curLang()==='roman'?'patients':'patients',today:curLang()==='roman'?'aaj appointments':'appointments today',empty:curLang()==='roman'?'Abhi koi patient save nahi.':'No patient profiles saved yet.',age:'Age',bp:'BP',sugar:'Sugar',heart:'Heart rate',temp:'Temperature',weight:'Weight',notes:'Notes',select:curLang()==='roman'?'Patient kholein':'Open patient',qr:curLang()==='roman'?'QR Code - Sirf Patient ID':'QR code - patient ID only'};
  var now=new Date();
  var today=[now.getFullYear(),String(now.getMonth()+1).padStart(2,'0'),String(now.getDate()).padStart(2,'0')].join('-');
  var count=appointments.filter(function(item){return item.date===today&&appointmentTime(item)>now.getTime();}).length;
  el('patientCount').textContent=patients.length+' '+health.patients;
  el('todayAppointmentCount').textContent=count+' '+health.today;
  var query=el('patientSearch').value.trim().toLowerCase();
  var matches=patients.filter(function(patient){
    return [patient.name,patient.code,patient.careNotes].join(' ').toLowerCase().indexOf(query)!==-1;
  });
  if(!matches.length){el('patientDirectoryList').innerHTML="<p class='section-note' style='margin-top:8px'>"+health.empty+"</p>";return;}
  el('patientDirectoryList').innerHTML=matches.map(function(patient){
    var details=[];
    [['age',health.age],['bp',health.bp],['sugar',health.sugar],['heart',health.heart],['temp',health.temp],['weight',health.weight],['careNotes',health.notes]].forEach(function(pair){
      if(patient[pair[0]])details.push(pair[1]+': '+escapeHtml(patient[pair[0]]));
    });
    var photo=patient.photo&&patient.photo.indexOf('data:image/')===0?"<img src='"+escapeHtml(patient.photo)+"' alt=''>":'';
    var qr=patientQrDataUri(patient.code);
    var qrBox=qr?"<div class='patient-qr-box'><img class='patient-qr-image' src='"+escapeHtml(qr)+"' alt='QR code containing patient ID only'><small>"+health.qr+"</small></div>":'';
    return "<div class='patient-directory-card'>"+photo+"<b>"+escapeHtml(patient.name)+"</b> • "+escapeHtml(patient.code||'')+
      (details.length?"<br>"+details.join(' • '):'')+qrBox+
      "<button class='blue' type='button' data-patient-key='"+escapeHtml(patient.key)+"'>"+health.select+"</button></div>";
  }).join('');
}
function selectPatientByKey(key){
  var patient=patients.find(function(item){return item.key===key;});
  if(!patient)return;
  el('patientSelect').value=patient.key;
  selectPatient();
  el('pname').scrollIntoView({behavior:'smooth',block:'center'});
}
function persistAppointments(){
  try{localStorage.setItem('pro2_appointments',JSON.stringify(appointments));}
  catch(error){alert('Appointment save nahi ho saki. Browser storage space check karein.');return false;}
  return true;
}
function appointmentTime(appointment){
  return new Date(appointment.date+'T'+appointment.time).getTime();
}
function saveAppointment(){
  var patient=patients.find(function(item){return item.key===el('patientSelect').value;});
  var date=el('apptDate').value;
  var time=el('apptTime').value;
  var doctorName=el('dname').value.trim();
  if(!patient){alert('Appointment ke liye pehle saved patient select karein.');return;}
  if(!doctorName){alert('Doctor ka naam likhein.');return;}
  if(!date||!time){alert('Appointment ki date aur time select karein.');return;}
  var timestamp=new Date(date+'T'+time).getTime();
  if(!Number.isFinite(timestamp)||timestamp<=Date.now()){alert('Appointment ka waqt future mein hona chahiye.');return;}
  var id=window.crypto&&crypto.randomUUID?crypto.randomUUID():'appt-'+Date.now()+'-'+Math.random().toString(36).slice(2,8);
  var appointment={
    id:id,patientKey:patient.key,patientName:patient.name,patientNum:patient.num,
    doctorName:doctorName,doctorNum:el('dnum').value.trim(),date:date,time:time,
    reason:el('apptReason').value.trim(),alerted:false
  };
  appointments.push(appointment);
  if(!persistAppointments()){appointments.pop();return;}
  syncCloudSchedule({
    type:'appointment',id:'appt-'+appointment.id,
    patientName:appointment.patientName,patientNumber:toIntl(appointment.patientNum),
    doctorName:appointment.doctorName,doctorNumber:toIntl(appointment.doctorNum,doctor&&doctor.country),
    appointmentDateTime:new Date(appointment.date+'T'+appointment.time).toISOString(),active:true
  });
  el('apptDate').value='';el('apptTime').value='';el('apptReason').value='';
  show();
  alert('Appointment save ho gayi. Reminder ke liye app khuli rakhein.');
}
function deleteAppointment(id){
  var index=appointments.findIndex(function(item){return item.id===id;});
  if(index===-1)return;
  if(!confirm('Is appointment ko delete karein?'))return;
  var removed=appointments.splice(index,1)[0];
  if(!persistAppointments()){appointments.splice(index,0,removed);return;}
  show();
}
function renderAppointments(){
  var now=Date.now();
  var upcoming=appointments.filter(function(item){return appointmentTime(item)>now;})
    .sort(function(a,b){return appointmentTime(a)-appointmentTime(b);});
  if(!upcoming.length){el('appointmentList').innerHTML='';renderPatientDirectory();return;}
  el('appointmentList').innerHTML=upcoming.map(function(item){
    var dateLabel=new Date(appointmentTime(item)).toLocaleString();
    return "<div class='appointment-card'><b>📅 "+escapeHtml(item.patientName)+"</b><br>"+
      escapeHtml(dateLabel)+"<br>👨‍⚕️ "+escapeHtml(item.doctorName)+
      (item.reason?"<br>📝 "+escapeHtml(item.reason):'')+
      "<button class='red' type='button' onclick=\"deleteAppointment('"+escapeHtml(item.id)+"')\">🗑️ Delete</button></div>";
  }).join('');
}
function showAppointmentAlert(appointment){
  var lang=curLang();
  var titles={roman:'📅 APPOINTMENT YAAD DILAO!',en:'📅 APPOINTMENT REMINDER',ur:'📅 ملاقات کی یاددہانی'};
  var closeLabels={roman:'✅ THEEK HAI - ALARM BAND KARO',en:'✅ OK - STOP ALARM',ur:'✅ ٹھیک ہے - الارم بند کریں'};
  var message=appointment.patientName+' - '+appointment.doctorName+' ke paas appointment '+appointment.date+' ko '+appointment.time+' baje hai.'+(appointment.reason?' Wajah: '+appointment.reason+'.':'');
  activeMedicine=null;activeAppointment=appointment;
  el('alertTitle').textContent=titles[lang]||titles.en;
  el('alertText').textContent=message;
  el('btnTaken').textContent=closeLabels[lang]||closeLabels.en;
  var contactMessage='Assalam-o-Alaikum '+appointment.patientName+'! Aapki '+appointment.doctorName+' ke paas appointment '+appointment.date+' ko '+appointment.time+' baje hai.';
  el('waLink').href='https://wa.me/'+toIntl(appointment.patientNum)+'?text='+encodeURIComponent(contactMessage);
  el('smsLink').href='sms:+'+toIntl(appointment.patientNum)+'?body='+encodeURIComponent(contactMessage);
  el('alertBox').style.display='block';beep();
  if(!ringing)ringing=setInterval(beep,3000);
  if(ringTimeout)clearTimeout(ringTimeout);
  ringTimeout=setTimeout(function(){if(ringing){clearInterval(ringing);ringing=null;}ringTimeout=null;},5*60*1000);
  if('Notification' in window&&Notification.permission==='granted'){
    try{new Notification(titles[lang]||titles.en,{body:message,icon:'icon.svg',tag:'appointment-'+appointment.id,requireInteraction:true});}
    catch(error){console.error('Appointment notification could not be shown.',error);}
  }
  if(!ringing)ringing=setInterval(beep,3000);
}
function previewImage(event,targetId){
  var file=event.target.files&&event.target.files[0];
  if(!file)return;
  var reader=new FileReader();
  reader.onerror=function(){alert('Photo load nahi ho saki. Dobara select karein.');};
  reader.onload=function(){
    var image=new Image();
    image.onerror=function(){alert('Yeh image file open nahi ho saki.');};
    image.onload=function(){
      var maxSide=1200;
      var scale=Math.min(1,maxSide/Math.max(image.naturalWidth,image.naturalHeight));
      var canvas=document.createElement('canvas');
      canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));
      canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));
      canvas.getContext('2d').drawImage(image,0,0,canvas.width,canvas.height);
      var preview=el(targetId);
      preview.src=canvas.toDataURL('image/jpeg',.78);
      preview.style.display='block';
    };
    image.src=reader.result;
  };
  reader.readAsDataURL(file);
}
async function syncCloudSchedule(payload){
  var apiUrl=(el('cloudApiUrl').value||localStorage.getItem('pro2_cloud_api')||'').trim();
  if(!apiUrl)return;
  try{
    var response=await fetch(apiUrl.replace(/\/$/,'')+'/api/schedules',{
      method:'POST',
      headers:{'Content-Type':'application/json'},
      body:JSON.stringify(payload)
    });
    if(!response.ok)throw new Error(await response.text());
  }catch(error){
    console.warn('Cloud reminder sync failed:',error);
  }
}
function syncCloudMedicine(medicine){
  var startDate=new Date(medicine.start).toISOString().slice(0,10);
  var end=new Date(medicine.start+Number(medicine.days||0)*86400000).toISOString().slice(0,10);
  syncCloudSchedule({
    type:'medicine',id:'med-'+medicine.start,
    patientName:medicine.pn,patientNumber:toIntl(medicine.pnum),
    doctorName:doctor&&doctor.name?doctor.name:'',doctorNumber:doctor&&doctor.num?toIntl(doctor.num,doctor.country):'',
    medicineName:medicine.med,dose:medicine.dose,times:medicine.times,
    startDate:startDate,endDate:end,active:true
  });
}
function makeTimes(){
  var n=Number(el('perDay').value);
  var labels={
    roman:['1st Time - Pehla Time','2nd Time - Dusra Time','3rd Time - Teesra Time'],
    en:['1st Time','2nd Time','3rd Time'],
    ur:['پہلا ٹائم','دوسرا ٹائم','تیسرا ٹائم'],
    ar:['الوقت الأول','الوقت الثاني','الوقت الثالث'],
    zh:['第一次','第二次','第三次'],
    tr:['1. Zaman','2. Zaman','3. Zaman'],
    es:['1ra hora','2da hora','3ra hora'],
    ms:['Masa 1','Masa 2','Masa 3'],
    hi:['पहला समय','दूसरा समय','तीसरा समय'],
    it:['1ª dose','2ª dose','3ª dose'],
    ja:['1回目','2回目','3回目'],
    fr:['1ère prise','2e prise','3e prise']
  };
  var defaults=['09:00','14:00','21:00'];
  var h='';
  for(var i=0;i<n;i++){
    h+="<div class='timeBox'><b>⏰ "+labels[curLang()][i]+"</b><input type='time' class='mtime' value='"+defaults[i]+"'></div>";
  }
  el('timesWrap').innerHTML=h;
}
function addMed(){
  var pn=el('pname').value.trim()||'Ami';
  var pnum=el('pnum').value.trim();
  var med=el('medName').value.trim();
  var qty=Number(el('qty').value||0);
  var days=Number(el('days').value||0);
  var remainingDays=Number(el('remainingDays').value||days);
  var per=Number(el('perDay').value);
  var dose=el('dose').value.trim()||'1 Goli';
  var medPhoto=el('medPreview').src.indexOf('data:image/')===0?el('medPreview').src:'';
  var prescription=el('presPreview').src.indexOf('data:image/')===0?el('presPreview').src:'';
  var times=[];
  document.querySelectorAll('.mtime').forEach(function(inp){if(inp.value)times.push(inp.value);});
  if(!med){alert('Dawai naam likho!');return;}
  if(!pnum){alert('Patient number likho!');return;}
  if(!Number.isFinite(qty)||qty<1){alert('Dawai ki total quantity likho!');return;}
  if(!times.length){alert('Time select karo!');return;}
  var profileDetails={};
  [['age','pAge'],['gender','pGender'],['bp','pBp'],['sugar','pSugar'],['heart','pHeart'],['temp','pTemp'],['weight','pWeight'],['careNotes','pCareNotes']].forEach(function(field){
    var value=el(field[1]).value.trim();
    if(value)profileDetails[field[0]]=value;
  });
  var profileAge=el('pAge').value.trim();
  if(profileAge&&(Number(profileAge)<0||Number(profileAge)>130)){alert('Age 0 se 130 ke darmiyan likhein.');return;}
  if(el('patientPhotoPreview').src.indexOf('data:image/')===0)profileDetails.photo=el('patientPhotoPreview').src;
  if(!upsertPatient(pn,pnum,Object.keys(profileDetails).length?profileDetails:null))return;
  var medicineId='medicine-'+Date.now().toString(36)+'-'+Math.random().toString(36).slice(2,8);
  meds.push({id:medicineId,pn:pn,pnum:pnum,med:med,qty:qty,stockRecorded:true,days:days,remainingDays:remainingDays,per:per,times:times,dose:dose,medPhoto:medPhoto,pres:prescription,start:Date.now(),taken:0,missed:0,done:false,alerted:{}});
  if(!save()){meds.pop();return;}
  syncCloudMedicine(meds[meds.length-1]);
  el('medPreview').style.display='none';el('medPreview').removeAttribute('src');
  el('presPreview').style.display='none';el('presPreview').removeAttribute('src');
  el('medFile').value='';el('presFile').value='';
  el('medName').value='';el('qty').value='';el('days').value='3';el('dose').value='';
  syncRemainingDays();
  alert('Save ho gaya! Har roz '+times.join(', ')+' baje reminder set ho gaya. SMS/WhatsApp bhejne ke liye Send dabayein.');
}
function toggle(i){
  var medicine=meds[i];
  if(!medicine||medicine.done)return;
  medicine.taken=(medicine.taken||0)+1;
  medicine.qty=Math.max(0,Number(medicine.qty||0)-1);
  if(medicine.qty===0)medicine.done=true;
  addHistory(medicine,'taken');
  save();stopAlert();
}
function miss(i){
  var medicine=meds[i];
  if(!medicine)return;
  medicine.missed=(medicine.missed||0)+1;
  addHistory(medicine,'missed');
  if(activeMedicine===medicine)stopAlert();
  save();
}
function del(i){if(confirm('Kya is dawai ko hata dein?')){meds.splice(i,1);save();}}
function clearAll(){if(confirm('Sab saaf kar dun?')){meds=[];save();stopAlert();}}
function beep(){
  try{
    audioContext=audioContext||new (window.AudioContext||window.webkitAudioContext)();
    if(audioContext.state==='suspended')audioContext.resume();
    for(var k=0;k<3;k++){
      var o=audioContext.createOscillator();var g=audioContext.createGain();
      o.connect(g);g.connect(audioContext.destination);o.frequency.value=880;g.gain.value=.25;
      o.start(audioContext.currentTime+k*.4);o.stop(audioContext.currentTime+k*.4+.3);
    }
  }catch(e){}
  if(navigator.vibrate)navigator.vibrate([500,200,500,200,500]);
}
function medicineMessage(m,timeLabel){
  var lang=curLang();
  var prefix=lang==='en'?'Hello':'Assalam-o-Alaikum';
  var leftDays=remainingForMedicine(m);
  var remainingText=leftDays>0?' Course: '+m.days+' din ki, '+leftDays+' din baqi.'
    :' Course complete ho chuka hai.';
  var stockText=typeof m.qty==='number'?' Dawai baqi: '+m.qty+'.':'';
  var doctorText=doctor?' Doctor: '+doctor.name+'.':'';
  if(lang==='en')return prefix+' '+m.pn+'! Medicine: '+m.med+'. Dose: '+m.dose+'. Time: '+timeLabel+'. Course: '+m.days+' days, '+leftDays+' days left.'+stockText+' Please take the medicine.'+doctorText;
  if(lang==='ur')return prefix+' '+m.pn+'! 💊 دوائی: '+m.med+'۔ کھوراک: '+m.dose+'۔ وقت: '+timeLabel+'۔ کورس: '+m.days+' دن، '+leftDays+' دن باقی۔'+stockText+' برائے مہربانی دوا لیں۔'+doctorText;
  if(lang==='ar')return 'السلام عليكم '+m.pn+'! دواء: '+m.med+'، الجرعة: '+m.dose+'، الوقت: '+timeLabel+'، المدة: '+m.days+' يومًا، المتبقي '+leftDays+' يومًا.'+(typeof m.qty==='number'?' الدواء المتبقي: '+m.qty+'.':'')+(doctor?' الطبيب: '+doctor.name+'.':'');
  if(lang==='zh')return '您好 '+m.pn+'！药物：'+m.med+'，剂量：'+m.dose+'，时间：'+timeLabel+'，疗程：'+m.days+'天，剩余'+leftDays+'天。'+(typeof m.qty==='number'?'剩余药物：'+m.qty+'。':'')+(doctor?' 医生：'+doctor.name+'。':'');
  if(lang==='tr')return 'Merhaba '+m.pn+'! İlaç: '+m.med+', Doz: '+m.dose+', Zaman: '+timeLabel+', Kür: '+m.days+' gün, '+leftDays+' gün kaldı.'+(typeof m.qty==='number'?' Kalan ilaç: '+m.qty+'.':'')+(doctor?' Doktor: '+doctor.name+'.':'');
  if(lang==='es')return 'Hola '+m.pn+'! Medicamento: '+m.med+', dosis: '+m.dose+', hora: '+timeLabel+', curso: '+m.days+' días, quedan '+leftDays+' días.'+(typeof m.qty==='number'?' Medicamento restante: '+m.qty+'.':'')+(doctor?' Doctor: '+doctor.name+'.':'');
  if(lang==='ms')return 'Assalamualaikum '+m.pn+'! Ubat: '+m.med+', dos: '+m.dose+', masa: '+timeLabel+', kursus: '+m.days+' hari, baki '+leftDays+' hari.'+(typeof m.qty==='number'?' Ubat baki: '+m.qty+'.':'')+(doctor?' Doktor: '+doctor.name+'.':'');
  if(lang==='hi')return 'नमस्ते '+m.pn+'! दवा: '+m.med+', खुराक: '+m.dose+', समय: '+timeLabel+', अवधि: '+m.days+' दिन, '+leftDays+' दिन बाकी।'+(typeof m.qty==='number'?' दवा बाकी: '+m.qty+'.':'')+(doctor?' डॉक्टर: '+doctor.name+'.':'');
  if(lang==='it')return 'Ciao '+m.pn+'! Farmaco: '+m.med+', dose: '+m.dose+', ora: '+timeLabel+', corso: '+m.days+' giorni, rimangono '+leftDays+' giorni.'+(typeof m.qty==='number'?' Farmaco rimanente: '+m.qty+'.':'')+(doctor?' Medico: '+doctor.name+'.':'');
  if(lang==='ja')return 'こんにちは '+m.pn+'！薬：'+m.med+'、服用量：'+m.dose+'、時間：'+timeLabel+'、期間：'+m.days+'日、残り'+leftDays+'日。'+(typeof m.qty==='number'?'残りの薬：'+m.qty+'。':'')+(doctor?' 医師：'+doctor.name+'。':'');
  if(lang==='fr')return 'Bonjour '+m.pn+' ! Médicament: '+m.med+', dose: '+m.dose+', heure: '+timeLabel+', durée: '+m.days+' jours, reste '+leftDays+' jours.'+(typeof m.qty==='number'?' Médicament restant: '+m.qty+'.':'')+(doctor?' Médecin : '+doctor.name+'.':'');
  return prefix+' '+m.pn+'! 💊 Dawai: '+m.med+'. Dose: '+m.dose+'. Time: '+timeLabel+'.'+remainingText+stockText+' Please dawai kha lein.'+doctorText;
}
function showAlert(m,timeLabel,occurrenceKey){
  var lang=curLang();
  var message=medicineMessage(m,timeLabel);
  if(occurrenceKey&&el('alertBox').style.display==='block'){
    medicineAlertQueue.push({m:m,timeLabel:timeLabel,occurrenceKey:occurrenceKey});
    if('Notification' in window&&Notification.permission==='granted'){
      try{new Notification('💊 '+texts[lang].alert,{body:medicineMessage(m,timeLabel),icon:'icon.svg',tag:'medicine-'+occurrenceKey,requireInteraction:true});}catch(e){}
    }
    beep();
    return;
  }
  activeMedicine=meds.indexOf(m)===-1?null:m;
  activeAppointment=null;
  el('btnTaken').innerHTML=texts[lang].taken;
  el('alertTitle').innerText=texts[lang].alert;
  el('alertText').innerText=m.pn+' - '+m.med+' ('+m.dose+') - '+timeLabel;
  el('waLink').href='https://wa.me/'+toIntl(m.pnum)+'?text='+encodeURIComponent(message);
  el('smsLink').href='sms:+'+toIntl(m.pnum)+'?body='+encodeURIComponent(message);
  el('alertBox').style.display='block';beep();
  if('Notification' in window&&Notification.permission==='granted'){
    var notificationTag=occurrenceKey?'medicine-'+occurrenceKey:'medicine-test-'+encodeURIComponent(timeLabel);
    try{new Notification('💊 '+texts[lang].alert,{body:medicineMessage(m,timeLabel),icon:'icon.svg',tag:notificationTag,requireInteraction:true});}catch(e){}
  }
  if(!ringing)ringing=setInterval(beep,3000);
  if(ringTimeout)clearTimeout(ringTimeout);
  ringTimeout=setTimeout(function(){if(ringing){clearInterval(ringing);ringing=null;}ringTimeout=null;},5*60*1000);
}
function stopAlert(){
  el('alertBox').style.display='none';
  if(ringing){clearInterval(ringing);ringing=null;}
  if(ringTimeout){clearTimeout(ringTimeout);ringTimeout=null;}
  activeMedicine=null;
  activeAppointment=null;
  if(medicineAlertQueue.length){
    var next=medicineAlertQueue.shift();
    showAlert(next.m,next.timeLabel,next.occurrenceKey);
  }
}
function testAlert(){medicineAlertQueue=[];showAlert({pn:el('pname').value||'Ami',pnum:el('pnum').value||'03001234567',med:'Insulin (TEST)',dose:'1 Injection'},'TEST');}
function updateClock(now){
  var language=curLang();
  var locales={roman:'en-PK',en:'en-US',ur:'ur-PK',ar:'ar',zh:'zh-CN',tr:'tr-TR',es:'es-ES',ms:'ms-MY',hi:'hi-IN',it:'it-IT',ja:'ja-JP',fr:'fr-FR'};
  var zoneLabels={roman:'LOCAL TIME',en:'LOCAL TIME',ur:'مقامی وقت',ar:'التوقيت المحلي',zh:'本地时间',tr:'YEREL SAAT',es:'HORA LOCAL',ms:'WAKTU TEMPATAN',hi:'स्थानीय समय',it:'ORA LOCALE',ja:'現地時刻',fr:'HEURE LOCALE'};
  var locale=locales[language]||'en-US';
  el('clockTime').textContent=now.toLocaleTimeString(locale,{hour:'numeric',minute:'2-digit',second:'2-digit'});
  el('clockTime').dateTime=now.toISOString();
  el('clockDate').textContent=now.toLocaleDateString(locale,{weekday:'long',year:'numeric',month:'long',day:'numeric'});
  var timeZone=Intl.DateTimeFormat().resolvedOptions().timeZone||'Local';
  el('clockZone').textContent=zoneLabels[language]+' · '+timeZone;
}
function checkTime(){
  var now=new Date();
  var hh=String(now.getHours()).padStart(2,'0')+':'+String(now.getMinutes()).padStart(2,'0');
  var today=localDateKey(now);
  updateClock(now);
  meds.forEach(function(m){
    var elapsed=Math.floor((Date.now()-m.start)/86400000);
    var withinDuration=!m.days||elapsed<m.days;
    var leftDays=remainingForMedicine(m);
    if(m.days && leftDays<=1 && !m.done){
      var courseKey=today+'_course_'+m.med;
      m.alerted=m.alerted||{};
      if(!m.alerted[courseKey]){
        m.alerted[courseKey]=true;
        save();
        activeMedicine=null;
        var courseText=leftDays===0
          ? 'Aaj '+m.med+' ki course mukammal ho gayi hai. Dawai khatam ho sakti hai.'
          : 'Kal '+m.med+' ki course mukammal ho jayegi. Dawai khatam hone wali hai.';
        el('alertText').innerText=m.pn+' - '+courseText;
        var courseMsg='Assalam-o-Alaikum '+m.pn+'! '+courseText;
        el('waLink').href='https://wa.me/'+toIntl(m.pnum)+'?text='+encodeURIComponent(courseMsg);
        el('smsLink').href='sms:+'+toIntl(m.pnum)+'?body='+encodeURIComponent(courseMsg);
        el('alertBox').style.display='block';
        beep();
        if('Notification' in window&&Notification.permission==='granted'){
          try{new Notification('💊 Dawai Course Warning',{body:courseText,icon:'icon.svg',requireInteraction:true});}catch(e){}
        }
      }
    }
    m.alerted=m.alerted||{};
    (m.times||[]).forEach(function(tm,idx){
      var key=doseOccurrenceKey(m,today,tm);
      if(withinDuration&&tm===hh&&!m.done&&!m.alerted[key]){
        m.alerted[key]=true;
        save();
        showAlert(m,tm+' (Time '+(idx+1)+' / '+m.times.length+')',key);
      }
    });
  });
  appointments.forEach(function(appointment){
    var timestamp=appointmentTime(appointment);
    var timeLeft=timestamp-now.getTime();
    if(Number.isFinite(timestamp)&&timeLeft>0&&timeLeft<=120*60000&&!appointment.alerted){
      appointment.alerted=true;
      if(persistAppointments())showAppointmentAlert(appointment);
    }
  });
}
function show(){
  var lang=curLang();
  var filterLabels=updateMedicineFilters();
  el('alertTitle').innerText=texts[lang].alert;
  el('btnTaken').innerHTML=texts[lang].taken;
  el('waLink').querySelector('button').innerHTML=texts[lang].wa;
  if(doctor&&(doctor.name||doctor.num)){
    var doctorCode=toIntl(doctor.num,doctor.country||getCountry());
    var doctorMessage='Assalam-o-Alaikum Doctor, dawai ke bare me poochna tha.';
    el('doctorBox').innerHTML="<div style='background:#fff7e6;border-radius:12px;padding:12px;margin-top:10px'><b>👨‍⚕️ "+escapeHtml(doctor.name)+"</b><br>"+
      "<span style='font-size:13px'>📞 "+escapeHtml(doctor.num)+"</span><br>"+
      (doctor.note?"<span style='font-size:13px'>📝 "+escapeHtml(doctor.note)+"</span><br>":'')+
      (doctor.nextDate?"<span style='font-size:13px'>📅 "+escapeHtml(doctor.nextDate)+"</span><br>":'')+
      "<a href='tel:+"+doctorCode+"' style='text-decoration:none'><button class='call'>"+texts[lang].call+"</button></a>"+
      "<a href='https://wa.me/"+doctorCode+"?text="+encodeURIComponent(doctorMessage)+"' target='_blank' style='text-decoration:none'><button class='wapp'>"+texts[lang].waDoc+"</button></a>"+
      "<a href='sms:+"+doctorCode+"?body="+encodeURIComponent(doctorMessage)+"' style='text-decoration:none'><button class='blue'>📱 SMS Doctor</button></a></div>";
  }else el('doctorBox').innerHTML='';
  renderAppointments();
  var warn='';
  meds.forEach(function(m){
    m.times=Array.isArray(m.times)?m.times:[];
    if(typeof m.stockRecorded!=='boolean')m.stockRecorded=m.qty!==undefined&&m.qty!==null&&m.qty!=='';
    m.qty=Number(m.qty||0);
    var leftDays=remainingForMedicine(m);
    if(m.stockRecorded&&m.qty>=0&&m.qty<=LOW_STOCK_THRESHOLD){
      var stockText=curLang()==='en'
        ? 'Low-stock information: '+escapeHtml(m.med)+' has '+m.qty+' pill(s) recorded.'
        : 'Low-stock information: '+escapeHtml(m.med)+' ke '+m.qty+' pill(s) recorded hain.';
      warn+="<div class='warn low' role='status' aria-live='polite'>ℹ️ <b>"+stockText+"</b></div>";
    }else if(leftDays<=2&&m.days)warn+="<div class='warn'>⏰ <b>"+escapeHtml(m.med)+" - Sirf "+leftDays+" Din Baqi!</b></div>";
  });
  el('stockWarn').innerHTML=warn;
  var h='';
  var missLabels={roman:'❌ Miss Hui',en:'❌ Missed',ur:'❌ رہ گئی',ar:'❌ فائتة',zh:'❌ 已错过',tr:'❌ Kaçırıldı',es:'❌ Omitida',ms:'❌ Tertinggal',hi:'❌ छूट गई',it:'❌ Saltata',ja:'❌ 飲み忘れ',fr:'❌ Oubliée'};
  var searchTerm=el('medicineSearch').value.trim().toLowerCase();
  var selectedPatient=patients.find(function(patient){return patient.key===el('medicinePatientFilter').value;});
  var selectedStatus=el('medicineStatusFilter').value;
  meds.map(function(medicine,index){return {medicine:medicine,index:index};}).filter(function(entry){
    var medicine=entry.medicine;
    var matchesSearch=!searchTerm||(String(medicine.med||'')+' '+String(medicine.pn||'')+' '+String(medicine.pnum||'')).toLowerCase().indexOf(searchTerm)!==-1;
    var matchesPatient=!selectedPatient||medicine.pnum===selectedPatient.num||patientKey(medicine.pnum)===selectedPatient.key;
    var matchesStatus=selectedStatus==='all'||
      (selectedStatus==='active'&&!medicine.done)||
      (selectedStatus==='completed'&&medicine.done)||
      (selectedStatus==='low'&&medicine.stockRecorded===true&&Number(medicine.qty)>=0&&Number(medicine.qty)<=LOW_STOCK_THRESHOLD);
    return matchesSearch&&matchesPatient&&matchesStatus;
  }).forEach(function(entry){
    var m=entry.medicine;
    var i=entry.index;
    var leftDays=remainingForMedicine(m);
    var times=m.times||[];
    var wa='https://wa.me/'+toIntl(m.pnum)+'?text='+encodeURIComponent(medicineMessage(m,times.join(', ')));
    var countText=lang==='en'?'Times a day':lang==='ur'?'بار روزانہ':lang==='ar'?'مرات يوميًا':lang==='zh'?'次/天':'Baar rozana';
    var doseText=lang==='en'?'Dose':lang==='ur'?'خوراک':lang==='ar'?'الجرعة':lang==='zh'?'剂量':'Dose';
    var remainingDoseText=lang==='en'?'Remaining':lang==='ur'?'باقی دوا':lang==='ar'?'المتبقي':lang==='zh'?'剩余药量':'Baqi';
    var dayText=lang==='en'?'days left':lang==='ur'?'دن باقی':lang==='ar'?'أيام متبقية':lang==='zh'?'天剩余':'Din baqi';
    var takenText=lang==='en'?'Taken':lang==='ur'?'کھا لی':lang==='ar'?'تم تناوله':lang==='zh'?'已服用':'Kha li';
    var missCountText=lang==='en'?'Missed':lang==='ur'?'رہ گئی':lang==='ar'?'فائت':lang==='zh'?'错过':'Miss';
    h+="<div class='item "+(m.done?'done':'')+(m.missed?' missed':'')+"'>"+
      (m.medPhoto?"<img src='"+m.medPhoto+"' class='thumb' alt='Medicine'>":"")+
      "<b>💊 "+escapeHtml(m.med)+" - "+escapeHtml(m.pn)+"</b>"+
      "<p style='font-size:13px;color:#555;margin-top:5px;line-height:1.8'>📱 "+escapeHtml(m.pnum||'')+"<br>⏰ <b>"+countText+":</b> "+times.map(escapeHtml).join(' • ')+"<br>"+
      "💊 "+doseText+": "+escapeHtml(m.dose||'')+" • "+remainingDoseText+": "+m.qty+" • "+leftDays+" "+dayText+" • "+takenText+": "+(m.taken||0)+" • "+missCountText+": "+(m.missed||0)+"</p>"+
      (m.pres?"<img src='"+m.pres+"' class='pres' alt='Prescription'>":"")+
      "<div class='medicine-actions'><button class='green' style='margin:0' onclick='toggle("+i+")'>"+(m.done?'✅ Khatam':texts[lang].taken)+"</button>"+
      "<button class='red' style='margin:0' onclick='miss("+i+")'>"+missLabels[lang]+"</button>"+
      "<a href='"+wa+"' target='_blank' style='flex:1;text-decoration:none'><button class='wapp' style='margin:0'>📱 WhatsApp</button></a>"+
      "<button style='margin:0;background:#ffe8e8;color:#e11;width:42px' onclick='del("+i+")'>✕</button></div></div>";
  });
  el('list').innerHTML=h||"<p style='text-align:center;color:#718096;margin-top:18px'>"+(meds.length?filterLabels.empty:uiText[lang].none)+"</p>";
  renderHealthHistory();
  updateDashboard();
}

window.toggle=toggle;window.del=del;window.stopAlert=stopAlert;window.makeTimes=makeTimes;window.setLang=setLang;window.saveCountry=saveCountry;
window.enableNoti=enableNoti;window.testAlert=testAlert;window.saveDoctor=saveDoctor;window.previewImage=previewImage;window.addMed=addMed;window.clearAll=clearAll;
window.markAlertTaken=markAlertTaken;window.miss=miss;window.deleteAppointment=deleteAppointment;
window.deleteHealthCheck=deleteHealthCheck;
el('notifyBtn').addEventListener('click',enableNoti);el('testBtn').addEventListener('click',testAlert);
function setAuthPage(page){
  var creating=page==='create';
  el('loginForm').hidden=creating;
  el('createAccountForm').hidden=!creating;
  el('authTitle').textContent=creating?'Create caregiver account':'Caregiver sign in';
  el('loginError').textContent='';
  el('createAccountError').textContent='';
}
async function updateAuthStatus(){
  try{
    var result=await window.MyParentsApi.getCurrentUser();
    var user=result.user||{};
    var signedIn=window.MyParentsApi.hasSession();
    el('authUser').textContent=signedIn
      ? 'Signed in as '+(user.name||user.email||'caregiver')+'.'
      : 'Local caregiver mode. Sign in to connect to the care API.';
    el('authBtn').textContent=signedIn?'Signed in · '+(user.name||'Caregiver'):'Caregiver sign in';
    el('authLogoutBtn').hidden=!signedIn;
  }catch(_error){
    el('authUser').textContent='Local caregiver mode. Sign in to connect to the care API.';
    el('authBtn').textContent='Caregiver sign in';
    el('authLogoutBtn').hidden=true;
  }
}
el('authBtn').addEventListener('click',function(){
  setAuthPage('login');
  if(typeof el('authDialog').showModal==='function')el('authDialog').showModal();
  else el('authDialog').setAttribute('open','');
  updateAuthStatus();
});
el('authCloseBtn').addEventListener('click',function(){el('authDialog').close();});
el('createAccountLink').addEventListener('click',function(){setAuthPage('create');});
el('backToLoginBtn').addEventListener('click',function(){setAuthPage('login');});
el('loginForm').addEventListener('submit',async function(event){
  event.preventDefault();
  el('loginError').textContent='';
  try{
    await window.MyParentsApi.login({email:el('authEmail').value.trim(),password:el('authPassword').value});
    await updateAuthStatus();
    el('authDialog').close();
  }catch(error){el('loginError').textContent=error.message||'Sign in failed.';}
});
el('createAccountForm').addEventListener('submit',async function(event){
  event.preventDefault();
  el('createAccountError').textContent='';
  try{
    await window.MyParentsApi.createAccount({
      name:el('accountName').value.trim(),
      email:el('accountEmail').value.trim(),
      password:el('accountPassword').value
    });
    await updateAuthStatus();
    el('authDialog').close();
  }catch(error){el('createAccountError').textContent=error.message||'Account creation failed.';}
});
el('authLogoutBtn').addEventListener('click',function(){
  window.MyParentsApi.logout();
  setAuthPage('login');
  updateAuthStatus();
});
window.MyParentsApi.getCurrentUser().then(function(result){
  var user=result.user||{};
  el('authBtn').textContent=user.local?'Caregiver sign in':'Signed in · '+(user.name||'Caregiver');
}).catch(function(){});
el('saveDoctorBtn').addEventListener('click',saveDoctor);
el('saveDoctorNotesBtn').addEventListener('click',saveDoctorNotes);
el('saveAppointmentBtn').addEventListener('click',saveAppointment);
el('patientSelect').addEventListener('change',selectPatient);
el('savePatientBtn').addEventListener('click',savePatient);
el('deletePatientBtn').addEventListener('click',deletePatient);
el('saveHealthCheckBtn').addEventListener('click',saveHealthCheck);
el('cloudApiUrl').addEventListener('change',function(){localStorage.setItem('pro2_cloud_api',el('cloudApiUrl').value.trim());});
el('patientPhoto').addEventListener('change',function(event){previewImage(event,'patientPhotoPreview');});
el('patientSearch').addEventListener('input',renderPatientDirectory);
el('patientDirectoryList').addEventListener('click',function(event){
  var button=event.target.closest('button[data-patient-key]');
  if(button)selectPatientByKey(button.getAttribute('data-patient-key'));
});
el('medicineSearch').addEventListener('input',show);
el('medicinePatientFilter').addEventListener('change',show);
el('medicineStatusFilter').addEventListener('change',show);
el('tabBtn1').addEventListener('click',function(){showTab(1);});
el('tabBtn2').addEventListener('click',function(){showTab(2);});
el('clearHistoryBtn').addEventListener('click',clearHistory);
el('medFile').addEventListener('change',function(event){previewImage(event,'medPreview');});
el('presFile').addEventListener('change',function(event){previewImage(event,'presPreview');});
el('addMedBtn').addEventListener('click',addMed);el('clearBtn').addEventListener('click',clearAll);el('perDay').addEventListener('change',makeTimes);
el('days').addEventListener('change',syncRemainingDays);

window.addEventListener('beforeinstallprompt',function(event){event.preventDefault();deferredPrompt=event;el('installBtn').classList.add('show');});
el('installBtn').addEventListener('click',async function(){if(!deferredPrompt)return;deferredPrompt.prompt();await deferredPrompt.userChoice;deferredPrompt=null;el('installBtn').classList.remove('show');});
if('serviceWorker' in navigator){window.addEventListener('load',function(){navigator.serviceWorker.register('sw.js').catch(function(){});});}

var savedLang=localStorage.getItem('pro2_lang');if(savedLang)el('lang').value=savedLang;
var savedC=localStorage.getItem('pro2_country');if(savedC)el('country').value=savedC;
var savedCloudApi=localStorage.getItem('pro2_cloud_api');if(savedCloudApi)el('cloudApiUrl').value=savedCloudApi;
 migratePatients();updatePatientOptions();
if(patients.length){el('patientSelect').value=patients[0].key;selectPatient();}
if(doctor){
  el('dname').value=doctor.name||'';el('dnum').value=doctor.num||'';
  el('doctorCountry').value=doctor.country||savedC||getCountry();
  el('doctorNote').value=doctor.note||'';el('doctorNextDate').value=doctor.nextDate||'';
}else el('doctorCountry').value=savedC||getCountry();
makeTimes();syncRemainingDays();setLang();show();setInterval(checkTime,1000);
