// Hand-designed macro layout of the Sunset Bay island, in map pixels (1 px = 10 m).
// World coordinates: x = (u - 994) * 10, z = (v - 758) * 10. The downtown grid
// (x 0..464, z -480..480) is fixed by the engine and sits on the barrier island.
export const W = 1202, H = 1536;

// Mainland outline, clockwise from the north-west.
export const mainland = [
  [118, 430], [146, 340], [205, 258], [276, 176], [356, 116], [446, 74], [536, 50], [604, 60], [626, 84],
  [650, 104], [676, 104], [700, 72], [782, 58], [862, 86], [930, 146], [972, 236], [988, 336], [974, 426],
  [938, 494], [900, 532], [884, 598], [874, 678], [869, 756], [872, 838], [884, 916], [902, 978],
  [928, 1036], [920, 1098], [882, 1158], [822, 1218], [760, 1268], [690, 1298], [616, 1316], [540, 1308],
  [470, 1290], [418, 1262], [358, 1250], [298, 1230], [238, 1190], [188, 1130], [150, 1060], [124, 980],
  [108, 900], [98, 820], [92, 752], [66, 712], [74, 676], [98, 652], [104, 578], [110, 500],
];

// Barrier island with the downtown, the beach on its east side and the marina on its west side.
export const barrier = [
  [1004, 468], [1034, 508], [1052, 578], [1061, 660], [1062, 760], [1059, 860], [1051, 950], [1036, 1020],
  [1012, 1062], [996, 1024], [988, 950], [986, 870], [989, 818], [991.6, 809], [991.6, 763.6], [970.3, 763.6],
  [970.3, 716.3], [991.6, 716.3], [991.6, 704], [987, 680], [985, 620], [989, 540],
];

export const islands = [
  // Mercan Adalari (south-west)
  [[238, 1362], [300, 1342], [366, 1350], [424, 1372], [446, 1414], [414, 1452], [350, 1468], [282, 1466], [236, 1436], [224, 1396]],
  [[470, 1418], [502, 1410], [522, 1432], [508, 1458], [474, 1458], [458, 1438]],
  // Kum Adasi, a sand bar north of the barrier island
  [[1012, 376], [1034, 390], [1040, 424], [1028, 452], [1008, 446], [1000, 410]],
  // rocky islets off the west coast
  [[40, 608], [56, 600], [64, 616], [50, 628], [38, 620]],
  [[54, 906], [68, 900], [74, 914], [62, 924], [50, 918]],
  [[700, 24], [716, 20], [722, 34], [708, 40]],
];

// Ridge lines: points [u, v, height m], half width in px.
export const ranges = [
  { width: 150, pts: [[150, 430, 380], [236, 336, 760], [326, 262, 960], [430, 212, 1120], [522, 188, 1240], [612, 196, 1080], [704, 226, 960], [790, 254, 820], [884, 296, 520], [950, 330, 300]] },
  { width: 95, pts: [[430, 212, 1100], [424, 316, 820], [404, 410, 520], [380, 500, 300]] },
  { width: 85, pts: [[548, 402, 560], [640, 452, 700], [742, 512, 520], [812, 560, 260]] },
  { width: 70, pts: [[330, 128, 260], [438, 96, 430], [560, 84, 380], [640, 78, 220]] },
  { width: 80, pts: [[880, 168, 330], [938, 250, 520], [952, 352, 430], [930, 450, 240]] },
  { width: 70, pts: [[600, 290, 760], [660, 330, 820], [690, 290, 900]] },
];

// Rounded hills: [u, v, radius px, height m]
export const hills = [
  [210, 530, 120, 300], [176, 690, 120, 240], [250, 860, 130, 230], [330, 640, 110, 210], [300, 760, 80, 150],
  [270, 1050, 140, 260], [340, 1150, 100, 210], [200, 1170, 80, 180], [400, 1060, 70, 120],
  [470, 560, 90, 180], [920, 1080, 60, 70], [140, 980, 70, 160],
];

// Regions kept low and gentle.
export const plain = [
  [430, 640], [560, 610], [690, 612], [790, 650], [864, 700], [866, 960], [800, 1050], [700, 1090], [590, 1092],
  [480, 1030], [430, 920], [416, 780],
];
export const wetland = [
  [470, 1096], [620, 1094], [760, 1118], [870, 1160], [790, 1250], [680, 1292], [560, 1300], [470, 1280], [424, 1232],
];

// Rivers flow from the first point to the last. canyon: [startIndex, endIndex) of the smoothed line, by point.
export const rivers = [
  {
    name: 'Gumus Cay',
    width: 2.2,
    pts: [[566, 284], [574, 306], [584, 336], [604, 380], [626, 420], [646, 456], [668, 500], [684, 546], [700, 594], [716, 642], [742, 690], [784, 724], [826, 752], [872, 772]],
    canyon: { from: [584, 336], to: [700, 594], depth: 230, top: 20, floor: 4.5 },
  },
  {
    name: 'Kizilirmak',
    width: 1.6,
    pts: [[262, 600], [300, 690], [352, 770], [404, 846], [446, 912], [492, 980], [534, 1046], [574, 1110], [612, 1180], [640, 1250], [660, 1310]],
  },
  {
    name: 'Kaya Deresi',
    width: 0.9,
    pts: [[706, 366], [684, 392], [660, 420], [644, 446]],
  },
];

export const lakes = [
  // Mavi Gol, a mountain lake
  // (levels are found from the terrain: the lowest point of the shore)
  { name: 'Mavi Gol', pts: [[524, 238], [540, 226], [560, 224], [578, 234], [584, 252], [576, 270], [562, 280], [544, 276], [530, 262]] },
  // Sazlik golu in the wetlands
  { name: 'Sazlik', pts: [[560, 1150], [610, 1140], [650, 1160], [640, 1200], [590, 1210], [556, 1186]] },
];

// Towns: urban ground, flattened to a gentle plateau.
export const towns = [
  { name: 'Bati Yakasi', urban: true, poly: [[800, 630], [868, 640], [868, 900], [806, 904], [790, 820], [794, 700]] },
  { name: 'Kiyi Kasabasi', urban: true, strong: true, level: 7, poly: [[122, 540], [196, 528], [214, 600], [178, 640], [118, 630]] },
  { name: 'Camlitepe', urban: true, strong: true, poly: [[360, 452], [404, 448], [410, 486], [370, 494]] },
  { name: 'Altinkoy', urban: true, poly: [[540, 818], [580, 814], [586, 846], [544, 850]] },
  { name: 'Serbest Liman', urban: true, poly: [[878, 968], [912, 960], [930, 1010], [904, 1032], [884, 1006]] },
  { name: 'Havalimani', urban: false, airport: true, poly: [[548, 980], [800, 980], [800, 1046], [548, 1046]] },
];

export const places = [
  ['Palmiye Sahili', 994, 789.2, 'coast'],
  ['Körfez Merkezi', 1015, 745, 'city'],
  ['Batı Yakası', 830, 760, 'city'],
  ['Kuzey Millî Parkı', 470, 300, 'park'],
  ['Kartal Tepesi', 522, 190, 'park'],
  ['Kızıl Kanyon', 646, 456, 'bridge'],
  ['Mavi Göl', 554, 252, 'lake'],
  ['Çamlıtepe', 384, 470, 'city'],
  ['Kıyı Kasabası', 166, 584, 'city'],
  ['Batı Limanı', 116, 560, 'port'],
  ['Fener Burnu', 72, 702, 'light'],
  ['Altın Ova', 560, 760, 'field'],
  ['Altınköy', 562, 832, 'city'],
  ['Uluslararası Havalimanı', 660, 1010, 'plane'],
  ['Serbest Liman', 900, 994, 'port'],
  ['Güney Sulak Alanı', 640, 1200, 'park'],
  ['Kızıl Tepeler', 280, 1080, 'park'],
  ['Mercan Adaları', 330, 1405, 'plane'],
  ['Güney Köprüsü', 455, 1330, 'bridge'],
  ['Turkuaz Koyu', 652, 92, 'lake'],
  ['Kum Adası', 1020, 414, 'coast'],
  ['Doğu Marinası', 1046, 560, 'port'],
];
