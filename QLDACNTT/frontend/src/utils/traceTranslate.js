// Bilingual VI <-> EN translation engine for public traceability data (zero external APIs)

const EXACT_PRODUCTS = {
  'Xoài Cát Hòa Lộc Cao Lãnh': {
    name: 'Cao Lanh Hoa Loc Sand Mango',
    variety: 'Hoa Loc Sand Mango',
    category: 'Fresh Fruit',
    description:
      'Grown in Cao Lanh, Hoa Loc Sand Mango features bright golden skin when ripe, thick silky flesh with minimal fiber, delicate aroma, and natural sweetness reaching 17–19 Brix.',
    storage_guide:
      'While semi-ripe, keep in a cool, airy place at 25–28°C to ripen naturally (2–3 days). Once golden ripe, refrigerate at 8–10°C and enjoy within 4–5 days; do not wash before storing.',
    usage_guide:
      'Rinse the skin under running water before peeling. Best enjoyed lightly chilled, blended into smoothies, served with mango sticky rice, or tossed in fruit salads.',
  },
  'Gạo Thơm ST25 Đồng Tháp': {
    name: 'Dong Thap ST25 Fragrant Rice',
    variety: 'Purebred ST25',
    category: 'Grains & Rice',
    description:
      'Long, translucent white ST25 grains with no chalky belly, naturally fragrant with pandan leaves and young green rice notes; cooks soft and fluffy while staying tender even after cooling.',
    storage_guide:
      'Store tightly sealed in a clean rice container or zip-lock bag in a cool, dry place away from direct sunlight and humidity. Best used within 6 months of packaging.',
    usage_guide:
      'Rinse gently 1–2 times to preserve the nutritious bran layer. Cook at a ratio of 1 cup rice to 1.1–1.2 cups water; rest for 10 minutes after cooking before fluffing.',
  },
  'Thanh Long Ruột Đỏ Bình Thuận': {
    name: 'Binh Thuan Red-Flesh Dragon Fruit',
    variety: 'Red-Flesh Long Dinh 1 (LD1)',
    category: 'Fresh Fruit',
    description:
      'Vine-ripened naturally under the sun and breeze of Ham Thuan Nam, featuring deep crimson skin with crisp green bracts, juicy ruby-purple flesh, refreshing sweetness, and rich antioxidants.',
    storage_guide:
      'Keep at airy room temperature for 3–4 days, or place in a breathable bag in the refrigerator at 5–8°C to stay fresh for 10–12 days. Avoid heavy stacking to prevent bruising the bracts.',
    usage_guide:
      'Chill before halving or peeling to eat fresh, juice, blend into smoothie bowls, or pair with yogurt.',
  },
  'Sầu Riêng Ri6 Cơm Vàng': {
    name: 'Golden-Flesh Ri6 Durian',
    variety: 'Small-Seed Ri6',
    category: 'Fresh Fruit',
    description:
      'Naturally tree-matured Ri6 durian (100–105 days fruit age) with golden dry-to-touch creamy flesh, rich buttery sweetness, high small-seed ratio, and zero chemical ripening agents.',
    storage_guide:
      'Keep whole fruit in a cool, ventilated spot to ripen and develop aroma (1–3 days). Wrap peeled segments tightly and refrigerate at 2–4°C for up to 3 days, or freeze at -18°C for 30 days.',
    usage_guide:
      'Split along natural seams when the stem is fresh and spines soften slightly. Enjoy fresh or use for durian ice cream, Thai sweet soup, or crepe cakes.',
  },
  'Dâu Tây Giống Nhật Đà Lạt': {
    name: 'Da Lat Japanese-Variety Strawberries',
    variety: 'Japanese Hana Strawberry (Substrate-Grown)',
    category: 'Fresh Fruit',
    description:
      'Greenhouse-grown above ground on clean coco-peat substrates, producing evenly glossy red berries with sweet delicate fragrance, crisp bite, and VietGAP residue control.',
    storage_guide:
      'Do not wash before storing. Keep green calyxes intact, line a ventilated box with absorbent paper, and refrigerate at 2–4°C; best enjoyed within 3–4 days.',
    usage_guide:
      'Rinse gently under running water right before eating, soak in light salted water for 3 minutes, and drain. Ideal for fresh eating, jams, pastries, or fresh juice.',
  },
  'Xà Lách Thủy Canh Đà Lạt': {
    name: 'Da Lat Hydroponic Lettuce',
    variety: 'Green Batavia Lettuce',
    category: 'Clean Vegetables',
    description:
      'Grown in a closed-loop recirculating hydroponic greenhouse in Da Lat, with crisp curly sweet leaves free of soil and intact root plugs that keep lettuce fresh twice as long as cut greens.',
    storage_guide:
      'Seal in a zip-lock bag or airtight container lined with dry paper towels in the crisper drawer at 3–6°C to stay crisp for 5–7 days. Keep away from ethylene-producing fruits such as apples and bananas.',
    usage_guide:
      'Trim off the root plug, separate the leaves, and rinse gently with clean water—ready for salads, sandwiches, BBQ wraps, or Vietnamese vermicelli dishes.',
  },
  'Cà Phê Robusta Honey Đắk Lắk': {
    name: 'Dak Lak Honey-Processed Robusta Coffee',
    variety: 'Tree-Ripened Robusta TR4',
    category: 'Coffee & Tea',
    description:
      'Hand-picked at over 95% ripe red cherries and Honey-processed on raised drying beds for 14 days, delivering full-bodied richness with smooth caramel and roasted-nut sweetness.',
    storage_guide:
      'Store in a one-way valve bag or airtight glass jar in a cool, dry place at 18–25°C away from sunlight and strong odors. Do not store in the refrigerator.',
    usage_guide:
      'Ideal for traditional Vietnamese phin drip (25g ground coffee / 100ml water at 92–95°C) or Espresso machines. Best enjoyed within 45 days of opening.',
  },
  'Chè Xanh Ô Long Cao Nguyên': {
    name: 'Highland Oolong Green Tea',
    variety: 'Kim Tuyen Oolong',
    category: 'Coffee & Tea',
    description:
      'Early-morning hand-plucked one-bud-two-leaf tea shoots from highland hills, lightly semi-fermented and roasted for a clear golden-green liquor, pure floral aroma, and lingering sweet finish.',
    storage_guide:
      'Store in an opaque tin canister or vacuum-sealed pouch in a dry area away from moisture and strong spices. Shelf life is 18 months from packaging.',
    usage_guide:
      'Warm the teapot with boiling water, steep 6–8g tea in 180ml water at 85–90°C for 45 seconds for the first infusion. Re-steep 4–5 times while retaining full fragrance.',
  },
};

const PRODUCT_NAME_MAP = Object.fromEntries(
  Object.entries(EXACT_PRODUCTS).map(([vi, en]) => [vi, en.name])
);

const EXACT_FARMS = {
  'HTX Nông Sản Xanh Đồng Tháp': {
    name: 'Dong Thap Green Agricultural Cooperative',
    address: 'Hoa Long Hamlet, Hoa An Commune, Cao Lanh City, Dong Thap',
    province: 'Dong Thap',
    certification: 'VietGAP & GlobalGAP (Planting Area Code VN-DT-0148)',
    description:
      'Cooperative specializing in Hoa Loc Sand Mango and ST25 fragrant rice along the Tien River alluvial plains, applying biological fruit bagging and water-saving drip irrigation.',
  },
  'Trang Trại Trái Cây Nắng Gió Bình Thuận': {
    name: 'Binh Thuan Sun & Wind Fruit Farm',
    address: 'Minh Tien Village, Ham Minh Commune, Ham Thuan Nam District, Binh Thuan',
    province: 'Binh Thuan',
    certification: 'VietGAP (Certificate No. VG-BT-2025-089)',
    description:
      'Farm cultivating red-flesh dragon fruit and Ri6 durian with organic microbial fertilizers and transparent digital farming logs for every harvest.',
  },
  'Nông Trại Cao Nguyên Đà Lạt': {
    name: 'Da Lat Highland Farm',
    address: 'Thai Phien Street, Ward 12, Da Lat City, Lam Dong',
    province: 'Lam Dong',
    certification: 'VietGAP & Lam Dong High-Tech Agriculture',
    description:
      'Smart greenhouse complex cultivating Japanese strawberries on coco-peat substrates and recirculating hydroponic lettuce with zero herbicides.',
  },
  'Nông Trại Cà Phê & Trà Bazan Đắk Lắk': {
    name: 'Dak Lak Basalt Coffee & Tea Farm',
    address: 'Ko Tam Hamlet, Ea Tu Commune, Buon Ma Thuot City, Dak Lak',
    province: 'Dak Lak',
    certification: 'UTZ Certified & VietGAP',
    description:
      'Highland basalt-soil estate growing tree-ripened Honey-processed Robusta coffee and Oolong green tea, dried on specialty raised beds off the ground.',
  },
};

const EXACT_CATEGORIES = {
  'Trái cây tươi': 'Fresh Fruit',
  'Trái cây': 'Fresh Fruit',
  'Lương thực - Gạo': 'Grains & Rice',
  'Lương thực': 'Grains & Rice',
  'Rau củ sạch': 'Clean Vegetables',
  'Rau củ': 'Vegetables',
  'Cà phê & Trà': 'Coffee & Tea',
  'Đặc sản chế biến': 'Processed Specialties',
  'Nông sản': 'Agricultural Produce',
  Khác: 'Other',
};

const EXACT_PROVINCES = {
  'Đồng Tháp': 'Dong Thap',
  'Bình Thuận': 'Binh Thuan',
  'Lâm Đồng': 'Lam Dong',
  'Đắk Lắk': 'Dak Lak',
  'TP.HCM': 'Ho Chi Minh City',
  'TP. Hồ Chí Minh': 'Ho Chi Minh City',
  'Tiền Giang': 'Tien Giang',
  'Bến Tre': 'Ben Tre',
  'Cần Thơ': 'Can Tho',
  'An Giang': 'An Giang',
  'Long An': 'Long An',
  'Vĩnh Long': 'Vinh Long',
  'Gia Lai': 'Gia Lai',
  'Đồng Nai': 'Dong Nai',
  'Hà Nội': 'Hanoi',
};

const EXACT_UNITS = {
  kg: 'kg',
  tấn: 'tons',
  tạ: 'quintals',
  'hộp 500g': '500g boxes',
  hộp: 'boxes',
  thùng: 'cartons',
  túi: 'bags',
  gói: 'packs',
  trái: 'fruits',
  bó: 'bunches',
};

const EXACT_BATCH_NOTES = {
  'Lô hàng tiêu biểu vụ 12/2026, đã kiểm tra chất lượng và dán tem QR truy xuất đầy đủ 6 công đoạn.':
    'Featured 12/2026 season batch, quality-inspected and labeled with QR traceability tags covering all 6 production stages.',
  'Tạm dừng xuất lô để kiểm tra bổ sung độ ẩm và mẫu thử định kỳ theo quy trình nội bộ.':
    'Dispatch temporarily paused for additional moisture checks and periodic sample testing under internal QA procedures.',
  'Đang phân phối tại hệ thống siêu thị và cửa hàng nông sản sạch liên kết.':
    'Currently distributed across partner supermarkets and clean agricultural retail stores.',
  'Đang trong giai đoạn chăm sóc định kỳ, theo dõi ẩm độ và sâu bệnh sinh học.':
    'Currently in routine cultivation care, monitoring soil moisture and biological pest control.',
  'Đã hoàn tất thu hoạch tại vườn, đang phân loại và chuẩn bị xuất xưởng.':
    'Orchard harvesting completed; currently undergoing grading and dispatch preparation.',
  'Đã phân phối hoàn tất và đối soát đầy đủ nhật ký điện tử.':
    'Distribution completed with full digital production log reconciliation.',
};

const EXACT_LOCATIONS = {
  'Vườn xoài Ấp Hòa Long, Cao Lãnh, Đồng Tháp': 'Hoa Long Hamlet Mango Orchard, Cao Lanh, Dong Thap',
  'Nhà sơ chế HTX Nông Sản Xanh, TP. Cao Lãnh': 'Green Agricultural Coop Packing House, Cao Lanh City',
  'Tuyến vận chuyển lạnh từ Đồng Tháp đến TP.HCM': 'Cold-Chain Route from Dong Thap to Ho Chi Minh City',
  'Hệ thống siêu thị Co.opmart & Bách Hóa Xanh TP.HCM': 'Co.opmart & Bach Hoa Xanh Supermarkets, Ho Chi Minh City',
  'Cánh đồng mẫu lớn Xã Hòa An, Cao Lãnh, Đồng Tháp': 'Large-Scale Rice Field, Hoa An Commune, Cao Lanh, Dong Thap',
  'Nhà máy xay xát & đóng gói HTX Đồng Tháp': 'Dong Thap Coop Milling & Packaging Plant',
  'Chuỗi cửa hàng Gạo Sạch Miền Tây & Siêu thị TP.HCM': 'Mekong Clean Rice Retail Chain & Ho Chi Minh City Supermarkets',
  'Vườn thanh long Xã Hàm Minh, Hàm Thuận Nam, Bình Thuận': 'Ham Minh Dragon Fruit Orchard, Ham Thuan Nam, Binh Thuan',
  'Xưởng đóng gói kho lạnh Hàm Thuận Nam, Bình Thuận': 'Ham Thuan Nam Cold-Storage Packing Facility, Binh Thuan',
  'Tuyến vận chuyển lạnh từ Bình Thuận đến TP.HCM': 'Cold-Chain Route from Binh Thuan to Ho Chi Minh City',
  'Chợ đầu mối Thủ Đức & Chuỗi trái cây sạch TP.HCM': 'Thu Duc Wholesale Market & Ho Chi Minh City Fresh Fruit Stores',
  'Vườn sầu riêng Ri6 Hàm Thuận Nam, Bình Thuận': 'Ham Thuan Nam Ri6 Durian Orchard, Binh Thuan',
  'Trạm kiểm định & đóng thùng Trang trại Nắng Gió': 'Sun & Wind Farm Inspection & Boxing Station',
  'Cửa hàng Nông Sản Việt & Siêu thị Aeon Mall TP.HCM': 'Viet Agri Stores & Aeon Mall Supermarkets, Ho Chi Minh City',
  'Nhà kính Khu A, Phường 12, TP. Đà Lạt, Lâm Đồng': 'Greenhouse Zone A, Ward 12, Da Lat City, Lam Dong',
  'Phòng lạnh đóng hộp Nông Trại Cao Nguyên Đà Lạt': 'Da Lat Highland Farm Cold-Packing Room',
  'Tuyến vận chuyển lạnh từ Lâm Đồng đến TP.HCM': 'Cold-Chain Route from Lam Dong to Ho Chi Minh City',
  'Hệ thống cửa hàng Thực Phẩm Hữu Cơ Đà Lạt & TP.HCM': 'Organic Food Retail Stores in Da Lat & Ho Chi Minh City',
  'Nhà kính thủy canh Khu B, Phường 12, TP. Đà Lạt': 'Hydroponic Greenhouse Zone B, Ward 12, Da Lat City',
  'Khu sơ chế lạnh Nông Trại Cao Nguyên Đà Lạt': 'Da Lat Highland Farm Cold Pre-Processing Area',
  'Hệ thống siêu thị WinMart & Mega Market TP.HCM': 'WinMart & MM Mega Market Supermarkets, Ho Chi Minh City',
  'Đồi cà phê Buôn Kô Tam, Xã Ea Tu, Buôn Ma Thuột': 'Ko Tam Coffee Hill, Ea Tu Commune, Buon Ma Thuot',
  'Xưởng chế biến Honey & Rang xay Ea Tu, Đắk Lắk': 'Ea Tu Honey Processing & Roasting Workshop, Dak Lak',
  'Tuyến vận chuyển lạnh từ Đắk Lắk đến TP.HCM': 'Cold-Chain Route from Dak Lak to Ho Chi Minh City',
  'Chuỗi quán Cà phê Đặc sản & Đại lý phân phối toàn quốc': 'Specialty Coffee Chains & Nationwide Distributors',
  'Đồi chè Ô Long Xã Ea Tu, TP. Buôn Ma Thuột, Đắk Lắk': 'Oolong Tea Hill, Ea Tu Commune, Buon Ma Thuot, Dak Lak',
  'Xưởng sao sấy & hút chân không Nông Trại Bazan': 'Basalt Farm Roasting & Vacuum-Packing Workshop',
  'Showroom Trà Việt & Sàn thương mại nông sản sạch': 'Viet Tea Showroom & Clean Agricultural E-Commerce Channels',
};

const EXACT_EDIT_REASONS = {
  'Bổ sung kết quả đo độ ngọt thực tế (18,4 Brix) theo biên bản kiểm định chất lượng bổ sung từ HTX Đồng Tháp.':
    'Added measured sweetness result (18.4 Brix) per supplemental quality inspection report from Dong Thap Cooperative.',
  'Cập nhật chính xác độ ẩm hạt gạo 13,5% theo phiếu kiểm nghiệm sau đóng gói số KN-2026-042.':
    'Updated verified rice grain moisture to 13.5% according to post-packaging test certificate No. KN-2026-042.',
};

const LOG_TITLE_PREFIX_MAP = [
  ['Xuống giống và xử lý đất sạch', 'Seedling Planting & Clean Soil Preparation'],
  ['Chăm sóc dinh dưỡng & kiểm soát sinh học', 'Nutrition Care & Biological Pest Control'],
  ['Thu hoạch thủ công vào sáng sớm', 'Early-Morning Manual Harvesting'],
  ['Rửa sạch, phân loại chất lượng & dán tem QR', 'Washing, Quality Grading & QR Labeling'],
  ['Vận chuyển xe bảo ôn kiểm soát nhiệt độ', 'Temperature-Controlled Refrigerated Transport'],
  ['Nhập kho điểm bán & công bố truy xuất', 'Retail Receiving & Public Traceability Release'],
];

// Phrase/glossary fallback for newly created CRUD records in Vietnamese
const PHRASE_GLOSSARY = [
  ['(Đã bổ sung chỉ số độ ngọt đo mẫu thực tế đạt 18,4 Brix sau kiểm định tại HTX).', '(Updated with measured sample sweetness of 18.4 Brix following cooperative quality inspection.)'],
  ['(Đã hiệu chỉnh thông số độ ẩm hạt gạo đạt chuẩn 13,5% theo phiếu kiểm nghiệm số KN-2026-042).', '(Adjusted rice moisture specification to standard 13.5% per inspection certificate No. KN-2026-042.)'],
  ['Hợp tác xã', 'Cooperative'],
  ['HTX', 'Coop'],
  ['Nông trại', 'Farm'],
  ['Trang trại', 'Farm'],
  ['Nhà kính thủy canh', 'Hydroponic Greenhouse'],
  ['Nhà kính', 'Greenhouse'],
  ['Vườn xoài', 'Mango Orchard'],
  ['Vườn sầu riêng', 'Durian Orchard'],
  ['Vườn thanh long', 'Dragon Fruit Orchard'],
  ['Cánh đồng', 'Field'],
  ['Đồi cà phê', 'Coffee Hill'],
  ['Đồi chè', 'Tea Hill'],
  ['Tuyến vận chuyển lạnh từ', 'Cold-Chain Route from'],
  ['đến TP.HCM', 'to Ho Chi Minh City'],
  ['TP. Cao Lãnh', 'Cao Lanh City'],
  ['TP. Đà Lạt', 'Da Lat City'],
  ['TP. Buôn Ma Thuột', 'Buon Ma Thuot City'],
  ['TP.HCM', 'Ho Chi Minh City'],
  ['Huyện Hàm Thuận Nam', 'Ham Thuan Nam District'],
  ['Phường ', 'Ward '],
  ['Xã ', 'Commune '],
  ['Ấp ', 'Hamlet '],
  ['Thôn ', 'Village '],
  ['Bón phân hữu cơ vi sinh', 'Organic microbial fertilization'],
  ['Bón phân hữu cơ', 'Organic fertilization'],
  ['Tưới nhỏ giọt', 'Drip irrigation'],
  ['Kiểm tra chất lượng', 'Quality inspection'],
  ['Thu hoạch', 'Harvesting'],
  ['Sơ chế & đóng gói', 'Pre-processing & packaging'],
  ['Sơ chế', 'Pre-processing'],
  ['Đóng gói', 'Packaging'],
  ['Vận chuyển', 'Transportation'],
  ['Phân phối', 'Distribution'],
  ['Gieo trồng', 'Sowing & Planting'],
  ['Chăm sóc', 'Cultivation Care'],
  ['Mã vùng trồng', 'Planting Area Code'],
  ['GCN số', 'Certificate No.'],
  ['Nông nghiệp Công nghệ cao', 'High-Tech Agriculture'],
  ['Đính chính', 'Correction'],
  ['biên bản kiểm tra', 'inspection report'],
  ['phiếu kiểm nghiệm', 'laboratory test certificate'],
  ['Đồng Tháp', 'Dong Thap'],
  ['Bình Thuận', 'Binh Thuan'],
  ['Lâm Đồng', 'Lam Dong'],
  ['Đắk Lắk', 'Dak Lak'],
];

export function translateFallbackText(text, lang = 'vi') {
  if (!text || lang !== 'en') return text || '';
  let out = String(text);

  // Replace known product names first
  for (const [viProd, enProd] of Object.entries(PRODUCT_NAME_MAP)) {
    if (out.includes(viProd)) {
      out = out.split(viProd).join(enProd);
    }
  }

  for (const [viPhrase, enPhrase] of PHRASE_GLOSSARY) {
    if (out.includes(viPhrase)) {
      out = out.split(viPhrase).join(enPhrase);
    }
  }

  return out;
}

export function translateUnit(unit, lang = 'vi') {
  if (!unit) return 'kg';
  if (lang !== 'en') return unit;
  const key = String(unit).trim().toLowerCase();
  if (EXACT_UNITS[key]) return EXACT_UNITS[key];
  return translateFallbackText(unit, lang);
}

export function translateProvince(province, lang = 'vi') {
  if (!province || lang !== 'en') return province || '';
  return EXACT_PROVINCES[province.trim()] || translateFallbackText(province, lang);
}

export function translateCategory(category, lang = 'vi') {
  if (!category || lang !== 'en') return category || '';
  return EXACT_CATEGORIES[category.trim()] || translateFallbackText(category, lang);
}

export function translateProductName(name, lang = 'vi') {
  if (!name || lang !== 'en') return name || '';
  return PRODUCT_NAME_MAP[name.trim()] || translateFallbackText(name, lang);
}

export function translateProduct(product, lang = 'vi') {
  if (!product || lang !== 'en') return product || {};
  const exact = EXACT_PRODUCTS[product.name?.trim()];
  if (exact) {
    return {
      ...product,
      name: exact.name,
      variety: exact.variety,
      category: exact.category,
      description: exact.description,
      storage_guide: exact.storage_guide,
      usage_guide: exact.usage_guide,
    };
  }
  return {
    ...product,
    name: translateProductName(product.name, lang),
    variety: translateFallbackText(product.variety, lang),
    category: translateCategory(product.category, lang),
    description: translateFallbackText(product.description, lang),
    storage_guide: translateFallbackText(product.storage_guide, lang),
    usage_guide: translateFallbackText(product.usage_guide, lang),
  };
}

export function translateFarm(farm, lang = 'vi') {
  if (!farm || lang !== 'en') return farm || {};
  const exact = EXACT_FARMS[farm.name?.trim()];
  if (exact) {
    return {
      ...farm,
      name: exact.name,
      address: exact.address,
      province: exact.province,
      certification: exact.certification,
      description: exact.description,
    };
  }
  return {
    ...farm,
    name: translateFallbackText(farm.name, lang),
    address: translateFallbackText(farm.address, lang),
    province: translateProvince(farm.province, lang),
    certification: translateFallbackText(farm.certification, lang),
    description: translateFallbackText(farm.description, lang),
  };
}

export function translateBatchNotes(notes, lang = 'vi') {
  if (!notes || lang !== 'en') return notes || '';
  const trimmed = notes.trim();
  if (EXACT_BATCH_NOTES[trimmed]) return EXACT_BATCH_NOTES[trimmed];
  const mSeason = trimmed.match(/^Lô hàng tiêu biểu vụ (\d{1,2}\/\d{4}), đã kiểm tra chất lượng và dán tem QR truy xuất đầy đủ 6 công đoạn\.$/);
  if (mSeason) {
    return `Featured ${mSeason[1]} season batch, quality-inspected and labeled with QR traceability tags covering all 6 production stages.`;
  }
  return translateFallbackText(trimmed, lang);
}

export function translateLogTitle(title, lang = 'vi') {
  if (!title || lang !== 'en') return title || '';
  const trimmed = title.trim();
  for (const [viPrefix, enPrefix] of LOG_TITLE_PREFIX_MAP) {
    if (trimmed === viPrefix) return enPrefix;
    if (trimmed.startsWith(`${viPrefix} - `)) {
      const suffix = trimmed.slice(viPrefix.length + 3);
      return `${enPrefix} - ${suffix}`;
    }
  }
  return translateFallbackText(trimmed, lang);
}

export function translateLogContent(content, lang = 'vi') {
  if (!content || lang !== 'en') return content || '';
  let text = content.trim();

  // Separate optional audit note appended in parentheses
  let auditNoteEn = '';
  const brixNote = '(Đã bổ sung chỉ số độ ngọt đo mẫu thực tế đạt 18,4 Brix sau kiểm định tại HTX).';
  const moistureNote =
    '(Đã hiệu chỉnh thông số độ ẩm hạt gạo đạt chuẩn 13,5% theo phiếu kiểm nghiệm số KN-2026-042).';

  if (text.includes(brixNote)) {
    text = text.replace(brixNote, '').trim();
    auditNoteEn = ' (Updated with measured sample sweetness of 18.4 Brix following cooperative inspection.)';
  } else if (text.includes(moistureNote)) {
    text = text.replace(moistureNote, '').trim();
    auditNoteEn = ' (Adjusted rice grain moisture to standard 13.5% per inspection certificate No. KN-2026-042.)';
  }

  // Stage 1: gieo_trong
  let m = text.match(
    /^Chuẩn bị nền đất\/giá thể đạt chuẩn VietGAP cho lô (.+?), bón lót phân hữu cơ hoai mục kết hợp chế phẩm Trichoderma và kiểm tra nguồn nước tưới đạt ngưỡng an toàn\.$/
  );
  if (m) {
    return `Prepared VietGAP-compliant soil/substrate beds for ${translateProductName(m[1], 'en')}, applied composted organic base fertilizer with Trichoderma bio-inoculant, and verified safe irrigation water quality.${auditNoteEn}`;
  }

  // Stage 2: cham_soc
  m = text.match(
    /^Tưới nhỏ giọt định kỳ, bổ sung phân hữu cơ vi sinh và sử dụng bẫy côn trùng sinh học cho (.+?)\. Ghi nhận cây sinh trưởng đồng đều, tuân thủ nghiêm ngặt thời gian cách ly\.$/
  );
  if (m) {
    return `Conducted scheduled drip irrigation, organic microbial fertilization, and biological insect trapping for ${translateProductName(m[1], 'en')}. Recorded uniform crop growth with strict adherence to pre-harvest safety intervals.${auditNoteEn}`;
  }

  // Stage 3: thu_hoach
  m = text.match(
    /^Đội ngũ kỹ thuật tiến hành thu hoạch (.+?) vào khung giờ 05:30 - 09:00 khi sản phẩm đạt độ chín\/độ tươi chuẩn, loại bỏ ngay sản phẩm trầy xước hoặc không đạt kích cỡ\.$/
  );
  if (m) {
    return `Technical team harvested ${translateProductName(m[1], 'en')} between 05:30 and 09:00 at peak ripeness and freshness, immediately sorting out any bruised or undersized produce.${auditNoteEn}`;
  }

  // Stage 4: so_che
  m = text.match(
    /^Sơ chế bằng nước sạch đạt chuẩn, làm mát nhanh, phân loại hạng A, đóng thùng carton\/hộp thoáng khí có lót chống sốc và dán tem mã QR truy xuất nguồn gốc cho từng đơn vị của lô (.+?)\.$/
  );
  if (m) {
    return `Washed with certified clean water, rapid-cooled, graded to Class A, packed into ventilated shock-cushioned cartons/boxes, and affixed QR traceability labels to every unit of batch ${m[1]}.${auditNoteEn}`;
  }

  // Stage 5: van_chuyen
  m = text.match(
    /^Xếp hàng lên xe tải lạnh chuyên dụng, duy trì nhiệt độ bảo quản ổn định phù hợp đặc tính (.+?) xuyên suốt hành trình từ vùng trồng đến trung tâm phân phối\.$/
  );
  if (m) {
    return `Loaded onto dedicated refrigerated trucks, maintaining stable storage temperatures tailored to ${translateProductName(m[1], 'en')} throughout transit from the farm to the distribution hub.${auditNoteEn}`;
  }

  // Stage 6: phan_phoi
  m = text.match(
    /^Hoàn tất kiểm tra cảm quan và đối chiếu mã lô (.+?) tại hệ thống điểm bán lẻ\. Sản phẩm (.+?) đã sẵn sàng trên kệ để người tiêu dùng quét mã QR kiểm tra minh bạch\.$/
  );
  if (m) {
    return `Completed sensory quality checks and reconciled batch code ${m[1]} at retail outlets. ${translateProductName(m[2], 'en')} is now on shelves for consumers to scan the QR code and verify full origin transparency.${auditNoteEn}`;
  }

  return `${translateFallbackText(text, 'en')}${auditNoteEn}`;
}

export function translateLocation(location, lang = 'vi') {
  if (!location || lang !== 'en') return location || '';
  const trimmed = location.trim();
  return EXACT_LOCATIONS[trimmed] || translateFallbackText(trimmed, lang);
}

export function translateEditReason(reason, lang = 'vi') {
  if (!reason || lang !== 'en') return reason || '';
  const trimmed = reason.trim();
  return EXACT_EDIT_REASONS[trimmed] || translateFallbackText(trimmed, lang);
}

export function translateProductionLog(log, lang = 'vi') {
  if (!log || lang !== 'en') return log;
  return {
    ...log,
    title: translateLogTitle(log.title, lang),
    content: translateLogContent(log.content, lang),
    location: translateLocation(log.location, lang),
  };
}

export function translateAuditSnapshot(snapshot, lang = 'vi') {
  if (!snapshot || lang !== 'en') return snapshot;
  return {
    ...snapshot,
    title: translateLogTitle(snapshot.title, lang),
    content: translateLogContent(snapshot.content, lang),
    location: translateLocation(snapshot.location, lang),
  };
}
