/**
 * Copyright 2026 Taeyoon Lee. All rights reserved.
 *
 * This source code is licensed under the MIT license found in the
 * LICENSE file in the root directory of this source tree.
 */

import type { Entry } from "@/features/JournalFeature";

/**
 * ### firstEntries
 *
 * Readable offline content for a new journal.
 */
export const firstEntries: readonly Entry[] = [
  {
    id: "sunset",
    title: "해가 머물다 간 자리",
    body: "방파제 끝에 앉아 돌아오는 배를 세었다. 한 척, 두 척. 부표 옆을 지날 때마다 뒤집힌 햇빛이 물 위로 쏟아졌다.\n\n해가 산 너머로 사라졌는데도 한참 동안 물은 밝았다. 돌아가는 길에 자꾸만 뒤를 돌아봤다.\n\n오늘은 조금 늦게 집에 가도 좋겠다고 생각했다.",
    savedAt: new Date(2026, 8, 21, 18, 40).getTime(),
    bookmarked: true,
  },
  {
    id: "woods",
    title: "비가 그친 뒤의 숲",
    body: "산책로에 들어서자 나무에서 한 번 더 비가 내렸다. 우산은 이미 가방 깊숙이 넣어 둔 뒤였다.\n\n발밑에서 젖은 흙냄새가 올라왔다. 평소라면 음악을 켰겠지만 오늘은 이어폰을 꺼내지 않았다.",
    savedAt: new Date(2026, 8, 18, 9).getTime(),
    bookmarked: false,
  },
  {
    id: "coast",
    title: "파도 소리를 담아 왔다",
    body: "기차를 기다리다 바닷가까지 걸었다. 파도 소리를 삼십 초쯤 녹음해 뒀다.\n\n집에 와서 들어 보니 파도보다 내 발자국 소리가 더 크게 들렸다. 그게 더 마음에 든다.",
    savedAt: new Date(2026, 8, 12, 14).getTime(),
    bookmarked: true,
  },
  {
    id: "night",
    title: "밤 기차의 창가에서",
    body: "불 꺼진 들판을 지나며 창문에 비친 내 얼굴을 보았다. 드문드문 집의 불빛이 얼굴을 가로질렀다.\n\n다음 역까지는 책을 덮고 창밖을 보기로 했다.",
    savedAt: new Date(2026, 8, 4, 22).getTime(),
    bookmarked: false,
  },
];
