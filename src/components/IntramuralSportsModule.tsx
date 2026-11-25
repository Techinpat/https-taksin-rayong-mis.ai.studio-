import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import {
  Trophy,
  Users,
  Shuffle,
  CalendarDays,
  Medal,
  Award,
  Share2,
  Plus,
  Search,
  CheckCircle2,
  Clock,
  Radio,
  Printer,
  Download,
  Copy,
  Check,
  Send,
  Edit3,
  X,
  Sparkles,
  MapPin,
  Star,
} from 'lucide-react';
import type { EnrichedAuthUser } from './AuthLoginView.tsx';
import type {
  IntramuralSportsState,
  SportHouse,
  HouseMember,
  SportsMatch,
  MedalAwardRecord,
  MedalType,
} from '../routes/intramuralSportsRoutes.ts';
import {
  COLLEGE_LOGO_SRC,
  PAO_RAYONG_LOGO_SRC,
  SUPABASE_COLLEGE_LOGO_URL,
  SUPABASE_PAO_LOGO_URL,
  handleCollegeLogoError,
  handlePaoLogoError,
} from '../constants/brandingAssets.ts';

interface IntramuralSportsModuleProps {
  currentUser: EnrichedAuthUser;
  onShowToast?: (message: string, type?: 'success' | 'error') => void;
}

type SportsSubTab =
  | 'TEAM_ALLOCATION'
  | 'FIXTURES_LIVE'
  | 'MEDALS_AWARDS'
  | 'PR_STUDIO';

const MAJORS_LIST = [
  'ช่างยนต์',
  'ช่างไฟฟ้ากำลัง',
  'เทคโนโลยีสารสนเทศ',
  'การบัญชี',
  'คอมพิวเตอร์ธุรกิจ',
  'สามัญสัมพันธ์',
];

const GRADE_LEVELS = ['ปวช.1', 'ปวช.2', 'ปวช.3', 'ปวส.1', 'ปวส.2', 'บุคลากร'];

const WRITE_ALLOWED_ROLES = new Set([
  'SUPER_ADMIN',
  'DEPUTY_ADMIN',
  'DEPARTMENT_ADMIN',
  'MODULE_LEAD',
  'STAFF',
  'TEACHER',
]);

function formatThaiDateShort(dateStr: string): string {
  if (!dateStr) return '-';
  const parts = dateStr.split('-');
  if (parts.length !== 3) return dateStr;
  const yearBe = Number(parts[0]) + 543;
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  const mIdx = Math.max(0, Math.min(11, Number(parts[1]) - 1));
  return `${Number(parts[2])} ${months[mIdx]} ${yearBe}`;
}

function getMedalLabelThai(medalType: MedalType): string {
  if (medalType === 'GOLD') return 'รางวัลชนะเลิศ (เหรียญทอง)';
  if (medalType === 'SILVER') return 'รางวัลรองชนะเลิศอันดับ 1 (เหรียญเงิน)';
  return 'รางวัลรองชนะเลิศอันดับ 2 (เหรียญทองแดง)';
}

function drawRoundedRectPath(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

export const IntramuralSportsModule: React.FC<IntramuralSportsModuleProps> = ({
  currentUser,
  onShowToast,
}) => {
  // Strictly place all React Hooks at the top of the component
  const [activeSubTab, setActiveSubTab] = useState<SportsSubTab>('TEAM_ALLOCATION');
  const [state, setState] = useState<IntramuralSportsState | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  // Team & Allocation tab state
  const [memberSearch, setMemberSearch] = useState<string>('');
  const [filterHouseId, setFilterHouseId] = useState<string>('ALL');
  const [includeDbRosterOnRandom, setIncludeDbRosterOnRandom] = useState<boolean>(true);
  const [showAddHouseModal, setShowAddHouseModal] = useState<boolean>(false);
  const [editingHouse, setEditingHouse] = useState<SportHouse | null>(null);
  const [houseForm, setHouseForm] = useState({
    name: '',
    code: '',
    color_hex: '#7C3AED',
    emblem_motto: '',
    chairperson_name: '',
    chairperson_role: 'ประธานสี',
    advisor_name: '',
    advisor_department: 'ทุกแผนกวิชา',
  });
  const [showAddMemberModal, setShowAddMemberModal] = useState<boolean>(false);
  const [memberForm, setMemberForm] = useState({
    full_name: '',
    house_id: 'house-red',
    member_type: 'STUDENT' as 'STUDENT' | 'STAFF',
    department_major: 'ช่างยนต์',
    grade_level: 'ปวช.1',
    role_in_house: 'นักกีฬา' as HouseMember['role_in_house'],
    student_or_staff_code: '',
  });

  // Fixtures & Live Scoreboard tab state
  const [matchStatusFilter, setMatchStatusFilter] = useState<'ALL' | 'LIVE' | 'SCHEDULED' | 'FINISHED'>('ALL');
  const [showAddSportModal, setShowAddSportModal] = useState<boolean>(false);
  const [sportForm, setSportForm] = useState({
    name: '',
    category_type: 'TEAM' as 'TEAM' | 'INDIVIDUAL' | 'ESPORT',
    venue_default: 'สนามกีฬากลาง วิทยาลัยฯ',
    points_gold: '10',
    points_silver: '6',
    points_bronze: '3',
  });
  const [showAddMatchModal, setShowAddMatchModal] = useState<boolean>(false);
  const [matchForm, setMatchForm] = useState({
    sport_id: 'sp-futsal',
    round_name: 'รอบคัดเลือก',
    match_date: new Date().toISOString().slice(0, 10),
    match_time: '14:00',
    venue: 'สนามฟุตซอลโดม 1',
    house_a_id: 'house-red',
    house_b_id: 'house-blue',
    is_medal_event: false,
  });
  const [finalizeMatchTarget, setFinalizeMatchTarget] = useState<SportsMatch | null>(null);
  const [finalizeMvpForm, setFinalizeMvpForm] = useState({
    mvp_athlete_name: '',
    mvp_house_id: '',
    mvp_stat_note: '',
    auto_award_medals: true,
  });

  // Medals, MVP & A4 Certificate tab state
  const [showAddMedalModal, setShowAddMedalModal] = useState<boolean>(false);
  const [medalForm, setMedalForm] = useState({
    sport_id: 'sp-futsal',
    event_name: '',
    house_id: 'house-red',
    medal_type: 'GOLD' as MedalType,
    athlete_name: '',
    department_major: 'ช่างยนต์',
    grade_level: 'ปวช.2',
    is_mvp: true,
    mvp_score_label: '',
  });
  const [certificatePreviewMedal, setCertificatePreviewMedal] = useState<MedalAwardRecord | null>(null);
  const [certificateOrientation, setCertificateOrientation] = useState<'landscape' | 'portrait'>('landscape');

  // Social PR Studio tab state
  const [prPosterType, setPrPosterType] = useState<'RESULT' | 'SCHEDULE'>('RESULT');
  const [prAspectRatio, setPrAspectRatio] = useState<'1:1' | '9:16'>('1:1');
  const [prSelectedMatchId, setPrSelectedMatchId] = useState<string>('');
  const [prCustomHeadline, setPrCustomHeadline] = useState<string>('');
  const [prCaption, setPrCaption] = useState<string>('');
  const [prChannel, setPrChannel] = useState<'LINE_OA' | 'TELEGRAM' | 'BOTH'>('LINE_OA');
  const [isCaptionCopied, setIsCaptionCopied] = useState<boolean>(false);
  const posterCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const canWrite = useMemo(
    () => WRITE_ALLOWED_ROLES.has(currentUser?.role_code || ''),
    [currentUser?.role_code]
  );

  const notify = useCallback(
    (msg: string, type: 'success' | 'error' = 'success') => {
      if (onShowToast) onShowToast(msg, type);
    },
    [onShowToast]
  );

  const fetchState = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch('/api/intramural-sports/state', { credentials: 'include' });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
      } else {
        notify(json.error || 'ไม่สามารถโหลดข้อมูลกีฬาสีได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการเชื่อมต่อเซิร์ฟเวอร์', 'error');
    } finally {
      setIsLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  const housesMap = useMemo(() => {
    const map = new Map<string, SportHouse>();
    (state?.houses || []).forEach((h) => map.set(h.id, h));
    return map;
  }, [state?.houses]);

  const filteredMembers = useMemo(() => {
    if (!state) return [];
    const q = memberSearch.trim().toLowerCase();
    return state.members.filter((m) => {
      if (filterHouseId !== 'ALL' && m.house_id !== filterHouseId) return false;
      if (!q) return true;
      return (
        m.full_name.toLowerCase().includes(q) ||
        m.department_major.toLowerCase().includes(q) ||
        m.grade_level.toLowerCase().includes(q) ||
        m.student_or_staff_code.toLowerCase().includes(q)
      );
    });
  }, [state, memberSearch, filterHouseId]);

  const majorDistributionMatrix = useMemo(() => {
    if (!state) return [];
    const majorsSet = new Set<string>(MAJORS_LIST);
    state.members.forEach((m) => {
      if (m.department_major) majorsSet.add(m.department_major);
    });
    return Array.from(majorsSet).map((major) => {
      const byHouse: Record<string, number> = {};
      state.houses.forEach((h) => {
        byHouse[h.id] = 0;
      });
      let total = 0;
      state.members.forEach((m) => {
        if (m.department_major === major && byHouse[m.house_id] !== undefined) {
          byHouse[m.house_id] += 1;
          total += 1;
        }
      });
      return { major, byHouse, total };
    });
  }, [state]);

  const filteredMatches = useMemo(() => {
    if (!state) return [];
    const list = state.matches.filter((m) =>
      matchStatusFilter === 'ALL' ? true : m.status === matchStatusFilter
    );
    const rank = { LIVE: 0, SCHEDULED: 1, FINISHED: 2 };
    return [...list].sort((a, b) => rank[a.status] - rank[b.status]);
  }, [state, matchStatusFilter]);

  const medalStandings = useMemo(() => {
    if (!state) return [];
    const stats = state.houses.map((h) => {
      const houseMedals = state.medals.filter((m) => m.house_id === h.id);
      const gold = houseMedals.filter((m) => m.medal_type === 'GOLD').length;
      const silver = houseMedals.filter((m) => m.medal_type === 'SILVER').length;
      const bronze = houseMedals.filter((m) => m.medal_type === 'BRONZE').length;
      const points = gold * 5 + silver * 3 + bronze * 1;
      return {
        house: h,
        gold,
        silver,
        bronze,
        totalMedals: gold + silver + bronze,
        points,
      };
    });
    return stats.sort((a, b) => {
      if (b.gold !== a.gold) return b.gold - a.gold;
      if (b.silver !== a.silver) return b.silver - a.silver;
      if (b.bronze !== a.bronze) return b.bronze - a.bronze;
      return b.points - a.points;
    });
  }, [state]);

  const mvpRecords = useMemo(() => {
    if (!state) return [];
    return state.medals.filter((m) => m.is_mvp);
  }, [state]);

  // Select sensible default match for PR Studio when state loads
  useEffect(() => {
    if (!state || state.matches.length === 0) return;
    const stillExists = state.matches.some((m) => m.id === prSelectedMatchId);
    if (!stillExists) {
      const preferred =
        state.matches.find((m) =>
          prPosterType === 'RESULT'
            ? m.status === 'FINISHED' || m.status === 'LIVE'
            : m.status === 'SCHEDULED'
        ) || state.matches[0];
      if (preferred) setPrSelectedMatchId(preferred.id);
    }
  }, [state, prPosterType, prSelectedMatchId]);

  const selectedPrMatch = useMemo(() => {
    if (!state) return null;
    return state.matches.find((m) => m.id === prSelectedMatchId) || state.matches[0] || null;
  }, [state, prSelectedMatchId]);

  // Auto-generate Thai PR Caption when match or poster mode changes
  useEffect(() => {
    if (!selectedPrMatch || !state) return;
    const hA = housesMap.get(selectedPrMatch.house_a_id);
    const hB = housesMap.get(selectedPrMatch.house_b_id);
    const nameA = hA?.name || selectedPrMatch.house_a_id;
    const nameB = hB?.name || selectedPrMatch.house_b_id;

    if (prPosterType === 'RESULT') {
      const winner =
        selectedPrMatch.winner_house_id && selectedPrMatch.winner_house_id !== 'DRAW'
          ? housesMap.get(selectedPrMatch.winner_house_id)?.name
          : null;
      const statusText =
        selectedPrMatch.status === 'LIVE' ? '🔴 อัปเดตผลสด (LIVE)' : '🏆 สรุปผลการแข่งขันอย่างเป็นทางการ';
      const mvpLine = selectedPrMatch.mvp_athlete_name
        ? `\n⭐ นักกีฬายอดเยี่ยม (MVP): ${selectedPrMatch.mvp_athlete_name} (${selectedPrMatch.mvp_stat_note || 'ผลงานยอดเยี่ยม'})`
        : '';
      const winnerLine = winner
        ? `\n🎉 ขอแสดงความยินดีกับ ${winner} ที่คว้าชัยชนะในนัดนี้!`
        : selectedPrMatch.status === 'FINISHED'
          ? '\n🤝 เสมอกันอย่างสมศักดิ์ศรี!'
          : '\n🔥 กำลังดวลเดือด! ส่งกำลังใจเชียร์ได้ที่สนามแข่งขัน';

      setPrCaption(
        `${statusText}\n${state.event_title}\n\n⚽ กีฬา: ${selectedPrMatch.sport_name} (${selectedPrMatch.round_name})\n🆚 ${nameA} ${selectedPrMatch.score_a} - ${selectedPrMatch.score_b} ${nameB}${winnerLine}${mvpLine}\n📍 สนาม: ${selectedPrMatch.venue}\n\n#ตากสินระยองเกมส์ #กีฬาสีภายใน #วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง #อบจระยอง`
      );
      setPrCustomHeadline(
        selectedPrMatch.status === 'LIVE'
          ? `LIVE SCORE : ${selectedPrMatch.sport_name}`
          : `MATCH RESULT : ${selectedPrMatch.sport_name}`
      );
    } else {
      setPrCaption(
        `📣 โปรแกรมการแข่งขันกีฬาสีภายใน (${state.event_title})\n\n🏅 ชนิดกีฬา: ${selectedPrMatch.sport_name} (${selectedPrMatch.round_name})\n🆚 คู่แข่งขัน: ${nameA} พบกับ ${nameB}\n📅 วันที่ ${formatThaiDateShort(selectedPrMatch.match_date)} เวลา ${selectedPrMatch.match_time} น.\n📍 สถานที่: ${selectedPrMatch.venue}\n\nเชิญชวนคณะครู นักศึกษา และกองเชียร์ทุกคณะสีร่วมส่งกำลังใจ!\n#ตากสินระยองเกมส์ #โปรแกรมแข่งขัน #วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง #อบจระยอง`
      );
      setPrCustomHeadline(`NEXT MATCH : ${selectedPrMatch.sport_name}`);
    }
  }, [selectedPrMatch, prPosterType, state, housesMap]);

  // Draw High-Resolution Canvas Poster (1080x1080 or 1080x1920)
  const renderPosterCanvas = useCallback(() => {
    const canvas = posterCanvasRef.current;
    if (!canvas || !state || !selectedPrMatch) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = 1080;
    const height = prAspectRatio === '1:1' ? 1080 : 1920;
    canvas.width = width;
    canvas.height = height;

    const houseA = housesMap.get(selectedPrMatch.house_a_id);
    const houseB = housesMap.get(selectedPrMatch.house_b_id);
    const colorA = houseA?.color_hex || '#DC2626';
    const colorB = houseB?.color_hex || '#0284C7';
    const isVertical = prAspectRatio === '9:16';

    // 1. Rich athletic gradient background
    const grad = ctx.createLinearGradient(0, 0, width, height);
    grad.addColorStop(0, '#0B1F3F');
    grad.addColorStop(0.5, '#13315C');
    grad.addColorStop(1, '#0F172A');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle geometric color glow accents for Team A (left) and Team B (right)
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.fillStyle = colorA;
    ctx.beginPath();
    ctx.arc(isVertical ? 180 : 140, isVertical ? 680 : 480, 380, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = colorB;
    ctx.beginPath();
    ctx.arc(isVertical ? 900 : 940, isVertical ? 1150 : 620, 380, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Decorative diagonal grid stripes
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 2;
    for (let x = -height; x < width + height; x += 64) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + height * 0.45, height);
      ctx.stroke();
    }
    ctx.restore();

    // Top Gold Ribbon Banner
    ctx.fillStyle = '#F59E0B';
    ctx.fillRect(0, 0, width, 16);

    // Header institutional title
    ctx.fillStyle = '#E2E8F0';
    ctx.textAlign = 'center';
    ctx.font = 'bold 28px "Sarabun", "TH Sarabun PSK", sans-serif';
    ctx.fillText('วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง (อบจ.ระยอง)', width / 2, isVertical ? 115 : 85);

    ctx.fillStyle = '#FBBF24';
    ctx.font = 'bold 34px "Sarabun", "TH Sarabun PSK", sans-serif';
    ctx.fillText(state.event_title, width / 2, isVertical ? 170 : 135);

    // Mode Badge Pill
    const badgeLabel =
      prPosterType === 'RESULT'
        ? selectedPrMatch.status === 'LIVE'
          ? 'LIVE SCOREBOARD UPDATE'
          : 'OFFICIAL MATCH RESULT'
        : 'UPCOMING MATCH SCHEDULE';
    const badgeW = 480;
    const badgeH = 56;
    const badgeX = (width - badgeW) / 2;
    const badgeY = isVertical ? 220 : 175;
    drawRoundedRectPath(ctx, badgeX, badgeY, badgeW, badgeH, 28);
    ctx.fillStyle = prPosterType === 'RESULT' && selectedPrMatch.status === 'LIVE' ? '#DC2626' : '#0284C7';
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 26px "Sarabun", sans-serif';
    ctx.fillText(badgeLabel, width / 2, badgeY + 37);

    // Main Headline
    ctx.fillStyle = '#FFFFFF';
    ctx.font = `bold ${isVertical ? 58 : 48}px "Sarabun", sans-serif`;
    ctx.fillText(
      prCustomHeadline || selectedPrMatch.sport_name,
      width / 2,
      isVertical ? 360 : 295
    );

    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 30px "Sarabun", sans-serif';
    ctx.fillText(
      `${selectedPrMatch.sport_name} • ${selectedPrMatch.round_name}`,
      width / 2,
      isVertical ? 415 : 345
    );

    // Central Match Card
    const cardX = 72;
    const cardW = width - 144;
    const cardY = isVertical ? 490 : 395;
    const cardH = isVertical ? 760 : 430;
    drawRoundedRectPath(ctx, cardX, cardY, cardW, cardH, 36);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.84)';
    ctx.fill();
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.stroke();

    if (!isVertical) {
      // 1:1 Horizontal Split inside Card
      const leftCenterX = cardX + cardW * 0.25;
      const rightCenterX = cardX + cardW * 0.75;
      const circleY = cardY + 145;

      // Team A Circle Emblem
      ctx.beginPath();
      ctx.arc(leftCenterX, circleY, 64, 0, Math.PI * 2);
      ctx.fillStyle = colorA;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px "Sarabun", sans-serif';
      ctx.fillText(houseA?.code || 'TEAM A', leftCenterX, circleY + 10);

      // Team A Name
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 30px "Sarabun", sans-serif';
      ctx.fillText(houseA?.name || 'สี A', leftCenterX, circleY + 108);

      // Team B Circle Emblem
      ctx.beginPath();
      ctx.arc(rightCenterX, circleY, 64, 0, Math.PI * 2);
      ctx.fillStyle = colorB;
      ctx.fill();
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 28px "Sarabun", sans-serif';
      ctx.fillText(houseB?.code || 'TEAM B', rightCenterX, circleY + 10);

      // Team B Name
      ctx.fillStyle = '#F8FAFC';
      ctx.font = 'bold 30px "Sarabun", sans-serif';
      ctx.fillText(houseB?.name || 'สี B', rightCenterX, circleY + 108);

      // Center Score or VS
      if (prPosterType === 'RESULT') {
        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 112px "Sarabun", sans-serif';
        ctx.fillText(
          `${selectedPrMatch.score_a} : ${selectedPrMatch.score_b}`,
          width / 2,
          circleY + 26
        );
        ctx.fillStyle = '#94A3B8';
        ctx.font = 'bold 24px "Sarabun", sans-serif';
        ctx.fillText(
          selectedPrMatch.status === 'LIVE' ? 'LIVE SCORE' : 'FINAL SCORE',
          width / 2,
          circleY + 75
        );
      } else {
        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 88px "Sarabun", sans-serif';
        ctx.fillText('VS', width / 2, circleY + 22);
        ctx.fillStyle = '#38BDF8';
        ctx.font = 'bold 26px "Sarabun", sans-serif';
        ctx.fillText(`เวลา ${selectedPrMatch.match_time} น.`, width / 2, circleY + 75);
      }

      // Bottom Strip inside Card
      drawRoundedRectPath(ctx, cardX + 36, cardY + 312, cardW - 72, 82, 20);
      ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
      ctx.fill();
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 27px "Sarabun", sans-serif';
      if (prPosterType === 'RESULT' && selectedPrMatch.mvp_athlete_name) {
        ctx.fillText(
          `MVP: ${selectedPrMatch.mvp_athlete_name} (${selectedPrMatch.mvp_stat_note || 'ยอดเยี่ยม'})`,
          width / 2,
          cardY + 362
        );
      } else {
        ctx.fillText(
          `📅 ${formatThaiDateShort(selectedPrMatch.match_date)}  |  ⏰ ${selectedPrMatch.match_time} น.  |  📍 ${selectedPrMatch.venue}`,
          width / 2,
          cardY + 362
        );
      }
    } else {
      // 9:16 Vertical Layout inside Card (TikTok / Reels)
      const teamAY = cardY + 150;
      const teamBY = cardY + 560;

      // Team A Row
      ctx.beginPath();
      ctx.arc(width / 2, teamAY, 76, 0, Math.PI * 2);
      ctx.fillStyle = colorA;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px "Sarabun", sans-serif';
      ctx.fillText(houseA?.code || 'TEAM A', width / 2, teamAY + 12);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px "Sarabun", sans-serif';
      ctx.fillText(houseA?.name || 'สี A', width / 2, teamAY + 125);

      // Center Score / VS
      if (prPosterType === 'RESULT') {
        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 120px "Sarabun", sans-serif';
        ctx.fillText(
          `${selectedPrMatch.score_a}  -  ${selectedPrMatch.score_b}`,
          width / 2,
          cardY + 390
        );
      } else {
        ctx.fillStyle = '#FBBF24';
        ctx.font = 'bold 92px "Sarabun", sans-serif';
        ctx.fillText('VS', width / 2, cardY + 385);
      }

      // Team B Row
      ctx.beginPath();
      ctx.arc(width / 2, teamBY, 76, 0, Math.PI * 2);
      ctx.fillStyle = colorB;
      ctx.fill();
      ctx.lineWidth = 6;
      ctx.strokeStyle = '#FFFFFF';
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 34px "Sarabun", sans-serif';
      ctx.fillText(houseB?.code || 'TEAM B', width / 2, teamBY + 12);

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 40px "Sarabun", sans-serif';
      ctx.fillText(houseB?.name || 'สี B', width / 2, teamBY + 125);
    }

    // Highlight Banner below card (especially spacious in 9:16)
    const infoY = isVertical ? 1320 : 870;
    const infoH = isVertical ? 260 : 120;
    drawRoundedRectPath(ctx, 72, infoY, width - 144, infoH, 28);
    ctx.fillStyle = 'rgba(245, 158, 11, 0.14)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = 'rgba(245, 158, 11, 0.45)';
    ctx.stroke();

    if (isVertical) {
      ctx.fillStyle = '#FBBF24';
      ctx.font = 'bold 34px "Sarabun", sans-serif';
      ctx.fillText(
        prPosterType === 'RESULT'
          ? '⭐ ไฮไลต์และนักกีฬายอดเยี่ยม (MVP)'
          : '📣 กำหนดการและสถานที่แข่งขัน',
        width / 2,
        infoY + 66
      );
      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 32px "Sarabun", sans-serif';
      ctx.fillText(
        prPosterType === 'RESULT'
          ? selectedPrMatch.mvp_athlete_name
            ? `${selectedPrMatch.mvp_athlete_name} — ${selectedPrMatch.mvp_stat_note || 'MVP'}`
            : `ผลการแข่งขัน ${selectedPrMatch.sport_name}`
          : `วันที่ ${formatThaiDateShort(selectedPrMatch.match_date)} เวลา ${selectedPrMatch.match_time} น.`,
        width / 2,
        infoY + 132
      );
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '28px "Sarabun", sans-serif';
      ctx.fillText(`สนาม: ${selectedPrMatch.venue}`, width / 2, infoY + 195);
    } else {
      ctx.fillStyle = '#FDE68A';
      ctx.font = 'bold 30px "Sarabun", sans-serif';
      ctx.fillText(
        `📍 ${selectedPrMatch.venue}  •  📅 ${formatThaiDateShort(selectedPrMatch.match_date)}  •  ⏰ ${selectedPrMatch.match_time} น.`,
        width / 2,
        infoY + 52
      );
      ctx.fillStyle = '#CBD5E1';
      ctx.font = '24px "Sarabun", sans-serif';
      ctx.fillText(
        '#ตากสินระยองเกมส์  #กีฬาสีอาชีวะ  #อบจระยอง',
        width / 2,
        infoY + 94
      );
    }

    // Bottom Footer Brand Bar
    ctx.fillStyle = '#94A3B8';
    ctx.font = 'bold 24px "Sarabun", sans-serif';
    ctx.fillText(
      'กลุ่มงานพัฒนานักเรียน นักศึกษา • วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง',
      width / 2,
      height - (isVertical ? 90 : 34)
    );
    if (isVertical) {
      ctx.fillStyle = '#38BDF8';
      ctx.font = 'bold 26px "Sarabun", sans-serif';
      ctx.fillText('#ตากสินระยองเกมส์ #TikTokSports #อบจระยอง', width / 2, height - 150);
    }
  }, [state, selectedPrMatch, prAspectRatio, prPosterType, prCustomHeadline, housesMap]);

  useEffect(() => {
    if (activeSubTab === 'PR_STUDIO') {
      renderPosterCanvas();
    }
  }, [activeSubTab, renderPosterCanvas]);

  // Actions
  const handleAutoAllocateRandom = async () => {
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/allocate-random', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          include_college_roster: includeDbRosterOnRandom,
          keep_leaders: true,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        notify(json.message || 'สุ่มแบ่งคนลงคณะสีแบบสมดุลสำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถสุ่มแบ่งคณะสีได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดระหว่างสุ่มแบ่งคณะสี', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSaveHouse = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const url = editingHouse
        ? `/api/intramural-sports/houses/${editingHouse.id}`
        : '/api/intramural-sports/houses';
      const method = editingHouse ? 'PUT' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(houseForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        setShowAddHouseModal(false);
        setEditingHouse(null);
        notify(editingHouse ? 'อัปเดตข้อมูลคณะสีสำเร็จ' : 'เพิ่มคณะสีใหม่สำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถบันทึกคณะสีได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการบันทึกคณะสี', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(memberForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        setShowAddMemberModal(false);
        setMemberForm({
          full_name: '',
          house_id: state?.houses[0]?.id || 'house-red',
          member_type: 'STUDENT',
          department_major: 'ช่างยนต์',
          grade_level: 'ปวช.1',
          role_in_house: 'นักกีฬา',
          student_or_staff_code: '',
        });
        notify('เพิ่มสมาชิกเข้าคณะสีสำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถเพิ่มสมาชิกได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการเพิ่มสมาชิก', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMoveMemberHouse = async (memberId: string, newHouseId: string) => {
    try {
      const res = await fetch(`/api/intramural-sports/members/${memberId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({ house_id: newHouseId }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        notify('ย้ายสังกัดคณะสีสำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถย้ายคณะสีได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการย้ายคณะสี', 'error');
    }
  };

  const handleAddSport = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/sports', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          ...sportForm,
          points_gold: Number(sportForm.points_gold),
          points_silver: Number(sportForm.points_silver),
          points_bronze: Number(sportForm.points_bronze),
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        setShowAddSportModal(false);
        setSportForm({
          name: '',
          category_type: 'TEAM',
          venue_default: 'สนามกีฬากลาง วิทยาลัยฯ',
          points_gold: '10',
          points_silver: '6',
          points_bronze: '3',
        });
        notify('เพิ่มชนิดกีฬาใหม่สำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถเพิ่มชนิดกีฬาได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการเพิ่มชนิดกีฬา', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleAddMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/matches', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(matchForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        setShowAddMatchModal(false);
        notify('เพิ่มตารางแข่งขันใหม่สำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถเพิ่มตารางแข่งขันได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการสร้างตารางแข่งขัน', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUpdateMatchScore = async (
    matchId: string,
    payload: Record<string, unknown>,
    successMessage?: string
  ) => {
    try {
      const res = await fetch(`/api/intramural-sports/matches/${matchId}/score`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        if (successMessage) notify(successMessage);
      } else {
        notify(json.error || 'ไม่สามารถอัปเดตสกอร์ได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการอัปเดตผลการแข่งขัน', 'error');
    }
  };

  const handleConfirmFinalizeMatch = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!finalizeMatchTarget) return;
    setIsSubmitting(true);
    await handleUpdateMatchScore(
      finalizeMatchTarget.id,
      {
        status: 'FINISHED',
        score_a: finalizeMatchTarget.score_a,
        score_b: finalizeMatchTarget.score_b,
        mvp_athlete_name: finalizeMvpForm.mvp_athlete_name,
        mvp_house_id: finalizeMvpForm.mvp_house_id,
        mvp_stat_note: finalizeMvpForm.mvp_stat_note,
        auto_award_medals: finalizeMvpForm.auto_award_medals,
      },
      'บันทึกผลจบการแข่งขันและสรุปเหรียญรางวัลเรียบร้อยแล้ว'
    );
    setIsSubmitting(false);
    setFinalizeMatchTarget(null);
  };

  const handleAddMedal = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/medals', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify(medalForm),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        setShowAddMedalModal(false);
        setMedalForm({
          sport_id: state?.sports[0]?.id || 'sp-futsal',
          event_name: '',
          house_id: state?.houses[0]?.id || 'house-red',
          medal_type: 'GOLD',
          athlete_name: '',
          department_major: 'ช่างยนต์',
          grade_level: 'ปวช.2',
          is_mvp: true,
          mvp_score_label: '',
        });
        notify('บันทึกเหรียญรางวัลและสถิตินักกีฬาสำเร็จ');
      } else {
        notify(json.error || 'ไม่สามารถบันทึกเหรียญรางวัลได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการบันทึกเหรียญรางวัล', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handlePrintA4Certificate = (medal: MedalAwardRecord) => {
    const house = housesMap.get(medal.house_id);
    const houseName = house?.name || medal.house_id;
    const medalLabel = getMedalLabelThai(medal.medal_type);
    const isLandscape = certificateOrientation === 'landscape';

    const iframe = document.createElement('iframe');
    iframe.style.position = 'fixed';
    iframe.style.right = '0';
    iframe.style.bottom = '0';
    iframe.style.width = '0';
    iframe.style.height = '0';
    iframe.style.border = '0';
    document.body.appendChild(iframe);

    const doc = iframe.contentWindow?.document;
    if (!doc) {
      document.body.removeChild(iframe);
      return;
    }

    const html = `<!doctype html>
<html lang="th">
<head>
  <meta charset="utf-8" />
  <title>เกียรติบัตรนักกีฬา - ${medal.athlete_name}</title>
  <link href="https://fonts.googleapis.com/css2?family=Sarabun:wght@400;600;700;800&display=swap" rel="stylesheet" />
  <style>
    @page { size: A4 ${isLandscape ? 'landscape' : 'portrait'}; margin: 10mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      padding: 0;
      font-family: "TH Sarabun PSK", "Sarabun", sans-serif;
      color: #0F2C59;
      background: #FFFFFF;
    }
    .sheet {
      width: 100%;
      min-height: ${isLandscape ? '186mm' : '270mm'};
      border: 6px double #B45309;
      outline: 2px solid #0F2C59;
      outline-offset: -12px;
      padding: 22px 34px;
      position: relative;
      display: flex;
      flex-direction: column;
      justify-content: space-between;
      text-align: center;
      background: radial-gradient(circle at top center, #FFFBEB 0%, #FFFFFF 55%);
    }
    .cert-no {
      position: absolute;
      top: 18px;
      right: 26px;
      font-size: 14px;
      font-weight: 600;
      color: #475569;
    }
    .logos {
      display: flex;
      justify-content: center;
      align-items: center;
      gap: 24px;
      margin-bottom: 8px;
    }
    .logos img {
      width: 72px;
      height: 72px;
      border-radius: 9999px;
      object-fit: cover;
      border: 2px solid #E2E8F0;
      background: #fff;
    }
    h1 {
      margin: 4px 0 2px;
      font-size: 28px;
      font-weight: 800;
      color: #0F2C59;
    }
    .subtitle {
      font-size: 18px;
      font-weight: 700;
      color: #B45309;
      margin-bottom: 12px;
    }
    .recipient {
      font-size: 36px;
      font-weight: 800;
      color: #0F172A;
      margin: 10px 0 4px;
    }
    .detail-box {
      font-size: 20px;
      line-height: 1.65;
      max-width: 820px;
      margin: 6px auto 12px;
    }
    .highlight {
      font-weight: 800;
      color: #0369A1;
    }
    .mvp-tag {
      display: inline-block;
      margin-top: 6px;
      padding: 4px 16px;
      border-radius: 9999px;
      background: #FEF3C7;
      border: 1px solid #F59E0B;
      color: #92400E;
      font-size: 16px;
      font-weight: 700;
    }
    .footer-sign {
      display: flex;
      justify-content: space-between;
      align-items: flex-end;
      margin-top: 18px;
      padding: 0 36px;
    }
    .sign-block {
      width: 280px;
      text-align: center;
      font-size: 17px;
      line-height: 1.5;
    }
    .sign-line {
      border-bottom: 1px dotted #475569;
      height: 36px;
      margin-bottom: 6px;
    }
  </style>
</head>
<body>
  <div class="sheet">
    <div class="cert-no">เลขที่ ${medal.certificate_no}</div>
    <div>
      <div class="logos">
        <img src="${window.location.origin}${COLLEGE_LOGO_SRC}" alt="College Logo" />
        <img src="${window.location.origin}${PAO_RAYONG_LOGO_SRC}" alt="Rayong PAO Logo" />
      </div>
      <h1>วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</h1>
      <div class="subtitle">สังกัดองค์การบริหารส่วนจังหวัดระยอง • เกียรติบัตรการแข่งขันกีฬาสีและกีฬาภายใน</div>
      <div style="font-size: 19px; color: #334155;">ขอมอบเกียรติบัตรฉบับนี้ให้ไว้เพื่อแสดงว่า</div>
      <div class="recipient">${medal.athlete_name}</div>
      <div style="font-size: 18px; color: #475569; font-weight: 600;">
        สังกัด${houseName} • แผนกวิชา${medal.department_major} (${medal.grade_level})
      </div>
      <div class="detail-box">
        ได้รับ <span class="highlight">${medalLabel}</span><br/>
        จากการแข่งขันกีฬา <span class="highlight">${medal.event_name}</span><br/>
        ในการแข่งขันกีฬาสีภายใน "${state?.event_title || 'ตากสินระยองเกมส์'}" ประจำปีการศึกษา ${state?.academic_year || '2568'}
        ${medal.is_mvp ? `<br/><span class="mvp-tag">★ เกียรติคุณพิเศษ: นักกีฬายอดเยี่ยม (MVP) ${medal.mvp_score_label ? `— ${medal.mvp_score_label}` : ''}</span>` : ''}
      </div>
    </div>
    <div>
      <div style="font-size: 17px; color: #334155; margin-bottom: 10px;">
        ให้ไว้ ณ วันที่ ${formatThaiDateShort(medal.awarded_date)}
      </div>
      <div class="footer-sign">
        <div class="sign-block">
          <div class="sign-line"></div>
          <div>หัวหน้ากลุ่มงานพัฒนานักเรียน นักศึกษา</div>
          <div style="font-size: 15px; color: #64748B;">ประธานคณะกรรมการดำเนินงาน</div>
        </div>
        <div class="sign-block">
          <div class="sign-line"></div>
          <div>ผู้อำนวยการวิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง</div>
          <div style="font-size: 15px; color: #64748B;">องค์การบริหารส่วนจังหวัดระยอง</div>
        </div>
      </div>
    </div>
  </div>
</body>
</html>`;

    doc.open();
    doc.write(html);
    doc.close();
    setTimeout(() => {
      iframe.contentWindow?.focus();
      iframe.contentWindow?.print();
      setTimeout(() => {
        if (document.body.contains(iframe)) {
          document.body.removeChild(iframe);
        }
      }, 1500);
    }, 350);
  };

  const handleDownloadPosterPng = () => {
    const canvas = posterCanvasRef.current;
    if (!canvas) return;
    renderPosterCanvas();
    const dataUrl = canvas.toDataURL('image/png');
    const a = document.createElement('a');
    a.href = dataUrl;
    a.download = `TRCT-Sports-PR-${prPosterType}-${prAspectRatio.replace(':', 'x')}-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    notify(`ดาวน์โหลดภาพโปสเตอร์ ${prAspectRatio} (.png) สำเร็จ`);
  };

  const handleCopyCaption = async () => {
    try {
      await navigator.clipboard.writeText(prCaption);
      setIsCaptionCopied(true);
      notify('คัดลอกข้อความและแฮชแท็กเรียบร้อยแล้ว');
      setTimeout(() => setIsCaptionCopied(false), 2500);
    } catch {
      notify('ไม่สามารถคัดลอกอัตโนมัติได้ กรุณาคัดลอกจากกล่องข้อความ', 'error');
    }
  };

  const handleSendPrBroadcast = async () => {
    if (!prCaption.trim()) {
      notify('กรุณาระบุข้อความประชาสัมพันธ์ก่อนส่ง', 'error');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await fetch('/api/intramural-sports/pr-broadcast', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          channel: prChannel,
          poster_type: prPosterType,
          aspect_ratio: prAspectRatio,
          title: prCustomHeadline || selectedPrMatch?.sport_name || 'ประกาศผลกีฬาสีภายใน',
          caption: prCaption,
        }),
      });
      const json = await res.json();
      if (json.success && json.data) {
        setState(json.data);
        if (json.delivery_mode === 'API_SENT') {
          notify(`ส่งแจ้งเตือนเข้า ${prChannel} สำเร็จแล้ว`);
        } else {
          notify(`บันทึกประกาศและเตรียมข้อความสำหรับแชร์เข้า ${prChannel} สำเร็จ`);
        }
      } else {
        notify(json.error || 'ไม่สามารถส่งประกาศได้', 'error');
      }
    } catch {
      notify('เกิดข้อผิดพลาดในการส่งแจ้งเตือนประชาสัมพันธ์', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const openPrStudioForMatch = (match: SportsMatch) => {
    setPrSelectedMatchId(match.id);
    setPrPosterType(match.status === 'SCHEDULED' ? 'SCHEDULE' : 'RESULT');
    setActiveSubTab('PR_STUDIO');
  };

  if (isLoading || !state) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-10 text-center">
        <div className="inline-flex items-center gap-2 text-slate-600 font-medium">
          <Trophy className="w-5 h-5 text-amber-500 animate-pulse" />
          กำลังโหลดข้อมูลระบบบริหารจัดการกีฬาสีและกีฬาภายใน...
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-2xl bg-amber-50 border border-amber-200 flex items-center justify-center shrink-0">
              <Trophy className="w-6 h-6 text-amber-600" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="text-xl sm:text-2xl font-bold text-[#0F2C59]">
                  ระบบบริหารจัดการกีฬาสีและกีฬาภายใน (Intramural Sports & PR)
                </h2>
                <span className="px-2.5 py-0.5 rounded-lg bg-sky-50 text-sky-700 border border-sky-200 text-xs font-semibold">
                  ปีการศึกษา {state.academic_year}
                </span>
              </div>
              <p className="text-sm text-slate-600 mt-1">
                {state.event_title} — กลุ่มงานพัฒนานักเรียน นักศึกษา (แบ่งคณะสีอัตโนมัติ • Live Scoreboard • สรุปเหรียญ & เกียรติบัตร A4 • PR Studio)
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 tabular-nums">
              คณะสี: <span className="font-bold text-[#0F2C59]">{state.houses.length}</span> สี
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700 tabular-nums">
              สมาชิก: <span className="font-bold text-[#0F2C59]">{state.members.length}</span> คน
            </div>
            <div className="px-3.5 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-semibold text-rose-700 tabular-nums flex items-center gap-1.5">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
              LIVE: {state.matches.filter((m) => m.status === 'LIVE').length} คู่
            </div>
          </div>
        </div>

        {/* Sub-navigation Tabs */}
        <div className="mt-5 pt-4 border-t border-slate-100 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('TEAM_ALLOCATION')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              activeSubTab === 'TEAM_ALLOCATION'
                ? 'bg-[#0F2C59] text-white shadow-sm'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Users className="w-4 h-4" />
            1. แบ่งสี & จัดคนลงคณะสี
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('FIXTURES_LIVE')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              activeSubTab === 'FIXTURES_LIVE'
                ? 'bg-[#0F2C59] text-white shadow-sm'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <CalendarDays className="w-4 h-4" />
            2. ชนิดกีฬา ตารางแข่ง & Live Score
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('MEDALS_AWARDS')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              activeSubTab === 'MEDALS_AWARDS'
                ? 'bg-[#0F2C59] text-white shadow-sm'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Medal className="w-4 h-4" />
            3. สรุปเหรียญ สถิติ MVP & เกียรติบัตร A4
          </button>
          <button
            type="button"
            onClick={() => setActiveSubTab('PR_STUDIO')}
            className={`px-4 py-2.5 rounded-xl text-sm font-semibold transition flex items-center gap-2 ${
              activeSubTab === 'PR_STUDIO'
                ? 'bg-[#0F2C59] text-white shadow-sm'
                : 'bg-slate-50 text-slate-700 hover:bg-slate-100 border border-slate-200'
            }`}
          >
            <Share2 className="w-4 h-4" />
            4. สตูดิโอประชาสัมพันธ์ออนไลน์ (PR & LINE/TG)
          </button>
        </div>
      </div>

      {/* ===================================================================== */}
      {/* TAB 1: TEAM & COLOR ALLOCATION                                        */}
      {/* ===================================================================== */}
      {activeSubTab === 'TEAM_ALLOCATION' && (
        <div className="space-y-6">
          {/* Action Control Card */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                บริหารจัดการคณะสีและจัดสรรนักเรียน/บุคลากรอย่างสมดุล
              </h3>
              <p className="text-sm text-slate-600 mt-0.5">
                กระจายสมาชิกให้เท่าเทียมกันทุกแผนกวิชา (ช่างยนต์, ไฟฟ้า, IT, บัญชี, คอมพิวเตอร์ธุรกิจ) และทุกระดับชั้น พร้อมแต่งตั้งประธานสีและครูที่ปรึกษาสี
              </p>
              <label className="inline-flex items-center gap-2 mt-2.5 text-xs font-medium text-slate-700 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeDbRosterOnRandom}
                  onChange={(e) => setIncludeDbRosterOnRandom(e.target.checked)}
                  className="rounded border-slate-300 text-[#0F2C59]"
                />
                ดึงรายชื่อนักเรียนและบุคลากรจากฐานข้อมูลกลางของวิทยาลัยฯ มาร่วมสุ่มด้วยอัตโนมัติ
              </label>
            </div>

            {canWrite && (
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  data-guide-step="1"
                  data-guide-text="กดปุ่มสุ่มแบ่งนักเรียนและบุคลากรลงคณะสีอัตโนมัติ เพื่อให้ระบบเฉลี่ยจำนวนคนตามแผนกวิชาและระดับชั้นอย่างสมดุล"
                  disabled={isSubmitting}
                  onClick={handleAutoAllocateRandom}
                  className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-sm font-bold flex items-center gap-2 transition disabled:opacity-60"
                >
                  <Shuffle className="w-4 h-4" />
                  สุ่มแบ่งนักเรียน/บุคลากรลงคณะสีอัตโนมัติ
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setEditingHouse(null);
                    setHouseForm({
                      name: '',
                      code: '',
                      color_hex: '#7C3AED',
                      emblem_motto: '',
                      chairperson_name: '',
                      chairperson_role: 'ประธานสี',
                      advisor_name: '',
                      advisor_department: 'ทุกแผนกวิชา',
                    });
                    setShowAddHouseModal(true);
                  }}
                  className="px-3.5 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-sm font-semibold flex items-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  เพิ่มคณะสี
                </button>
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(true)}
                  className="px-3.5 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-sm font-semibold flex items-center gap-1.5 transition"
                >
                  <Plus className="w-4 h-4" />
                  เพิ่มรายชื่อ
                </button>
              </div>
            )}
          </div>

          {/* House Summary Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
            {state.houses.map((house) => {
              const houseMembers = state.members.filter((m) => m.house_id === house.id);
              const studentCount = houseMembers.filter((m) => m.member_type === 'STUDENT').length;
              const staffCount = houseMembers.filter((m) => m.member_type === 'STAFF').length;
              return (
                <div
                  key={house.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
                >
                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span
                          className="w-5 h-5 rounded-full shrink-0 border border-slate-200"
                          style={{ backgroundColor: house.color_hex }}
                        />
                        <div>
                          <h4 className="font-bold text-slate-900 text-base">{house.name}</h4>
                          <p className="text-xs text-slate-500">{house.emblem_motto}</p>
                        </div>
                      </div>
                      {canWrite && (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingHouse(house);
                            setHouseForm({
                              name: house.name,
                              code: house.code,
                              color_hex: house.color_hex,
                              emblem_motto: house.emblem_motto,
                              chairperson_name: house.chairperson_name,
                              chairperson_role: house.chairperson_role,
                              advisor_name: house.advisor_name,
                              advisor_department: house.advisor_department,
                            });
                            setShowAddHouseModal(true);
                          }}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100"
                          title="แก้ไขข้อมูลคณะสี / ประธานสี / ครูที่ปรึกษา"
                        >
                          <Edit3 className="w-4 h-4" />
                        </button>
                      )}
                    </div>

                    <div className="mt-4 space-y-2 text-xs bg-slate-50 rounded-xl p-3 border border-slate-100">
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">ประธานสี:</span>
                        <span className="font-semibold text-slate-800 text-right">
                          {house.chairperson_name}
                        </span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span className="text-slate-500">ครูที่ปรึกษาสี:</span>
                        <span className="font-semibold text-slate-800 text-right">
                          {house.advisor_name}
                        </span>
                      </div>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-xs tabular-nums">
                    <span className="font-bold text-slate-900 text-sm">
                      รวม {houseMembers.length} คน
                    </span>
                    <span className="text-slate-600">
                      นักเรียน {studentCount} • บุคลากร {staffCount}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Balance Distribution Matrix across Majors */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <h4 className="font-bold text-slate-900 text-sm sm:text-base mb-3">
              ตารางตรวจสอบความสมดุลสมาชิกแยกตามแผนกวิชาและคณะสี
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-600 text-xs bg-slate-50">
                    <th className="text-left py-2.5 px-3 font-semibold">แผนกวิชา / หน่วยงาน</th>
                    {state.houses.map((h) => (
                      <th key={h.id} className="text-center py-2.5 px-3 font-semibold">
                        <span className="inline-flex items-center gap-1.5">
                          <span
                            className="w-2.5 h-2.5 rounded-full"
                            style={{ backgroundColor: h.color_hex }}
                          />
                          {h.name.split(' ')[0]}
                        </span>
                      </th>
                    ))}
                    <th className="text-right py-2.5 px-3 font-semibold">รวม (คน)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {majorDistributionMatrix.map((row) => (
                    <tr key={row.major} className="hover:bg-slate-50/80">
                      <td className="py-2.5 px-3 font-medium text-slate-800">{row.major}</td>
                      {state.houses.map((h) => (
                        <td key={h.id} className="py-2.5 px-3 text-center font-semibold text-slate-700">
                          {row.byHouse[h.id] || 0}
                        </td>
                      ))}
                      <td className="py-2.5 px-3 text-right font-bold text-[#0F2C59]">{row.total}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Member Roster Table */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <h4 className="font-bold text-slate-900 text-sm sm:text-base">
                ทำเนียบรายชื่อสมาชิกคณะสี ({filteredMembers.length} คน)
              </h4>
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={memberSearch}
                    onChange={(e) => setMemberSearch(e.target.value)}
                    placeholder="ค้นหาชื่อ, รหัส, แผนกวิชา..."
                    className="pl-9 pr-3 py-2 rounded-xl border border-slate-200 text-sm focus:outline-none focus:ring-2 focus:ring-sky-500"
                  />
                </div>
                <select
                  value={filterHouseId}
                  onChange={(e) => setFilterHouseId(e.target.value)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  <option value="ALL">ทุกคณะสี</option>
                  {state.houses.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="overflow-x-auto max-h-[420px]">
              <table className="w-full text-sm border-collapse">
                <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-xs text-slate-600">
                  <tr>
                    <th className="text-left py-2.5 px-3">รหัส</th>
                    <th className="text-left py-2.5 px-3">ชื่อ-นามสกุล</th>
                    <th className="text-left py-2.5 px-3">แผนกวิชา</th>
                    <th className="text-left py-2.5 px-3">ระดับชั้น</th>
                    <th className="text-left py-2.5 px-3">บทบาท</th>
                    <th className="text-left py-2.5 px-3">สังกัดคณะสี</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredMembers.map((member) => {
                    const house = housesMap.get(member.house_id);
                    return (
                      <tr key={member.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                          {member.student_or_staff_code}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-900">
                          {member.full_name}
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{member.department_major}</td>
                        <td className="py-2.5 px-3 text-slate-700">{member.grade_level}</td>
                        <td className="py-2.5 px-3">
                          <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 text-xs font-medium">
                            {member.role_in_house}
                          </span>
                        </td>
                        <td className="py-2.5 px-3">
                          {canWrite ? (
                            <select
                              value={member.house_id}
                              onChange={(e) => handleMoveMemberHouse(member.id, e.target.value)}
                              className="px-2.5 py-1 rounded-lg border border-slate-200 text-xs font-semibold bg-white"
                              style={{ color: house?.color_hex || '#0F2C59' }}
                            >
                              {state.houses.map((h) => (
                                <option key={h.id} value={h.id}>
                                  {h.name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800">
                              <span
                                className="w-2.5 h-2.5 rounded-full"
                                style={{ backgroundColor: house?.color_hex || '#64748B' }}
                              />
                              {house?.name || member.house_id}
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 2: SPORTS CATEGORIES, FIXTURES & LIVE SCOREBOARD                  */}
      {/* ===================================================================== */}
      {activeSubTab === 'FIXTURES_LIVE' && (
        <div className="space-y-6">
          {/* Sports Categories Bar */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h3 className="font-bold text-slate-900 text-base">ชนิดกีฬาที่เปิดการแข่งขัน</h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  รองรับกีฬาสากล กีฬาไทย กรีฑา และ E-Sport พร้อมสนามแข่งขันและเกณฑ์คะแนนมาตรฐาน
                </p>
              </div>
              {canWrite && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setShowAddSportModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    เพิ่มชนิดกีฬา
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddMatchModal(true)}
                    className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
                  >
                    <Plus className="w-4 h-4" />
                    สร้างตารางแข่งขันใหม่
                  </button>
                </div>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {state.sports.map((sp) => (
                <div
                  key={sp.id}
                  className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70 flex items-center justify-between gap-3"
                >
                  <div>
                    <div className="font-bold text-sm text-slate-900">{sp.name}</div>
                    <div className="text-xs text-slate-500 flex items-center gap-1 mt-0.5">
                      <MapPin className="w-3 h-3" />
                      {sp.venue_default}
                    </div>
                  </div>
                  <span className="px-2 py-0.5 rounded-md bg-white border border-slate-200 text-[11px] font-semibold text-slate-600">
                    {sp.category_type === 'ESPORT'
                      ? 'E-Sport'
                      : sp.category_type === 'INDIVIDUAL'
                        ? 'บุคคล/ลู่ลาน'
                        : 'ประเภททีม'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Match Status Filter */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-2">
              {[
                { id: 'ALL', label: `ทั้งหมด (${state.matches.length})` },
                { id: 'LIVE', label: `กำลังแข่งขัน LIVE (${state.matches.filter((m) => m.status === 'LIVE').length})` },
                { id: 'SCHEDULED', label: `รอแข่งขัน (${state.matches.filter((m) => m.status === 'SCHEDULED').length})` },
                { id: 'FINISHED', label: `จบการแข่งขัน (${state.matches.filter((m) => m.status === 'FINISHED').length})` },
              ].map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setMatchStatusFilter(item.id as any)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition ${
                    matchStatusFilter === item.id
                      ? 'bg-[#0F2C59] text-white'
                      : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-50'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Live Scoreboard & Match Cards */}
          <div
            className="grid grid-cols-1 lg:grid-cols-2 gap-4"
            data-guide-step="2"
            data-guide-text="ใช้ปุ่ม +1 / -1 เพื่ออัปเดตสกอร์สดแบบเรียลไทม์ (LIVE Scoreboard) และกดจบการแข่งขันเพื่อสรุปเหรียญรางวัลอัตโนมัติ"
          >
            {filteredMatches.map((match) => {
              const houseA = housesMap.get(match.house_a_id);
              const houseB = housesMap.get(match.house_b_id);
              return (
                <div
                  key={match.id}
                  className={`bg-white rounded-2xl border p-5 space-y-4 ${
                    match.status === 'LIVE' ? 'border-rose-300' : 'border-slate-200'
                  }`}
                >
                  {/* Top Meta Row */}
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-bold text-slate-900 text-base">{match.sport_name}</span>
                        <span className="text-xs px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 font-medium">
                          {match.round_name}
                        </span>
                        {match.is_medal_event && (
                          <span className="text-xs px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 font-semibold">
                            ชิงเหรียญรางวัล
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-500 mt-1 flex flex-wrap items-center gap-3">
                        <span>📅 {formatThaiDateShort(match.match_date)} • {match.match_time} น.</span>
                        <span>📍 {match.venue}</span>
                      </div>
                    </div>

                    {match.status === 'LIVE' && (
                      <span className="px-2.5 py-1 rounded-lg bg-rose-600 text-white text-xs font-bold flex items-center gap-1.5 shrink-0">
                        <span className="w-2 h-2 rounded-full bg-white animate-ping" />
                        LIVE
                      </span>
                    )}
                    {match.status === 'SCHEDULED' && (
                      <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700 text-xs font-semibold flex items-center gap-1 shrink-0">
                        <Clock className="w-3.5 h-3.5" />
                        ยังไม่เริ่ม
                      </span>
                    )}
                    {match.status === 'FINISHED' && (
                      <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200 text-xs font-semibold flex items-center gap-1 shrink-0">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        จบการแข่งขัน
                      </span>
                    )}
                  </div>

                  {/* Scoreboard Display */}
                  <div className="grid grid-cols-11 items-center gap-2 bg-slate-50 rounded-2xl p-4 border border-slate-100">
                    <div className="col-span-4 text-center space-y-1.5">
                      <div
                        className="w-9 h-9 rounded-full mx-auto border-2 border-white shadow-sm"
                        style={{ backgroundColor: houseA?.color_hex || '#DC2626' }}
                      />
                      <div className="font-bold text-sm text-slate-900 leading-tight">
                        {houseA?.name || match.house_a_id}
                      </div>
                      {canWrite && match.status !== 'FINISHED' && (
                        <div className="flex items-center justify-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateMatchScore(match.id, {
                                score_a: Math.max(0, match.score_a - 1),
                                status: match.status === 'SCHEDULED' ? 'LIVE' : match.status,
                              })
                            }
                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateMatchScore(match.id, {
                                score_a: match.score_a + 1,
                                status: match.status === 'SCHEDULED' ? 'LIVE' : match.status,
                              })
                            }
                            className="w-8 h-7 rounded-lg bg-[#0F2C59] text-white font-bold hover:bg-slate-800"
                          >
                            +1
                          </button>
                        </div>
                      )}
                    </div>

                    <div className="col-span-3 text-center">
                      <div className="text-3xl sm:text-4xl font-extrabold text-[#0F2C59] tabular-nums tracking-tight">
                        {match.score_a} : {match.score_b}
                      </div>
                      <div className="text-[11px] font-semibold text-slate-500 mt-0.5">
                        {match.status === 'SCHEDULED' ? 'VS' : 'SCORE'}
                      </div>
                    </div>

                    <div className="col-span-4 text-center space-y-1.5">
                      <div
                        className="w-9 h-9 rounded-full mx-auto border-2 border-white shadow-sm"
                        style={{ backgroundColor: houseB?.color_hex || '#0284C7' }}
                      />
                      <div className="font-bold text-sm text-slate-900 leading-tight">
                        {houseB?.name || match.house_b_id}
                      </div>
                      {canWrite && match.status !== 'FINISHED' && (
                        <div className="flex items-center justify-center gap-1.5 pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateMatchScore(match.id, {
                                score_b: Math.max(0, match.score_b - 1),
                                status: match.status === 'SCHEDULED' ? 'LIVE' : match.status,
                              })
                            }
                            className="w-7 h-7 rounded-lg bg-white border border-slate-200 text-slate-700 font-bold hover:bg-slate-100"
                          >
                            -
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateMatchScore(match.id, {
                                score_b: match.score_b + 1,
                                status: match.status === 'SCHEDULED' ? 'LIVE' : match.status,
                              })
                            }
                            className="w-8 h-7 rounded-lg bg-[#0F2C59] text-white font-bold hover:bg-slate-800"
                          >
                            +1
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* MVP Note if exists */}
                  {match.mvp_athlete_name && (
                    <div className="text-xs bg-amber-50/70 border border-amber-200 rounded-xl px-3 py-2 text-amber-900 flex items-center gap-2">
                      <Star className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                      <span>
                        <span className="font-bold">MVP:</span> {match.mvp_athlete_name}{' '}
                        {match.mvp_stat_note ? `(${match.mvp_stat_note})` : ''}
                      </span>
                    </div>
                  )}

                  {/* Footer Actions */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      {canWrite && match.status === 'SCHEDULED' && (
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateMatchScore(
                              match.id,
                              { status: 'LIVE' },
                              `เริ่มการถ่ายทอดคะแนนสด: ${match.sport_name}`
                            )
                          }
                          className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-semibold"
                        >
                          เริ่มแข่งขัน (LIVE)
                        </button>
                      )}
                      {canWrite && match.status !== 'FINISHED' && (
                        <button
                          type="button"
                          onClick={() => {
                            setFinalizeMatchTarget(match);
                            const likelyWinner =
                              match.score_a >= match.score_b ? match.house_a_id : match.house_b_id;
                            setFinalizeMvpForm({
                              mvp_athlete_name: match.mvp_athlete_name || '',
                              mvp_house_id: match.mvp_house_id || likelyWinner,
                              mvp_stat_note: match.mvp_stat_note || '',
                              auto_award_medals: match.is_medal_event,
                            });
                          }}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold"
                        >
                          สรุปผลจบการแข่งขัน
                        </button>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => openPrStudioForMatch(match)}
                      className="px-3 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-semibold flex items-center gap-1.5"
                    >
                      <Share2 className="w-3.5 h-3.5" />
                      สร้างโปสเตอร์ PR คู่นี้
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 3: MEDAL TALLY, MVP STATS & A4 CERTIFICATE GENERATOR              */}
      {/* ===================================================================== */}
      {activeSubTab === 'MEDALS_AWARDS' && (
        <div className="space-y-6">
          {/* Medal Tally Leaderboard */}
          <div
            className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6"
            data-guide-step="3"
            data-guide-text="ตรวจสอบตารางสรุปเหรียญรางวัลรวมของแต่ละคณะสี สถิตินักกีฬายอดเยี่ยม (MVP) และกดปุ่มพิมพ์เกียรติบัตรขนาด A4 ได้ทันที"
          >
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-4">
              <div>
                <h3 className="text-base sm:text-lg font-bold text-[#0F2C59]">
                  ตารางสรุปเหรียญรางวัลรวมประจำคณะสี (Medal Tally Leaderboard)
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  จัดอันดับตามจำนวนเหรียญทอง → เงิน → ทองแดง (คะแนนสะสม: ทอง 5 • เงิน 3 • ทองแดง 1)
                </p>
              </div>
              {canWrite && (
                <button
                  type="button"
                  onClick={() => setShowAddMedalModal(true)}
                  className="px-3.5 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-semibold flex items-center gap-1.5"
                >
                  <Plus className="w-4 h-4" />
                  บันทึกเหรียญรางวัล / นักกีฬา MVP
                </button>
              )}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="py-3 px-3 text-center w-16">อันดับ</th>
                    <th className="py-3 px-3 text-left">คณะสี</th>
                    <th className="py-3 px-3 text-center">🥇 ทอง</th>
                    <th className="py-3 px-3 text-center">🥈 เงิน</th>
                    <th className="py-3 px-3 text-center">🥉 ทองแดง</th>
                    <th className="py-3 px-3 text-center">รวมเหรียญ</th>
                    <th className="py-3 px-3 text-right">คะแนนรวม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {medalStandings.map((row, idx) => (
                    <tr key={row.house.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-3 text-center font-extrabold text-slate-800">
                        {idx + 1}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-2.5">
                          <span
                            className="w-4 h-4 rounded-full shrink-0 border border-slate-200"
                            style={{ backgroundColor: row.house.color_hex }}
                          />
                          <div>
                            <div className="font-bold text-slate-900">{row.house.name}</div>
                            <div className="text-xs text-slate-500">
                              ประธานสี: {row.house.chairperson_name}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-amber-600 text-base">
                        {row.gold}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-500 text-base">
                        {row.silver}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-orange-700 text-base">
                        {row.bronze}
                      </td>
                      <td className="py-3 px-3 text-center font-bold text-slate-900">
                        {row.totalMedals}
                      </td>
                      <td className="py-3 px-3 text-right font-extrabold text-[#0F2C59] text-base">
                        {row.points}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* MVP Statistics Cards */}
          <div className="bg-white rounded-2xl border border-slate-200 p-5 sm:p-6">
            <div className="flex items-center justify-between gap-2 mb-4">
              <div className="flex items-center gap-2">
                <Award className="w-5 h-5 text-amber-500" />
                <h3 className="text-base font-bold text-slate-900">
                  ทำเนียบสถิตินักกีฬายอดเยี่ยม (MVP) ({mvpRecords.length} รายการ)
                </h3>
              </div>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-500">รูปแบบพิมพ์ A4:</span>
                <select
                  value={certificateOrientation}
                  onChange={(e) => setCertificateOrientation(e.target.value as any)}
                  className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white font-semibold"
                >
                  <option value="landscape">แนวนอน (A4 Landscape)</option>
                  <option value="portrait">แนวตั้ง (A4 Portrait)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 mb-6">
              {mvpRecords.map((rec) => {
                const house = housesMap.get(rec.house_id);
                return (
                  <div
                    key={rec.id}
                    className="p-4 rounded-2xl border border-amber-200 bg-amber-50/40 flex flex-col justify-between gap-3"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="px-2 py-0.5 rounded-md bg-amber-100 text-amber-900 text-[11px] font-bold">
                          ★ MVP ยอดเยี่ยม
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          {rec.certificate_no}
                        </span>
                      </div>
                      <h4 className="font-bold text-slate-900 text-base mt-2">{rec.athlete_name}</h4>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {house?.name || rec.house_id} • {rec.department_major} ({rec.grade_level})
                      </p>
                      <div className="mt-2.5 text-xs bg-white rounded-xl p-2.5 border border-amber-100">
                        <div className="font-semibold text-slate-800">{rec.event_name}</div>
                        <div className="text-amber-700 font-medium mt-0.5">
                          สถิติ: {rec.mvp_score_label || 'ผลงานยอดเยี่ยม'}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => setCertificatePreviewMedal(rec)}
                        className="flex-1 px-3 py-2 rounded-xl bg-white hover:bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700"
                      >
                        พรีวิวเกียรติบัตร
                      </button>
                      <button
                        type="button"
                        onClick={() => handlePrintA4Certificate(rec)}
                        className="flex-1 px-3 py-2 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-semibold flex items-center justify-center gap-1.5"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        พิมพ์ A4
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Full Medal & Certificate Ledger */}
            <h4 className="font-bold text-slate-900 text-sm mb-3">
              ทะเบียนผู้ได้รับเหรียญรางวัลทั้งหมดและระบบพิมพ์ใบประกาศนียบัตร A4
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs text-slate-600">
                    <th className="py-2.5 px-3 text-left">เลขที่เกียรติบัตร</th>
                    <th className="py-2.5 px-3 text-left">ชื่อนักกีฬา</th>
                    <th className="py-2.5 px-3 text-left">คณะสี</th>
                    <th className="py-2.5 px-3 text-left">รายการแข่งขัน</th>
                    <th className="py-2.5 px-3 text-center">รางวัล</th>
                    <th className="py-2.5 px-3 text-right">ออกเอกสาร</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {state.medals.map((rec) => {
                    const house = housesMap.get(rec.house_id);
                    return (
                      <tr key={rec.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3 font-mono text-xs text-slate-500">
                          {rec.certificate_no}
                        </td>
                        <td className="py-2.5 px-3 font-semibold text-slate-900">
                          {rec.athlete_name}
                          {rec.is_mvp && (
                            <span className="ml-1.5 px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-bold">
                              MVP
                            </span>
                          )}
                        </td>
                        <td className="py-2.5 px-3 text-xs font-semibold text-slate-700">
                          <span className="inline-flex items-center gap-1.5">
                            <span
                              className="w-2.5 h-2.5 rounded-full"
                              style={{ backgroundColor: house?.color_hex || '#64748B' }}
                            />
                            {house?.name || rec.house_id}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{rec.event_name}</td>
                        <td className="py-2.5 px-3 text-center">
                          <span
                            className={`px-2.5 py-0.5 rounded-md text-xs font-bold ${
                              rec.medal_type === 'GOLD'
                                ? 'bg-amber-100 text-amber-800'
                                : rec.medal_type === 'SILVER'
                                  ? 'bg-slate-200 text-slate-800'
                                  : 'bg-orange-100 text-orange-800'
                            }`}
                          >
                            {rec.medal_type === 'GOLD'
                              ? '🥇 เหรียญทอง'
                              : rec.medal_type === 'SILVER'
                                ? '🥈 เหรียญเงิน'
                                : '🥉 เหรียญทองแดง'}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handlePrintA4Certificate(rec)}
                            className="px-3 py-1.5 rounded-lg bg-[#0F2C59] hover:bg-slate-800 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                          >
                            <Printer className="w-3.5 h-3.5" />
                            พิมพ์เกียรติบัตร (A4)
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* TAB 4: ONLINE PR STUDIO (CANVAS POSTERS 1:1 & 9:16 + LINE/TELEGRAM)   */}
      {/* ===================================================================== */}
      {activeSubTab === 'PR_STUDIO' && (
        <div
          className="grid grid-cols-1 xl:grid-cols-12 gap-6"
          data-guide-step="4"
          data-guide-text="เลือกขนาดโปสเตอร์ 1:1 (Facebook/LINE OA) หรือ 9:16 (TikTok) กดดาวน์โหลดภาพ .png คัดลอกแคปชั่น หรือส่งแจ้งเตือนเข้า LINE OA / Telegram"
        >
          {/* Left Controls & Caption + LINE/Telegram Dispatch */}
          <div className="xl:col-span-6 space-y-5">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex items-center gap-2">
                <Sparkles className="w-5 h-5 text-sky-600" />
                <h3 className="font-bold text-slate-900 text-base">
                  ตั้งค่าโปสเตอร์ประชาสัมพันธ์และแคปชั่นอัตโนมัติ
                </h3>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    ประเภทโปสเตอร์
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPrPosterType('RESULT')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        prPosterType === 'RESULT'
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      สรุปผลการแข่งขัน
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrPosterType('SCHEDULE')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        prPosterType === 'SCHEDULE'
                          ? 'bg-[#0F2C59] text-white border-[#0F2C59]'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      โปรแกรมการแข่งขัน
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    สัดส่วนภาพ (Aspect Ratio)
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPrAspectRatio('1:1')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        prAspectRatio === '1:1'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      1:1 (FB / LINE / TG)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPrAspectRatio('9:16')}
                      className={`py-2 px-3 rounded-xl text-xs font-bold border transition ${
                        prAspectRatio === '9:16'
                          ? 'bg-sky-600 text-white border-sky-600'
                          : 'bg-slate-50 text-slate-700 border-slate-200'
                      }`}
                    >
                      9:16 (TikTok / Reels)
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  เลือกคู่แข่งขันที่ต้องการประชาสัมพันธ์
                </label>
                <select
                  value={selectedPrMatch?.id || ''}
                  onChange={(e) => setPrSelectedMatchId(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm bg-white"
                >
                  {state.matches.map((m) => {
                    const hA = housesMap.get(m.house_a_id)?.name || m.house_a_id;
                    const hB = housesMap.get(m.house_b_id)?.name || m.house_b_id;
                    return (
                      <option key={m.id} value={m.id}>
                        [{m.status}] {m.sport_name} ({m.round_name}) — {hA} {m.score_a}:{m.score_b} {hB}
                      </option>
                    );
                  })}
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  พาดหัวบนโปสเตอร์ (Headline)
                </label>
                <input
                  type="text"
                  value={prCustomHeadline}
                  onChange={(e) => setPrCustomHeadline(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 text-sm"
                />
              </div>

              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-semibold text-slate-700">
                    แคปชั่นพร้อมโพสต์และแฮชแท็กอัตโนมัติ
                  </label>
                  <button
                    type="button"
                    onClick={handleCopyCaption}
                    className="px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold inline-flex items-center gap-1"
                  >
                    {isCaptionCopied ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                        คัดลอกแล้ว
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        คัดลอกข้อความ
                      </>
                    )}
                  </button>
                </div>
                <textarea
                  rows={6}
                  value={prCaption}
                  onChange={(e) => setPrCaption(e.target.value)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 text-sm leading-relaxed"
                />
              </div>

              <div className="pt-2 border-t border-slate-100 flex flex-col sm:flex-row sm:items-center gap-3">
                <select
                  value={prChannel}
                  onChange={(e) => setPrChannel(e.target.value as any)}
                  className="px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold bg-white"
                >
                  <option value="LINE_OA">ช่องทาง: LINE OA วิทยาลัยฯ</option>
                  <option value="TELEGRAM">ช่องทาง: Telegram Channel</option>
                  <option value="BOTH">ส่งพร้อมกัน: LINE OA + Telegram</option>
                </select>
                {canWrite && (
                  <button
                    type="button"
                    disabled={isSubmitting}
                    onClick={handleSendPrBroadcast}
                    className="flex-1 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold flex items-center justify-center gap-2 transition disabled:opacity-60"
                  >
                    <Send className="w-4 h-4" />
                    ส่งแจ้งเตือนเข้า LINE OA / Telegram
                  </button>
                )}
              </div>
            </div>

            {/* Broadcast Log */}
            <div className="bg-white rounded-2xl border border-slate-200 p-5">
              <h4 className="font-bold text-slate-900 text-sm mb-3">
                ประวัติการส่งแจ้งเตือนประชาสัมพันธ์ ({state.broadcast_logs.length} รายการ)
              </h4>
              {state.broadcast_logs.length === 0 ? (
                <p className="text-xs text-slate-500">
                  ยังไม่มีประวัติการส่งประกาศ กดปุ่ม "ส่งแจ้งเตือนเข้า LINE OA / Telegram" เพื่อเริ่มต้นส่งข่าวสาร
                </p>
              ) : (
                <div className="space-y-2 max-h-56 overflow-y-auto">
                  {state.broadcast_logs.map((log) => (
                    <div
                      key={log.id}
                      className="p-3 rounded-xl bg-slate-50 border border-slate-100 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900">{log.title}</span>
                        <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 font-semibold">
                          {log.channel} • {log.aspect_ratio}
                        </span>
                      </div>
                      <div className="text-slate-600 line-clamp-2">{log.caption}</div>
                      <div className="text-[11px] text-slate-400">
                        โดย {log.sent_by} • {new Date(log.sent_at).toLocaleString('th-TH')}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right Live Canvas Poster Preview & PNG Download */}
          <div className="xl:col-span-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="font-bold text-slate-900 text-base">
                    พรีวิวภาพกราฟิกโปสเตอร์ ({prAspectRatio === '1:1' ? '1080 × 1080 px' : '1080 × 1920 px'})
                  </h3>
                  <p className="text-xs text-slate-500">
                    พร้อมดาวน์โหลดไฟล์ .PNG ความละเอียดสูงสำหรับโพสต์ Facebook / LINE OA / Telegram / TikTok
                  </p>
                </div>
                <button
                  type="button"
                  onClick={handleDownloadPosterPng}
                  className="px-4 py-2.5 rounded-xl bg-[#0F2C59] hover:bg-slate-800 text-white text-sm font-bold flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  ดาวน์โหลดภาพโปสเตอร์ (.png)
                </button>
              </div>

              <div className="bg-slate-100 rounded-2xl p-4 flex items-center justify-center border border-slate-200">
                <canvas
                  ref={posterCanvasRef}
                  className={`rounded-xl shadow-md bg-slate-900 ${
                    prAspectRatio === '1:1'
                      ? 'w-full max-w-[460px] aspect-square'
                      : 'w-full max-w-[320px] aspect-[9/16]'
                  }`}
                />
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODALS                                                                */}
      {/* ===================================================================== */}
      {showAddHouseModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">
                {editingHouse ? 'แก้ไขข้อมูลคณะสี / ประธานสี / ครูที่ปรึกษา' : 'เพิ่มคณะสีใหม่'}
              </h3>
              <button
                type="button"
                onClick={() => setShowAddHouseModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleSaveHouse} className="space-y-3 text-sm">
              <div className="grid grid-cols-3 gap-3">
                <div className="col-span-2">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อคณะสี</label>
                  <input
                    required
                    type="text"
                    value={houseForm.name}
                    onChange={(e) => setHouseForm({ ...houseForm, name: e.target.value })}
                    placeholder="เช่น สีม่วง (อินทนิล)"
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">สีประจำคณะ</label>
                  <input
                    type="color"
                    value={houseForm.color_hex}
                    onChange={(e) => setHouseForm({ ...houseForm, color_hex: e.target.value })}
                    className="w-full h-10 p-1 rounded-xl border border-slate-200 cursor-pointer"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">คำขวัญคณะสี</label>
                <input
                  type="text"
                  value={houseForm.emblem_motto}
                  onChange={(e) => setHouseForm({ ...houseForm, emblem_motto: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ประธานสี (นักศึกษา)</label>
                  <input
                    type="text"
                    value={houseForm.chairperson_name}
                    onChange={(e) => setHouseForm({ ...houseForm, chairperson_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ครูที่ปรึกษาสี</label>
                  <input
                    type="text"
                    value={houseForm.advisor_name}
                    onChange={(e) => setHouseForm({ ...houseForm, advisor_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddHouseModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white font-semibold"
                >
                  บันทึกข้อมูลคณะสี
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMemberModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">เพิ่มรายชื่อสมาชิก / นักกีฬาลงคณะสี</h3>
              <button
                type="button"
                onClick={() => setShowAddMemberModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMember} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อ-นามสกุล</label>
                <input
                  required
                  type="text"
                  value={memberForm.full_name}
                  onChange={(e) => setMemberForm({ ...memberForm, full_name: e.target.value })}
                  placeholder="เช่น นายภาคิน สุขสวัสดิ์"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">สังกัดคณะสี</label>
                  <select
                    value={memberForm.house_id}
                    onChange={(e) => setMemberForm({ ...memberForm, house_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">บทบาท</label>
                  <select
                    value={memberForm.role_in_house}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, role_in_house: e.target.value as any })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="นักกีฬา">นักกีฬา</option>
                    <option value="สมาชิกสี">สมาชิกสี</option>
                    <option value="ประธานสี">ประธานสี</option>
                    <option value="ครูที่ปรึกษาสี">ครูที่ปรึกษาสี</option>
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">แผนกวิชา</label>
                  <select
                    value={memberForm.department_major}
                    onChange={(e) =>
                      setMemberForm({ ...memberForm, department_major: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {MAJORS_LIST.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ระดับชั้น</label>
                  <select
                    value={memberForm.grade_level}
                    onChange={(e) =>
                      setMemberForm({
                        ...memberForm,
                        grade_level: e.target.value,
                        member_type: e.target.value === 'บุคลากร' ? 'STAFF' : 'STUDENT',
                      })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMemberModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white font-semibold"
                >
                  เพิ่มสมาชิก
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddSportModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">เพิ่มชนิดกีฬาใหม่</h3>
              <button
                type="button"
                onClick={() => setShowAddSportModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddSport} className="space-y-3 text-sm">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อชนิดกีฬา</label>
                <input
                  required
                  type="text"
                  value={sportForm.name}
                  onChange={(e) => setSportForm({ ...sportForm, name: e.target.value })}
                  placeholder="เช่น เปตอง, แบดมินตัน, ชักเย่อ"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ประเภท</label>
                <select
                  value={sportForm.category_type}
                  onChange={(e) =>
                    setSportForm({ ...sportForm, category_type: e.target.value as any })
                  }
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="TEAM">กีฬาประเภททีม</option>
                  <option value="INDIVIDUAL">กีฬาบุคคล / ลู่และลาน</option>
                  <option value="ESPORT">E-Sport</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สนามแข่งขันหลัก</label>
                <input
                  type="text"
                  value={sportForm.venue_default}
                  onChange={(e) => setSportForm({ ...sportForm, venue_default: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddSportModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white font-semibold"
                >
                  บันทึกชนิดกีฬา
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMatchModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">สร้างตารางแข่งขันใหม่</h3>
              <button
                type="button"
                onClick={() => setShowAddMatchModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMatch} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชนิดกีฬา</label>
                  <select
                    value={matchForm.sport_id}
                    onChange={(e) => {
                      const sp = state.sports.find((s) => s.id === e.target.value);
                      setMatchForm({
                        ...matchForm,
                        sport_id: e.target.value,
                        venue: sp?.venue_default || matchForm.venue,
                      });
                    }}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.sports.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">รอบการแข่งขัน</label>
                  <input
                    required
                    type="text"
                    value={matchForm.round_name}
                    onChange={(e) => setMatchForm({ ...matchForm, round_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">คณะสีฝ่าย A</label>
                  <select
                    value={matchForm.house_a_id}
                    onChange={(e) => setMatchForm({ ...matchForm, house_a_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">คณะสีฝ่าย B</label>
                  <select
                    value={matchForm.house_b_id}
                    onChange={(e) => setMatchForm({ ...matchForm, house_b_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">วันที่แข่งขัน</label>
                  <input
                    type="date"
                    value={matchForm.match_date}
                    onChange={(e) => setMatchForm({ ...matchForm, match_date: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เวลา</label>
                  <input
                    type="time"
                    value={matchForm.match_time}
                    onChange={(e) => setMatchForm({ ...matchForm, match_time: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">สนามแข่งขัน</label>
                <input
                  type="text"
                  value={matchForm.venue}
                  onChange={(e) => setMatchForm({ ...matchForm, venue: e.target.value })}
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                <input
                  type="checkbox"
                  checked={matchForm.is_medal_event}
                  onChange={(e) => setMatchForm({ ...matchForm, is_medal_event: e.target.checked })}
                />
                เป็นรอบชิงชนะเลิศ (นับเหรียญรางวัลเมื่อจบการแข่งขัน)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMatchModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white font-semibold"
                >
                  เพิ่มลงตารางแข่ง
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {finalizeMatchTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">ยืนยันผลการแข่งขัน & บันทึก MVP</h3>
              <button
                type="button"
                onClick={() => setFinalizeMatchTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleConfirmFinalizeMatch} className="space-y-3 text-sm">
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-center font-bold text-[#0F2C59]">
                {finalizeMatchTarget.sport_name} ({finalizeMatchTarget.score_a} :{' '}
                {finalizeMatchTarget.score_b})
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ชื่อนักกีฬายอดเยี่ยมประจำนัด (MVP - ถ้ามี)
                </label>
                <input
                  type="text"
                  value={finalizeMvpForm.mvp_athlete_name}
                  onChange={(e) =>
                    setFinalizeMvpForm({ ...finalizeMvpForm, mvp_athlete_name: e.target.value })
                  }
                  placeholder="เช่น นายก้องภพ มั่นคง"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สถิติ / ผลงานเด่น
                </label>
                <input
                  type="text"
                  value={finalizeMvpForm.mvp_stat_note}
                  onChange={(e) =>
                    setFinalizeMvpForm({ ...finalizeMvpForm, mvp_stat_note: e.target.value })
                  }
                  placeholder="เช่น ยิง 3 ประตู / ทำ 20 แต้ม"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              {finalizeMatchTarget.is_medal_event && (
                <label className="inline-flex items-center gap-2 text-xs font-semibold text-emerald-700">
                  <input
                    type="checkbox"
                    checked={finalizeMvpForm.auto_award_medals}
                    onChange={(e) =>
                      setFinalizeMvpForm({
                        ...finalizeMvpForm,
                        auto_award_medals: e.target.checked,
                      })
                    }
                  />
                  เพิ่มเหรียญทองและเหรียญเงินลงตารางสรุปเหรียญอัตโนมัติ
                </label>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setFinalizeMatchTarget(null)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-emerald-600 text-white font-semibold"
                >
                  ยืนยันจบการแข่งขัน
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showAddMedalModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-lg w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-lg text-[#0F2C59]">บันทึกเหรียญรางวัล & สถิตินักกีฬา</h3>
              <button
                type="button"
                onClick={() => setShowAddMedalModal(false)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleAddMedal} className="space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชนิดกีฬา</label>
                  <select
                    value={medalForm.sport_id}
                    onChange={(e) => setMedalForm({ ...medalForm, sport_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.sports.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">เหรียญรางวัล</label>
                  <select
                    value={medalForm.medal_type}
                    onChange={(e) =>
                      setMedalForm({ ...medalForm, medal_type: e.target.value as MedalType })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    <option value="GOLD">🥇 เหรียญทอง (ชนะเลิศ)</option>
                    <option value="SILVER">🥈 เหรียญเงิน (รองชนะเลิศ 1)</option>
                    <option value="BRONZE">🥉 เหรียญทองแดง (รองชนะเลิศ 2)</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อรายการแข่งขัน</label>
                <input
                  required
                  type="text"
                  value={medalForm.event_name}
                  onChange={(e) => setMedalForm({ ...medalForm, event_name: e.target.value })}
                  placeholder="เช่น วิ่ง 200 เมตร หญิง"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ชื่อนักกีฬา</label>
                  <input
                    required
                    type="text"
                    value={medalForm.athlete_name}
                    onChange={(e) => setMedalForm({ ...medalForm, athlete_name: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">คณะสี</label>
                  <select
                    value={medalForm.house_id}
                    onChange={(e) => setMedalForm({ ...medalForm, house_id: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {state.houses.map((h) => (
                      <option key={h.id} value={h.id}>
                        {h.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">แผนกวิชา</label>
                  <select
                    value={medalForm.department_major}
                    onChange={(e) =>
                      setMedalForm({ ...medalForm, department_major: e.target.value })
                    }
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {MAJORS_LIST.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">ระดับชั้น</label>
                  <select
                    value={medalForm.grade_level}
                    onChange={(e) => setMedalForm({ ...medalForm, grade_level: e.target.value })}
                    className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                  >
                    {GRADE_LEVELS.map((g) => (
                      <option key={g} value={g}>
                        {g}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  สถิติ / หมายเหตุผลงาน (สำหรับแสดงในเกียรติบัตร)
                </label>
                <input
                  type="text"
                  value={medalForm.mvp_score_label}
                  onChange={(e) => setMedalForm({ ...medalForm, mvp_score_label: e.target.value })}
                  placeholder="เช่น ทำเวลา 24.5 วินาที / ดาวซัลโว 6 ประตู"
                  className="w-full px-3 py-2 rounded-xl border border-slate-200"
                />
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-amber-700">
                <input
                  type="checkbox"
                  checked={medalForm.is_mvp}
                  onChange={(e) => setMedalForm({ ...medalForm, is_mvp: e.target.checked })}
                />
                ยกย่องเป็นนักกีฬายอดเยี่ยม (MVP)
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddMedalModal(false)}
                  className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 font-semibold"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white font-semibold"
                >
                  บันทึกเหรียญรางวัล
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {certificatePreviewMedal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-3xl w-full p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-base text-[#0F2C59]">
                พรีวิวใบประกาศนียบัตร / เกียรติบัตรนักกีฬาขนาด A4
              </h3>
              <button
                type="button"
                onClick={() => setCertificatePreviewMedal(null)}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="border-4 border-double border-amber-600 rounded-xl p-6 text-center bg-gradient-to-b from-amber-50/60 to-white relative space-y-2">
              <div className="text-[11px] font-mono text-slate-500 text-right">
                เลขที่ {certificatePreviewMedal.certificate_no}
              </div>
              <div className="flex items-center justify-center gap-4">
                <img
                  src={COLLEGE_LOGO_SRC}
                  data-supabase-src={SUPABASE_COLLEGE_LOGO_URL}
                  onError={handleCollegeLogoError}
                  alt="College Logo"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 bg-white"
                />
                <img
                  src={PAO_RAYONG_LOGO_SRC}
                  data-supabase-src={SUPABASE_PAO_LOGO_URL}
                  onError={handlePaoLogoError}
                  alt="PAO Rayong Logo"
                  className="w-14 h-14 rounded-full object-cover border border-slate-200 bg-white"
                />
              </div>
              <div className="font-bold text-lg text-[#0F2C59]">
                วิทยาลัยเทคโนโลยีและอาชีวศึกษาตากสินระยอง
              </div>
              <div className="text-xs font-semibold text-amber-700">
                สังกัดองค์การบริหารส่วนจังหวัดระยอง • เกียรติบัตรการแข่งขันกีฬาสีและกีฬาภายใน
              </div>
              <div className="text-2xl font-extrabold text-slate-900 pt-2">
                {certificatePreviewMedal.athlete_name}
              </div>
              <div className="text-xs text-slate-600 font-semibold">
                สังกัด{housesMap.get(certificatePreviewMedal.house_id)?.name || certificatePreviewMedal.house_id} • แผนกวิชา
                {certificatePreviewMedal.department_major} ({certificatePreviewMedal.grade_level})
              </div>
              <div className="text-sm text-slate-800 pt-1">
                ได้รับ <span className="font-bold text-sky-700">{getMedalLabelThai(certificatePreviewMedal.medal_type)}</span>{' '}
                รายการ <span className="font-bold">{certificatePreviewMedal.event_name}</span>
              </div>
              {certificatePreviewMedal.is_mvp && (
                <div className="inline-block px-3 py-1 rounded-full bg-amber-100 border border-amber-300 text-xs font-bold text-amber-900">
                  ★ นักกีฬายอดเยี่ยม (MVP) {certificatePreviewMedal.mvp_score_label}
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCertificatePreviewMedal(null)}
                className="px-4 py-2 rounded-xl bg-slate-100 text-slate-700 text-sm font-semibold"
              >
                ปิดหน้าต่าง
              </button>
              <button
                type="button"
                onClick={() => handlePrintA4Certificate(certificatePreviewMedal)}
                className="px-4 py-2 rounded-xl bg-[#0F2C59] text-white text-sm font-bold flex items-center gap-2"
              >
                <Printer className="w-4 h-4" />
                สั่งพิมพ์ขนาด A4 / บันทึก PDF
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
