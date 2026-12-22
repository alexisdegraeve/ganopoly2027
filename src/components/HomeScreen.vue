<script setup lang="ts">
import { ref, computed } from 'vue'
const emit = defineEmits<{ start: [payload: { names: string[]; tokens: string[]; isAI: boolean[] }] }>()

const mode = ref<'local'|'ai'>('local')
const count = ref(2)
const tokens = ['🐘','🪷','🧇','🚋','🍟','👑']
const tokenNames = ['Ganesh','Fleur de lotus','Gaufre','Tramway','Frite','Couronne']
const names = ref(['Joueur 1','Joueur 2','Joueur 3','Joueur 4'])
const chosen = ref([0,1,2,3])

const slots = computed(() => {
  const n = count.value
  return Array.from({length:n}, (_,i) => ({
    i,
    name: names.value[i],
    token: tokens[chosen.value[i]],
    isAI: mode.value === 'ai' ? i > 0 : false,
    label: mode.value === 'ai' ? (i===0 ? 'Humain' : `IA ${i}`) : `Joueur ${i+1}`
  }))
})

function pickToken(slot: number, tokenIdx: number) {
  // if taken by other, swap
  const other = chosen.value.findIndex((t,idx)=> t===tokenIdx && idx!==slot)
  if (other !== -1) chosen.value[other] = chosen.value[slot]
  chosen.value[slot] = tokenIdx
}

function start() {
  const s = slots.value
  emit('start', {
    names: s.map(x=>x.name || x.label),
    tokens: s.map(x=>x.token),
    isAI: s.map(x=>x.isAI)
  })
}
</script>

<template>
  <div class="home">
    <div class="hero panel">
      <div class="mascot">🐘</div>
      <p class="eyebrow">Le Monopoly Belgique tout doux</p>
      <h1 class="logo">GANOPOLY</h1>
      <p class="tagline">Promène-toi en Belgique avec Ganesh, achète des rues, construis des maisons et garde le sourire.</p>

      <div class="modes">
        <button :class="{secondary: mode!=='local'}" @click="mode='local'">Pass & Play (2-4)</button>
        <button :class="{secondary: mode!=='ai'}" @click="mode='ai'">Solo vs IA</button>
      </div>

      <div class="count-row">
        <label>Nombre de joueurs :
          <select v-model.number="count">
            <option :value="2">2</option>
            <option :value="3">3</option>
            <option :value="4">4</option>
          </select>
        </label>
        <span class="muted" v-if="mode==='ai'">Toi + {{ count-1 }} ordinateur(s)</span>
      </div>

      <div class="players">
        <div v-for="s in slots" :key="s.i" class="player-card">
          <div class="player-card-head">
            <span class="avatar">{{ s.token }}</span>
            <strong>{{ s.label }}</strong>
            <span class="pill" v-if="s.isAI">IA</span>
          </div>
          <input v-model="names[s.i]" :placeholder="s.label" maxlength="18" />
          <div class="token-picks">
            <button v-for="(t,ti) in tokens" :key="ti" class="token-btn" :class="{picked: chosen[s.i]===ti}"
              @click="pickToken(s.i, ti)" :title="tokenNames[ti]">{{ t }}</button>
          </div>
        </div>
      </div>

      <button class="play-btn" @click="start">🎲 Jouer</button>
      <p class="foot muted">Règles classiques du Monopoly Belgique · 100% local · FR / EN noms de rues belges</p>
    </div>
  </div>
</template>

<style scoped>
.home{min-height:100vh; display:flex; align-items:center; justify-content:center; padding:24px;}
.hero{max-width:980px; width:100%; text-align:center; padding:28px; background:linear-gradient(180deg,#fffdf8,#fbf3e4);}
.mascot{font-size:72px; line-height:1; filter: drop-shadow(2px 4px 0 rgba(0,0,0,.08));}
.eyebrow{margin:8px 0 0; color:var(--terra); font-weight:700; text-transform:uppercase; letter-spacing:2px; font-size:.8rem;}
.logo{font-size:clamp(2.6rem,7vw,4.8rem); margin:0; color:#5a3d2e; text-shadow:2px 3px 0 #f0dcc0;}
.tagline{max-width:640px; margin:6px auto 18px; color:var(--ink-soft); font-size:1.05rem;}
.modes{display:flex; gap:10px; justify-content:center; flex-wrap:wrap; margin-bottom:14px;}
.count-row{display:flex; gap:14px; align-items:center; justify-content:center; margin-bottom:18px; flex-wrap:wrap;}
.players{display:grid; grid-template-columns:repeat(auto-fit, minmax(210px,1fr)); gap:14px; text-align:left; margin:10px 0 20px;}
.player-card{background:#fffaf5; border:2px solid var(--line); border-radius:12px; padding:12px;}
.player-card-head{display:flex; align-items:center; gap:8px; margin-bottom:8px;}
.avatar{font-size:1.6rem;}
.player-card input{width:100%; margin-bottom:8px;}
.token-picks{display:flex; gap:6px; flex-wrap:wrap;}
.token-btn{padding:4px 8px; font-size:1.1rem; background:#f6efe4; border-width:2px; box-shadow:none;}
.token-btn.picked{background:#f9e7a8; border-color:var(--gold); transform:scale(1.08);}
.play-btn{font-size:1.25rem; padding:14px 36px; background:linear-gradient(180deg,#f2cf72,#e5b95c); margin-top:6px;}
.foot{margin-top:16px; font-size:.85rem;}
</style>
