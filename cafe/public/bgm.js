// しゃろうさん本人のYouTube動画を、公式の埋め込みプレイヤーで流す。音源ファイルは置かない
const SONGS = [
  ["Yb-rLsCpBvI", "2:23 AM"], ["xxpg9_2on3I", "3:03 PM"], ["AW_C8lbPNAg", "10℃"], ["gkvz6l1W0g8", "You and Me"],
  ["dbVH6bUT2I8", "ローファイ少女は今日も寝不足"], ["HT6q8GqDHPA", "週末京都現実逃避"], ["9wsByyGJI14", "さみしいおばけと東京の月"],
  ["C_6SLgOZ3HY", "Cassette Tape Dream"], ["q-tTJlz79_c", "しゅわしゅわハニーレモン350ml"], ["CYzeUrG3p9o", "INFP"],
  ["_lF8lvEXwmc", "Anyone in 2025?"], ["HWsOivtPz-o", "superstar"],
];
const $ = (q) => document.querySelector(q), note = $("#bgmnote");
let player = null, ready = false, vol = 40, api = null, cur = "", state = -1;
export const playing = () => state === 1;
try { const v = parseInt(localStorage.getItem("cafe-bgm"), 10); if (v >= 0 && v <= 100) vol = v; } catch {}
$("#bgmvol").value = vol;
for (const [id, name] of [["", "流さない"], ...SONGS]) {
  const b = document.createElement("button"); b.textContent = name; b.dataset.id = id; b.onclick = () => change(id); $("#songs").append(b);
}
function mark() {
  for (const b of $("#songs").children) b.setAttribute("aria-pressed", b.dataset.id === cur);
  $("#now").textContent = cur ? SONGS.find((s) => s[0] === cur)[1] : "BGMを選ぶ";
}
mark();
const loadApi = () => (api ??= new Promise((ok, ng) => {
  window.onYouTubeIframeAPIReady = ok;
  const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api";
  s.onerror = () => { api = null; s.remove(); ng(); }; document.head.append(s);
}));
const next = () => change(SONGS[(SONGS.findIndex((s) => s[0] === cur) + 1) % SONGS.length][0]);
// 初めて使うときだけ、YouTubeにつなぐ前に同意をもらう
let agreed = false, wish = "";
try { agreed = localStorage.getItem("cafe-agree") === "2026-12-01"; } catch {}
$("#no").onclick = () => $("#agree").close();
$("#yes").onclick = () => { agreed = true; try { localStorage.setItem("cafe-agree", "2026-12-01"); } catch {} $("#agree").close(); change(wish); };
async function change(id) {
  if (id && !agreed) { wish = id; if (!$("#agree").open) $("#agree").showModal(); return; }
  cur = id; note.textContent = ""; mark();
  if (!id) { state = -1; if (ready) player.stopVideo(); $("#tv").hidden = true; return; }
  $("#tv").hidden = false; // 埋め込みの規約で、再生中のプレイヤーは隠さない
  try { await loadApi(); } catch { note.textContent = "YouTubeにつながりません"; return; }
  if (!cur) return;
  if (player) { if (ready) player.loadVideoById(cur); return; }
  player = new YT.Player("yt", {
    host: "https://www.youtube-nocookie.com", width: "100%", height: "200", videoId: id, playerVars: { autoplay: 1, playsinline: 1, rel: 0 },
    events: {
      onReady: () => { ready = true; player.setVolume(vol); if (!cur) player.stopVideo(); else if (cur !== id) player.loadVideoById(cur); else player.playVideo(); },
      onStateChange: (e) => { state = cur ? e.data : -1; if (cur && e.data === 0) next(); }, // 終わったら次の曲
      onError: () => { note.textContent = "この曲は再生できませんでした。別の曲を選んでください"; },
    },
  });
}
$("#bgmvol").oninput = (e) => { vol = +e.target.value; if (ready) player.setVolume(vol); try { localStorage.setItem("cafe-bgm", vol); } catch {} };
