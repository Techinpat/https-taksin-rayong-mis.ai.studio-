import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import { Globe, Check, ChevronDown, ShieldCheck, Search } from 'lucide-react';

export type SupportedLanguageCode =
  | 'th'
  | 'en-US'
  | 'tl'
  | 'zh-CN'
  | 'my'
  | 'lo'
  | 'km'
  | 'ja'
  | 'es'
  | 'de'
  | 'it'
  | 'ms-Arab'
  | 'id'
  | 'ko';

export interface LanguageOption {
  code: SupportedLanguageCode;
  shortCode: string;
  googleTranslateCode: string;
  flag: string;
  nativeName: string;
  thaiName: string;
  displayLabel: string;
  isDefault?: boolean;
  isRtl?: boolean;
}

export const SUPPORTED_LANGUAGES: LanguageOption[] = [
  { code: 'th', shortCode: 'TH', googleTranslateCode: 'th', flag: '🇹🇭', nativeName: 'ไทย', thaiName: 'ภาษาไทย (Thai - th)', displayLabel: 'ไทย (Thai)', isDefault: true },
  { code: 'en-US', shortCode: 'EN', googleTranslateCode: 'en', flag: '🇺🇸', nativeName: 'English (USA)', thaiName: 'ภาษาอังกฤษ USA (English - en-US)', displayLabel: 'English (USA)' },
  { code: 'tl', shortCode: 'TL', googleTranslateCode: 'tl', flag: '🇵🇭', nativeName: 'Filipino', thaiName: 'ภาษาฟิลิปปินส์ (Filipino - tl)', displayLabel: 'Filipino (ฟิลิปปินส์)' },
  { code: 'zh-CN', shortCode: 'ZH', googleTranslateCode: 'zh-CN', flag: '🇨🇳', nativeName: '中文', thaiName: 'ภาษาจีน (中文 - zh-CN)', displayLabel: '中文 (จีน)' },
  { code: 'my', shortCode: 'MY', googleTranslateCode: 'my', flag: '🇲🇲', nativeName: 'မြန်မာဘာသာ', thaiName: 'ภาษาพม่า (မြန်မာဘာသာ - my)', displayLabel: 'မြန်မာ (พม่า)' },
  { code: 'lo', shortCode: 'LO', googleTranslateCode: 'lo', flag: '🇱🇦', nativeName: 'ພາສາລາວ', thaiName: 'ภาษาลาว (ພາສາລາວ - lo)', displayLabel: 'ລາວ (ลาว)' },
  { code: 'km', shortCode: 'KM', googleTranslateCode: 'km', flag: '🇰🇭', nativeName: 'ភាសាខ្មែរ', thaiName: 'ภาษาเขมร (ភាសាខ្មែរ - km)', displayLabel: 'ខ្មែរ (เขมร)' },
  { code: 'ja', shortCode: 'JA', googleTranslateCode: 'ja', flag: '🇯🇵', nativeName: '日本語', thaiName: 'ภาษาญี่ปุ่น (日本語 - ja)', displayLabel: '日本語 (ญี่ปุ่น)' },
  { code: 'es', shortCode: 'ES', googleTranslateCode: 'es', flag: '🇪🇸', nativeName: 'Español', thaiName: 'ภาษาสเปน (Español - es)', displayLabel: 'Español (สเปน)' },
  { code: 'de', shortCode: 'DE', googleTranslateCode: 'de', flag: '🇩🇪', nativeName: 'Deutsch', thaiName: 'ภาษาเยอรมัน (Deutsch - de)', displayLabel: 'Deutsch (เยอรมัน)' },
  { code: 'it', shortCode: 'IT', googleTranslateCode: 'it', flag: '🇮🇹', nativeName: 'Italiano', thaiName: 'ภาษาอิตาลี (Italiano - it)', displayLabel: 'Italiano (อิตาลี)' },
  { code: 'ms-Arab', shortCode: 'MS', googleTranslateCode: 'ms', flag: '🇲🇾', nativeName: 'بهاس جاوي / Jawi', thaiName: 'ภาษายาวี (بهاس جاوي / Jawi - ms-Arab)', displayLabel: 'جاوي (ยาวี)', isRtl: false },
  { code: 'id', shortCode: 'ID', googleTranslateCode: 'id', flag: '🇮🇩', nativeName: 'Bahasa Indonesia', thaiName: 'ภาษาอินโดนีเซีย (Bahasa Indonesia - id)', displayLabel: 'Indonesia (อินโดนีเซีย)' },
  { code: 'ko', shortCode: 'KO', googleTranslateCode: 'ko', flag: '🇰🇷', nativeName: '한국어', thaiName: 'ภาษาเกาหลี (한국어 - ko)', displayLabel: '한국어 (เกาหลี)' },
];

export const TRCT_LANGUAGE_CHANGED_EVENT = 'trct:language-changed';
const STORAGE_PREFIX = 'trct_app_language_v1';

// Core UI Dictionary for Menus, Department Groups, Header Controls & Common Buttons across all 14 languages
export const CORE_UI_DICTIONARY: Record<string, Partial<Record<SupportedLanguageCode, string>>> = {
  'เมนูระบบบริหารงานวิทยาลัย': {
    th: 'เมนูระบบบริหารงานวิทยาลัย',
    'en-US': 'College MIS Menu',
    tl: 'Menu ng Pamamahala',
    'zh-CN': '学院管理菜单',
    my: 'ကောလိပ်စီမံခန့်ခွဲမှုမီနူး',
    lo: 'ເມນູບໍລິຫານວິທະຍາໄລ',
    km: 'ម៉ឺនុយគ្រប់គ្រងមហាវិទ្យាល័យ',
    ja: '学院管理メニュー',
    es: 'Menú de Gestión',
    de: 'Hochschulmenü',
    it: 'Menu Gestione',
    'ms-Arab': 'مينو ڤڠوروسن كوليج',
    id: 'Menu Manajemen Kampus',
    ko: '대학 행정 메뉴',
  },
  'คู่มือแนะนำการใช้งาน': {
    th: 'คู่มือแนะนำการใช้งาน',
    'en-US': 'Interactive Tour',
    tl: 'Gabay sa Paggamit',
    'zh-CN': '使用指南',
    my: 'အသုံးပြုနည်းလမ်းညွှန်',
    lo: 'ຄູ່ມືແນະນຳການນຳໃຊ້',
    km: 'មគ្គុទ្ទេសក៍ប្រើប្រាស់',
    ja: '操作ガイド',
    es: 'Guía Interactiva',
    de: 'Benutzerführung',
    it: 'Guida Interattiva',
    'ms-Arab': 'ڤندوان ڤڠݢوناءن',
    id: 'Panduan Interaktif',
    ko: '사용 가이드',
  },
  'ตั้งค่าธีม': {
    th: 'ตั้งค่าธีม',
    'en-US': 'Theme',
    tl: 'Tema',
    'zh-CN': '主题设置',
    my: 'အပြင်အဆင်',
    lo: 'ຕັ້ງຄ່າທີມ',
    km: 'កំណត់ផ្ទៃរូបរាង',
    ja: 'テーマ設定',
    es: 'Tema',
    de: 'Design',
    it: 'Tema',
    'ms-Arab': 'تتڤن تيما',
    id: 'Tema',
    ko: '테마 설정',
  },
  'ส่งออกเอกสาร': {
    th: 'ส่งออกเอกสาร',
    'en-US': 'Report & Export',
    tl: 'I-export ang Ulat',
    'zh-CN': '导出文档',
    my: 'စာရွက်စာတမ်းထုတ်ယူရန်',
    lo: 'ສົ່ງອອກເອກະສານ',
    km: 'នាំចេញឯកសារ',
    ja: '帳票出力',
    es: 'Exportar',
    de: 'Exportieren',
    it: 'Esporta',
    'ms-Arab': 'ايكسڤورت دوكومن',
    id: 'Ekspor Laporan',
    ko: '문서 내보내기',
  },
  'พรีวิวและส่งออกเอกสาร (Report & Export)': {
    th: 'พรีวิวและส่งออกเอกสาร (Report & Export)',
    'en-US': 'Report Preview & Export',
    tl: 'Preview at Pag-export ng Ulat',
    'zh-CN': '公文预览与导出',
    my: 'အစီရင်ခံစာကြည့်ရှုထုတ်ယူရန်',
    lo: 'ຕົວຢ່າງ ແລະ ສົ່ງອອກເອກະສານ',
    km: 'មើលជាមុន និងនាំចេញឯកសារ',
    ja: '帳票プレビュー・出力',
    es: 'Vista previa y exportación',
    de: 'Berichtsvorschau & Export',
    it: 'Anteprima ed esportazione',
    'ms-Arab': 'ڤراتينجاو دان ايكسڤورت لاڤورن',
    id: 'Pratinjau & Ekspor Laporan',
    ko: '보고서 미리보기 및 내보내기',
  },
  'ซิงค์ข้อมูล': {
    th: 'ซิงค์ข้อมูล',
    'en-US': 'Sync DB',
    tl: 'I-sync',
    'zh-CN': '同步数据',
    my: 'ဒေတာချိတ်ဆက်ရန်',
    lo: 'ຊິງຄ໌ຂໍ້ມູນ',
    km: 'ធ្វើសមកាលកម្ម',
    ja: 'データ同期',
    es: 'Sincronizar',
    de: 'Synchronisieren',
    it: 'Sincronizza',
    'ms-Arab': 'سيڠكرون داتا',
    id: 'Sinkronkan',
    ko: '데이터 동기화',
  },
  'ออกจากระบบ': {
    th: 'ออกจากระบบ',
    'en-US': 'Log Out',
    tl: 'Mag-log out',
    'zh-CN': '退出登录',
    my: 'ထွက်ရန်',
    lo: 'ອອກຈາກລະບົບ',
    km: 'ចាកចេញ',
    ja: 'ログアウト',
    es: 'Cerrar sesión',
    de: 'Abmelden',
    it: 'Esci',
    'ms-Arab': 'كلوار دري سيستم',
    id: 'Keluar',
    ko: '로그아웃',
  },
  // Sidebar Groups
  'ปฏิบัติการหลัก': {
    th: 'ปฏิบัติการหลัก',
    'en-US': 'Core Operations',
    tl: 'Pangunahing Operasyon',
    'zh-CN': '核心业务',
    my: 'အဓိကလုပ်ငန်းစဉ်များ',
    lo: 'ວຽກງານຫຼັກ',
    km: 'ប្រតិបត្តិការសំខាន់',
    ja: '主要業務',
    es: 'Operaciones Principales',
    de: 'Kernbetrieb',
    it: 'Operazioni Principali',
    'ms-Arab': 'اوڤراسي اوتام',
    id: 'Operasi Utama',
    ko: '핵심 업무',
  },
  'โครงสร้างและบุคลากร': {
    th: 'โครงสร้างและบุคลากร',
    'en-US': 'Organization & Personnel',
    tl: 'Organisasyon at Tauhan',
    'zh-CN': '组织架构与人事',
    my: 'ဖွဲ့စည်းပုံနှင့် ဝန်ထမ်း',
    lo: 'ໂຄງສ້າງ ແລະ ບຸກຄະລາກອນ',
    km: 'រចនាសម្ព័ន្ធ និងបុគ្គលិក',
    ja: '組織・人事',
    es: 'Organización y Personal',
    de: 'Organisation & Personal',
    it: 'Organizzazione e Personale',
    'ms-Arab': 'اورݢانيساسي دان كاكيتاڠن',
    id: 'Organisasi & SDM',
    ko: '조직 및 인사',
  },
  'กลุ่มงานบริหารทรัพยากร': {
    th: 'กลุ่มงานบริหารทรัพยากร',
    'en-US': 'Resource Management Division',
    tl: 'Dibisyon ng Pamamahala ng Yaman',
    'zh-CN': '资源管理处',
    my: 'အရင်းအမြစ်စီမံခန့်ခွဲမှုဌာန',
    lo: 'ຝ່າຍບໍລິຫານຊັບພະຍາກອນ',
    km: 'ផ្នែកគ្រប់គ្រងធនធាន',
    ja: '資源管理部門',
    es: 'Gestión de Recursos',
    de: 'Ressourcenverwaltung',
    it: 'Gestione Risorse',
    'ms-Arab': 'بهاݢين ڤڠوروسن سومبر',
    id: 'Divisi Manajemen Sumber Daya',
    ko: '자원관리부',
  },
  'กลุ่มงานบริหารทรัพยากร / งานบุคคล': {
    th: 'กลุ่มงานบริหารทรัพยากร / งานบุคคล',
    'en-US': 'Resources & Human Affairs',
    tl: 'Yaman at Yamang-Tao',
    'zh-CN': '资源与人事处',
    my: 'အရင်းအမြစ်နှင့် လူ့စွမ်းအားအရင်းအမြစ်',
    lo: 'ຊັບພະຍາກອນ ແລະ ບຸກຄະລາກອນ',
    km: 'ធនធាន និងបុគ្គលិក',
    ja: '総務・人事部門',
    es: 'Recursos y Personal',
    de: 'Ressourcen & Personalwesen',
    it: 'Risorse e Personale',
    'ms-Arab': 'سومبر دان حال احوال ڤكرجا',
    id: 'Sumber Daya & Kepegawaian',
    ko: '자원 및 인사과',
  },
  'กลุ่มงานแผนงานและงบประมาณ': {
    th: 'กลุ่มงานแผนงานและงบประมาณ',
    'en-US': 'Planning & Budget Division',
    tl: 'Pagpaplano at Badyet',
    'zh-CN': '规划与预算处',
    my: 'စီမံကိန်းနှင့် ဘတ်ဂျက်ဌာန',
    lo: 'ຝ່າຍແຜນການ ແລະ ງົບປະມານ',
    km: 'ផ្នែកផែនការ និងថវិកា',
    ja: '企画・予算部門',
    es: 'Planificación y Presupuesto',
    de: 'Planung & Budget',
    it: 'Pianificazione e Budget',
    'ms-Arab': 'بهاݢين ڤرانچڠن دان باجيت',
    id: 'Divisi Perencanaan & Anggaran',
    ko: '기획예산부',
  },
  'กลุ่มงานวิชาการ': {
    th: 'กลุ่มงานวิชาการ',
    'en-US': 'Academic Affairs Division',
    tl: 'Dibisyon ng Akademiko',
    'zh-CN': '教务处',
    my: 'ပညာရေးဌာန',
    lo: 'ຝ່າຍວິຊາການ',
    km: 'ផ្នែកកិច្ចការសិក្សា',
    ja: '教務部門',
    es: 'Asuntos Académicos',
    de: 'Akademische Angelegenheiten',
    it: 'Affari Accademici',
    'ms-Arab': 'بهاݢين حال احوال اكاديميك',
    id: 'Divisi Akademik',
    ko: '교무처',
  },
  'กลุ่มงานกิจการนักเรียน / บริหารทั่วไป': {
    th: 'กลุ่มงานกิจการนักเรียน / บริหารทั่วไป',
    'en-US': 'Student Affairs & General Admin',
    tl: 'Gawaing Pang-estudyante',
    'zh-CN': '学生事务与综合行政',
    my: 'ကျောင်းသားရေးရာနှင့် အထွေထွေ',
    lo: 'ກິດຈະການນັກຮຽນ ແລະ ບໍລິຫານທົ່ວໄປ',
    km: 'កិច្ចការនិស្សិត និងរដ្ឋបាលទូទៅ',
    ja: '学生支援・総務',
    es: 'Asuntos Estudiantiles',
    de: 'Studierendenwesen',
    it: 'Affari Studenteschi',
    'ms-Arab': 'حال احوال ڤلاجر دان ڤنتدبيرن',
    id: 'Kesiswaan & Administrasi Umum',
    ko: '학생지원 및 일반행정',
  },
  'กลุ่มงานพัฒนานักเรียน นักศึกษา': {
    th: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
    'en-US': 'Student Development Division',
    tl: 'Pagpapaunlad ng Mag-aaral',
    'zh-CN': '学生发展处',
    my: 'ကျောင်းသားဖွံ့ဖြိုးတိုးတက်ရေးဌာန',
    lo: 'ຝ່າຍພັດທະນານັກຮຽນ ນັກສຶກສາ',
    km: 'ផ្នែកអភិវឌ្ឍន៍និស្សិត',
    ja: '学生育成部門',
    es: 'Desarrollo Estudiantil',
    de: 'Schülerentwicklung',
    it: 'Sviluppo Studentesco',
    'ms-Arab': 'بهاݢين ڤمباڠونن ڤلاجر',
    id: 'Divisi Pengembangan Siswa',
    ko: '학생개발부',
  },
  'ดูแลผู้เรียนและความปลอดภัย': {
    th: 'ดูแลผู้เรียนและความปลอดภัย',
    'en-US': 'Student Care & Safety',
    tl: 'Pangangalaga at Kaligtasan',
    'zh-CN': '学生关爱与安全',
    my: 'ကျောင်းသားစောင့်ရှောက်ရေးနှင့် လုံခြုံရေး',
    lo: 'ດູແລຜູ້ຮຽນ ແລະ ຄວາມປອດໄພ',
    km: 'ការថែទាំ និងសុវត្ថិភាពសិស្ស',
    ja: '生徒ケア・安全管理',
    es: 'Cuidado y Seguridad Estudiantil',
    de: 'Betreuung & Sicherheit',
    it: 'Cura e Sicurezza Studenti',
    'ms-Arab': 'ڤنجاݢاءن دان كسلامتن ڤلاجر',
    id: 'Pendampingan & Keamanan Siswa',
    ko: '학생 보호 및 안전',
  },
  'บริการกลางและสื่อสารองค์กร': {
    th: 'บริการกลางและสื่อสารองค์กร',
    'en-US': 'Central Services & PR',
    tl: 'Pangunahing Serbisyo at Komunikasyon',
    'zh-CN': '综合服务与宣传',
    my: 'ဗဟိုဝန်ဆောင်မှုနှင့် ဆက်သွယ်ရေး',
    lo: 'ບໍລິການກາງ ແລະ ສື່ສານອົງກອນ',
    km: 'សេវាកណ្តាល និងទំនាក់ទំនង',
    ja: '総合サービス・広報',
    es: 'Servicios Centrales y Comunicación',
    de: 'Zentrale Dienste & PR',
    it: 'Servizi Centrali e Comunicazione',
    'ms-Arab': 'ڤرخدمتن ڤوست دان كومونيكاسي',
    id: 'Layanan Pusat & Humas',
    ko: '중앙서비스 및 홍보',
  },
  'กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป': {
    th: 'กลุ่มงานสื่อสารองค์กร / บริหารทั่วไป',
    'en-US': 'Corporate Comms & General Admin',
    tl: 'Komunikasyon at Administrasyon',
    'zh-CN': '企业传讯与综合行政',
    my: 'ဆက်သွယ်ရေးနှင့် အထွေထွေစီမံခန့်ခွဲမှု',
    lo: 'ສື່ສານອົງກອນ ແລະ ບໍລິຫານທົ່ວໄປ',
    km: 'ទំនាក់ទំនងសាធារណៈ និងរដ្ឋបាល',
    ja: '広報・総務部門',
    es: 'Comunicación Corporativa',
    de: 'Unternehmenskommunikation',
    it: 'Comunicazione Aziendale',
    'ms-Arab': 'كومونيكاسي دان ڤنتدبيرن',
    id: 'Komunikasi & Administrasi',
    ko: '홍보 및 일반행정',
  },
  'ข้อมูลองค์กรและสถิติประจำปี': {
    th: 'ข้อมูลองค์กรและสถิติประจำปี',
    'en-US': 'Organization & Annual Stats',
    tl: 'Impormasyon at Estadistika',
    'zh-CN': '机构概况与年度统计',
    my: 'အဖွဲ့အစည်းနှင့် နှစ်စဉ်စာရင်းအင်း',
    lo: 'ຂໍ້ມູນອົງກອນ ແລະ ສະຖິຕິປະຈຳປີ',
    km: 'ព័ត៌មានស្ថាប័ន និងស្ថិតិប្រចាំឆ្នាំ',
    ja: '組織情報・年次統計',
    es: 'Organización y Estadísticas',
    de: 'Organisation & Jahresstatistik',
    it: 'Organizzazione e Statistiche',
    'ms-Arab': 'معلومات اورݢانيساسي دان ستاتيستيك',
    id: 'Profil Organisasi & Statistik',
    ko: '기관 정보 및 연간 통계',
  },
  'ระบบและบัญชีผู้ใช้': {
    th: 'ระบบและบัญชีผู้ใช้',
    'en-US': 'System & User Accounts',
    tl: 'Sistema at mga Account',
    'zh-CN': '系统与账户管理',
    my: 'စနစ်နှင့် အသုံးပြုသူအကောင့်များ',
    lo: 'ລະບົບ ແລະ ບັນຊີຜູ້ໃຊ້',
    km: 'ប្រព័ន្ធ និងគណនីអ្នកប្រើ',
    ja: 'システム・アカウント',
    es: 'Sistema y Cuentas',
    de: 'System & Benutzerkonten',
    it: 'Sistema e Account Utente',
    'ms-Arab': 'سيستم دان اكاءون ڤڠݢونا',
    id: 'Sistem & Akun Pengguna',
    ko: '시스템 및 사용자 계정',
  },
  // Core Menu Labels
  'งานของฉัน': {
    th: 'งานของฉัน',
    'en-US': 'My Workspace',
    tl: 'Aking Gawain',
    'zh-CN': '我的工作台',
    my: 'ကျွန်ုပ်၏အလုပ်ခွင်',
    lo: 'ວຽກຂອງຂ້ອຍ',
    km: 'ការងាររបស់ខ្ញុំ',
    ja: 'マイワークスペース',
    es: 'Mi Espacio',
    de: 'Mein Arbeitsbereich',
    it: 'Il Mio Spazio',
    'ms-Arab': 'روڠ كرجا ساي',
    id: 'Ruang Kerja Saya',
    ko: '내 작업실',
  },
  'แจ้งเตือนสถานะงาน (Smart Notification)': {
    th: 'แจ้งเตือนสถานะงาน (Smart Notification)',
    'en-US': 'Smart Notifications',
    tl: 'Mga Abiso',
    'zh-CN': '智能通知中心',
    my: 'အသိပေးချက်များ',
    lo: 'ແຈ້ງເຕືອນສະຖານະວຽກ',
    km: 'ការជូនដំណឹងឆ្លាតវៃ',
    ja: 'スマート通知',
    es: 'Notificaciones Inteligentes',
    de: 'Benachrichtigungen',
    it: 'Notifiche Smart',
    'ms-Arab': 'نوتيفيكاسي ڤينتر',
    id: 'Notifikasi Pintar',
    ko: '스마트 알림',
  },
  'ศูนย์สนทนาและประสานงาน (Direct Chat)': {
    th: 'ศูนย์สนทนาและประสานงาน (Direct Chat)',
    'en-US': 'Direct Chat',
    tl: 'Direktang Chat',
    'zh-CN': '即时通讯中心',
    my: 'တိုက်ရိုက်စကားပြောခန်း',
    lo: 'ສູນສົນທະນາ ແລະ ປະສານງານ',
    km: 'មជ្ឈមណ្ឌលជជែកផ្ទាល់',
    ja: 'ダイレクトチャット',
    es: 'Chat Directo',
    de: 'Direktchat',
    it: 'Chat Diretta',
    'ms-Arab': 'ڤوست سيمبڠ دان كوورديناسي',
    id: 'Obrolan Langsung',
    ko: '다이렉트 채팅',
  },
  'แดชบอร์ดผู้บริหาร': {
    th: 'แดชบอร์ดผู้บริหาร',
    'en-US': 'Executive Dashboard',
    tl: 'Dashboard ng Tagapamahala',
    'zh-CN': '领导驾驶舱',
    my: 'အမှုဆောင်ဒက်ရှ်ဘုတ်',
    lo: 'ແດຊບອດຜູ້ບໍລິຫານ',
    km: 'ផ្ទាំងគ្រប់គ្រងនាយក',
    ja: '経営ダッシュボード',
    es: 'Panel Ejecutivo',
    de: 'Management-Dashboard',
    it: 'Dashboard Direzionale',
    'ms-Arab': 'ڤاڤن ڤمندو ايكسيكوتيف',
    id: 'Dasbor Eksekutif',
    ko: '경영진 대시보드',
  },
  'วิเคราะห์ภาระงาน (Workload)': {
    th: 'วิเคราะห์ภาระงาน (Workload)',
    'en-US': 'Executive Workload',
    tl: 'Pagsusuri ng Trabaho',
    'zh-CN': '工作负荷分析',
    my: 'လုပ်ငန်းတာဝန်ခွဲခြမ်းစိတ်ဖြာမှု',
    lo: 'ວິເຄາະພາລະວຽກ',
    km: 'វិភាគបន្ទុកការងារ',
    ja: '業務負荷分析',
    es: 'Análisis de Carga Laboral',
    de: 'Arbeitsbelastungsanalyse',
    it: 'Analisi Carico di Lavoro',
    'ms-Arab': 'اناليسيس ببن كرجا',
    id: 'Analisis Beban Kerja',
    ko: '업무량 분석',
  },
  'ระบบงานกลุ่มงาน': {
    th: 'ระบบงานกลุ่มงาน',
    'en-US': 'Department Operations',
    tl: 'Operasyon ng Departamento',
    'zh-CN': '部门业务系统',
    my: 'ဌာနဆိုင်ရာလုပ်ငန်းများ',
    lo: 'ລະບົບວຽກພະແນກ',
    km: 'ប្រព័ន្ធការងារផ្នែក',
    ja: '部門業務システム',
    es: 'Operaciones por Área',
    de: 'Abteilungsbetrieb',
    it: 'Operazioni di Dipartimento',
    'ms-Arab': 'اوڤراسي جابتن',
    id: 'Operasional Departemen',
    ko: '부서 업무 시스템',
  },
  'ผังโครงสร้างองค์กร': {
    th: 'ผังโครงสร้างองค์กร',
    'en-US': 'Organization Chart',
    tl: 'Tsart ng Organisasyon',
    'zh-CN': '组织结构图',
    my: 'အဖွဲ့အစည်းဖွဲ့စည်းပုံ',
    lo: 'ແຜນຜັງອົງກອນ',
    km: 'តារាងរចនាសម្ព័ន្ធអង្គភាព',
    ja: '組織図',
    es: 'Organigrama',
    de: 'Organigramm',
    it: 'Organigramma',
    'ms-Arab': 'چرتا اورݢانيساسي',
    id: 'Struktur Organisasi',
    ko: '조직도',
  },
  'ทำเนียบผู้บริหารและบุคลากร': {
    th: 'ทำเนียบผู้บริหารและบุคลากร',
    'en-US': 'Personnel Directory',
    tl: 'Direktoryo ng Tauhan',
    'zh-CN': '教职工名录',
    my: 'အမှုဆောင်နှင့် ဝန်ထမ်းစာရင်း',
    lo: 'ທຳນຽບຜູ້ບໍລິຫານ ແລະ ບຸກຄະລາກອນ',
    km: 'បញ្ជីនាមនាយក និងបុគ្គលិក',
    ja: '教職員名簿',
    es: 'Directorio de Personal',
    de: 'Personalverzeichnis',
    it: 'Elenco del Personale',
    'ms-Arab': 'ديريكتوري كاكيتاڠن',
    id: 'Direktori Pegawai',
    ko: '교직원 명부',
  },
  'บริหารจัดการกีฬาสี & PR': {
    th: 'บริหารจัดการกีฬาสี & PR',
    'en-US': 'Intramural Sports & PR',
    tl: 'Pamamahala ng Palakasan',
    'zh-CN': '校运会管理与宣传',
    my: 'ကျောင်းတွင်းအားကစားစီမံခန့်ခွဲမှု',
    lo: 'ບໍລິຫານກິລາສີ & PR',
    km: 'គ្រប់គ្រងកីឡាផ្ទៃក្នុង',
    ja: '校内体育大会・広報',
    es: 'Deportes Internos y PR',
    de: 'Schulsport & PR',
    it: 'Sport Interni e PR',
    'ms-Arab': 'ڤڠوروسن سوكن دالمن',
    id: 'Olahraga Internal & PR',
    ko: '교내 체육대회 및 홍보',
  },
  'บริหารจัดการโครงการครบวงจร (Project Lifecycle)': {
    th: 'บริหารจัดการโครงการครบวงจร (Project Lifecycle)',
    'en-US': 'Project Lifecycle & Budget',
    tl: 'Pamamahala ng Proyekto',
    'zh-CN': '项目全周期与预算',
    my: 'စီမံကိန်းစီမံခန့်ခွဲမှုစနစ်',
    lo: 'ບໍລິຫານໂຄງການຄົບວົງຈອນ',
    km: 'គ្រប់គ្រងគម្រោងពេញលេញ',
    ja: 'プロジェクト・予算管理',
    es: 'Gestión de Proyectos',
    de: 'Projekt- & Budgetverwaltung',
    it: 'Gestione Progetti e Budget',
    'ms-Arab': 'ڤڠوروسن ڤروجيك دان باجيت',
    id: 'Siklus Proyek & Anggaran',
    ko: '프로젝트 및 예산 관리',
  },
  'โปรไฟล์ส่วนตัว': {
    th: 'โปรไฟล์ส่วนตัว',
    'en-US': 'My Profile',
    tl: 'Aking Profile',
    'zh-CN': '个人资料',
    my: 'ကိုယ်ရေးအချက်အလက်',
    lo: 'ໂປຣໄຟລ໌ສ່ວນຕົວ',
    km: 'ប្រវត្តិរូបផ្ទាល់ខ្លួន',
    ja: 'マイプロフィール',
    es: 'Mi Perfil',
    de: 'Mein Profil',
    it: 'Il Mio Profilo',
    'ms-Arab': 'ڤروفيل ڤريبادي',
    id: 'Profil Pribadi',
    ko: '내 프로필',
  },
  'ตั้งค่าระบบ': {
    th: 'ตั้งค่าระบบ',
    'en-US': 'System Settings',
    tl: 'Mga Setting ng Sistema',
    'zh-CN': '系统设置',
    my: 'စနစ်ဆက်တင်များ',
    lo: 'ຕັ້ງຄ່າລະບົບ',
    km: 'ការកំណត់ប្រព័ន្ធ',
    ja: 'システム設定',
    es: 'Configuración del Sistema',
    de: 'Systemeinstellungen',
    it: 'Impostazioni di Sistema',
    'ms-Arab': 'تتڤن سيستم',
    id: 'Pengaturan Sistem',
    ko: '시스템 설정',
  },
  'จัดการผู้ใช้งาน': {
    th: 'จัดการผู้ใช้งาน',
    'en-US': 'User Management (RBAC)',
    tl: 'Pamamahala ng Gumagamit',
    'zh-CN': '用户与权限管理',
    my: 'အသုံးပြုသူစီမံခန့်ခွဲမှု',
    lo: 'ຈັດການຜູ້ໃຊ້ງານ',
    km: 'គ្រប់គ្រងអ្នកប្រើប្រាស់',
    ja: 'ユーザー管理',
    es: 'Gestión de Usuarios',
    de: 'Benutzerverwaltung',
    it: 'Gestione Utenti',
    'ms-Arab': 'ڤڠوروسن ڤڠݢونا',
    id: 'Manajemen Pengguna',
    ko: '사용자 관리',
  },
  'พอร์ทัลนักเรียน & ผู้ปกครอง': {
    th: 'พอร์ทัลนักเรียน & ผู้ปกครอง',
    'en-US': 'Student & Parent Portal',
    tl: 'Portal ng Mag-aaral at Magulang',
    'zh-CN': '学生与家长门户',
    my: 'ကျောင်းသားနှင့် မိဘပေါ်တယ်',
    lo: 'ພໍທັລນັກຮຽນ ແລະ ຜູ້ປົກຄອງ',
    km: 'គេហទំព័រសិស្ស និងអាណាព្យាបាល',
    ja: '生徒・保護者ポータル',
    es: 'Portal de Estudiantes y Padres',
    de: 'Schüler- & Elternportal',
    it: 'Portale Studenti e Genitori',
    'ms-Arab': 'ڤورتل ڤلاجر دان ايبو باڤ',
    id: 'Portal Siswa & Orang Tua',
    ko: '학생 및 학부모 포털',
  },
  'คู่มือการใช้งานระบบ (Help Center)': {
    th: 'คู่มือการใช้งานระบบ (Help Center)',
    'en-US': 'Help Center',
    tl: 'Sentro ng Tulong',
    'zh-CN': '帮助中心',
    my: 'အကူအညီစင်တာ',
    lo: 'ສູນຊ່ວຍເຫຼືອ',
    km: 'មជ្ឈមណ្ឌលជំនួយ',
    ja: 'ヘルプセンター',
    es: 'Centro de Ayuda',
    de: 'Hilfecenter',
    it: 'Centro Assistenza',
    'ms-Arab': 'ڤوست بنتوان',
    id: 'Pusat Bantuan',
    ko: '도움말 센터',
  },
  'บันทึก': {
    th: 'บันทึก',
    'en-US': 'Save',
    tl: 'I-save',
    'zh-CN': '保存',
    my: 'သိမ်းဆည်းရန်',
    lo: 'ບັນທຶກ',
    km: 'រក្សាទុក',
    ja: '保存',
    es: 'Guardar',
    de: 'Speichern',
    it: 'Salva',
    'ms-Arab': 'سيمڤن',
    id: 'Simpan',
    ko: '저장',
  },
  'ยกเลิก': {
    th: 'ยกเลิก',
    'en-US': 'Cancel',
    tl: 'Kanselahin',
    'zh-CN': '取消',
    my: 'ပယ်ဖျက်ရန်',
    lo: 'ຍົກເລີກ',
    km: 'បោះបង់',
    ja: 'キャンセル',
    es: 'Cancelar',
    de: 'Abbrechen',
    it: 'Annulla',
    'ms-Arab': 'بطل',
    id: 'Batal',
    ko: '취소',
  },
};

export function translateUiTerm(
  thaiText: string,
  langCode: SupportedLanguageCode
): { text: string; isDictionaryHit: boolean } {
  if (!thaiText) return { text: '', isDictionaryHit: false };
  if (langCode === 'th') return { text: thaiText, isDictionaryHit: false };
  const entry = CORE_UI_DICTIONARY[thaiText];
  if (entry && entry[langCode]) {
    return { text: entry[langCode] as string, isDictionaryHit: true };
  }
  return { text: thaiText, isDictionaryHit: false };
}

export function getLanguageStorageKey(userId?: string | null): string {
  return `${STORAGE_PREFIX}:${userId || 'guest'}`;
}

export function readStoredLanguage(userId?: string | null): SupportedLanguageCode {
  if (typeof window === 'undefined') return 'th';
  try {
    const userKey = getLanguageStorageKey(userId);
    const raw =
      window.localStorage.getItem(userKey) ||
      window.localStorage.getItem(`${STORAGE_PREFIX}:last`) ||
      'th';
    const found = SUPPORTED_LANGUAGES.find((l) => l.code === raw);
    return found ? found.code : 'th';
  } catch {
    return 'th';
  }
}

export function saveStoredLanguage(lang: SupportedLanguageCode, userId?: string | null): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(getLanguageStorageKey(userId), lang);
    window.localStorage.setItem(`${STORAGE_PREFIX}:last`, lang);
    window.dispatchEvent(new CustomEvent(TRCT_LANGUAGE_CHANGED_EVENT, { detail: { lang, userId } }));
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Utility Component to strictly protect Proper Nouns, Thai Official Titles,
 * Person Names, IDs, and College Names from machine translation corruption.
 */
export interface NoTranslateProps {
  children: React.ReactNode;
  className?: string;
  as?: 'span' | 'div' | 'p' | 'h1' | 'h2' | 'h3';
  title?: string;
}

export const NoTranslate: React.FC<NoTranslateProps> = ({
  children,
  className = '',
  as = 'span',
  title,
}) => {
  const Tag = as;
  return (
    <Tag
      translate="no"
      className={`notranslate ${className}`.trim()}
      title={title}
    >
      {children}
    </Tag>
  );
};

/**
 * React Hook for subscribing to the currently selected application language.
 */
export function useAppLanguage(userId?: string | null): SupportedLanguageCode {
  const [lang, setLang] = useState<SupportedLanguageCode>(() => readStoredLanguage(userId));

  useEffect(() => {
    setLang(readStoredLanguage(userId));
    const handler = () => {
      setLang(readStoredLanguage(userId));
    };
    window.addEventListener(TRCT_LANGUAGE_CHANGED_EVENT, handler);
    window.addEventListener('storage', handler);
    return () => {
      window.removeEventListener(TRCT_LANGUAGE_CHANGED_EVENT, handler);
      window.removeEventListener('storage', handler);
    };
  }, [userId]);

  return lang;
}

// Proper noun detector for dynamic React elements (sets attributes only—never mutates child nodes)
const PROPER_NOUN_REGEX =
  /^(?:นาย|นางสาว|น\.ส\.|นาง|ดร\.|ผศ\.|รศ\.|ศ\.|ว่าที่\s*ร\.ต\.|ผอ\.|รองฯ|อ\.|ครู)\s*[ก-ฮฯ-ูเ-แโ-ไใ]+|วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง|องค์การบริหารส่วนจังหวัดระยอง|อบจ\.ระยอง|^[A-Z]{2,5}[-_]\d{2,6}$|^\d{8,13}$/;

function applyAttributeOnlyProperNounShield(root: HTMLElement | null) {
  if (!root || typeof document === 'undefined') return;
  const candidates = root.querySelectorAll(
    'span, td, th, div, p, h1, h2, h3, h4, strong, b'
  );
  candidates.forEach((el) => {
    if (el.classList.contains('notranslate') || el.getAttribute('translate') === 'no') return;
    if (el.children.length > 0) return;
    const text = (el.textContent || '').trim();
    if (!text || text.length > 140) return;
    if (PROPER_NOUN_REGEX.test(text)) {
      el.setAttribute('translate', 'no');
      el.classList.add('notranslate');
    }
  });
}

function setGoogleTransCookie(gtCode: string | null) {
  if (typeof document === 'undefined') return;
  const host = window.location.hostname;
  if (!gtCode || gtCode === 'th') {
    document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/';
    if (host && host.includes('.')) {
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=.${host}`;
      document.cookie = `googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/; domain=${host}`;
    }
    return;
  }
  const value = `/th/${gtCode}`;
  document.cookie = `googtrans=${value}; path=/; SameSite=Lax`;
  if (host && host.includes('.')) {
    document.cookie = `googtrans=${value}; path=/; domain=.${host}; SameSite=Lax`;
  }
}

declare global {
  interface Window {
    googleTranslateElementInit?: () => void;
    google?: {
      translate?: {
        TranslateElement?: new (
          options: Record<string, unknown>,
          elementId: string
        ) => unknown;
      };
    };
  }
}

interface LanguageSelectorProps {
  userId?: string | null;
  onShowToast?: (msg: string, type?: 'success' | 'error') => void;
}

export const LanguageSelector: React.FC<LanguageSelectorProps> = ({
  userId,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [selectedLang, setSelectedLang] = useState<SupportedLanguageCode>(() =>
    readStoredLanguage(userId)
  );
  const containerRef = useRef<HTMLDivElement | null>(null);
  const gtInitializedRef = useRef<boolean>(false);

  const currentOption = useMemo(
    () => SUPPORTED_LANGUAGES.find((l) => l.code === selectedLang) || SUPPORTED_LANGUAGES[0],
    [selectedLang]
  );

  const filteredLanguages = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return SUPPORTED_LANGUAGES;
    return SUPPORTED_LANGUAGES.filter(
      (l) =>
        l.displayLabel.toLowerCase().includes(q) ||
        l.thaiName.toLowerCase().includes(q) ||
        l.nativeName.toLowerCase().includes(q) ||
        l.shortCode.toLowerCase().includes(q) ||
        l.code.toLowerCase().includes(q)
    );
  }, [searchQuery]);

  const triggerGoogleTranslateCombo = useCallback((gtCode: string) => {
    const combo = document.querySelector<HTMLSelectElement>(
      '#google_translate_element select.goog-te-combo'
    );
    if (!combo) return false;
    combo.value = gtCode;
    combo.dispatchEvent(new Event('change', { bubbles: true }));
    return true;
  }, []);

  const ensureGoogleTranslateWidget = useCallback(
    (targetGtCode?: string) => {
      if (typeof window === 'undefined' || typeof document === 'undefined') return;
      const included = Array.from(
        new Set(SUPPORTED_LANGUAGES.map((l) => l.googleTranslateCode))
      ).join(',');

      const initWidget = () => {
        const container = document.getElementById('google_translate_element');
        if (!container) return;
        if (!gtInitializedRef.current && window.google?.translate?.TranslateElement) {
          gtInitializedRef.current = true;
          try {
            new window.google.translate.TranslateElement(
              {
                pageLanguage: 'th',
                includedLanguages: included,
                autoDisplay: false,
              },
              'google_translate_element'
            );
          } catch {
            // Ignore duplicate init
          }
        }
        if (targetGtCode && targetGtCode !== 'th') {
          let attempts = 0;
          const trySelect = () => {
            if (triggerGoogleTranslateCombo(targetGtCode) || attempts > 12) return;
            attempts += 1;
            setTimeout(trySelect, 250);
          };
          setTimeout(trySelect, 180);
        }
      };

      window.googleTranslateElementInit = initWidget;

      if (window.google?.translate?.TranslateElement) {
        initWidget();
        return;
      }

      if (!document.getElementById('trct-google-translate-script')) {
        const script = document.createElement('script');
        script.id = 'trct-google-translate-script';
        script.src =
          'https://translate.google.com/translate_a/element.js?cb=googleTranslateElementInit';
        script.async = true;
        document.body.appendChild(script);
      }
    },
    [triggerGoogleTranslateCombo]
  );

  // Sync user-bound saved language on login / userId change
  useEffect(() => {
    const saved = readStoredLanguage(userId);
    setSelectedLang(saved);
    const opt = SUPPORTED_LANGUAGES.find((l) => l.code === saved);
    if (saved !== 'th' && opt) {
      applyAttributeOnlyProperNounShield(document.body);
      setGoogleTransCookie(opt.googleTranslateCode);
      ensureGoogleTranslateWidget(opt.googleTranslateCode);
    } else {
      setGoogleTransCookie(null);
    }
  }, [userId, ensureGoogleTranslateWidget]);

  // Keep DOM proper nouns shielded cleanly while non-Thai language is active
  useEffect(() => {
    if (selectedLang === 'th') return;
    applyAttributeOnlyProperNounShield(document.body);
    const timer = window.setInterval(() => {
      applyAttributeOnlyProperNounShield(document.body);
    }, 1800);
    return () => window.clearInterval(timer);
  }, [selectedLang]);

  // Close dropdown on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [isOpen]);

  const handleSelectLanguage = (option: LanguageOption) => {
    setSelectedLang(option.code);
    saveStoredLanguage(option.code, userId);
    setIsOpen(false);
    setSearchQuery('');

    if (option.code === 'th') {
      setGoogleTransCookie(null);
      const reverted = triggerGoogleTranslateCombo('th');
      const wasTranslated =
        document.documentElement.classList.contains('translated-ltr') ||
        document.documentElement.classList.contains('translated-rtl');
      if (wasTranslated && !reverted) {
        window.location.reload();
        return;
      }
      if (wasTranslated) {
        setTimeout(() => {
          if (
            document.documentElement.classList.contains('translated-ltr') ||
            document.documentElement.classList.contains('translated-rtl')
          ) {
            window.location.reload();
          }
        }, 350);
      }
      if (onShowToast) {
        onShowToast('เปลี่ยนภาษาเป็น ภาษาไทย (ค่าเริ่มต้น) เรียบร้อยแล้ว', 'success');
      }
      return;
    }

    applyAttributeOnlyProperNounShield(document.body);
    setGoogleTransCookie(option.googleTranslateCode);
    ensureGoogleTranslateWidget(option.googleTranslateCode);
    if (onShowToast) {
      onShowToast(
        `เปลี่ยนภาษาเป็น ${option.flag} ${option.nativeName} (ปกป้องชื่อบุคคลและคำเฉพาะราชการอัตโนมัติ)`,
        'success'
      );
    }
  };

  return (
    <div ref={containerRef} className="relative shrink-0 notranslate" translate="no">
      {/* Hidden Google Translate Mount Point */}
      <div id="google_translate_element" className="hidden" aria-hidden="true" />

      <button
        id="btn-language-selector"
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`flex items-center justify-center gap-1.5 h-9 px-2.5 sm:px-3 text-xs font-extrabold rounded-xl border shadow-xs transition whitespace-nowrap cursor-pointer ${
          isOpen
            ? 'bg-sky-50 text-[#0F2C59] border-[#0F2C59] ring-2 ring-[#0F2C59]/15'
            : 'bg-white hover:bg-sky-50/70 text-slate-900 border-slate-300 hover:border-sky-400'
        }`}
        title={`เปลี่ยนภาษา: ${currentOption.displayLabel} (14 ภาษา)`}
        aria-label="เปลี่ยนภาษาของแอปพลิเคชัน"
        aria-expanded={isOpen}
        aria-haspopup="listbox"
      >
        <span className="text-base leading-none shrink-0">{currentOption.flag}</span>
        <span className="text-xs font-extrabold tracking-wide text-slate-900 uppercase">
          {currentOption.shortCode}
        </span>
        <ChevronDown
          className={`w-3.5 h-3.5 text-slate-500 shrink-0 transition-transform duration-150 ${
            isOpen ? 'rotate-180 text-[#0F2C59]' : ''
          }`}
        />
      </button>

      {isOpen && (
        <div
          role="listbox"
          aria-label="รายการเลือกภาษา 14 ภาษา"
          className="fixed inset-x-3 top-[3.75rem] sm:inset-x-auto sm:top-auto sm:absolute sm:right-0 sm:mt-2 w-auto sm:w-80 rounded-2xl bg-white border border-slate-200 shadow-2xl z-50 overflow-hidden"
        >
          <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-200">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <Globe className="w-4 h-4 text-[#0F2C59] shrink-0" />
                <span className="text-xs font-extrabold text-[#0F2C59]">
                  เลือกภาษา (14 ภาษา)
                </span>
              </div>
              <span className="px-2 py-0.5 rounded-md bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-700 flex items-center gap-1 shrink-0">
                <ShieldCheck className="w-3 h-3" />
                Proper-Noun Safe
              </span>
            </div>

            <div className="relative mt-2">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="ค้นหาภาษา เช่น Thai, English, 中文..."
                className="w-full pl-8 pr-3 py-1.5 rounded-xl border border-slate-200 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
          </div>

          <div className="max-h-80 overflow-y-auto p-1.5 space-y-0.5">
            {filteredLanguages.map((opt) => {
              const isSelected = opt.code === selectedLang;
              return (
                <button
                  key={opt.code}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  onClick={() => handleSelectLanguage(opt)}
                  className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-xl text-left transition cursor-pointer ${
                    isSelected
                      ? 'bg-sky-50 text-[#0F2C59] border border-sky-200 font-extrabold'
                      : 'hover:bg-slate-50 text-slate-800 border border-transparent font-semibold'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="w-4 flex items-center justify-center shrink-0">
                      {isSelected && (
                        <Check className="w-4 h-4 text-emerald-600 stroke-[2.75]" />
                      )}
                    </span>
                    <span className="text-lg leading-none shrink-0">{opt.flag}</span>
                    <span className="text-xs truncate">{opt.displayLabel}</span>
                  </div>
                  <span
                    className={`px-1.5 py-0.5 rounded-md text-[10px] font-extrabold tracking-wide shrink-0 ${
                      isSelected
                        ? 'bg-[#0F2C59] text-white'
                        : 'bg-slate-100 text-slate-600'
                    }`}
                  >
                    {opt.shortCode}
                  </span>
                </button>
              );
            })}
            {filteredLanguages.length === 0 && (
              <div className="py-6 text-center text-xs text-slate-500">
                ไม่พบภาษาที่ค้นหา
              </div>
            )}
          </div>

          <div className="px-3.5 py-2 bg-slate-50 border-t border-slate-200 text-[11px] text-slate-600 leading-snug">
            สงวนชื่อบุคคล ตำแหน่ง รหัส และชื่อสถาบันด้วย <code className="font-mono text-[10px] bg-slate-200 px-1 rounded">notranslate</code> อัตโนมัติ
          </div>
        </div>
      )}
    </div>
  );
};
