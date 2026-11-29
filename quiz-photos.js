const quizPhotos = [
  [
    {
      "src": "photos/01-01.webp",
      "alt": "작은 배들이 물가에 나란히 매여 있어요.",
      "width": 465,
      "height": 540
    },
    {
      "src": "photos/01-02.webp",
      "alt": "바닷물이 빠지고 나서 물과 땅 사이에 넓은 진흙 바닥이 드러나요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/01-03.webp",
      "alt": "바닷물이 높아져 다리 아래쪽 길 주변을 덮고 있어요.",
      "width": 405,
      "height": 540
    },
    {
      "src": "photos/01-04.webp",
      "alt": "물이 멀리 물러나 배가 얕은 바닥 가까이에 남았어요.",
      "width": 639,
      "height": 482
    },
    {
      "src": "photos/01-05.webp",
      "alt": "모래사장 너머로 넓은 바다가 보여요.",
      "width": 720,
      "height": 540
    }
  ],
  [
    {
      "src": "photos/02-01.webp",
      "alt": "흙을 높게 올린 두 줄 사이, 그보다 낮게 이어진 길을 봐요.",
      "width": 640,
      "height": 480
    },
    {
      "src": "photos/02-02.webp",
      "alt": "잎 사이에서 땅 가까이 옆으로 길게 뻗는 고구마 줄기를 찾아봐요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/02-03.webp",
      "alt": "짧은 손잡이 끝에 굽은 쇠날이 달려 있어요.",
      "width": 500,
      "height": 500
    },
    {
      "src": "photos/02-04.webp",
      "alt": "흙에서 막 꺼낸 감자에 흙이 그대로 묻어 있어요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/02-05.webp",
      "alt": "사람들이 밭에서 다 자란 고구마를 거두고 있어요.",
      "width": 720,
      "height": 405
    }
  ],
  [
    null,
    {
      "src": "photos/03-02.webp",
      "alt": "산과 산 사이의 낮은 곳으로 바위 사이 물이 흘러요.",
      "width": 405,
      "height": 540
    },
    {
      "src": "photos/03-03.webp",
      "alt": "가늘고 푸른 풀잎에 작은 물방울이 줄지어 맺혀 있어요.",
      "width": 640,
      "height": 427
    },
    {
      "src": "photos/03-04.webp",
      "alt": "불을 피울 때 쓰려고 나무를 잘라 포개 두었어요.",
      "width": 639,
      "height": 485
    },
    {
      "src": "photos/03-05.webp",
      "alt": "물 위로 드러난 돌들이 맞은편까지 띄엄띄엄 이어져요.",
      "width": 405,
      "height": 540
    }
  ],
  [
    {
      "src": "photos/04-01.webp",
      "alt": "산 아래로 여러 층 건물과 집이 넓게 모여 있어요.",
      "width": 720,
      "height": 198
    },
    {
      "src": "photos/04-02.webp",
      "alt": "어른이 도시에서 일하러 가는 방법에는 자전거도 있어요.",
      "width": 330,
      "height": 230
    },
    {
      "src": "photos/04-03.webp",
      "alt": "가방을 멘 아이들이 학교에 가는 길을 함께 걸어요.",
      "width": 360,
      "height": 540
    },
    {
      "src": "photos/04-04.webp",
      "alt": "여러 자동차가 도시의 길 위에서 움직이고 있어요.",
      "width": 640,
      "height": 427
    },
    {
      "src": "photos/04-05.webp",
      "alt": "지하철 안에 사람들이 많아 빈자리가 거의 없어요.",
      "width": 720,
      "height": 540
    }
  ],
  [
    {
      "src": "photos/05-01.webp",
      "alt": "여러 가게가 길을 따라 늘어서 있어요.",
      "width": 720,
      "height": 540
    },
    {
      "src": "photos/05-02.webp",
      "alt": "물건을 늘어놓고 파는 사람을 봐요.",
      "width": 640,
      "height": 427
    },
    {
      "src": "photos/05-03.webp",
      "alt": "가운데 막대를 기준으로 두 접시가 매달린 무게 재는 도구예요.",
      "width": 330,
      "height": 309
    },
    {
      "src": "photos/05-04.webp",
      "alt": "가게에서 물건을 주머니 모양의 물건에 담아요.",
      "width": 720,
      "height": 480
    },
    null
  ],
  [
    null,
    {
      "src": "photos/06-02.webp",
      "alt": "전자 온도계에 사람 몸의 온도가 표시돼 있어요.",
      "width": 640,
      "height": 360
    },
    {
      "src": "photos/06-03.webp",
      "alt": "사람이 팔꿈치 안쪽으로 입과 코를 가리고 있어요.",
      "width": 540,
      "height": 540
    },
    null,
    null
  ],
  [
    null,
    {
      "src": "photos/07-02.webp",
      "alt": "동네 생활 안내를 하는 공공기관 건물이에요.",
      "width": 720,
      "height": 350
    },
    {
      "src": "photos/07-03.webp",
      "alt": "불을 끄고 구조를 돕는 시설의 건물이에요.",
      "width": 720,
      "height": 405
    },
    {
      "src": "photos/07-04.webp",
      "alt": "책들이 여러 줄의 책장에 정리돼 있어요.",
      "width": 405,
      "height": 540
    },
    null
  ],
  [
    {
      "src": "photos/08-01.webp",
      "alt": "도시의 여러 역을 오가는 전동 열차예요.",
      "width": 500,
      "height": 281
    },
    {
      "src": "photos/08-02.webp",
      "alt": "지하철이 지나가는 길과 역을 색과 선으로 표시했어요.",
      "width": 720,
      "height": 509
    },
    null,
    {
      "src": "photos/08-04.webp",
      "alt": "번호가 붙은 계단 입구로 들어가면 전동차를 타는 곳이 나와요.",
      "width": 304,
      "height": 540
    },
    null
  ],
  [
    {
      "src": "photos/09-01.webp",
      "alt": "온도계로 바깥 공기의 따뜻한 정도를 재고 있어요.",
      "width": 699,
      "height": 540
    },
    {
      "src": "photos/09-02.webp",
      "alt": "추운 날 풀밭 겉을 하얀 얼음 알갱이가 덮고 있어요.",
      "width": 330,
      "height": 220
    },
    null,
    {
      "src": "photos/09-04.webp",
      "alt": "물방울이 유리의 바깥쪽 겉면에 붙어 있어요.",
      "width": 720,
      "height": 540
    },
    null
  ],
  [
    {
      "src": "photos/10-01.webp",
      "alt": "심으면 새로운 식물이 자랄 수 있는 마른 콩이에요.",
      "width": 720,
      "height": 476
    },
    null,
    {
      "src": "photos/10-03.webp",
      "alt": "흙 속에 있던 식물의 아래쪽 가느다란 부분이 드러나요.",
      "width": 330,
      "height": 247
    },
    {
      "src": "photos/10-04.webp",
      "alt": "싹들이 자라며 잎을 받쳐 주는 부분이 점점 길어져요.",
      "width": 720,
      "height": 514
    },
    null
  ],
  [
    {
      "src": "photos/11-01.webp",
      "alt": "다람쥐가 먹을 것을 앞발로 잡고 입 가까이에 가져가요.",
      "width": 675,
      "height": 540
    },
    {
      "src": "photos/11-02.webp",
      "alt": "둥근 열매에 작은 모자 같은 덮개가 붙어 있어요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/11-03.webp",
      "alt": "다람쥐가 나중에 먹을 것을 흙에 묻어요.",
      "width": 653,
      "height": 540
    },
    {
      "src": "photos/11-04.webp",
      "alt": "다람쥐가 숨을 수 있는 땅속 구멍 가까이에 있어요.",
      "width": 330,
      "height": 247
    },
    {
      "src": "photos/11-05.webp",
      "alt": "나무에서 떨어진 잎들이 땅에 가득 쌓여 있어요.",
      "width": 720,
      "height": 480
    }
  ],
  [
    {
      "src": "photos/12-01.webp",
      "alt": "손끝을 물에 대면 닿는 느낌을 느낄 수 있어요.",
      "width": 720,
      "height": 405
    },
    null,
    {
      "src": "photos/12-03.webp",
      "alt": "사람이 이어폰으로 소리를 듣고 있어요.",
      "width": 720,
      "height": 479
    },
    null,
    null
  ],
  [
    null,
    {
      "src": "photos/13-02.webp",
      "alt": "사람이 물건을 싣고 자전거로 배달하러 가요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/13-03.webp",
      "alt": "자전거와 수리 도구를 놓고 고치는 곳이에요.",
      "width": 640,
      "height": 480
    },
    null,
    {
      "src": "photos/13-05.webp",
      "alt": "약을 준비하는 사람이 포장에 표시된 내용을 살펴요.",
      "width": 720,
      "height": 480
    }
  ],
  [
    null,
    null,
    {
      "src": "photos/14-03.webp",
      "alt": "여러 장독이 바깥의 한 자리에 모여 있어요.",
      "width": 720,
      "height": 405
    },
    {
      "src": "photos/14-04.webp",
      "alt": "사진 오른쪽에서 솥을 올려 둔 높다란 자리를 봐요.",
      "width": 720,
      "height": 540
    },
    null
  ],
  [
    {
      "src": "photos/15-01.webp",
      "alt": "사람들이 한복을 입고 우리 명절 행사를 즐겨요.",
      "width": 720,
      "height": 480
    },
    {
      "src": "photos/15-02.webp",
      "alt": "아이들이 어른 앞에서 몸을 숙여 새해 인사를 해요.",
      "width": 720,
      "height": 540
    },
    null,
    {
      "src": "photos/15-04.webp",
      "alt": "얇게 썬 떡을 넣어 끓인 국이 그릇에 담겨 있어요.",
      "width": 500,
      "height": 375
    },
    {
      "src": "photos/15-05.webp",
      "alt": "판 위에서 말을 옮기는 놀이에 쓰는 윷 네 개가 놓여 있어요.",
      "width": 720,
      "height": 480
    }
  ],
  [
    {
      "src": "photos/16-01.webp",
      "alt": "물을 쓰지 않을 때도 수도꼭지에서 물이 떨어지고 있어요.",
      "width": 720,
      "height": 479
    },
    null,
    {
      "src": "photos/16-03.webp",
      "alt": "쓰레기를 종류별로 나누어 담는 통이 놓여 있어요.",
      "width": 639,
      "height": 390
    },
    {
      "src": "photos/16-04.webp",
      "alt": "사람과 생물이 살아가는 물가에 쓰레기가 쌓여 있어요.",
      "width": 640,
      "height": 426
    },
    null
  ]
];

const firstLessonWordPhotos = {
  "조개껍데기": {
    "src": "photos/01-06.webp",
    "alt": "모래 위에 조개껍데기가 있어요.",
    "width": 500,
    "height": 365
  },
  "안내판": {
    "src": "photos/01-07.webp",
    "alt": "길과 장소를 알려 주는 안내판이에요.",
    "width": 429,
    "height": 540
  },
  "되돌아오다": {
    "src": "photos/01-08.svg",
    "alt": "BACK 글자와 왔던 방향으로 돌아가는 화살표가 있는 간판이에요.",
    "width": 720,
    "height": 480
  }
};

const secondLessonWordPhotos = {
  "한꺼번에": {
    "src": "photos/02-07.webp",
    "alt": "두 손으로 고구마 세 개를 동시에 들어 올려요.",
    "width": 480,
    "height": 640
  },
  "나누다": {
    "src": "photos/02-08.webp",
    "alt": "고구마 조각을 두 접시에 세 개씩 담았어요.",
    "width": 480,
    "height": 640
  }
};
