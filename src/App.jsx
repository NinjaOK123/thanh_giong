import { useState, useEffect, useRef, useCallback, useReducer } from 'react'
import { Hammer, ShieldPlus, Wheat, Coins, Play, Pause, SkipForward, PauseCircle, PlayCircle, Music, UserCheck, Flame, BookOpen, Sword, Castle } from 'lucide-react'
import './App.css'

// =================== GAME CONSTANTS ===================
const GRID_W = 800;
const GRID_H = 600;
const CELL_SIZE = 40;
const PATH_Y = 320;
const BASE_X = 720;
const BASE_Y = 320;

const MUSIC_TRACKS = [
  { name: 'Bamboo Window', url: '/Bamboo_Beneath_the_Window.mp3' },
];

const LORE_TEXTS = [
  "Vào đời Hùng Vương thứ 6, ở một làng nọ có hai vợ chồng ông lão hiền lành, mang thai kì lạ sau khi ướm thử vết chân khổng lồ. Mười hai tháng sau sinh ra cậu bé khôi ngô đặt tên là Gióng. Nhưng lạ thay đứa trẻ lên ba vẫn cứ đặt đâu nằm đấy không biết cười nói.",
  "Bấy giờ có giặc Ân đến xâm phạm bờ cõi nước ta, đi đến đâu chúng cũng chém giết, đốt nhà. Nhà vua bèn truyền cho sứ giả đi khắp nơi tìm người tài kiệt xuất để cứu lấy non sông.",
  "Nghe tiếng loa, Gióng bỗng bật dậy cất tiếng: 'Mẹ ơi mời sứ giả vào đây!'. Cậu bé dõng dạc nói với sứ giả: 'Hãy tâu vua đúc ngựa sắt, áo giáp sắt, roi sắt, ta sẽ phá tan lũ giặc này!'",
  "Từ đó Gióng lớn nhanh như thổi, cơm ăn bao nhiêu cũng hết, áo vừa mặc đã đứt chỉ rách vải. Dân làng quanh vùng hồ hởi cùng nhau góp gạo nếp, dâng cà muối để nuôi Gióng lớn.",
  "Lúc giặc Ân đến chân núi Trâu, cũng là lúc ngựa sắt, roi sắt, áo sắt vừa đúc xong. Gióng vươn vai biến thành tráng sĩ lực lưỡng, nhảy lên lưng ngựa thét ra lửa xông vào hàng vạn quân thù!",
  "Vũ khí gãy, Gióng nhổ cả những bụi tre đằng ngà ven đường quật nát tàn bộ quân thù. Nhớ công sinh thành, chàng dập đầu lạy về hướng quê nhà rồi bay về trời, để lại huyền thoại Phù Đổng Thiên Vương!"
];

const TOWERS = {
  rice_field: { costIron: 0, costManpower: 1, range: 0, damage: 0, cd: 0, icon: '🌾', color: '#f1c40f', name: 'Ruộng Lúa', desc: 'Sinh Lương Thực', dur: 1 },
  farmer: { costIron: 10, costManpower: 1, range: 120, damage: 15, cd: 60, icon: '👨‍🌾', color: '#d35400', name: 'Dân Binh', desc: 'Phóng Lao (15 Dame)', dur: 1 },
  catapult: { costIron: 40, costManpower: 1, range: 160, damage: 30, cd: 50, icon: '🪵', color: '#e67e22', name: 'Ném Đá', desc: 'Tầm xa (30 Dame)', dur: 1 },
  blacksmith: { costIron: 10, costManpower: 1, range: 0, damage: 0, cd: 0, icon: '⚒️', color: '#7f8c8d', name: 'Lò Rèn', desc: 'Đúc Xỉ Sắt dần dần', dur: 1 },
  bamboo: { costIron: 20, costManpower: 0, range: 30, damage: 20, cd: 30, icon: '🎍', color: '#27ae60', name: 'Bẫy Tre', desc: 'Sát thương dẫm, Chịu 4 lần', dur: 4 }
};

// =================== ECONOMY REDUCER ===================
const initialEco = {
  manpowerMax: 6,
  manpowerUsed: 0,
  food: 0,
  iron: 50,
  giongLevel: 1, 
  giongExp: 0,
  hasArmor: false,
  hasWhip: false,
  hasHorse: false,
};

function ecoReducer(state, action) {
  switch (action.type) {
    case 'HIRE_MANPOWER':
      if (state.food >= 50) {
        return { ...state, food: state.food - 50, manpowerMax: state.manpowerMax + 1 };
      }
      return state;
    case 'BUILD':
      if (state.manpowerUsed >= state.manpowerMax) return state;
      if (state.iron < action.payload.costIron) return state;
      return { 
        ...state, 
        iron: state.iron - action.payload.costIron, 
        manpowerUsed: state.manpowerUsed + action.payload.costManpower 
      };
    case 'REFUND':
      return { 
         ...state, 
         iron: state.iron + Math.floor(action.payload.costIron / 2),
         manpowerUsed: Math.max(0, state.manpowerUsed - action.payload.costManpower)
      };
    case 'FARM_TICK':
      return { ...state, food: state.food + action.payload };
    case 'LOOT_IRON':
      return { ...state, iron: state.iron + action.payload };
    case 'FEED_GIONG':
      let reqFood = state.giongLevel * 50; 
      if (state.food >= 10 && state.giongLevel < 10) {
        let newExp = state.giongExp + 10;
        let newState = { ...state, food: state.food - 10 };
        if (newExp >= reqFood) {
           newState.giongLevel = state.giongLevel + 1;
           newState.giongExp = 0; 
        } else {
           newState.giongExp = newExp;
        }
        return newState;
      }
      return state;
    case 'FORGE_ARMOR':
      if (state.iron >= 50 && !state.hasArmor) return { ...state, iron: state.iron - 50, hasArmor: true };
      return state;
    case 'FORGE_WHIP':
      if (state.iron >= 100 && !state.hasWhip) return { ...state, iron: state.iron - 100, hasWhip: true };
      return state;
    case 'FORGE_HORSE':
      if (state.iron >= 150 && !state.hasHorse) return { ...state, iron: state.iron - 150, hasHorse: true };
      return state;
    default: return state;
  }
}

// =================== MAIN COMPONENT ===================
export default function App() {
  const [eco, dispatchEco] = useReducer(ecoReducer, initialEco);
  const [activeTool, setActiveTool] = useState(null);
  const [mousePos, setMousePos] = useState({ x: -100, y: -100 });
  const [sysMsg, setSysMsg] = useState(null);

  const showToast = (msg) => {
    setSysMsg(msg);
    setTimeout(() => setSysMsg(null), 2500);
  };
  
  const [baseHp, setBaseHp] = useState(100);
  const [gameState, setGameState] = useState('START_SCREEN'); 
  const [waveState, setWaveState] = useState('LORE'); 
  const [waveIndex, setWaveIndex] = useState(1);
  const [prepTime, setPrepTime] = useState(0);
  
  const [trackIndex, setTrackIndex] = useState(0);
  const [isMusicPlaying, setIsMusicPlaying] = useState(false);
  const audioRef = useRef(null);
  const feedIntervalRef = useRef(null);

  // LONG PRESS FEEDING
  const startFeeding = (e) => {
    // Prevent mobile text selection/scroll when long pressing
    if (e && e.type === 'touchstart') e.preventDefault(); 
    
    // First immediate tick
    dispatchEco({ type: 'FEED_GIONG' });
    engineRef.current.particles.push({ id: Math.random(), type: 'GIONG_GLOW', x: BASE_X, y: BASE_Y, life: 30 });
    
    // Auto-tick loop
    if (feedIntervalRef.current) clearInterval(feedIntervalRef.current);
    feedIntervalRef.current = setInterval(() => {
      dispatchEco({ type: 'FEED_GIONG' });
      engineRef.current.particles.push({ id: Math.random(), type: 'GIONG_GLOW', x: BASE_X + (Math.random()*20-10), y: BASE_Y + (Math.random()*20-10), life: 30 });
    }, 120); 
  };

  const stopFeeding = () => {
    if (feedIntervalRef.current) {
      clearInterval(feedIntervalRef.current);
      feedIntervalRef.current = null;
    }
  };

  const engineRef = useRef({
    frames: 0,
    enemies: [],
    towers: [],
    bullets: [],
    particles: [], 
    enemiesToSpawn: 0,
    lastEnemySpawn: 0,
    lastFarmTick: 0,
    ecoState: initialEco,
    waveState: 'LORE',
    waveIndex: 1,
    baseHp: 100,
    pauseEngine: false
  });

  const [renderTrigger, setRenderTrigger] = useState(0);
  const requestRef = useRef();

  useEffect(() => { engineRef.current.ecoState = eco; }, [eco]);
  useEffect(() => { engineRef.current.waveState = waveState; }, [waveState]);
  useEffect(() => { engineRef.current.waveIndex = waveIndex; }, [waveIndex]);
  useEffect(() => { engineRef.current.baseHp = baseHp; }, [baseHp]);
  useEffect(() => { engineRef.current.pauseEngine = (gameState !== 'PLAYING'); }, [gameState]);

  useEffect(() => {
    const handleInteraction = () => {
      if (audioRef.current && audioRef.current.paused && !isMusicPlaying) {
        audioRef.current.volume = 0.3;
        audioRef.current.play().then(() => setIsMusicPlaying(true)).catch(e => console.log('Audio init'));
      }
    };
    window.addEventListener('click', handleInteraction, { once: true });
    return () => window.removeEventListener('click', handleInteraction);
  }, []);

  useEffect(() => {
    if (isMusicPlaying && audioRef.current) {
      audioRef.current.play().catch(e => console.log(e));
    }
  }, [trackIndex, isMusicPlaying]);

  const gameLoop = useCallback(() => {
    let eng = engineRef.current;
    
    if (eng.baseHp <= 0 && gameState !== 'LOSE') {
      setGameState('LOSE');
      return;
    }
    
    if (eng.ecoState.giongLevel === 10 && eng.ecoState.hasArmor && eng.ecoState.hasWhip && eng.ecoState.hasHorse && gameState !== 'WIPING' && gameState !== 'WIN') {
      // TRIGGER LEVEL 10 WIPE ANIMATION STATE
      setGameState('WIPING');
      eng.pauseEngine = true;
      setTimeout(() => setGameState('WIN'), 4000); 
      return;
    }

    if (eng.pauseEngine) {
      requestRef.current = requestAnimationFrame(gameLoop);
      return;
    }

    eng.frames++;

    if (eng.waveState === 'SPAWNING') {
      if (eng.enemiesToSpawn > 0) {
        let spawnRate = Math.max(40, 120 - (eng.waveIndex * 15));
        if (eng.frames - eng.lastEnemySpawn > spawnRate) {
          eng.enemies.push({
            id: Math.random(),
            x: -20,
            y: PATH_Y + (Math.random() * 30 - 15),
            hp: 30 + (eng.waveIndex * 20),
            maxHp: 30 + (eng.waveIndex * 20),
            speed: 1.2 + (eng.waveIndex * 0.1)
          });
          eng.enemiesToSpawn--;
          eng.lastEnemySpawn = eng.frames;
        }
      } else if (eng.enemies.length === 0) {
        setWaveState('LORE');
        setWaveIndex(prev => prev + 1);
      }
    }

    for (let i = eng.enemies.length - 1; i >= 0; i--) {
      let e = eng.enemies[i];
      e.x += e.speed;
      if (e.x > BASE_X) {
        let dmgToVillage = eng.ecoState.hasArmor ? 5 : 15; // BUFF ÁO GIÁP
        setBaseHp(prev => prev - dmgToVillage);
        eng.enemies.splice(i, 1);
      }
    }

    let farmTickRate = eng.ecoState.hasHorse ? 30 : 60; // BUFF NGỰA SẮT
    if (eng.frames - eng.lastFarmTick > farmTickRate) {
      let riceFields = eng.towers.filter(t => t.type === 'rice_field').length;
      if (riceFields > 0) {
        dispatchEco({ type: 'FARM_TICK', payload: riceFields * 2 });
        eng.towers.filter(t=>t.type === 'rice_field').forEach(r => {
          eng.particles.push({ id: Math.random(), type: 'FOOD_FLY', x: r.x, y: r.y - 10, life: 40 });
        });
      }
      let blacksmiths = eng.towers.filter(t => t.type === 'blacksmith').length;
      if (blacksmiths > 0) {
        dispatchEco({ type: 'LOOT_IRON', payload: blacksmiths * 2 });
        eng.towers.filter(t=>t.type === 'blacksmith').forEach(b => {
          eng.particles.push({ id: Math.random(), type: 'IRON_DROP', x: b.x, y: b.y - 10, val: '+2 ⚒️', life: 40 });
        });
      }

      eng.lastFarmTick = eng.frames;
    }

    for (let i = eng.towers.length - 1; i >= 0; i--) {
      let t = eng.towers[i];
      if (t.type === 'rice_field' || t.type === 'blacksmith') continue;

      if (t.cdCounter > 0) t.cdCounter--;

      // Bẫy Tre AoE Contact Damage
      if (t.type === 'bamboo') {
        let targets = eng.enemies.filter(e => Math.hypot(e.x - t.x, e.y - t.y) <= t.typeDef.range);
        if (targets.length > 0 && t.cdCounter <= 0) {
           targets.forEach(e => {
              e.hp -= t.typeDef.damage;
              eng.particles.push({ id: Math.random(), type: 'BAMBOO_HIT', x: e.x, y: e.y, life: 20 });
           });
           t.durability--;
           t.cdCounter = t.typeDef.cd;
           
           if (t.durability <= 0) {
              eng.particles.push({ id: Math.random(), type: 'BAMBOO_BREAK', x: t.x, y: t.y, life: 30 });
              // Dispatch refund to return manpower automatically? No, broken traps don't refund manpower, they died. 
              // Wait, manpower is people. Bamboo trap takes 1 manpower? Maybe it takes no manpower.
              // Let's manually trigger Dân Phu return since Dân Phu goes home after trap breaks
              dispatchEco({ type: 'REFUND', payload: { costIron: 0, costManpower: t.typeDef.costManpower } });
              eng.towers.splice(i, 1);
           }
        }
      } 
      else {
        // Tốc bắn của Tháp tăng tốc theo Level Gióng (Tối đa 50%)
        let currentCD = t.typeDef.cd;
        currentCD = Math.max(10, currentCD * (1 - eng.ecoState.giongLevel * 0.05)); 
        
        if (t.cdCounter <= 0) {
          let target = eng.enemies.find(e => Math.hypot(e.x - t.x, e.y - t.y) <= t.typeDef.range);
          if (target) {
            eng.bullets.push({
              id: Math.random(), x: t.x, y: t.y, targetId: target.id, 
              damage: t.typeDef.damage, speed: 8
            });
            t.cdCounter = currentCD;
          }
        }
      }
    }

    if (eng.ecoState.giongLevel >= 5) {
      let giatWhipRate = eng.ecoState.hasWhip ? 60 : 120; // BUFF ROI SẮT
      if (eng.frames % giatWhipRate === 0 && eng.enemies.length > 0) {
        let tgt = eng.enemies[Math.floor(Math.random() * eng.enemies.length)];
        let extraDam = eng.ecoState.hasWhip ? 150 : 50; 
        eng.bullets.push({ id: Math.random(), x: BASE_X, y: BASE_Y, targetId: tgt.id, damage: extraDam, speed: 12, visual: eng.ecoState.hasWhip ? 'WHIP' : 'BAMBOO' });
      }
    }

    for (let i = eng.bullets.length - 1; i >= 0; i--) {
      let b = eng.bullets[i];
      let target = eng.enemies.find(e => e.id === b.targetId);
      
      if (!target) {
        eng.bullets.splice(i, 1);
        continue;
      }
      let dx = target.x - b.x;
      let dy = target.y - b.y;
      let dist = Math.hypot(dx, dy);

      if (dist < b.speed) {
        target.hp -= b.damage;
        eng.bullets.splice(i, 1);

        if (target.hp <= 0) {
          let dropAmt = Math.floor(Math.random() * 10) + 10;
          dispatchEco({ type: 'LOOT_IRON', payload: dropAmt });
          eng.particles.push({ id: Math.random(), type: 'IRON_DROP', x: target.x, y: target.y, val: `+${dropAmt} ⚒️`, life: 60 });
          eng.enemies = eng.enemies.filter(e => e.id !== target.id);
        }
      } else {
        b.x += (dx / dist) * b.speed;
        b.y += (dy / dist) * b.speed;
      }
    }

    for (let i = eng.particles.length - 1; i >= 0; i--) {
      let p = eng.particles[i];
      p.life--;
      if (p.type === 'IRON_DROP') p.y -= 0.5;
      if (p.type === 'FOOD_FLY') p.y -= 1;
      if (p.type === 'BAMBOO_HIT') p.y -= 0.5;
      if (p.life <= 0) {
        eng.particles.splice(i, 1);
      }
    }

    setRenderTrigger(prev => prev + 1);
    requestRef.current = requestAnimationFrame(gameLoop);
  }, [gameState]);

  useEffect(() => {
    requestRef.current = requestAnimationFrame(gameLoop);
    return () => cancelAnimationFrame(requestRef.current);
  }, [gameLoop]);

  // === Interactions ===
  const startPrepWave = () => {
    setWaveState('PREP');
    let t = 15;
    setPrepTime(t);
    let iv = setInterval(() => {
      t--;
      setPrepTime(t);
      if (t <= 0) {
        clearInterval(iv);
        setWaveState('SPAWNING');
        engineRef.current.enemiesToSpawn = 5 + (waveIndex * 4);
      }
    }, 1000);
  };

  const handleShopClick = (typeKey) => {
    setActiveTool(typeKey === activeTool ? null : typeKey);
  };

  const handleMouseMove = (e) => {
    if (!activeTool || activeTool === 'shovel') return;
    const rect = e.currentTarget.getBoundingClientRect();
    let x = Math.floor((e.clientX - rect.left) / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;
    let y = Math.floor((e.clientY - rect.top) / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;
    setMousePos({ x, y });
  };

  const handleMapClick = (e) => {
    if (!activeTool || activeTool === 'shovel') return;
    const typeDef = TOWERS[activeTool];
    if (!typeDef) return;
    
    if (eco.iron < typeDef.costIron) { showToast("❌ Cần thêm Sắt để xây!"); setActiveTool(null); return; }
    if (eco.manpowerUsed + typeDef.costManpower > eco.manpowerMax) { showToast("❌ Hết Dân phụ việc! Hãy chiêu mộ thêm."); setActiveTool(null); return; }

    const rect = e.currentTarget.getBoundingClientRect();
    let x = Math.floor((e.clientX - rect.left) / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;
    let y = Math.floor((e.clientY - rect.top) / CELL_SIZE) * CELL_SIZE + CELL_SIZE / 2;

    // Rules for PATH: Bamboo MUST be on path. Others MUST NOT be on path.
    if (activeTool === 'bamboo') {
       if (Math.abs(y - PATH_Y) > 20) { showToast("❗ Bẫy Tre phải rải trên đường đất lớn!"); return; }
    } else {
       if (Math.abs(y - PATH_Y) < 40) { showToast("🚫 Không được xây chắn ngang đường chạy của Giặc!"); return; }
    }

    dispatchEco({ type: 'BUILD', payload: { costIron: typeDef.costIron, costManpower: typeDef.costManpower } });
    engineRef.current.towers.push({ id: Math.random(), x, y, type: activeTool, typeDef, cdCounter: 0, durability: typeDef.dur });
  };

  const handleTowerClick = (e, t) => {
    e.stopPropagation();
    if (activeTool === 'shovel') {
       dispatchEco({ type: 'REFUND', payload: t.typeDef });
       engineRef.current.towers = engineRef.current.towers.filter(tw => tw.id !== t.id);
    }
  };

  return (
    <div className="game-container">
      <audio ref={audioRef} loop src={MUSIC_TRACKS[trackIndex].url} />

      {/* CUSTOM TOAST NOTIFICATION */}
      {sysMsg && (
        <div style={{
          position: 'absolute', top: 20, left: '50%', transform: 'translateX(-50%)',
          background: 'rgba(192, 57, 43, 0.95)', color: '#fff', padding: '12px 24px',
          borderRadius: 8, zIndex: 9999, fontWeight: 'bold', border: '2px solid #e74c3c',
          boxShadow: '0 4px 15px rgba(0,0,0,0.6)', pointerEvents: 'none',
          backdropFilter: 'blur(4px)'
        }}>
          {sysMsg}
        </div>
      )}

      <div className="sidebar glass-panel">
        <h1 className="title-text" style={{ color: 'var(--accent-gold)', marginBottom: 15, fontSize: '1.5rem', textAlign: 'center' }}>LÀNG PHÙ ĐỔNG</h1>
        
        {/* ECONOMY DASHBOARD */}
        <div className="resource-board glass-panel" style={{ background: 'rgba(0,0,0,0.4)', borderColor: 'var(--accent-gold)' }}>
          <h3 style={{ fontSize: '12px', color: '#ccc', marginBottom: 10, letterSpacing: '1px' }}>KHO QUỐC GIA</h3>
          
          <div className="resource-item" style={{ color: 'var(--text-main)', display:'flex', justifyContent:'space-between' }}>
            <span><UserCheck size={16} color="#3498db" /> {eco.manpowerMax - eco.manpowerUsed}/{eco.manpowerMax} Dân</span>
            <button className="btn" style={{ padding: '2px 8px', fontSize: '10px' }} 
              disabled={eco.food < 50} onClick={() => dispatchEco({ type: 'HIRE_MANPOWER' })}>
              + Dân (50🌽)
            </button>
          </div>
          <div className="resource-item" style={{ color: '#f1c40f' }}>
            <Wheat size={16} /> Lúa Gạo: {eco.food} Mâm
          </div>
          <div className="resource-item" style={{ color: 'var(--iron-color)' }}>
            <Hammer size={16} /> Quặng: {eco.iron} Xỉ Sắt
          </div>
        </div>

        {/* GIONG GROWTH CONTROLLER - DI CHUYỂN LÊN ĐÂY */}
        <div className="giong-panel glass-panel" style={{ background: 'linear-gradient(to top, rgba(201, 54, 54, 0.4), transparent)', marginBottom: 15 }}>
           <h3 style={{ fontSize: '12px', color: '#f1c40f', marginBottom: 5, letterSpacing: '1px' }}><Flame size={14}/> {eco.giongLevel===10 ? 'THÁNH GIÓNG (MAX)' : `NUÔI GIÓNG (LV ${eco.giongLevel}/10)`}</h3>
           <p style={{ fontSize: '10px', color: '#2ecc71', margin: '0 0 10px 0', fontStyle: 'italic' }}>Thuộc tính Nhất Thể: +{eco.giongLevel * 5}% Tốc Độ Đánh !</p>
           
           <div className="giong-req" style={{ marginBottom: 10 }}>
              <span style={{ fontSize:'12px', display:'flex', justifyContent:'space-between' }}>
                 Cơm Ăn: {eco.giongExp} / {eco.giongLevel * 50}
                 <button className="btn" style={{ padding: '0px 8px', fontSize: '10px', userSelect: 'none' }} 
                     disabled={eco.food < 10 || eco.giongLevel === 10} 
                     onMouseDown={startFeeding} onMouseUp={stopFeeding} onMouseLeave={stopFeeding}
                     onTouchStart={startFeeding} onTouchEnd={stopFeeding}>
                     Đè / Bón 10 🌾
                 </button>
              </span>
              <div style={{ width: '100%', height: 4, background: '#000', borderRadius: 2, marginTop: 5 }}>
                 <div style={{ height: '100%', background: '#f1c40f', width: `${Math.min(100, (eco.giongExp / (eco.giongLevel * 50)) * 100)}%` }} />
              </div>
           </div>

           <div style={{ display: 'flex', flexDirection: 'column', gap: 5 }}>
              <button className="btn" style={{ padding: '6px 5px', fontSize: '11px', background: eco.hasArmor ? '#2ecc71' : '#7f8c8d' }} 
                 disabled={eco.iron < 50 || eco.hasArmor} onClick={() => dispatchEco({ type: 'FORGE_ARMOR' })}>
                 {eco.hasArmor ? '✅ Giáp Sắt (Nhà Siêu Bền)' : 'Chế Áo Giáp (-50 ⚒)'}
              </button>
              <button className="btn" style={{ padding: '6px 5px', fontSize: '11px', background: eco.hasWhip ? '#2ecc71' : '#7f8c8d' }} 
                 disabled={eco.iron < 100 || eco.hasWhip} onClick={() => dispatchEco({ type: 'FORGE_WHIP' })}>
                 {eco.hasWhip ? '✅ Roi Sắt (Tốc bắn Gióng x2)' : 'Chế Roi Sắt (-100 ⚒)'}
              </button>
              <button className="btn" style={{ padding: '6px 5px', fontSize: '11px', background: eco.hasHorse ? '#2ecc71' : '#7f8c8d' }} 
                 disabled={eco.iron < 150 || eco.hasHorse} onClick={() => dispatchEco({ type: 'FORGE_HORSE' })}>
                 {eco.hasHorse ? '✅ Ngựa Sắt (Sản xuất x2)' : 'Đúc Ngựa Sắt (-150 ⚒)'}
              </button>
           </div>
        </div>

        {/* SHOP */}
        <h3 style={{ fontSize: '12px', color: '#ccc', marginBottom: 5, letterSpacing: '1px' }}>ĐIỀU PHỐI DÂN</h3>
        <div className="shop-items" style={{ gap: 5 }}>
          {Object.entries(TOWERS).map(([key, def]) => (
            <div 
              key={key}
              className={`shop-item glass-panel ${(eco.iron < def.costIron || eco.manpowerUsed + def.costManpower > eco.manpowerMax) ? 'locked' : ''} ${activeTool === key ? 'active-tool' : ''}`} 
              onClick={() => handleShopClick(key)}
              style={{ padding: 8, flexDirection: 'row', alignItems: 'center' }}
            >
              <div className="shop-item-icon" style={{ background: def.color, fontSize: '20px', width: 35, height: 35 }}>{def.icon}</div>
              <div className="shop-item-info">
                <h3 style={{ fontSize: '12px', margin:0 }}>{def.name}</h3>
                <p style={{ fontSize: '10px', margin:0 }}>Tốn: {def.costManpower}D | {def.costIron}⚒</p>
                <p style={{ color: '#aaa', fontSize: '9px', margin:0 }}>{def.desc}</p>
              </div>
            </div>
          ))}
          <div 
             className={`shop-item glass-panel ${activeTool === 'shovel' ? 'active-tool' : ''}`} 
             onClick={() => handleShopClick('shovel')}
             style={{ background: 'rgba(231, 76, 60, 0.2)', padding: 8, flexDirection: 'row', alignItems: 'center' }}
          >
             <div className="shop-item-icon" style={{ background: '#c0392b', fontSize: '20px', width:35, height:35 }}>⛏️</div>
             <div className="shop-item-info">
               <h3 style={{ fontSize: '12px', margin:0 }}>Thu Hồi / Phá</h3>
               <p style={{ fontSize: '10px', color: '#e74c3c', margin:0 }}>Gỡ tháp lấy lại Dân</p>
             </div>
          </div>
        </div>
        

      </div>

      {/* ================== MAIN BATTLEFIELD ================== */}
      <div className="battlefield environmental-bg">
        {waveState !== 'LORE' && gameState !== 'WIPING' && (
          <div className="wave-indicator">
             <h2>SÓNG ÂN {waveIndex}</h2>
             {waveState === 'PREP' && <h3 style={{ color: 'white' }}>Chuẩn bị: {prepTime}s</h3>}
             {waveState === 'SPAWNING' && <h3 style={{ color: '#e74c3c' }}>Giặc tràn vào ({engineRef.current.enemiesToSpawn})</h3>}
          </div>
        )}

        <div className="grid-map" onClick={handleMapClick} onMouseMove={handleMouseMove}>
          
          <div className="dirt-road" style={{ top: PATH_Y - 20, height: 40, width: '100%', position:'absolute', background: 'rgba(139, 69, 19, 0.4)', borderRadius: '20px' }}></div>

          <div 
            className={`main-base ${baseHp < 100 ? 'damage-flash' : ''} ${gameState === 'WIPING' ? 'giong-wipe-anim' : ''}`} 
            style={{ 
              left: BASE_X - 10, top: BASE_Y - 30, 
              width: 60 + (eco.giongLevel * 5),
              height: 60 + (eco.giongLevel * 5),
              transform: `translate(-50%, -50%)`,
              transition: 'all 0.5s',
              zIndex: 100
            }}
          >
             <span style={{ fontSize: `${40 + (eco.giongLevel * 4)}px`, filter: 'drop-shadow(0px 0px 10px yellow)' }}>
                {eco.giongLevel < 5 ? '👶🏻' : (eco.giongLevel < 10 ? '👦🏻' : '🏇🔥')}
             </span>
             {gameState !== 'WIPING' && (
               <div className="health-bar-container" style={{ top: -10, width: '100%', right: 0 }}>
                  <div className="health-bar-fill" style={{ width: `${Math.max(0, baseHp)}%` }}></div>
               </div>
             )}
          </div>

          {engineRef.current.towers.map(t => (
            <div key={t.id} onClick={(e) => handleTowerClick(e, t)} className="entity-base tower" style={{ left: t.x, top: t.y, backgroundColor: t.typeDef.color, fontSize: '18px', cursor: activeTool === 'shovel' ? 'pointer' : 'default', opacity: t.type === 'bamboo' ? (t.durability/t.typeDef.dur) : 1 }}>
              {t.typeDef.icon}
              {activeTool === 'shovel' && <span style={{ position: 'absolute', top: -10, right: -10, background:'red', borderRadius: '50%', padding: 2, fontSize: 10 }}>❌</span>}
            </div>
          ))}

          {activeTool && activeTool !== 'shovel' && TOWERS[activeTool] && (
            <div className={`entity-base ghost-tower ${activeTool==='bamboo' && Math.abs(mousePos.y-PATH_Y)>20 ? 'invalid-pos' : ''} ${activeTool!=='bamboo' && Math.abs(mousePos.y-PATH_Y)<40 ? 'invalid-pos' : ''}`} 
                 style={{ left: mousePos.x, top: mousePos.y, backgroundColor: TOWERS[activeTool].color, fontSize: '18px', opacity: 0.6, pointerEvents: 'none', zIndex: 999 }}>
               {TOWERS[activeTool].icon}
            </div>
          )}

          {engineRef.current.enemies.map(e => (
            <div key={e.id} className={`entity-base enemy ${gameState==='WIPING'?'fear-anim':''}`} style={{ left: e.x, top: e.y, fontSize: '16px' }}>
              👹
              <div className="health-bar-container"><div className="health-bar-fill" style={{ width: `${(Math.max(0, e.hp) / e.maxHp) * 100}%` }}></div></div>
            </div>
          ))}

          {engineRef.current.bullets.map(b => (
             <div key={b.id} className="bullet" style={{ 
               left: b.x, top: b.y, 
               width: b.visual === 'BAMBOO' ? 24 : (b.visual === 'WHIP' ? 40 : 8), 
               height: b.visual==='BAMBOO'? 6 : (b.visual==='WHIP'? 2 : 8), 
               background: b.visual==='BAMBOO'?'#27ae60' : (b.visual==='WHIP'?'#8e44ad':'#f1c40f'), 
               borderRadius: b.visual==='BAMBOO'?2 : (b.visual==='WHIP'? 0 : '50%'),
               boxShadow: b.visual==='WHIP'?'0 0 10px #8e44ad':''
             }} />
          ))}

          {engineRef.current.particles.map(p => {
             if (p.type === 'IRON_DROP') return <div key={p.id} className="drop" style={{ left: p.x, top: p.y, color: 'var(--iron-color)' }}>{p.val}</div>;
             if (p.type === 'FOOD_FLY') return <div key={p.id} className="drop" style={{ left: p.x, top: p.y, fontSize: '12px' }}>🌾+2</div>;
             if (p.type === 'BAMBOO_HIT') return <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, color: '#e74c3c', fontSize:'20px', animation: 'fadeOut 0.5s forwards' }}>💥</div>;
             if (p.type === 'BAMBOO_BREAK') return <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, color: '#27ae60', fontSize:'20px', animation: 'fadeOut 0.5s forwards' }}>🎋 Hỏng</div>;
             if (p.type === 'GIONG_GLOW') return <div key={p.id} style={{ position: 'absolute', left: p.x, top: p.y, transform: 'translate(-50%,-50%)', width: 200, height: 200, background: 'radial-gradient(circle, rgba(241,196,15,0.8) 0%, rgba(0,0,0,0) 70%)', zIndex: 0, animation: 'fadeOut 0.5s forwards' }} />;
             return null; 
          })}
        </div>
        
        {/* ================== OVERLAYS ================== */}
        {gameState === 'START_SCREEN' && (
           <div className="overlay" style={{ background: 'var(--bg-color)', zIndex: 999999, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center' }}>
             <h1 className="title-text" style={{ fontSize: '5rem', color: 'var(--accent-gold)', marginBottom: 40, textShadow: '0 0 30px rgba(241, 196, 15, 0.8)' }}>LÀNG PHÙ ĐỔNG</h1>
             <button className="btn" style={{ padding: '20px 60px', fontSize: '2rem' }} onClick={() => setGameState('VIDEO_INTRO')}>
               BẮT ĐẦU CHƠI
             </button>
           </div>
        )}

        {gameState === 'VIDEO_INTRO' && (
           <div className="overlay" style={{ background: 'black', zIndex: 999998, display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
             <video 
               autoPlay 
               style={{ width: '100%', height: '100%', objectFit: 'contain' }}
               onEnded={() => setGameState('PLAYING')}
             >
               <source src="/Video Project 5.mp4" type="video/mp4" />
             </video>
             <button className="btn" style={{ position: 'absolute', bottom: 30, right: 30, background: 'rgba(0,0,0,0.5)', opacity: 0.8 }} onClick={() => setGameState('PLAYING')}>
               BỎ QUA INTRO ⏭
             </button>
           </div>
        )}

        {gameState === 'PLAYING' && waveState === 'LORE' && (
           <div className="overlay" style={{ background: 'rgba(0,0,0,0.85)' }}>
             <div className="glass-panel" style={{ padding: 40, width: '60%', textAlign: 'center', borderColor: 'var(--accent-gold)' }}>
                 <BookOpen size={48} color="var(--accent-gold)" style={{ margin: '0 auto 20px auto' }}/>
                 <h2 style={{ color: 'var(--accent-gold)', marginBottom: 20 }}>DÃ SỬ LÀNG PHÙ ĐỔNG - HỒI {waveIndex}</h2>
                 <p style={{ fontSize: '1.2rem', lineHeight: '1.8', color: '#f4e8d3', fontStyle: 'italic', marginBottom: 40 }}>
                    "{LORE_TEXTS[Math.min(waveIndex - 1, LORE_TEXTS.length - 1)]}"
                 </p>
                 <button className="btn" style={{ fontSize: '1.2rem', padding: '15px 40px' }} onClick={startPrepWave}>
                    TIẾP TỤC KHÁNG CHIẾN
                 </button>
             </div>
           </div>
        )}

        {gameState === 'WIPING' && (
           <div className="overlay" style={{ background: 'rgba(231, 76, 60, 0.4)', animation: 'wipeFlash 2s forwards' }}></div>
        )}

        {gameState === 'LOSE' && (
          <div className="overlay">
            <h1>LÀNG VỠ TRẬN 😭</h1><br/>
            <button className="btn" onClick={() => window.location.reload()}>Làm Lại Lịch Sử</button>
          </div>
        )}
        {gameState === 'WIN' && (
           <div className="overlay">
             <h1 style={{ color: 'var(--accent-gold)', fontSize: '5rem', textShadow: '0 0 50px red' }}>TRÁNG SĨ GIÓNG! 🐎🔥</h1>
             <p style={{ fontSize: '1.5rem', marginBottom: 20 }}>Một roi vung lên, giặc Ân tan thành cát bụi.</p>
             <button className="btn" onClick={() => window.location.reload()}>Hồi Sinh Mới</button>
           </div>
        )}
        {gameState === 'PAUSED' && waveState !== 'LORE' && (
           <div className="overlay" style={{ background: 'rgba(0,0,0,0.5)', pointerEvents: 'none' }}>
             <h1 style={{ fontSize: '4rem', textShadow: '2px 2px 10px black' }}>TẠM DỪNG</h1>
           </div>
        )}

        {/* BOTTOM RIGHT CONTROLS */}
        <div style={{ position: 'absolute', bottom: 20, right: 20, zIndex: 100, display: 'flex', gap: 10 }}>
          <div className="glass-panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
             <h4 style={{ margin: 0, fontSize: '12px' }}>CHIẾN SỰ</h4>
             <button className="btn" style={{ padding: 8 }} onClick={() => setGameState(g => g==='PLAYING'?'PAUSED':'PLAYING')}>
                {gameState === 'PAUSED' ? <PlayCircle size={16}/> : <PauseCircle size={16}/>}
             </button>
          </div>
          <div className="glass-panel" style={{ padding: 10, display: 'flex', flexDirection: 'column', gap: 5 }}>
             <h4 style={{ margin: 0, fontSize: '12px' }}>NHẠC SỬ THI</h4>
             <div style={{ display: 'flex', gap: 5 }}>
                <button className="btn" style={{ padding: 8 }} onClick={() => { if(audioRef.current.paused){audioRef.current.play(); setIsMusicPlaying(true)}else{audioRef.current.pause();setIsMusicPlaying(false)} }}>
                   {isMusicPlaying ? <Pause size={16}/> : <Play size={16}/>}
                </button>
                <button className="btn" style={{ padding: 8 }} onClick={() => setTrackIndex(p => (p+1)%MUSIC_TRACKS.length)}><SkipForward size={16}/></button>
             </div>
          </div>
        </div>
      </div>
    </div>
  )
}
