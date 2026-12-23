'use strict';
// 게임 전체에서 쓰는 숫자들
const CFG = {
  W: 640,            // 화면 가로 (검은 서약과 같은 크기로 그린 뒤 창에 맞게 키워요)
  H: 360,            // 화면 세로
  GROUND: 314,       // 땅 높이
  GRAV: 0.42,        // 중력
  ARENA_W: 1000,     // 보스방 가로 길이
  DEBUG: /[?&]debug/.test(location.search),   // 판정 상자 보기
  GOD: /[?&]god/.test(location.search),       // 시험용: 안 다침
  BOT: /[?&]bot/.test(location.search),       // 시험용: 자동 조종
  HPF: Number(new URLSearchParams(location.search).get('hp')) || 0, // 시험용: 보스 체력 비율
};
