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

export const MAIN_GATE_POSITION: [number, number, number] = [0, 0, 42];

/**
 * กราฟจุดเชื่อมถนนภายในวิทยาลัยสำหรับการคำนวณเส้นทาง 3D (Dijkstra Shortest Path)
 */
export const CAMPUS_ROAD_GRAPH: CampusRoadWaypoint[] = [
  { id: 'wp-gate', label: 'ประตูทางเข้าหลัก', position: [0, 0.18, 42], neighbors: ['wp-south-mid', 'wp-south-west', 'wp-south-east'] },
  { id: 'wp-south-west', label: 'แยกถนนลานจอดรถ', position: [-15, 0.18, 36], neighbors: ['wp-gate', 'wp-parking-ent', 'wp-mid-west-s'] },
  { id: 'wp-parking-ent', label: 'ทางเข้าลานจอดรถ', position: [-22, 0.18, 36], neighbors: ['wp-south-west'] },
  { id: 'wp-south-east', label: 'แยกสวนตากสินฝั่งตะวันออก', position: [15, 0.18, 36], neighbors: ['wp-gate', 'wp-mid-east-s'] },
  { id: 'wp-south-mid', label: 'ลานหน้าเสาธง', position: [0, 0.18, 22], neighbors: ['wp-gate', 'wp-admin-ent', 'wp-mid-west-s', 'wp-mid-east-s'] },
  { id: 'wp-admin-ent', label: 'หน้าอาคารอำนวยการ', position: [0, 0.18, 19], neighbors: ['wp-south-mid'] },
  { id: 'wp-mid-west-s', label: 'แยกอาคารเรียน 1', position: [-15, 0.18, 21], neighbors: ['wp-south-west', 'wp-south-mid', 'wp-edu1-ent', 'wp-center-west'] },
  { id: 'wp-edu1-ent', label: 'ทางเข้าอาคารเรียน 1', position: [-20, 0.18, 12], neighbors: ['wp-mid-west-s', 'wp-center-west'] },
  { id: 'wp-mid-east-s', label: 'แยกอาคารเรียน 2', position: [15, 0.18, 21], neighbors: ['wp-south-east', 'wp-south-mid', 'wp-edu2-ent', 'wp-center-east'] },
  { id: 'wp-edu2-ent', label: 'ทางเข้าอาคารเรียน 2', position: [20, 0.18, 12], neighbors: ['wp-mid-east-s', 'wp-center-east'] },
  { id: 'wp-center-west', label: 'ถนนกลางฝั่งตะวันตก', position: [-15, 0.18, 1], neighbors: ['wp-mid-west-s', 'wp-edu1-ent', 'wp-center-mid', 'wp-workshop-cross'] },
  { id: 'wp-center-mid', label: 'แยกอาคารห้องสมุด', position: [0, 0.18, 1], neighbors: ['wp-center-west', 'wp-center-east', 'wp-library-ent'] },
  { id: 'wp-library-ent', label: 'ทางเข้าอาคารห้องสมุด', position: [0, 0.18, -2], neighbors: ['wp-center-mid'] },
  { id: 'wp-center-east', label: 'ถนนกลางฝั่งตะวันออก', position: [15, 0.18, 1], neighbors: ['wp-mid-east-s', 'wp-edu2-ent', 'wp-center-mid', 'wp-canteen-cross'] },
  { id: 'wp-canteen-cross', label: 'แยกโรงอาหาร', position: [15, 0.18, -10], neighbors: ['wp-center-east', 'wp-canteen-ent', 'wp-north-east'] },
  { id: 'wp-canteen-ent', label: 'ทางเข้าโรงอาหาร', position: [20, 0.18, -10], neighbors: ['wp-canteen-cross'] },
  { id: 'wp-workshop-cross', label: 'แยกโรงฝึกงานช่างฯ', position: [-15, 0.18, -18], neighbors: ['wp-center-west', 'wp-workshop-ent', 'wp-north-west'] },
  { id: 'wp-workshop-ent', label: 'ทางเข้าอาคารช่างอุตสาหกรรม', position: [-18.5, 0.18, -18], neighbors: ['wp-workshop-cross'] },
  { id: 'wp-north-west', label: 'ถนนเหนือฝั่งตะวันตก', position: [-15, 0.18, -24], neighbors: ['wp-workshop-cross', 'wp-north-mid'] },
  { id: 'wp-north-mid', label: 'หน้าสนามฟุตบอล', position: [0, 0.18, -22], neighbors: ['wp-north-west', 'wp-north-east', 'wp-football-ent'] },
  { id: 'wp-north-east', label: 'ถนนเหนือฝั่งตะวันออก', position: [15, 0.18, -22], neighbors: ['wp-canteen-cross', 'wp-north-mid'] },
  { id: 'wp-football-ent', label: 'ทางเข้าอัฒจันทร์สนามฟุตบอล', position: [10, 0.18, -22.5], neighbors: ['wp-north-mid'] }
];

export const DEFAULT_CAMPUS_BUILDINGS: CampusBuildingData[] = [
  {
    id: 'bld-admin',
    code: 'TRCT-01',
    name: 'อาคารอำนวยการ',
    shortName: 'อาคารอำนวยการ',
    visualType: 'ADMIN',
    category: 'บริหารและบริการกลาง',
    description:
      'ศูนย์กลางการบริหารงานวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง งานสารบรรณ งานทะเบียน การเงิน และห้องประชุมผู้บริหาร',
    position: [0, 0, 13],
    size: [16, 10.5, 9],
    entrancePoint: [0, 0.2, 19],
    cameraOffset: [16, 15, 22],
    accentColor: '#800000',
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
    name: 'อาคารเรียน 1',
    shortName: 'อาคารเรียน 1',
    visualType: 'ACADEMIC_1',
    category: 'อาคารเรียนทฤษฎีและสามัญสัมพันธ์',
    description:
      'อาคารเรียน 4 ชั้น รองรับห้องเรียนวิชาสามัญสัมพันธ์ ภาษาต่างประเทศ คณิตศาสตร์ วิทยาศาสตร์ และห้องพักครู',
    position: [-28, 0, 12],
    size: [14, 12.5, 8.5],
    entrancePoint: [-20, 0.2, 12],
    cameraOffset: [-14, 15, 22],
    accentColor: '#0A192F',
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
    name: 'อาคารเรียน 2',
    shortName: 'อาคารเรียน 2',
    visualType: 'ACADEMIC_2',
    category: 'อาคารเทคโนโลยีดิจิทัลและพาณิชยกรรม',
    description:
      'อาคารเรียน 4 ชั้น ศูนย์เทคโนโลยีดิจิทัล ห้องปฏิบัติการคอมพิวเตอร์ บัญชีดิจิทัล การตลาด และศูนย์ MIS',
    position: [28, 0, 12],
    size: [14, 12.5, 8.5],
    entrancePoint: [20, 0.2, 12],
    cameraOffset: [16, 15, 22],
    accentColor: '#1E3A8A',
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
    position: [-28, 0, -18],
    size: [18, 9.5, 14],
    entrancePoint: [-18.5, 0.2, -18],
    cameraOffset: [-15, 16, 22],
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
    name: 'อาคารห้องสมุด',
    shortName: 'อาคารห้องสมุด',
    visualType: 'LIBRARY',
    category: 'ศูนย์วิทยบริการและเรียนรู้ด้วยตนเอง',
    description:
      'TRCT Smart Library อาคารห้องสมุด 2 ชั้น พร้อมโซนอ่านหนังสือ Co-Learning Space, E-Library และห้องฉายสื่อดิจิทัล',
    position: [0, 0, -8],
    size: [12, 8.5, 10],
    entrancePoint: [0, 0.2, -2],
    cameraOffset: [12, 13, 18],
    accentColor: '#D4AF37',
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
    position: [28, 0, -10],
    size: [14, 6.5, 9],
    entrancePoint: [20, 0.2, -10],
    cameraOffset: [12, 13, 18],
    accentColor: '#B45309',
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
    position: [12, 0, -34],
    size: [30, 3.2, 19],
    entrancePoint: [10, 0.2, -22.5],
    cameraOffset: [16, 18, 26],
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
    name: 'ลานจอดรถ',
    shortName: 'ลานจอดรถ',
    visualType: 'PARKING',
    category: 'พื้นที่จอดรถบุคลากรและผู้มาติดต่อ',
    description:
      'ลานจอดรถยนต์และรถจักรยานยนต์พร้อมหลังคากันแดด โซนจอดรถยนต์ส่วนกลาง และจุดจอดสำหรับผู้มาติดต่อราชการ',
    position: [-26, 0, 32],
    size: [18, 3.2, 12],
    entrancePoint: [-22, 0.2, 36],
    cameraOffset: [-12, 14, 22],
    accentColor: '#475569',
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
    title: 'ประตูทางเข้าหลักและป้อมยามรักษาการณ์',
    category: 'ENTRANCE',
    description: 'จุดตรวจลงทะเบียนผู้มาติดต่อและจุดเริ่มต้นเส้นทางนำทาง 3D ของวิทยาลัยฯ',
    position: [0, 0, 42],
    createdBy: 'ระบบมาตรฐานวิทยาลัย',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-flag',
    title: 'ลานหน้าเสาธงและลานกิจกรรมรวม',
    category: 'SERVICE',
    description: 'พื้นที่เข้าแถวเคารพธงชาติ กิจกรรมหน้าเสาธง และพิธีสำคัญของสถานศึกษา',
    position: [0, 0, 26],
    linkedBuildingId: 'bld-admin',
    createdBy: 'ระบบมาตรฐานวิทยาลัย',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-firstaid',
    title: 'ห้องพยาบาลและจุดปฐมพยาบาลเบื้องต้น',
    category: 'SAFETY',
    description: 'ให้บริการปฐมพยาบาล ยาสามัญ และการส่งต่อเหตุฉุกเฉิน (ชั้น 1 อาคารอำนวยการ)',
    position: [-5, 0, 18.5],
    linkedBuildingId: 'bld-admin',
    createdBy: 'งานอนามัยโรงเรียน',
    createdAt: '2026-01-01T00:00:00.000Z'
  },
  {
    id: 'pin-ev',
    title: 'จุดสาธิตยานยนต์ไฟฟ้า (EV Station)',
    category: 'SERVICE',
    description: 'ศูนย์เรียนรู้เทคโนโลยียานยนต์สมัยใหม่ หน้าอาคารปฏิบัติการช่างอุตสาหกรรม',
    position: [-19, 0, -14],
    linkedBuildingId: 'bld-workshop',
    createdBy: 'แผนกวิชาช่างยนต์',
    createdAt: '2026-01-01T00:00:00.000Z'
  }
];

export function createDefaultCampusMapSchema(): CampusMapSchema {
  return {
    schema_version: 'trct-3d-campus-v1.0',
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
