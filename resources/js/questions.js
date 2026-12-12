window.GAME_CONFIG = {
  startingBlocks: 10,
  players: [
    { id: 0, name: "بازیکن ۱", color: "#FF4D5E" },
    { id: 1, name: "بازیکن ۲", color: "#00C8FF" }
  ]
};

window.SHAPES = {
  square: {
    id: "square",
    labelFa: "مربع",
    svg: `<svg viewBox="0 0 200 130" aria-hidden="true">
      <rect x="60" y="25" width="80" height="80" rx="2" />
    </svg>`
  },
  rectangle: {
    id: "rectangle",
    labelFa: "مستطیل",
    svg: `<svg viewBox="0 0 200 130" aria-hidden="true">
      <rect x="24" y="34" width="152" height="62" rx="2" />
    </svg>`
  },
  rhombus: {
    id: "rhombus",
    labelFa: "لوزی",
    svg: `<svg viewBox="0 0 200 130" aria-hidden="true">
      <polygon points="100,23 174,65 100,107 26,65" />
    </svg>`
  },
  trapezoid: {
    id: "trapezoid",
    labelFa: "ذوزنقه",
    svg: `<svg viewBox="0 0 200 130" aria-hidden="true">
      <polygon points="56,28 144,28 176,102 24,102" />
    </svg>`
  }
};

window.QUESTIONS = [
  {
    id: 1,
    text: "لوزی اگر دارای زاویه قائمه باشد، چه شکلی می‌شود؟",
    answer: "square",
    points: 5
  },
  {
    id: 2,
    text: "لوزی اگر قطرها با هم مساوی باشند، چه شکلی می‌شود؟",
    answer: "square",
    points: 5
  },
  {
    id: 3,
    text: "متوازی‌الاضلاع اگر قطرها بر هم عمود باشند، چه شکلی می‌شود؟",
    answer: "rhombus",
    points: 5
  },
  {
    id: 4,
    text: "متوازی‌الاضلاع اگر یک زاویه قائمه داشته باشد، چه شکلی می‌شود؟",
    answer: "rectangle",
    points: 4
  },
  {
    id: 5,
    text: "متوازی‌الاضلاع اگر یک زاویه قائمه و چهار ضلع برابر داشته باشد، چه شکلی می‌شود؟",
    answer: "square",
    points: 4
  },
  {
    id: 6,
    text: "متوازی‌الاضلاع اگر قطرها با هم مساوی باشند، چه شکلی می‌شود؟",
    answer: "rectangle",
    points: 3
  },
  {
    id: 7,
    text: "متوازی‌الاضلاع اگر قطرها بر هم عمود و با هم مساوی باشند، چه شکلی می‌شود؟",
    answer: "square",
    points: 4
  },
  {
    id: 8,
    text: "مستطیل اگر ضلع‌های آن با هم برابر باشند، چه شکلی می‌شود؟",
    answer: "square",
    points: 3
  }
];