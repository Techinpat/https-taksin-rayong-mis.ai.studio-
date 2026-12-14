/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * โครงสร้างข้อมูลและระบบคำนวณเส้นทางนำทางสำหรับแผนที่วิทยาลัยสามมิติ (3D School Campus Map)
 * วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (TRCT)
 * รองรับการส่งออก/นำเข้า JSON เพื่อเชื่อมโยงกับฐานข้อมูล PostgreSQL / Supabase
 */

export type RoomStatus = 'AVAILABLE' | 'IN_USE';

export type BuildingVisualType =
  | 'ADMIN'
  | 'ACADEMIC_1'
  | 'ACADEMIC_2'
  | 'WORKSHOP'
  | 'LIBRARY'
  | 'CANTEEN'
  | 'FOOTBALL'
  | 'PARKING';

export interface CampusRoom {
  id: string;
  roomCode: string;
  name: string;
  departmentOrGroup: string;
  capacity: number;
  status: RoomStatus;
  roomType: 'ห้องเรียน' | 'ห้องปฏิบัติการ' | 'สำนักงาน' | 'บริการนักศึกษา' | 'พื้นที่กลาง';
  currentActivity?: string;
}

export interface CampusFloor {
  floorNumber: number;
  floorLabel: string;
  rooms: CampusRoom[];
}

export interface CampusBuildingData {
  id: string;
  code: string;
  name: string;
  shortName: string;
  visualType: BuildingVisualType;
  category: string;
  description: string;
  position: [number, number, number];
  size: [number, number, number]; // [width, height, depth]
  entrancePoint: [number, number, number];
  cameraOffset: [number, number, number];
  accentColor: string;
  areaSqm: number;
  electricalLoadKw: number;
  wifiApCount: number;
  cctvCount: number;
  floors: CampusFloor[];
}

export type PinCategory = 'SERVICE' | 'SAFETY' | 'ENTRANCE' | 'PARKING' | 'CUSTOM';

export interface CampusPinData {
  id: string;
  title: string;
  category: PinCategory;
  description: string;
  position: [number, number, number];
  linkedBuildingId?: string;
  createdBy?: string;
  createdAt?: string;
}

export interface CampusRoadWaypoint {
  id: string;
  label: string;
  position: [number, number, number];
  neighbors: string[];
}

export interface CampusMapSchema {
  schema_version: string;
  college_code: string;
  college_name_th: string;
  college_name_en: string;
  updated_at: string;
  main_gate_position: [number, number, number];
  buildings: CampusBuildingData[];
  pins: CampusPinData[];
}

export const MAIN_GATE_POSITION: [number, number, number] = [-16, 0, 42];

/**
 * กราฟจุดเชื่อมถนนภายในวิทยาลัยสำหรับการคำนวณเส้นทาง 3D (Dijkstra Shortest Path)
 * อ้างอิงผังจริงติดถนนบายพาส 36 (ด้านหน้า z=+42) และซอย 222 ถนนบายพาส 36 (ด้านตะวันออก x=+38)
 */
export const CAMPUS_ROAD_GRAPH: CampusRoadWaypoint[] = [
  { id: 'wp-gate', label: 'ประตูทางเข้าหลัก (บายพาส 36)', position: [-16, 0.18, 42], neighbors: ['wp-entry-drive'] },
  { id: 'wp-entry-drive', label: 'ถนนทางเข้าฝั่งอาคารเรียน', position: [-16, 0.18, 33], neighbors: ['wp-gate', 'wp-edu1-ent', 'wp-west-lane'] },
  { id: 'wp-edu1-ent', label: 'ทางเข้าอาคารเรียน 1 (6 ชั้น)', position: [-11, 0.18, 26], neighbors: ['wp-entry-drive', 'wp-courtyard-sw'] },
  { id: 'wp-courtyard-sw', label: 'ลานกลางเชื่อมอาคารเรียน 1-2', position: [-1, 0.18, 17], neighbors: ['wp-edu1-ent', 'wp-edu2-ent', 'wp-courtyard-center', 'wp-parking-ent'] },
  { id: 'wp-edu2-ent', label: 'ทางเข้าอาคารเรียน 2 (6 ชั้น)', position: [-4, 0.18, 11], neighbors: ['wp-courtyard-sw', 'wp-courtyard-nw'] },
  { id: 'wp-courtyard-center', label: 'ลานกลางหน้าอาคารอำนวยการ', position: [7, 0.18, 10], neighbors: ['wp-courtyard-sw', 'wp-parking-ent', 'wp-admin-ent', 'wp-courtyard-nw'] },
  { id: 'wp-parking-ent', label: 'ทางเข้าลานจอดรถหลังคาโค้งสีน้ำเงิน', position: [10, 0.18, 16], neighbors: ['wp-courtyard-sw', 'wp-courtyard-center'] },
  { id: 'wp-admin-ent', label: 'หน้าอาคารอำนวยการ (เสาธง)', position: [17, 0.18, 2], neighbors: ['wp-courtyard-center', 'wp-library-ent', 'wp-side-drive'] },
  { id: 'wp-library-ent', label: 'ทางเข้าอาคารห้องสมุด/อเนกประสงค์', position: [25.5, 0.18, 2], neighbors: ['wp-admin-ent', 'wp-side-drive'] },
  { id: 'wp-side-drive', label: 'ถนนเชื่อมประตูซอย 222', position: [28, 0.18, -10], neighbors: ['wp-admin-ent', 'wp-library-ent', 'wp-canteen-cross'] },
  { id: 'wp-courtyard-nw', label: 'ถนนเชื่อมโซนด้านหลัง', position: [-4, 0.18, -6], neighbors: ['wp-edu2-ent', 'wp-courtyard-center', 'wp-west-lane', 'wp-canteen-cross', 'wp-north-mid'] },
  { id: 'wp-west-lane', label: 'ถนนโซนโรงฝึกงานช่างฯ', position: [-18, 0.18, -4], neighbors: ['wp-entry-drive', 'wp-courtyard-nw', 'wp-workshop-ent'] },
  { id: 'wp-workshop-ent', label: 'ทางเข้าอาคารปฏิบัติการช่างอุตสาหกรรม', position: [-18, 0.18, -14], neighbors: ['wp-west-lane', 'wp-north-west'] },
  { id: 'wp-canteen-cross', label: 'แยกโรงอาหาร', position: [16, 0.18, -14], neighbors: ['wp-courtyard-nw', 'wp-side-drive', 'wp-canteen-ent', 'wp-north-east'] },
  { id: 'wp-canteen-ent', label: 'ทางเข้าโรงอาหาร', position: [16, 0.18, -18], neighbors: ['wp-canteen-cross'] },
  { id: 'wp-north-west', label: 'ถนนเหนือฝั่งโรงฝึกงาน', position: [-18, 0.18, -23.5], neighbors: ['wp-workshop-ent', 'wp-north-mid'] },
  { id: 'wp-north-mid', label: 'ถนนหน้าสนามฟุตบอล', position: [0, 0.18, -23.5], neighbors: ['wp-courtyard-nw', 'wp-north-west', 'wp-north-east', 'wp-football-ent'] },
  { id: 'wp-north-east', label: 'ถนนเหนือฝั่งโรงอาหาร', position: [16, 0.18, -23.5], neighbors: ['wp-canteen-cross', 'wp-north-mid'] },
  { id: 'wp-football-ent', label: 'ทางเข้าอัฒจันทร์สนามฟุตบอล', position: [6, 0.18, -23.5], neighbors: ['wp-north-mid'] }
];

export const DEFAULT_CAMPUS_BUILDINGS: CampusBuildingData[] = [
  {
    id: 'bld-admin',
    code: 'TRCT-01',
    name: 'อาคารอำนวยการ (อาคาร 3 ชั้น หลังคาแดง-ฟ้า)',
    shortName: 'อาคารอำนวยการ',
    visualType: 'ADMIN',
    category: 'บริหารและบริการกลาง',
    description:
      'อาคารบริหาร 3 ชั้น โทนขาว-ฟ้า หลังคาจั่วสีแดงอิฐ พร้อมระเบียงโค้งครึ่งวงกลมอันเป็นเอกลักษณ์ ศูนย์กลางงานสารบรรณ ทะเบียน การเงิน และห้องประชุมผู้บริหาร',
    position: [17, 0, -4],
    size: [18, 11.5, 10],
    entrancePoint: [17, 0.2, 2],
    cameraOffset: [22, 16, 24],
    accentColor: '#b84435',
    areaSqm: 2150,
    electricalLoadKw: 135,
    wifiApCount: 14,
    cctvCount: 16,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1 (โถงบริการกลาง)',
        rooms: [
          {
            id: 'r-adm-101',
            roomCode: '101',
            name: 'งานทะเบียนและวัดผลการศึกษา',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'บริการนักศึกษา',
            currentActivity: 'เปิดรับคำร้อง ปพ./ใบรับรองผลการเรียน'
          },
          {
            id: 'r-adm-102',
            roomCode: '102',
            name: 'งานการเงิน พัสดุ และบัญชี',
            departmentOrGroup: 'กลุ่มงานบริหารทรัพยากร',
            capacity: 25,
            status: 'IN_USE',
            roomType: 'สำนักงาน',
            currentActivity: 'บริการชำระค่าลงทะเบียนและจัดซื้อจัดจ้าง'
          },
          {
            id: 'r-adm-103',
            roomCode: '103',
            name: 'ศูนย์ประชาสัมพันธ์และรับเรื่องราว',
            departmentOrGroup: 'กลุ่มงานบริหารทั่วไป',
            capacity: 30,
            status: 'AVAILABLE',
            roomType: 'บริการนักศึกษา'
          }
        ]
      },
      {
        floorNumber: 2,
        floorLabel: 'ชั้น 2 (กลุ่มงานอำนวยการ)',
        rooms: [
          {
            id: 'r-adm-201',
            roomCode: '201',
            name: 'กลุ่มงานแผนงานและความร่วมมือ',
            departmentOrGroup: 'กลุ่มงานแผนงานและงบประมาณ',
            capacity: 24,
            status: 'IN_USE',
            roomType: 'สำนักงาน',
            currentActivity: 'ประชุมวางแผนโครงการประจำปีงบประมาณ'
          },
          {
            id: 'r-adm-202',
            roomCode: '202',
            name: 'กลุ่มงานบริหารงานบุคคล (HR)',
            departmentOrGroup: 'กลุ่มงานบริหารทรัพยากร',
            capacity: 18,
            status: 'AVAILABLE',
            roomType: 'สำนักงาน'
          },
          {
            id: 'r-adm-203',
            roomCode: '203',
            name: 'ห้องประชุมตากสินมหาราช',
            departmentOrGroup: 'ส่วนกลางผู้บริหาร',
            capacity: 80,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      },
      {
        floorNumber: 3,
        floorLabel: 'ชั้น 3 (ห้องผู้บริหารและห้องประชุมใหญ่)',
        rooms: [
          {
            id: 'r-adm-301',
            roomCode: '301',
            name: 'ห้องผู้อำนวยการวิทยาลัยฯ',
            departmentOrGroup: 'ผู้บริหารสถานศึกษา',
            capacity: 12,
            status: 'IN_USE',
            roomType: 'สำนักงาน'
          },
          {
            id: 'r-adm-302',
            roomCode: '302',
            name: 'ห้องประชุมใหญ่ อบจ.ระยอง',
            departmentOrGroup: 'ส่วนกลางวิทยาลัยฯ',
            capacity: 150,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      }
    ]
  },
  {
    id: 'bld-edu1',
    code: 'TRCT-02',
    name: 'อาคารเรียน 1 (อาคาร 6 ชั้น ด้านหน้าติดถนนบายพาส 36)',
    shortName: 'อาคารเรียน 1',
    visualType: 'ACADEMIC_1',
    category: 'อาคารเรียนทฤษฎีและสามัญสัมพันธ์',
    description:
      'อาคารเรียน 6 ชั้น โทนเทา-ขาว พร้อมกันสาดคอนกรีตยื่นรอบตัวอาคารและหลังคาโค้งสีแดงอิฐ ตั้งอยู่ด้านหน้าติดถนนบายพาส 36',
    position: [4, 0, 26],
    size: [28, 19.5, 11],
    entrancePoint: [-11, 0.2, 26],
    cameraOffset: [24, 22, 34],
    accentColor: '#64748b',
    areaSqm: 2450,
    electricalLoadKw: 150,
    wifiApCount: 18,
    cctvCount: 14,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1',
        rooms: [
          {
            id: 'r-e1-101',
            roomCode: '1101',
            name: 'ห้องพักครูหมวดวิชาสามัญสัมพันธ์',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 30,
            status: 'IN_USE',
            roomType: 'สำนักงาน'
          },
          {
            id: 'r-e1-102',
            roomCode: '1102',
            name: 'ห้องเรียนทฤษฎี ปวช.1/1',
            departmentOrGroup: 'แผนกวิชาสามัญ',
            capacity: 45,
            status: 'AVAILABLE',
            roomType: 'ห้องเรียน'
          }
        ]
      },
      {
        floorNumber: 2,
        floorLabel: 'ชั้น 2',
        rooms: [
          {
            id: 'r-e1-201',
            roomCode: '1201',
            name: 'ห้องปฏิบัติการภาษาอังกฤษ (Sound Lab)',
            departmentOrGroup: 'หมวดภาษาต่างประเทศ',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'รายวิชาภาษาอังกฤษเพื่อการสื่อสาร ปวช.2'
          },
          {
            id: 'r-e1-202',
            roomCode: '1202',
            name: 'ห้องเรียนทฤษฎี 1202',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 45,
            status: 'AVAILABLE',
            roomType: 'ห้องเรียน'
          }
        ]
      },
      {
        floorNumber: 3,
        floorLabel: 'ชั้น 3',
        rooms: [
          {
            id: 'r-e1-301',
            roomCode: '1301',
            name: 'ห้องปฏิบัติการวิทยาศาสตร์ประยุกต์',
            departmentOrGroup: 'หมวดวิทยาศาสตร์',
            capacity: 40,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          },
          {
            id: 'r-e1-302',
            roomCode: '1302',
            name: 'ห้องเรียนเขียนแบบวิศวกรรมพื้นฐาน',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'ห้องเรียน'
          }
        ]
      },
      {
        floorNumber: 4,
        floorLabel: 'ชั้น 4',
        rooms: [
          {
            id: 'r-e1-401',
            roomCode: '1401',
            name: 'ห้องเรียนรวม Smart Classroom',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 90,
            status: 'AVAILABLE',
            roomType: 'ห้องเรียน'
          }
        ]
      }
    ]
  },
  {
    id: 'bld-edu2',
    code: 'TRCT-03',
    name: 'อาคารเรียน 2 (ปีกตะวันตก 6 ชั้น เชื่อมรูปตัว L)',
    shortName: 'อาคารเรียน 2',
    visualType: 'ACADEMIC_2',
    category: 'อาคารเทคโนโลยีดิจิทัลและพาณิชยกรรม',
    description:
      'อาคารเรียน 6 ชั้นเชื่อมต่อกับอาคารเรียน 1 เป็นรูปตัว L โอบล้อมลานจอดรถกลาง ศูนย์เทคโนโลยีดิจิทัล ห้องปฏิบัติการคอมพิวเตอร์ บัญชี และศูนย์ MIS',
    position: [-11, 0, 11],
    size: [12, 19.5, 22],
    entrancePoint: [-4, 0.2, 11],
    cameraOffset: [26, 22, 26],
    accentColor: '#475569',
    areaSqm: 2380,
    electricalLoadKw: 195,
    wifiApCount: 22,
    cctvCount: 14,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1',
        rooms: [
          {
            id: 'r-e2-101',
            roomCode: '2101',
            name: 'ศูนย์เทคโนโลยีสารสนเทศ (IT & MIS Center)',
            departmentOrGroup: 'งานศูนย์ข้อมูลสารสนเทศ',
            capacity: 20,
            status: 'IN_USE',
            roomType: 'สำนักงาน',
            currentActivity: 'ดูแลระบบเครือข่ายและฐานข้อมูล Supabase'
          },
          {
            id: 'r-e2-102',
            roomCode: '2102',
            name: 'ห้องพักครูแผนกเทคโนโลยีธุรกิจดิจิทัล',
            departmentOrGroup: 'แผนกพาณิชยกรรม',
            capacity: 25,
            status: 'AVAILABLE',
            roomType: 'สำนักงาน'
          }
        ]
      },
      {
        floorNumber: 2,
        floorLabel: 'ชั้น 2',
        rooms: [
          {
            id: 'r-e2-201',
            roomCode: '2201',
            name: 'ห้องปฏิบัติการบัญชีดิจิทัล (ERP Lab)',
            departmentOrGroup: 'แผนกวิชาการบัญชี',
            capacity: 42,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'ฝึกปฏิบัติโปรแกรมบัญชีสำเร็จรูป ปวส.1'
          },
          {
            id: 'r-e2-202',
            roomCode: '2202',
            name: 'ห้องปฏิบัติการพาณิชย์อิเล็กทรอนิกส์',
            departmentOrGroup: 'แผนกวิชาการตลาด',
            capacity: 40,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          }
        ]
      },
      {
        floorNumber: 3,
        floorLabel: 'ชั้น 3',
        rooms: [
          {
            id: 'r-e2-301',
            roomCode: '2301',
            name: 'ห้องปฏิบัติการคอมพิวเตอร์และ AI (LAB-301)',
            departmentOrGroup: 'แผนกเทคโนโลยีสารสนเทศ',
            capacity: 45,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'อบรมการพัฒนาเว็บแอปพลิเคชัน 3 มิติ'
          },
          {
            id: 'r-e2-302',
            roomCode: '2302',
            name: 'ห้องปฏิบัติการเครือข่ายคอมพิวเตอร์',
            departmentOrGroup: 'แผนกเทคโนโลยีสารสนเทศ',
            capacity: 40,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          }
        ]
      },
      {
        floorNumber: 4,
        floorLabel: 'ชั้น 4',
        rooms: [
          {
            id: 'r-e2-401',
            roomCode: '2401',
            name: 'ศูนย์บ่มเพาะผู้ประกอบการอาชีวศึกษา (Incubator)',
            departmentOrGroup: 'กลุ่มงานวิชาการ',
            capacity: 50,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      }
    ]
  },
  {
    id: 'bld-workshop',
    code: 'TRCT-04',
    name: 'อาคารปฏิบัติการช่างอุตสาหกรรม (ปวช./ปวส.)',
    shortName: 'ปฏิบัติการช่างฯ',
    visualType: 'WORKSHOP',
    category: 'โรงฝึกงานและทดสอบมาตรฐานฝีมือแรงงาน',
    description:
      'อาคารโรงฝึกงานขนาดใหญ่ 2 ชั้น สำหรับแผนกวิชาช่างยนต์ ช่างไฟฟ้ากำลัง ช่างอิเล็กทรอนิกส์ แมคคาทรอนิกส์ และช่างเชื่อมโลหะ',
    position: [-28, 0, -14],
    size: [18, 9.5, 15],
    entrancePoint: [-18, 0.2, -14],
    cameraOffset: [-16, 17, 24],
    accentColor: '#991B1B',
    areaSqm: 3400,
    electricalLoadKw: 290,
    wifiApCount: 12,
    cctvCount: 18,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1 (โรงฝึกงานเครื่องกลและเชื่อม)',
        rooms: [
          {
            id: 'r-ws-101',
            roomCode: 'W-101',
            name: 'โรงฝึกงานช่างยนต์และยานยนต์ไฟฟ้า (EV)',
            departmentOrGroup: 'แผนกวิชาช่างยนต์',
            capacity: 45,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'ฝึกทักษะตรวจเช็กเครื่องยนต์และระบบไฮบริด ปวช.3'
          },
          {
            id: 'r-ws-102',
            roomCode: 'W-102',
            name: 'โรงฝึกงานช่างเชื่อมและโครงสร้างโลหะ',
            departmentOrGroup: 'แผนกวิชาช่างเชื่อมโลหะ',
            capacity: 36,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          },
          {
            id: 'r-ws-103',
            roomCode: 'W-103',
            name: 'ศูนย์ทดสอบมาตรฐานฝีมือแรงงาน (EEC)',
            departmentOrGroup: 'สถาบันทดสอบมาตรฐานฝีมือฯ',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'เตรียมสนามทดสอบมาตรฐานช่างไฟฟ้าภายในอาคาร'
          }
        ]
      },
      {
        floorNumber: 2,
        floorLabel: 'ชั้น 2 (ไฟฟ้ากำลังและเมคคาทรอนิกส์)',
        rooms: [
          {
            id: 'r-ws-201',
            roomCode: 'W-201',
            name: 'ห้องปฏิบัติการไฟฟ้ากำลังและ PLC อุตสาหกรรม',
            departmentOrGroup: 'แผนกวิชาช่างไฟฟ้ากำลัง',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'ห้องปฏิบัติการ',
            currentActivity: 'ปฏิบัติการควบคุมมอเตอร์ด้วย PLC ปวส.2'
          },
          {
            id: 'r-ws-202',
            roomCode: 'W-202',
            name: 'ห้องปฏิบัติการหุ่นยนต์และระบบอัตโนมัติ (Mechatronics)',
            departmentOrGroup: 'แผนกเมคคาทรอนิกส์และหุ่นยนต์',
            capacity: 35,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          }
        ]
      }
    ]
  },
  {
    id: 'bld-library',
    code: 'TRCT-05',
    name: 'อาคารห้องสมุดและศูนย์การเรียนรู้ (อาคารเมทัลชีทสีเทาเข้ม)',
    shortName: 'อาคารห้องสมุด',
    visualType: 'LIBRARY',
    category: 'ศูนย์วิทยบริการและเรียนรู้ด้วยตนเอง',
    description:
      'อาคารสไตล์โมเดิร์นผนังเมทัลชีทลอนตั้งสีเทาเข้ม-ดำ พร้อมบานเกล็ดระบายอากาศด้านบน เชื่อมต่อติดกับอาคารอำนวยการฝั่งซอย 222 รองรับ Co-Learning Space และ E-Library',
    position: [31, 0, -4.5],
    size: [9.5, 7.6, 12],
    entrancePoint: [25.5, 0.2, 2],
    cameraOffset: [18, 13, 18],
    accentColor: '#2d353c',
    areaSqm: 1450,
    electricalLoadKw: 85,
    wifiApCount: 16,
    cctvCount: 10,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1 (โถงสืบค้นและบริการยืม-คืน)',
        rooms: [
          {
            id: 'r-lib-101',
            roomCode: 'LIB-01',
            name: 'เคาน์เตอร์บริการยืม-คืนและสืบค้น OPAC',
            departmentOrGroup: 'งานวิทยบริการและห้องสมุด',
            capacity: 60,
            status: 'IN_USE',
            roomType: 'บริการนักศึกษา',
            currentActivity: 'เปิดให้บริการสืบค้นหนังสือและยืม-คืนอัตโนมัติ'
          },
          {
            id: 'r-lib-102',
            roomCode: 'LIB-02',
            name: 'โซน Co-Learning Space และมุมนิตยสาร',
            departmentOrGroup: 'งานวิทยบริการและห้องสมุด',
            capacity: 80,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      },
      {
        floorNumber: 2,
        floorLabel: 'ชั้น 2 (ห้องอ่านหนังสือเงียบและ E-Library)',
        rooms: [
          {
            id: 'r-lib-201',
            roomCode: 'LIB-03',
            name: 'ห้องสมุดดิจิทัล (E-Library & Self-Study)',
            departmentOrGroup: 'งานวิทยบริการและห้องสมุด',
            capacity: 50,
            status: 'AVAILABLE',
            roomType: 'ห้องปฏิบัติการ'
          },
          {
            id: 'r-lib-202',
            roomCode: 'LIB-04',
            name: 'ห้องติวกลุ่มย่อยและประชุมวิชาการ',
            departmentOrGroup: 'งานวิทยบริการและห้องสมุด',
            capacity: 24,
            status: 'IN_USE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      }
    ]
  },
  {
    id: 'bld-canteen',
    code: 'TRCT-06',
    name: 'โรงอาหาร',
    shortName: 'โรงอาหาร',
    visualType: 'CANTEEN',
    category: 'สวัสดิการและบริการนักศึกษา',
    description:
      'ศูนย์อาหารวิทยาลัยฯ โปร่งสบาย ถูกสุขลักษณะ รองรับร้านค้าสวัสดิการ ร้านค้าสหกรณ์ และลานกิจกรรมนักศึกษา',
    position: [16, 0, -24],
    size: [16, 6.2, 10],
    entrancePoint: [16, 0.2, -18],
    cameraOffset: [16, 14, 20],
    accentColor: '#b84435',
    areaSqm: 1320,
    electricalLoadKw: 95,
    wifiApCount: 6,
    cctvCount: 8,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'ชั้น 1 (โถงบริการอาหารและสหกรณ์)',
        rooms: [
          {
            id: 'r-cnt-101',
            roomCode: 'FOOD-01',
            name: 'โถงรับประทานอาหารกลาง (350 ที่นั่ง)',
            departmentOrGroup: 'งานสวัสดิการนักเรียน นักศึกษา',
            capacity: 350,
            status: 'IN_USE',
            roomType: 'พื้นที่กลาง',
            currentActivity: 'เปิดบริการร้านอาหาร 10 ร้าน'
          },
          {
            id: 'r-cnt-102',
            roomCode: 'COOP-01',
            name: 'ร้านค้าสวัสดิการและสหกรณ์วิทยาลัยฯ',
            departmentOrGroup: 'กลุ่มงานบริหารทรัพยากร',
            capacity: 40,
            status: 'AVAILABLE',
            roomType: 'บริการนักศึกษา'
          }
        ]
      }
    ]
  },
  {
    id: 'zone-football',
    code: 'TRCT-07',
    name: 'สนามฟุตบอล',
    shortName: 'สนามฟุตบอล',
    visualType: 'FOOTBALL',
    category: 'สนามกีฬาและกิจกรรมกลางแจ้ง',
    description:
      'สนามฟุตบอลมาตรฐานพร้อมลู่วิ่งกรีฑา อัฒจันทร์เชียร์ และไฟส่องสว่างสำหรับกีฬาสีและการฝึกซ้อมตัวแทนอาชีวศึกษา',
    position: [-10, 0, -34],
    size: [32, 3.2, 19],
    entrancePoint: [6, 0.2, -23.5],
    cameraOffset: [18, 20, 26],
    accentColor: '#15803D',
    areaSqm: 5400,
    electricalLoadKw: 65,
    wifiApCount: 4,
    cctvCount: 8,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'โซนสนามกีฬาและอัฒจันทร์',
        rooms: [
          {
            id: 'r-fb-01',
            roomCode: 'STD-01',
            name: 'สนามฟุตบอลหญ้าจริงมาตรฐานและลู่วิ่ง',
            departmentOrGroup: 'หมวดวิชาพลศึกษาและกิจกรรมนักศึกษา',
            capacity: 500,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          },
          {
            id: 'r-fb-02',
            roomCode: 'STD-02',
            name: 'อัฒจันทร์ผู้ชมและห้องพักนักกีฬา',
            departmentOrGroup: 'กลุ่มงานพัฒนานักเรียน นักศึกษา',
            capacity: 300,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      }
    ]
  },
  {
    id: 'zone-parking',
    code: 'TRCT-08',
    name: 'ลานจอดรถ (หลังคาโค้งสีน้ำเงิน)',
    shortName: 'ลานจอดรถ',
    visualType: 'PARKING',
    category: 'พื้นที่จอดรถบุคลากรและผู้มาติดต่อ',
    description:
      'ลานจอดรถกลางแจ้งและโรงจอดรถหลังคาโค้งเมทัลชีทสีน้ำเงินสดติดรั้วซอย 222 สำหรับรถตู้ราชการ รถกระบะวิทยาลัยฯ และรถยนต์บุคลากร',
    position: [24, 0, 14],
    size: [18, 3.8, 16],
    entrancePoint: [10, 0.2, 16],
    cameraOffset: [18, 14, 24],
    accentColor: '#2563eb',
    areaSqm: 1900,
    electricalLoadKw: 24,
    wifiApCount: 2,
    cctvCount: 8,
    floors: [
      {
        floorNumber: 1,
        floorLabel: 'พื้นที่จอดรถและควบคุมประตูอัตโนมัติ',
        rooms: [
          {
            id: 'r-pk-01',
            roomCode: 'PKG-A',
            name: 'โซนจอดรถยนต์บุคลากรและผู้มาติดต่อ (40 คัน)',
            departmentOrGroup: 'งานอาคารสถานที่และยานพาหนะ',
            capacity: 40,
            status: 'IN_USE',
            roomType: 'พื้นที่กลาง',
            currentActivity: 'ว่าง 14 ช่องจอด'
          },
          {
            id: 'r-pk-02',
            roomCode: 'PKG-B',
            name: 'โซนจอดรถตู้ราชการส่วนกลางและรถรับ-ส่ง',
            departmentOrGroup: 'งานยานพาหนะส่วนกลาง',
            capacity: 12,
            status: 'AVAILABLE',
            roomType: 'พื้นที่กลาง'
          }
        ]
      }
    ]
  }
];

export const DEFAULT_CAMPUS_PINS: CampusPinData[] = [
  {
    id: 'pin-gate',
    title: 'ประตูทางเข้าหลัก (ถนนบายพาส 36)',
    category: 'ENTRANCE',
    description: 'ประตูรั้วเลื่อนหลักติดถนนบายพาส 36 และป้ายชื่อวิทยาลัยยาวสีเลือดหมู-ขาว',
    position: [-16, 0, 42],
    createdBy: 'ระบบมาตรฐานวิทยาลัย',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-side-gate',
    title: 'ซุ้มป้ายทางเข้าฝั่งซอย 222 ถนนบายพาส 36',
    category: 'ENTRANCE',
    description: 'ซุ้มประตูผนังอิฐส้มสลับเสาขาวริมถนนซอย 222 ทางเข้าลานจอดรถและอาคารอำนวยการ',
    position: [36, 0, -10],
    linkedBuildingId: 'bld-admin',
    createdBy: 'ระบบมาตรฐานวิทยาลัย',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-flag',
    title: 'ลานหน้าเสาธงและจุดตรวจ รปภ.',
    category: 'SERVICE',
    description: 'พื้นที่เสาธงหน้าอาคารอำนวยการและเต็นท์จุดตรวจคัดกรองบริเวณลานกลาง',
    position: [12, 0, 3],
    linkedBuildingId: 'bld-admin',
    createdBy: 'ระบบมาตรฐานวิทยาลัย',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-firstaid',
    title: 'ห้องพยาบาลและจุดปฐมพยาบาลเบื้องต้น',
    category: 'SAFETY',
    description: 'ให้บริการปฐมพยาบาล ยาสามัญ และการส่งต่อเหตุฉุกเฉิน (ชั้น 1 อาคารอำนวยการ)',
    position: [8, 0, -2],
    linkedBuildingId: 'bld-admin',
    createdBy: 'งานอนามัยโรงเรียน',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-ev',
    title: 'จุดสาธิตยานยนต์ไฟฟ้า (EV Station)',
    category: 'SERVICE',
    description: 'ศูนย์เรียนรู้เทคโนโลยียานยนต์สมัยใหม่ หน้าอาคารปฏิบัติการช่างอุตสาหกรรม',
    position: [-18, 0, -10],
    linkedBuildingId: 'bld-workshop',
    createdBy: 'แผนกวิชาช่างยนต์',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

export function createDefaultCampusMapSchema(): CampusMapSchema {
  return {
    schema_version: 'trct-3d-campus-v2.0',
    college_code: 'TRCT-RAYONG',
    college_name_th: 'วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
    college_name_en: 'Taksin Rayong College of Technology and Vocational Education',
    updated_at: new Date().toISOString(),
    main_gate_position: MAIN_GATE_POSITION,
    buildings: DEFAULT_CAMPUS_BUILDINGS,
    pins: DEFAULT_CAMPUS_PINS
  };
}

function dist3(a: [number, number, number], b: [number, number, number]): number {
  const dx = a[0] - b[0];
  const dy = a[1] - b[1];
  const dz = a[2] - b[2];
  return Math.sqrt(dx * dx + dy * dy + dz * dz);
}

/**
 * คำนวณเส้นทาง 3 มิติที่สั้นที่สุดจากประตูทางเข้าหลักไปยังจุดหมายปลายทางผ่านกราฟถนนของวิทยาลัย
 */
export function computeCampusNavigationPath(
  targetPoint: [number, number, number]
): { points: [number, number, number][]; distanceMeters: number } {
  const graph = CAMPUS_ROAD_GRAPH;
  const startId = 'wp-gate';

  // Pick nearest graph node to targetPoint
  let endNode = graph[0];
  let bestEndDist = Infinity;
  for (const node of graph) {
    const d = dist3(node.position, targetPoint);
    if (d < bestEndDist) {
      bestEndDist = d;
      endNode = node;
    }
  }

  // Dijkstra shortest path on road graph
  const distances = new Map<string, number>();
  const previous = new Map<string, string | null>();
  const unvisited = new Set<string>();

  for (const node of graph) {
    distances.set(node.id, node.id === startId ? 0 : Infinity);
    previous.set(node.id, null);
    unvisited.add(node.id);
  }

  const nodeById = new Map(graph.map((n) => [n.id, n]));

  while (unvisited.size > 0) {
    let currentId: string | null = null;
    let smallest = Infinity;
    for (const id of unvisited) {
      const d = distances.get(id) ?? Infinity;
      if (d < smallest) {
        smallest = d;
        currentId = id;
      }
    }
    if (!currentId || currentId === endNode.id || smallest === Infinity) break;

    unvisited.delete(currentId);
    const currentNode = nodeById.get(currentId);
    if (!currentNode) continue;

    for (const neighborId of currentNode.neighbors) {
      if (!unvisited.has(neighborId)) continue;
      const neighbor = nodeById.get(neighborId);
      if (!neighbor) continue;
      const alt = smallest + dist3(currentNode.position, neighbor.position);
      if (alt < (distances.get(neighborId) ?? Infinity)) {
        distances.set(neighborId, alt);
        previous.set(neighborId, currentId);
      }
    }
  }

  const routePoints: [number, number, number][] = [];
  let cursor: string | null = endNode.id;
  while (cursor) {
    const n = nodeById.get(cursor);
    if (n) routePoints.unshift([n.position[0], 0.35, n.position[2]]);
    cursor = previous.get(cursor) ?? null;
  }

  // Append final entrance point if noticeably distinct
  const lastPt = routePoints[routePoints.length - 1];
  const destPt: [number, number, number] = [targetPoint[0], 0.35, targetPoint[2]];
  if (!lastPt || dist3(lastPt, destPt) > 0.8) {
    routePoints.push(destPt);
  }

  // Convert scene units to approximate real campus meters (1 unit ≈ 3.2 meters)
  let totalUnits = 0;
  for (let i = 1; i < routePoints.length; i++) {
    totalUnits += dist3(routePoints[i - 1], routePoints[i]);
  }
  const distanceMeters = Math.max(15, Math.round(totalUnits * 3.2));

  return { points: routePoints, distanceMeters };
}
