/** Tên tiếng Việt dùng cho trang quản trị (không phụ thuộc public/vi.js) */
export const CHI_VI = ['Tý', 'Sửu', 'Dần', 'Mão', 'Thìn', 'Tỵ', 'Ngọ', 'Mùi', 'Thân', 'Dậu', 'Tuất', 'Hợi'];

export const MAJOR_STAR_VI: Record<string, string> = {
  '紫微': 'Tử Vi', '天机': 'Thiên Cơ', '太阳': 'Thái Dương', '武曲': 'Vũ Khúc', '天同': 'Thiên Đồng',
  '廉贞': 'Liêm Trinh', '天府': 'Thiên Phủ', '太阴': 'Thái Âm', '贪狼': 'Tham Lang', '巨门': 'Cự Môn',
  '天相': 'Thiên Tướng', '天梁': 'Thiên Lương', '七杀': 'Thất Sát', '破军': 'Phá Quân',
};

export const JU_VI: Record<string, string> = {
  '水二局': 'Thủy nhị cục', '木三局': 'Mộc tam cục', '金四局': 'Kim tứ cục', '土五局': 'Thổ ngũ cục', '火六局': 'Hỏa lục cục',
};

const PALACE_VI: Record<string, string> = {
  '命': 'Mệnh', '兄弟': 'Huynh đệ', '夫妻': 'Phu thê', '子女': 'Tử tức', '财帛': 'Tài bạch', '疾厄': 'Tật ách',
  '迁移': 'Thiên di', '仆役': 'Nô bộc', '交友': 'Nô bộc', '官禄': 'Quan lộc', '田宅': 'Điền trạch', '福德': 'Phúc đức', '父母': 'Phụ mẫu',
};

/** Nhãn ngắn cho câu lệnh tự động của giao diện (bấm tab / bấm cung) */
export function autoPromptLabel(content: string): string {
  const head = content.slice(0, 60);
  // Xét câu lệnh "bấm cung" trước: phần mô tả cung có thể chứa chữ trùng với tên mục (财运, 感情…)
  const palace = head.match(/请重点分析【(.+?)】/);
  if (palace) return `Bấm cung ${PALACE_VI[palace[1].replace(/宫$/, '')] || palace[1]}`;
  if (head.includes('飞化')) return 'Bấm Tứ Hóa';
  if (head.includes('命格总览')) return 'Tab Mệnh cách';
  if (head.includes('感情')) return 'Tab Tình cảm';
  if (head.includes('事业')) return 'Tab Sự nghiệp';
  if (head.includes('财运')) return 'Tab Tài vận';
  if (head.includes('健康')) return 'Tab Sức khỏe';
  if (head.includes('性格')) return 'Tab Tính cách';
  return 'Tự động';
}

// ── Dùng cho giao diện lập lá số ─────────────────────────────────────────────

export const CAN_VI = ['Giáp', 'Ất', 'Bính', 'Đinh', 'Mậu', 'Kỷ', 'Canh', 'Tân', 'Nhâm', 'Quý'];

/** Khung giờ của 12 chi (giờ mặt trời thực) */
export const CHI_RANGE = ['23:00–01:00', '01:00–03:00', '03:00–05:00', '05:00–07:00', '07:00–09:00', '09:00–11:00', '11:00–13:00', '13:00–15:00', '15:00–17:00', '17:00–19:00', '19:00–21:00', '21:00–23:00'];

export const TU_HOA_VI: Record<string, string> = { '禄': 'Lộc', '权': 'Quyền', '科': 'Khoa', '忌': 'Kỵ' };

/** Độ sáng của sao */
export const BRIGHT_VI: Record<string, string> = {
  '庙': 'Miếu', '旺': 'Vượng', '得': 'Đắc', '利': 'Lợi', '平': 'Bình', '不': 'Bất', '闲': 'Nhàn', '陷': 'Hãm', '地': 'Địa',
};

export const YIN_YANG_VI: Record<string, string> = { '阳男': 'Dương nam', '阴男': 'Âm nam', '阳女': 'Dương nữ', '阴女': 'Âm nữ' };

/** Tên cung tiếng Việt, nhận cả "夫妻宫" lẫn "夫妻" */
export function palaceVi(name: string): string {
  const key = name.replace(/宫$/, '');
  return PALACE_VI[key] || name;
}

/** Mỗi cung nói về chuyện gì */
const PALACE_MEANING: Record<string, string> = {
  '命': 'Bản thân, tính cách và vận mệnh chung',
  '兄弟': 'Anh chị em, người cộng tác',
  '夫妻': 'Tình cảm, hôn nhân, người bạn đời',
  '子女': 'Con cái, người dưới quyền',
  '财帛': 'Tiền bạc, cách kiếm và giữ tiền',
  '疾厄': 'Sức khỏe, bệnh tật, tai nạn',
  '迁移': 'Đi xa, cơ hội bên ngoài, quan hệ xã hội',
  '仆役': 'Bạn bè, quý nhân và tiểu nhân',
  '交友': 'Bạn bè, quý nhân và tiểu nhân',
  '官禄': 'Công việc, sự nghiệp, địa vị',
  '田宅': 'Nhà cửa, đất đai, gia đình',
  '福德': 'Đời sống tinh thần, phúc phần',
  '父母': 'Cha mẹ, bề trên, giấy tờ',
};

export function palaceMeaning(name: string): string {
  return PALACE_MEANING[name.replace(/宫$/, '')] || '';
}
