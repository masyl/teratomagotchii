/** The page of space. */
import { band, both, box, join, oval, poly, smooth, star } from '../paths.js';

/** His ring is a hoop, and he keeps it up. */
function planet(p) {
  const { INK } = p;
  const ring = (from, to, wide) => {
    const path = new Path2D();
    path.ellipse(0, 0, wide, wide * 0.3, 0, from, to);
    path.ellipse(0, 0, wide - 92, (wide - 92) * 0.24, 0, to, from, from < to);
    path.closePath();
    return path;
  };
  // Arms up.
  p.shape(band([[270, 380], [190, 290], [196, 180]], [60, 56, 54]), INK.purple, 20);
  p.shape(band([[730, 380], [810, 290], [804, 180]], [60, 56, 54]), INK.purple, 20);
  p.shape(oval(196, 156, 46, 42), INK.purple, 20);
  p.shape(oval(804, 156, 46, 42), INK.purple, 20);
  p.at(500, 590, -10, 1, () => p.shape(ring(Math.PI, 2 * Math.PI, 470), INK.orange, 24));
  p.shape(oval(500, 520, 300), INK.purple, 28);
  p.tint(smooth([[180, 330], [360, 300], [560, 340], [820, 300], [820, 380], [600, 420], [380, 376], [180, 400]]), INK.lilac);
  p.tint(smooth([[180, 700], [400, 730], [640, 700], [820, 726], [820, 790], [560, 780], [180, 790]]), INK.lilac);
  p.shade(INK.line, [560, 560], [880, 860], { most: 0.6 });
  p.eye(404, 454, 62, { look: [0.4, 0.7] });
  p.eye(596, 454, 62, { look: [0.4, 0.7] });
  p.cheek(320, 540, 36);
  p.cheek(680, 540, 36);
  p.shape(smooth([[440, 548, 1], [500, 560], [560, 548, 1], [540, 600], [500, 616], [460, 600]]), INK.red, 16);
  p.at(500, 590, -10, 1, () => {
    p.shape(ring(0, Math.PI, 470), INK.orange, 24);
    p.shade(INK.red, [-100, 60], [420, 160]);
    p.tint(band([[-440, 40], [-330, 88], [-190, 116]], [6, 20, 6]), INK.yellow);
  });
  p.gleam(smooth([[300, 330], [370, 264], [440, 250], [380, 300], [320, 370]]));
  // It goes round and round.
  p.stroke([[70, 860], [190, 920], [330, 946]], 24, 0.2, true);
  p.stroke([[930, 800], [850, 880], [720, 934]], 24, 0.2, true);
  p.bits([[500, 90, 56], [650, 130, 20, INK.sky, 'dot'], [350, 120, 16, INK.pink, 'dot']]);
}

/** The captain is a chicken. */
function rocket(p) {
  const { INK } = p;
  p.at(500, 500, 28, 1, () => {
    // Fire.
    p.shape(smooth([[-110, 330], [-150, 430], [-96, 440, 1], [-90, 540], [-30, 500, 1], [0, 640, 1], [40, 500, 1], [96, 550], [96, 440, 1], [150, 430], [110, 330]]), INK.orange, 24);
    p.shade(INK.red, [0, 460], [0, 640]);
    p.shape(smooth([[-58, 330], [-66, 420], [-20, 430, 1], [0, 520, 1], [22, 430, 1], [66, 420], [58, 330]]), INK.yellow, 16);
    // Fins.
    p.shape(smooth([[-150, 60, 1], [-270, 190], [-280, 380, 1], [-200, 310], [-110, 300, 1]]), INK.red, 24);
    p.shape(smooth([[150, 60, 1], [270, 190], [280, 380, 1], [200, 310], [110, 300, 1]]), INK.red, 24);
    p.shape(box(-104, 288, 208, 58, 14), INK.grey, 22);
    const hull = both([[0, -500, 1], [110, -370], [184, -180], [196, 20], [170, 190], [126, 300, 1], [0, 300]], 0);
    p.shape(hull, INK.pale, 28);
    p.shade(INK.grey, [20, 0], [240, 60]);
    const nose = new Path2D();
    nose.rect(-300, -600, 600, 292);
    p.tint(nose, INK.red, hull);
    p.dark(band([[-140, -312], [0, -290], [140, -312]], 20));
    p.tint(band([[-60, -330], [-30, -400], [-4, -450]], [14, 22, 4]), INK.white, hull);
    p.dark(band([[-164, 206], [0, 226], [164, 206]], 14));
    for (const x of [-100, -50, 0, 50, 100]) p.dark(oval(x, 258, 9));
    // Who is at the window.
    p.shape(oval(0, -70, 140), INK.yellow, 24);
    p.shape(oval(0, -70, 104), INK.sky, 18);
    p.at(0, -70, -28, 1, () => {
      p.shape(smooth([[-46, -44], [-54, -88], [-20, -76], [0, -106], [22, -76], [54, -88], [44, -40]]), INK.red, 14);
      p.shape(smooth([[-62, 96, 1], [-66, 10], [-40, -44], [0, -56], [40, -44], [66, 10], [62, 80, 1]]), INK.white, 16);
      p.eye(-28, -6, 20, { tall: 1.1, big: 0.5 });
      p.eye(28, -6, 20, { tall: 1.1, big: 0.5 });
      p.shape(poly([[-26, 22], [26, 22], [0, 60]], 5), INK.orange, 12);
    });
  });
  p.bits([[150, 250, 60], [830, 730, 50, INK.sky], [210, 480, 20, INK.pink, 'dot'], [900, 560, 18, INK.yellow, 'dot'], [330, 110, 18, INK.sky, 'dot']]);
}

/** Glows. Do not wake him. */
function moon(p) {
  const { INK } = p;
  const crescent = smooth([[430, 180], [610, 170], [780, 280], [860, 460], [840, 680], [700, 860], [490, 930], [300, 900], [170, 800, 1], [380, 790], [540, 700], [600, 600], [540, 560, 1], [596, 500], [560, 400], [480, 340]]);
  p.shape(crescent, INK.glow, 28);
  p.shade(INK.glowing, [640, 460], [860, 900]);
  p.tint(oval(766, 640, 36, 44, 20), INK.glowing);
  p.tint(oval(640, 806, 44, 30, -24), INK.glowing);
  p.tint(oval(470, 858, 24, 17), INK.glowing);
  p.cheek(610, 560, 44);
  p.shut(660, 450, 62);
  p.stroke([[588, 652], [630, 676], [676, 664]], 18, 0.5);
  // The cap falls over the back, down to its tassel.
  p.shape(smooth([[400, 260, 1], [440, 110], [600, 40], [760, 80], [880, 200], [940, 360], [950, 500, 1], [890, 440], [850, 340], [800, 300, 1]]), INK.blue, 26);
  for (const [a, b] of [[[540, 20], [600, 300]], [[720, 30], [720, 300]], [[900, 140], [770, 320]], [[990, 330], [840, 400]]]) p.tint(band([a, [(a[0] + b[0]) / 2 + 14, (a[1] + b[1]) / 2], b], 44), INK.sky);
  p.shape(band([[388, 306], [470, 230], [600, 214], [740, 250], [840, 340]], [84, 92, 92, 92, 84]), INK.white, 24);
  p.stroke([[440, 262], [452, 290]], 11);
  p.stroke([[560, 218], [566, 250]], 11);
  p.stroke([[690, 236], [688, 268]], 11);
  p.shape(star(944, 540, 82, 40, 5, -80, 10), INK.yellow, 22);
  // What he says.
  p.at(300, 540, -8, 1, () => p.dark(poly([[-60, -52], [62, -52], [62, -22], [-8, 32], [64, 32], [64, 62], [-66, 62], [-66, 30], [4, -22], [-60, -22]], 3), true));
  p.at(180, 380, 8, 0.74, () => p.dark(poly([[-60, -52], [62, -52], [62, -20], [-4, 30], [64, 30], [64, 62], [-66, 62], [-66, 30], [2, -20], [-60, -20]], 3), true));
  p.at(270, 240, -12, 0.5, () => p.dark(poly([[-60, -52], [62, -52], [62, -16], [-2, 26], [64, 26], [64, 62], [-66, 62], [-66, 26], [0, -16], [-60, -16]], 3), true));
}

/** Glitter. The best slide there is. */
function comet(p) {
  const { INK } = p;
  const tail = [
    [[[600, 250, 1], [400, 250], [240, 330], [30, 350, 1], [150, 440], [120, 480], [330, 500], [600, 480, 1]], INK.sky, ['#8ed6f5', '#5fb4f0', '#c8f1ff', '#2b6fe0']],
    [[[560, 400, 1], [380, 450], [260, 560], [60, 640, 1], [200, 690], [190, 740], [380, 700], [640, 560, 1]], INK.pink, ['#ff80b3', '#ff4f96', '#ffc2d6', '#ffe1ec']],
    [[[540, 540, 1], [430, 620], [350, 740], [180, 880, 1], [330, 880], [350, 930], [540, 800], [720, 640, 1]], INK.purple, ['#7d4cc4', '#a77bea', '#c3a2ee', '#5630a0']],
  ];
  for (const [points, ink, hues] of tail) {
    const path = smooth(points);
    p.shape(path, ink, 24);
    p.glitter(path, hues);
  }
  const head = star(690, 420, 310, 178, 5, -64, 54);
  p.shape(head, INK.yellow, 28);
  p.shade(INK.orange, [640, 420], [560, 760]);
  // Eyes shut with joy, a mouth wide open.
  p.shut(616, 372, 46, true);
  p.shut(780, 352, 46, true);
  p.cheek(556, 440, 38);
  p.cheek(846, 408, 38);
  const mouth = smooth([[620, 436, 1], [710, 442], [796, 416, 1], [790, 500], [724, 560], [650, 530]]);
  p.shape(mouth, INK.line, 18);
  p.tint(oval(724, 550, 60, 44, -8), INK.red, mouth);
  p.shape(smooth([[640, 446], [710, 450], [778, 430], [768, 458], [712, 474], [652, 470]]), INK.white, 5);
  p.gleam(smooth([[770, 216], [806, 180], [816, 200], [808, 250], [784, 290], [764, 270]]));
  p.bits([[210, 200, 46, INK.white], [760, 850, 48, INK.sky], [900, 720, 20, INK.pink, 'dot'], [90, 770, 22, INK.yellow, 'dot'], [420, 130, 18, INK.yellow, 'dot']]);
}

/** She goes on chewing. */
function saucer(p) {
  const { INK } = p;
  // The light.
  p.shape(poly([[380, 400], [620, 400], [860, 960], [140, 960]], 20), INK.yellow, 22);
  p.tint(poly([[440, 380], [560, 380], [660, 1000], [340, 1000]]), INK.cream);
  p.shade(INK.orange, [500, 700], [500, 1100], { most: 0.7 });
  // Glass and driver.
  p.shape(smooth([[310, 280], [320, 130], [420, 40], [500, 24], [580, 40], [680, 130], [690, 280]]), INK.sky, 26);
  p.shape(smooth([[410, 300], [380, 190], [420, 120], [500, 100], [580, 120], [620, 190], [590, 300]]), INK.green, 20);
  p.dark(oval(446, 196, 32, 44, 24));
  p.dark(oval(554, 196, 32, 44, -24));
  p.gleam(oval(436, 178, 11, 14));
  p.gleam(oval(544, 178, 11, 14));
  p.smile(500, 252, 30, 0.5, 13);
  p.gleam(smooth([[340, 210], [360, 130], [408, 84], [384, 150], [364, 230]]));
  // The saucer.
  p.shape(oval(500, 352, 430, 108), INK.pink, 28);
  p.shade(INK.purple, [500, 340], [500, 480]);
  p.shape(oval(500, 296, 256, 52), INK.rose, 18);
  for (const [x, y] of [[170, 352], [306, 398], [500, 416], [694, 398], [830, 352]]) p.shape(oval(x, y, 30, 25), INK.yellow, 14);
  // The cow.
  p.at(488, 706, -14, 1.180, () => {
    p.shape(band([[170, -40], [236, -90], [268, -20]], [30, 28, 26]), INK.white, 15);
    p.shape(oval(272, 6, 22, 32), INK.line, 6);
    for (const [x, y, k] of [[-104, 40, -14], [-46, 50, 4], [66, 50, -6], [130, 34, 16]]) {
      p.shape(band([[x, y], [x + k, y + 116]], [58, 52]), INK.white, 18);
      p.dark(oval(x + k, y + 116, 32, 20));
    }
    p.shape(oval(30, 88, 40, 32), INK.pink, 15);
    p.shape(oval(10, 0, 192, 100), INK.white, 24);
    p.dark(smooth([[-20, -92], [60, -96], [70, -40], [30, -6], [-24, -30]]));
    p.dark(smooth([[116, 6], [170, -30], [196, 20], [150, 70], [110, 60]]));
    // Her head.
    p.shape(band([[-220, -140], [-236, -176]], [30, 18]), INK.cream, 13);
    p.shape(band([[-130, -140], [-110, -176]], [30, 18]), INK.cream, 13);
    p.shape(smooth([[-240, -110], [-306, -130], [-310, -84], [-244, -70]]), INK.line, 10);
    p.shape(smooth([[-112, -110], [-50, -130], [-44, -84], [-106, -70]]), INK.white, 15);
    p.shape(smooth([[-240, -130], [-176, -156], [-112, -130], [-96, -40], [-120, 24], [-176, 40], [-232, 24], [-256, -40]]), INK.white, 22);
    p.dark(smooth([[-236, -120], [-190, -142], [-184, -90], [-216, -56], [-244, -70]]));
    p.shape(smooth([[-262, -14], [-176, -40], [-92, -14], [-90, 40], [-176, 66], [-264, 40]]), INK.pink, 18);
    p.dark(oval(-206, 6, 10, 14));
    p.dark(oval(-146, 6, 10, 14));
    p.stroke([[-216, 38], [-176, 48], [-140, 36]], 10, 0.4);
    p.shape(oval(-210, -84, 18, 21), INK.white, 7);
    p.dark(oval(-206, -80, 10, 12));
    p.shape(oval(-142, -84, 18, 21), INK.white, 9);
    p.dark(oval(-138, -80, 10, 12));
  });
}

/** Somebody planted something on him, and he waters it. */
function robot(p) {
  const { INK } = p;
  // The key in his back.
  p.shape(box(770, 560, 90, 34, 8), INK.grey, 18);
  p.shape(join(oval(898, 532, 50, 46), oval(898, 622, 50, 46)), INK.yellow, 20);
  p.dark(oval(898, 532, 18));
  p.dark(oval(898, 622, 18));
  // Legs.
  for (const x of [370, 610]) {
    p.shape(box(x - 34, 790, 84, 110, 4), INK.grey, 20);
    p.dark(box(x - 30, 836, 76, 13));
    p.shape(smooth([[x - 86, 968, 1], [x - 80, 900], [x - 10, 876], [x + 70, 900], [x + 82, 968, 1]]), INK.red, 22);
  }
  // Arms: one on a spring.
  p.shape(band([[250, 590], [150, 620], [110, 720]], [66, 60, 56]), INK.grey, 20);
  p.shape(smooth([[70, 700, 1], [150, 700, 1], [178, 780], [140, 830, 1], [134, 770], [90, 770], [82, 830, 1], [44, 780]]), INK.red, 20);
  // Body.
  p.shape(box(236, 510, 530, 300, 34), INK.sky, 28);
  p.shade(INK.blue, [500, 600], [800, 860], { most: 0.72 });
  p.shape(box(306, 570, 210, 170, 18), INK.cream, 18);
  const dial = new Path2D();
  dial.arc(411, 706, 82, Math.PI, 0);
  dial.closePath();
  p.shape(dial, INK.white, 13);
  p.stroke([[411, 700], [458, 654]], 15, 0.5);
  p.over(oval(411, 702, 14), INK.red);
  p.shape(smooth([[640, 740, 1], [566, 660], [580, 606], [620, 602], [640, 628, 1], [660, 602], [702, 606], [714, 660]]), INK.red, 18);
  for (const [x, y] of [[268, 540], [734, 540], [268, 780], [734, 780]]) p.dark(oval(x, y, 11));
  // Head.
  p.shape(box(440, 460, 120, 70, 4), INK.grey, 18);
  p.shape(box(164, 330, 60, 96, 14), INK.red, 20);
  p.shape(box(776, 330, 60, 96, 14), INK.red, 20);
  p.shape(box(208, 252, 584, 232, 44), INK.sky, 28);
  p.shade(INK.blue, [500, 360], [840, 540], { most: 0.72 });
  p.eye(374, 356, 66, { look: [0.4, -0.7], tall: 1, ink: INK.yellow });
  p.eye(626, 356, 66, { look: [-0.4, -0.7], tall: 1, ink: INK.yellow });
  p.shape(box(440, 414, 120, 42, 10), INK.white, 14);
  for (const x of [470, 500, 530]) p.dark(box(x - 4, 414, 8, 42));
  p.gleam(smooth([[240, 330], [252, 288], [330, 278], [280, 302], [262, 350]]));
  // What grows on his head.
  p.shape(smooth([[410, 254, 1], [440, 214], [500, 204], [566, 214], [596, 254, 1]]), INK.brown, 20);
  p.shape(band([[500, 214], [508, 160], [500, 120]], 30), INK.green, 14);
  p.shape(smooth([[506, 186, 1], [560, 140], [610, 160], [580, 196]]), INK.green, 14);
  for (let i = 0; i < 7; i++) p.at(500, 74, (i * 360) / 7, 1, () => p.shape(oval(0, -50, 27, 38), INK.white, 14));
  p.shape(oval(500, 74, 34), INK.yellow, 15);
  p.bits([[80, 520, 30], [920, 380, 36, INK.yellow]]);
}

export const space = { planet, rocket, moon, comet, saucer, robot };
