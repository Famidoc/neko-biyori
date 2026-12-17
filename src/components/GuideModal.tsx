import React from 'react';
import { Camera, Cloud, HandHeart, HelpCircle, Sparkles, Users } from 'lucide-react';
import { ModalDialog } from './ModalDialog';

interface GuideModalProps {
  open: boolean;
  onClose: () => void;
  showSetupHouseCta?: boolean;
  onOpenHouseSetup?: () => void;
}

export const GuideModal: React.FC<GuideModalProps> = ({
  open,
  onClose,
  showSetupHouseCta = false,
  onOpenHouseSetup,
}) => {
  return (
    <ModalDialog
      open={open}
      onClose={onClose}
      maxWidthClass="max-w-2xl"
      title="使用說明・玩法介紹與隱藏彩蛋指南"
      subtitle="《寵貓的日子》是一款零壓力的療癒小屋——這裡藏了許多等待你發現的溫馨細節"
    >
      <div className="space-y-4 text-xs leading-relaxed text-[#5C4433] sm:text-sm">
        <section className="rounded-2xl border border-[#EADBC8] bg-white/90 p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#9C5722]">
            <HandHeart className="h-4 w-4 text-[#D97B34]" />
            <h3>1. 分區嚕貓手感與信任解鎖</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-[#6B5340]">
            <li>
              <strong>頭頂＆下巴</strong>：貓咪最喜歡的地方！摸下去會立刻發出呼嚕震動與愛心粒子。
            </li>
            <li>
              <strong>背部</strong>：溫柔順毛，穩定提升心情與親密度。
            </li>
            <li>
              <strong>肚子彩蛋</strong>：親密度未滿 <strong>Lv.3</strong> 時摸肚子會出現可愛的「飛機耳抗議」；升到{' '}
              <strong>Lv.3 敞開心扉</strong> 後，牠會完全信任你，翻肚讓你盡情吸貓！
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[#EADBC8] bg-white/90 p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#9C5722]">
            <Sparkles className="h-4 w-4 text-[#D97B34]" />
            <h3>2. 七種米克斯花色的專屬小彩蛋</h3>
          </div>
          <div className="grid gap-1.5 text-xs text-[#6B5340] sm:grid-cols-2">
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🐅 <strong>虎斑貓</strong>：親人小太陽，嚕貓好感加成、呼嚕最響亮。
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🍊 <strong>橘貓</strong>：連吃高級零食會變成「圓滾滾大橘」體型彩蛋！
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🌸 <strong>三花貓</strong>：達 Lv.3 後偶爾偷偷留下幸運草等秘密小禮物。
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🍂 <strong>玳瑁貓</strong>：古靈精怪，撒嬌語錄最豐富、偶爾反差傲嬌。
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🎩 <strong>賓士貓</strong>：精力充沛，玩逗貓棒有額外小魚乾與跑酷日記。
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2">
              🤍 <strong>純白貓</strong>：潔淨度高時在白天窗光下會散發柔焦日光光暈。
            </div>
            <div className="rounded-xl bg-[#FAF2E7]/85 px-3 py-2 sm:col-span-2">
              🖤 <strong>純黑貓</strong>：黃昏與深夜互動加分；<strong>深夜按上方小燈關燈</strong>後，黑暗中會露出兩顆閃亮大眼！
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-[#EADBC8] bg-white/90 p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#9C5722]">
            <Camera className="h-4 w-4 text-[#D97B34]" />
            <h3>3. 小屋佈置、光影音樂與拍立得</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-[#6B5340]">
            <li>
              <strong>自由擺設傢俱</strong>：在房間裡<strong>長按或直接拖曳</strong>紙箱、貓抓板、坐墊、毛線籃或窗台盆栽，就能換位置！點一下貓咪還會跑過去互動（買了紙箱有時會鑽進去探頭）。
            </li>
            <li>
              <strong>四時段光影＋四種微天氣＋療癒音景</strong>：上方可切換「清晨／午後／黃昏／深夜」、「晴朗／細雨／落櫻／流螢」，還有日式八音盒與窗邊雨聲白噪音陪伴工作讀書。
            </li>
            <li>
              <strong>實景拍立得</strong>：相機鍵會把當下的房間光影、天氣、穿搭與所有同框貓咪（包含串門子來作客的貓！）洗成復古白邊拍立得，可下載保存。
            </li>
          </ul>
        </section>

        <section className="rounded-2xl border border-[#EADBC8] bg-white/90 p-4 space-y-2">
          <div className="flex items-center gap-2 font-bold text-[#9C5722]">
            <Users className="h-4 w-4 text-[#D97B34]" />
            <h3>4. 貓友串門子＆跨裝置雲端同步</h3>
          </div>
          <ul className="list-disc space-y-1 pl-5 text-xs text-[#6B5340]">
            <li>
              領養貓咪並登入 Google（<Cloud className="inline h-3.5 w-3.5 text-[#5A8F5E]" />）後，點上方{' '}
              <Users className="inline h-3.5 w-3.5 text-[#D97B34]" /> 進入「💌 我的門牌與邀請」設定專屬自訂{' '}
              <code>NEKO-XXXX</code> 門牌碼並儲存，分享短網址 QR Code 或逛鄰居廣場，去朋友家摸貓留祝福還能拿伴手禮小魚乾，貓友與屋主也能從訪客簿一鍵回訪你的小屋！
            </li>
            <li>
              點上方 <Cloud className="inline h-3.5 w-3.5 text-[#5A8F5E]" /> 登入 Google 帳號即可讓手機與電腦進度即時互通，並啟用即時來訪貓咪與雲端訪客簿。
            </li>
          </ul>
        </section>

        <section
          aria-label="常見小問答"
          className="rounded-2xl border border-[#EADBC8] bg-[#FAF2E7]/85 p-4 space-y-2"
        >
          <div className="flex items-center gap-2 font-bold text-[#4A3728]">
            <HelpCircle className="h-4 w-4 text-[#D97B34]" />
            <h3>常見小問答</h3>
          </div>
          <div className="space-y-2 text-xs text-[#5C4433]">
            <details name="guide-faq" className="rounded-xl border border-[#EADBC8] bg-white/90 px-3 py-2">
              <summary className="cursor-pointer font-bold text-[#4A3728]">
                好幾天沒開遊戲，貓咪會生病或離開嗎？
              </summary>
              <p className="mt-1.5 text-[#7B624F]">
                完全不會！這裡採用零壓力療癒制，絕不生病、不離家、不扣總進度。久沒打開最多只會肚子餓、躲進紙箱探頭或小生悶氣，摸摸牠或餵顆乾乾馬上就開心了。
              </p>
            </details>
            <details name="guide-faq" className="rounded-xl border border-[#EADBC8] bg-white/90 px-3 py-2">
              <summary className="cursor-pointer font-bold text-[#4A3728]">
                從 LINE / FB / IG 點開沒辦法 Google 登入或加入主畫面？
              </summary>
              <p className="mt-1.5 text-[#7B624F]">
                因為通訊軟體內建瀏覽器會被 Google 安全性政策擋下登入彈窗，也無法安裝 PWA。只要點畫面右上角「⋯」改用 Safari 或 Chrome 開啟，就能正常同步與加入手機桌面囉！
              </p>
            </details>
            <details name="guide-faq" className="rounded-xl border border-[#EADBC8] bg-white/90 px-3 py-2">
              <summary className="cursor-pointer font-bold text-[#4A3728]">
                怎麼把《寵貓的日子》變成手機桌面 App（PWA）？
              </summary>
              <p className="mt-1.5 text-[#7B624F]">
                iPhone 請用 Safari 點底部「分享」→「加入主畫面」；Android 請用 Chrome 點右上角「⋮」→「加到主畫面 / 安裝應用程式」，之後就能全螢幕離線陪伴！
              </p>
            </details>
          </div>
        </section>

        {showSetupHouseCta && onOpenHouseSetup && (
          <section className="flex flex-col items-start justify-between gap-3 rounded-2xl border border-[#E6C399] bg-[#FFF8EB] p-4 sm:flex-row sm:items-center">
            <p className="text-xs font-bold leading-relaxed text-[#7D4B16]">
              💌 看完使用說明了嗎？建立你的自訂門牌碼，讓貓友可以一鍵回訪你的小屋！
            </p>
            <button
              type="button"
              onClick={onOpenHouseSetup}
              className="shrink-0 rounded-xl bg-[#D97B34] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#C36823]"
            >
              建立自訂門牌碼 →
            </button>
          </section>
        )}
      </div>
    </ModalDialog>
  );
};
