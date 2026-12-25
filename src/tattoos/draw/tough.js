/** The page of the tough ones. */
import { band, both, box, oval, poly, smooth } from '../paths.js';

/** It has a swim ring, just in case. */
function anchor(p) {
  const { INK } = p;
  // The rope behind.
  p.shape(band([[500, 130], [330, 90], [220, 180], [250, 300], [170, 400], [90, 470]], 44), INK.tan, 18);
  p.shape(smooth([[110, 440], [60, 460], [20, 540], [50, 530], [60, 570], [90, 530], [124, 556], [130, 500]]), INK.tan, 16);
  // Iron.
  const ring = new Path2D();
  ring.arc(500, 130, 88, 0, 2 * Math.PI);
  ring.moveTo(540, 130);
  ring.arc(500, 130, 40, 2 * Math.PI, 0, true);
  p.shape(ring, INK.blue, 24);
  p.shape(band([[270, 306], [500, 290], [730, 306]], [66, 74, 66]), INK.blue, 24);
  p.shape(oval(262, 306, 48), INK.blue, 22);
  p.shape(oval(738, 306, 48), INK.blue, 22);
  const iron = both([[500, 210, 1], [548, 214, 1], [556, 500], [560, 806, 1], [690, 760], [764, 640], [690, 652, 1], [832, 480, 1], [930, 680, 1], [862, 650], [800, 820], [650, 930], [500, 984, 1]]);
  p.shape(iron, INK.blue, 28);
  p.shade(INK.line, [520, 600], [840, 960], { most: 0.62 });
  p.tint(band([[474, 230], [470, 420], [466, 600]], [10, 18, 10]), INK.sky, iron);
  p.gleam(smooth([[210, 780], [250, 850], [330, 906], [250, 880], [204, 820]]));
  // The ring for swimming.
  const hoop = oval(500, 560, 268, 118, -8);
  p.shape(hoop, INK.white, 28);
  for (const [a, b] of [[-178, -140], [-112, -66], [-30, 14], [48, 92], [124, 160]]) {
    const piece = new Path2D();
    const at = (deg, far) => [500 + Math.cos((deg * Math.PI) / 180) * 330 * far, 560 + Math.sin((deg * Math.PI) / 180) * 170 * far];
    piece.moveTo(500, 545);
    piece.lineTo(...at(a, 1));
    piece.lineTo(...at((a + b) / 2, 1.2));
    piece.lineTo(...at(b, 1));
    piece.closePath();
    p.tint(piece, INK.red, hoop);
  }
  p.shade(INK.line, [500, 610], [500, 760], { most: 0.4 });
  p.shape(oval(500, 536, 132, 36, -6), INK.line, 18);
  p.tint(oval(500, 536, 132, 36), INK.line);
  // The shaft stands in it again.
  const shaft = smooth([[448, 330, 1], [552, 330, 1], [556, 550, 1], [500, 566], [446, 556, 1]]);
  p.shape(shaft, INK.blue, 22);
  p.tint(band([[474, 330], [470, 420], [468, 540]], 16), INK.sky);
  p.dark(box(456, 318, 90, 26));
  p.tint(box(460, 306, 82, 44), INK.blue);
  p.gleam(smooth([[290, 560], [320, 510], [370, 490], [330, 530], [310, 580]]));
}

/** Strong arms, and a banner on which nothing is written yet. */
function heart(p) {
  const { INK } = p;
  for (const side of [1, -1]) p.at(500, 0, 0, 1, () => {
    const s = (list) => list.map(([x, y, corner]) => [x * side, y, corner]);
    // An arm that shows what it has.
    p.shape(smooth(s([[180, 470, 1], [330, 520], [480, 520], [576, 450], [584, 330], [556, 230], [440, 226], [444, 300], [450, 350], [400, 300], [320, 286], [180, 320, 1]])), INK.red, 24);
    p.shade('#a3152b', [440 * side, 440], [460 * side, 560]);
    p.stroke(s([[448, 346], [440, 400], [396, 420]]), 15, 0.2);
    p.stroke(s([[270, 330], [326, 326], [368, 352]]), 13, 0.2);
    // The fist.
    p.shape(smooth(s([[408, 170], [420, 100], [500, 76], [580, 96], [606, 170], [576, 240], [500, 256], [430, 240]])), INK.red, 24);
    p.stroke(s([[470, 86], [474, 130], [464, 160]]), 13, 0.4);
    p.stroke(s([[522, 80], [530, 124], [522, 156]]), 13, 0.4);
    p.stroke(s([[416, 168], [470, 172], [530, 166], [560, 196]]), 15, 0.4);
  });
  const whole = both([[500, 250, 1], [560, 150], [680, 110], [800, 180], [830, 330], [770, 510], [640, 690], [500, 830, 1]]);
  p.shape(whole, INK.red, 30);
  p.shade('#a3152b', [560, 420], [800, 700]);
  p.gleam(smooth([[232, 300], [250, 220], [320, 176], [350, 186], [290, 240], [264, 320]]));
  // He means it.
  p.eye(410, 330, 58, { look: [0.35, 0.3] });
  p.eye(590, 330, 58, { look: [-0.35, 0.3] });
  p.dark(band([[320, 240], [400, 262], [470, 312]], [20, 38, 26]));
  p.dark(band([[680, 240], [600, 262], [530, 312]], [20, 38, 26]));
  p.stroke([[430, 440], [464, 424], [500, 430], [540, 424], [574, 440]], 20, 0.4);
  // The banner.
  p.shape(poly([[60, 700], [250, 660], [250, 830], [60, 880], [116, 786]], 8), INK.orange, 24);
  p.shape(poly([[940, 700], [750, 660], [750, 830], [940, 880], [884, 786]], 8), INK.orange, 24);
  p.shape(poly([[180, 800], [250, 780], [250, 850]], 4), INK.brown, 18);
  p.shape(poly([[820, 800], [750, 780], [750, 850]], 4), INK.brown, 18);
  const banner = smooth([[166, 590, 1], [330, 540], [500, 526], [670, 540], [834, 590, 1], [826, 690], [830, 784, 1], [670, 734], [500, 718], [330, 734], [170, 784, 1], [174, 690]]);
  p.shape(banner, INK.yellow, 28);
  p.tint(smooth([[200, 612, 1], [340, 570], [500, 556], [660, 570], [800, 612, 1], [800, 736, 1], [660, 698], [500, 686], [340, 698], [200, 736, 1]]), INK.cream, banner);
  p.stroke([[200, 634], [204, 690], [200, 736]], 11, 0.3);
  p.stroke([[800, 634], [796, 690], [800, 736]], 11, 0.3);
}

/** She got dressed. */
function skull(p) {
  const { INK } = p;
  // The jaw.
  p.shape(smooth([[300, 640, 1], [290, 780], [330, 900], [500, 936], [670, 900], [710, 780], [700, 640, 1]]), INK.pale, 28);
  p.shade(INK.grey, [500, 780], [640, 980]);
  const teeth = smooth([[326, 716, 1], [500, 746], [674, 716, 1], [664, 830], [500, 862], [336, 830]]);
  p.shape(teeth, INK.white, 20);
  p.tint(box(546, 700, 62, 200), INK.yellow, teeth);
  p.stroke([[332, 778], [500, 806], [668, 778]], 15, 0.6);
  for (const [x, a, b] of [[388, 732, 844], [444, 740, 854], [500, 744, 860], [556, 740, 854], [612, 732, 844]]) p.stroke([[x, a], [x, b]], 14, 0.7);
  // The dome.
  p.shape(smooth([[500, 130], [720, 170], [858, 330], [866, 520], [790, 640], [716, 676], [690, 736], [580, 742], [500, 732], [420, 742], [310, 736], [284, 676], [210, 640], [134, 520], [142, 330], [280, 170]]), INK.white, 30);
  p.shade(INK.grey, [600, 480], [860, 760]);
  p.stroke([[230, 330], [262, 372], [246, 410], [284, 448]], 12, 0.2);
  const socket = (x, side) => {
    const hole = smooth([[x, 500, 1], [x + 40 * side, 440], [x + 104 * side, 440], [x + 124 * side, 510], [x + 86 * side, 600], [x, 640, 1], [x - 86 * side, 600], [x - 124 * side, 510], [x - 104 * side, 440], [x - 40 * side, 440]]);
    p.dark(hole);
    p.over(oval(x + 8, 530, 30, 34), INK.pink);
    p.over(oval(x - 4, 516, 10, 12), INK.white);
  };
  socket(346, 1);
  socket(654, 1);
  p.dark(smooth([[500, 600], [534, 650], [520, 684], [500, 670, 1], [480, 684], [466, 650]]));
  p.cheek(230, 620, 40);
  p.cheek(770, 620, 40);
  for (const [x, k] of [[232, -1], [768, 1]]) for (const i of [0, 1, 2]) p.stroke([[x + k * (6 + i * 12), 470 + i * 34 - 20], [x + k * (46 + i * 6), 440 + i * 36 - 20]], 13, 0.4);
  // The bow.
  p.at(660, 170, 16, 1, () => {
    p.shape(smooth([[-20, 20, 1], [-120, 100], [-150, 190, 1], [-90, 176], [-60, 210, 1], [10, 70, 1]]), INK.pink, 22);
    p.shape(smooth([[20, 20, 1], [120, 100], [150, 190, 1], [90, 176], [60, 210, 1], [-10, 70, 1]]), INK.pink, 22);
    for (const side of [1, -1]) {
      const wing = smooth([[0, -20, 1], [90 * side, -110], [220 * side, -130], [266 * side, -20], [230 * side, 100], [100 * side, 90], [0, 30, 1]]);
      p.shape(wing, INK.pink, 26);
      for (const [x, y] of [[96, -50], [170, -76], [206, 0], [130, 24], [190, 66]]) p.tint(oval(x * side, y, 20), INK.white, wing);
      p.stroke([[40 * side, 4], [96 * side, 6], [130 * side, -8]], 13, 0.2);
    }
    p.shape(box(-50, -54, 100, 112, 38), INK.red, 24);
  });
}

/** Somebody makes good use of it. */
function die(p) {
  const { INK } = p;
  p.shape(smooth([[180, 760], [90, 620], [130, 470], [170, 540, 1], [180, 380], [270, 270], [290, 380, 1], [340, 200], [470, 60], [470, 200, 1], [560, 150], [600, 60, 1], [690, 200], [690, 330, 1], [770, 270], [780, 190, 1], [870, 380], [850, 520, 1], [910, 470], [930, 640], [840, 800], [500, 900]]), INK.red, 28);
  p.shade(INK.orange, [500, 260], [500, 640]);
  p.shape(smooth([[250, 760], [200, 620], [260, 480], [310, 540, 1], [380, 400], [480, 290], [500, 420, 1], [590, 320], [640, 460], [680, 540, 1], [730, 480], [800, 620], [740, 780]]), INK.yellow, 20);
  // The die, a little askew.
  p.at(490, 690, -9, 1, () => {
    p.shape(poly([[-220, -130], [-40, -220], [240, -160], [70, -60]], 26), INK.white, 26);
    p.shape(poly([[-220, -130], [70, -60], [56, 240], [-210, 150]], 30), INK.white, 26);
    p.shape(poly([[70, -60], [240, -160], [232, 110], [56, 240]], 26), INK.sky, 26);
    p.shade(INK.blue, [120, 0], [220, 240], { most: 0.62 });
    // The five has a face.
    p.dark(oval(-146, -20, 32, 38, 10));
    p.dark(oval(-10, 12, 32, 38, 10));
    p.gleam(oval(-156, -36, 11, 13));
    p.gleam(oval(-20, -4, 11, 13));
    p.smile(-82, 66, 56, 0.6, 19);
    p.cheek(-168, 46, 26);
    p.cheek(6, 88, 26);
    p.dark(oval(10, -146, 40, 20, 6));
    p.dark(oval(110, 30, 19, 34, 12));
    p.dark(oval(188, 60, 19, 34, 12));
    p.dark(oval(116, 136, 19, 34, 12));
    p.dark(oval(188, -56, 19, 34, 12));
  });
  // A marshmallow, nearly done.
  p.shape(band([[1010, 60], [880, 110], [640, 200]], 34), INK.brown, 16);
  p.at(640, 196, -22, 1, () => {
    p.shape(box(-86, -62, 172, 124, 44), INK.white, 24);
    p.shade(INK.tan, [0, -20], [-20, 90]);
    p.dot(-26, -4, 10);
    p.dot(30, -4, 10);
    p.smile(2, 16, 16, 0.6, 9);
  });
}

/** Where it comes from. */
function lightning(p) {
  const { INK } = p;
  // The cord and its plug.
  p.shape(band([[560, 150], [640, 60], [780, 70], [830, 170], [770, 260], [810, 350]], 50), INK.purple, 20);
  p.at(828, 440, -12, 1, () => {
    p.shape(box(-52, 90, 28, 92, 6), INK.grey, 18);
    p.shape(box(24, 90, 28, 92, 6), INK.grey, 18);
    p.shape(smooth([[-86, 100, 1], [-86, 0], [-40, -64], [40, -64], [86, 0], [86, 100, 1]]), INK.purple, 24);
    p.shade(INK.line, [0, 0], [90, 120], { most: 0.6 });
    p.shape(box(-98, 78, 196, 40, 12), INK.lilac, 18);
  });
  const bolt = poly([[330, 90], [630, 90], [540, 370], [730, 370], [250, 950], [370, 560], [160, 560]], 16);
  p.at(26, 22, 0, 1, () => p.shape(bolt, INK.orange, 28));
  p.shape(bolt, INK.yellow, 30);
  p.shade(INK.orange, [400, 480], [520, 860]);
  p.gleam(poly([[352, 128], [410, 128], [330, 380], [280, 380]], 10));
  // In a mood.
  p.eye(372, 420, 54, { look: [0.6, 0.2] });
  p.eye(500, 420, 54, { look: [0.3, 0.2] });
  p.dark(band([[300, 336], [366, 350], [424, 392]], [18, 34, 22]));
  p.dark(band([[570, 336], [508, 350], [450, 392]], [18, 34, 22]));
  const mouth = smooth([[390, 512, 1], [450, 520], [520, 506, 1], [500, 556], [440, 566]]);
  p.shape(mouth, INK.white, 16);
  p.stroke([[402, 538], [450, 542], [506, 532]], 9, 0.8);
  p.stroke([[438, 520], [436, 560]], 9, 0.8);
  p.stroke([[474, 518], [474, 558]], 9, 0.8);
  // Sparks.
  for (const [x, y, t] of [[120, 300, 60], [90, 420, 90], [620, 720, 120], [560, 850, 140], [180, 180, 40]]) p.at(x, y, t, 1, () => p.shape(poly([[-15, 40], [0, -46], [15, 40]], 5), INK.sky, 14));
}

/** Breakfast was won. */
function dagger(p) {
  const { INK } = p;
  // The blade comes out below.
  const blade = poly([[430, 380], [570, 380], [566, 800], [500, 970], [434, 800]], 6);
  p.shape(blade, INK.pale, 26);
  p.tint(poly([[500, 380], [570, 380], [566, 800], [500, 970]]), INK.grey);
  p.stroke([[500, 700], [500, 900]], 12, 0.4);
  // The doughnut.
  p.at(500, 570, -7, 1, () => {
    p.shape(smooth([[0, -210], [200, -186], [330, -80], [352, 40], [280, 170], [120, 232], [0, 240], [-120, 232], [-280, 170], [-352, 40], [-330, -80], [-200, -186]]), INK.tan, 30);
    p.shade(INK.brown, [40, 60], [160, 300]);
    p.shape(smooth([[0, -196], [190, -174], [306, -80], [322, 20], [280, 70], [236, 50], [196, 110], [140, 130], [96, 96], [40, 150], [-30, 150], [-70, 104], [-130, 140], [-190, 120], [-220, 60], [-280, 76], [-322, 10], [-306, -80], [-190, -174]]), INK.pink, 22);
    p.gleam(smooth([[-270, -50], [-220, -116], [-140, -146], [-190, -90], [-240, -20]]));
    for (const [x, y, t, ink] of [[-230, 10, 30, INK.yellow], [-160, -80, -40, INK.sky], [-150, 60, 80, INK.white], [-90, -140, 10, INK.white], [100, -146, 60, INK.yellow], [190, -100, -20, INK.sky], [250, -20, 50, INK.white], [170, 20, 10, INK.yellow], [120, 70, -50, INK.sky], [-60, 90, 20, INK.yellow]]) p.at(x, y, t, 1, () => p.shape(box(-25, -10, 50, 20, 10), ink, 11));
    p.shape(oval(0, -34, 108, 58), INK.line, 20);
    p.tint(oval(0, -34, 108, 58), INK.brown);
    p.dark(oval(0, -26, 96, 46));
  });
  // And goes in above.
  const above = poly([[430, 300], [570, 300], [570, 560], [430, 560]], 4);
  p.shape(above, INK.pale, 24);
  p.tint(poly([[500, 300], [570, 300], [570, 560], [500, 560]]), INK.grey);
  p.stroke([[500, 380], [500, 540]], 12, 0.4);
  p.stroke([[424, 566], [500, 578], [576, 562]], 22, 0.8);
  // Hilt.
  p.shape(box(452, 90, 96, 220, 12), INK.teal, 24);
  for (const y of [130, 180, 230]) p.stroke([[456, y + 22], [500, y + 6], [546, y - 10]], 15, 0.8);
  p.shape(smooth([[300, 252], [360, 300], [500, 290], [640, 300], [700, 252], [742, 280], [716, 346], [620, 370], [500, 372], [380, 370], [284, 346], [258, 280]]), INK.yellow, 26);
  p.shade(INK.orange, [500, 320], [620, 420]);
  p.shape(oval(500, 332, 28), INK.red, 14);
  p.shape(oval(500, 66, 62), INK.yellow, 24);
  p.shape(oval(500, 66, 26), INK.red, 13);
  p.bits([[180, 250, 40, INK.white], [840, 400, 44, INK.white], [820, 880, 30, INK.yellow]]);
}

export const tough = { anchor, heart, skull, die, lightning, dagger };
